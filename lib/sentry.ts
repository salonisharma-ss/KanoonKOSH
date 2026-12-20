/**
 * Privacy-safe error reporting & Sentry envelope forwarder (Phase 6).
 * Strictly scrubs Aadhaar numbers, PAN cards, phone numbers, emails, OTP codes,
 * Razorpay/API secrets, and raw uploaded legal document text before forwarding.
 */

const SECRET_KEY_RE =
  /(secret|token|password|passwd|otp|key|authorization|cookie|signature|gstin|webhook)/i;

export function scrubSensitiveText(input: string): string {
  return input
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[REDACTED_AADHAAR]")
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, "[REDACTED_PAN]")
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, "[REDACTED_PHONE]")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/(?:rzp_live|rzp_test|whsec|re_|sk_|ghp_)[A-Za-z0-9_-]{6,}/g, "[REDACTED_SECRET]")
    .slice(0, 600);
}

export function sanitizeTelemetryContext(
  context?: Record<string, unknown>,
): Record<string, unknown> {
  if (!context || typeof context !== "object") return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(context)) {
    if (SECRET_KEY_RE.test(k) || /text|document|body|prompt|content|extracted/i.test(k)) {
      out[k] = "[REDACTED_FIELD]";
      continue;
    }
    if (typeof v === "string") {
      out[k] = scrubSensitiveText(v);
    } else if (typeof v === "number" || typeof v === "boolean") {
      out[k] = v;
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = sanitizeTelemetryContext(v as Record<string, unknown>);
    }
  }
  return out;
}

export function parseSentryDsn(dsn: string): {
  endpoint: string;
  publicKey: string;
} | null {
  try {
    const u = new URL(dsn.trim());
    const publicKey = u.username;
    const projectId = u.pathname.replace(/^\/+/, "");
    if (!publicKey || !projectId) return null;
    const basePath = `${u.protocol}//${u.host}/api/${projectId}/envelope/`;
    return { endpoint: basePath, publicKey };
  } catch {
    return null;
  }
}

export async function reportErrorToSentry(
  error: unknown,
  context?: Record<string, unknown>,
): Promise<{ sent: boolean; scrubbedMessage: string }> {
  const rawMessage =
    error instanceof Error
      ? `${error.name}: ${error.message}`
      : typeof error === "string"
        ? error
        : "Unknown runtime exception";
  const scrubbedMessage = scrubSensitiveText(rawMessage);
  const safeContext = sanitizeTelemetryContext(context);

  const dsn =
    (typeof process !== "undefined" &&
      (process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN)) ||
    "";
  const parsed = dsn ? parseSentryDsn(dsn) : null;
  if (!parsed) {
    return { sent: false, scrubbedMessage };
  }

  const eventId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "")
      : String(Date.now()).padEnd(32, "0");

  const header = JSON.stringify({
    event_id: eventId,
    sent_at: new Date().toISOString(),
    dsn,
  });
  const itemHeader = JSON.stringify({ type: "event" });
  const payload = JSON.stringify({
    event_id: eventId,
    timestamp: Date.now() / 1000,
    level: "error",
    platform: "javascript",
    environment:
      (typeof process !== "undefined" && (process.env.VERCEL_ENV || process.env.NODE_ENV)) ||
      "production",
    message: scrubbedMessage,
    extra: safeContext,
  });

  try {
    const res = await fetch(parsed.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=kanoonkosh-web/1.0`,
      },
      body: `${header}\n${itemHeader}\n${payload}\n`,
    });
    return { sent: res.ok, scrubbedMessage };
  } catch {
    return { sent: false, scrubbedMessage };
  }
}
