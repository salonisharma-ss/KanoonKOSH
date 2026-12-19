export async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

/**
 * Validates and normalizes destination phone numbers to E.164 (defaulting 10-digit Indian
 * mobile numbers to +91). Rejects malformed destinations before calling Twilio.
 */
export function normalizeAndValidatePhone(rawPhone: string): string {
  const stripped = rawPhone.replace(/[\s\-().]/g, "").trim();
  if (/^[6-9]\d{9}$/.test(stripped)) {
    return `+91${stripped}`;
  }
  if (/^0[6-9]\d{9}$/.test(stripped)) {
    return `+91${stripped.slice(1)}`;
  }
  if (/^91[6-9]\d{9}$/.test(stripped)) {
    return `+${stripped}`;
  }
  if (/^\+[1-9]\d{7,14}$/.test(stripped)) {
    return stripped;
  }
  throw new Error(
    "Invalid destination mobile number. Enter a valid 10-digit Indian number or E.164 format (e.g. +919876543210).",
  );
}

/**
 * Production safety switch: sandbox OTP previews are strictly disabled whenever
 * OTP_PROVIDER_ENABLED="true", ALLOW_SANDBOX_OTP_PREVIEW="false", or NODE_ENV="production"
 * (unless ALLOW_SANDBOX_OTP_PREVIEW="true" is explicitly configured in staging).
 */
export function isStrictOtpMode(): boolean {
  if (process.env.OTP_PROVIDER_ENABLED === "true") return true;
  if (process.env.ALLOW_SANDBOX_OTP_PREVIEW === "false") return true;
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_OTP_PREVIEW !== "true") {
    return true;
  }
  return false;
}

export function getTwilioFromNumber(): string {
  return (process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_FROM_NUMBER || "").trim();
}

export function getOtpFromEmail(): string {
  return (
    process.env.OTP_FROM_EMAIL ||
    process.env.RESEND_FROM_EMAIL ||
    "KanoonKOSH Security <security@kanoonkosh.in>"
  ).trim();
}

export interface OtpDispatchResult {
  deliveredExternal: boolean;
  provider: "resend" | "twilio" | "sandbox";
  providerMessageId?: string;
  previewCode?: string;
}

/**
 * Dispatches an OTP verification code over Resend (email) or Twilio (SMS) when configured.
 * Security guarantees:
 * - Never logs OTP secrets, API keys, or full phone numbers.
 * - Never falls back to sandbox previews if live credentials fail or strict mode is active.
 * - Never claims delivery without provider HTTP acceptance + confirmation payload.
 */
export async function dispatchOtpMessage(args: {
  channel: "email" | "sms";
  target: string;
  code: string;
  purposeLabel: string;
}): Promise<OtpDispatchResult> {
  const strict = isStrictOtpMode();

  if (args.channel === "email") {
    const cleanEmail = args.target.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error("Invalid destination email address for OTP delivery.");
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      const from = getOtpFromEmail();
      let res: Response;
      try {
        res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from,
            to: [cleanEmail],
            subject: `KanoonKOSH Verification Code`,
            text: `Your KanoonKOSH ${args.purposeLabel} code is ${args.code}. It expires in 10 minutes. Never share this code with anyone.`,
          }),
        });
      } catch {
        throw new Error(
          "Email verification service is temporarily unreachable. Please try again in a moment.",
        );
      }

      if (!res.ok) {
        throw new Error(
          res.status === 401 || res.status === 403
            ? "Email verification provider rejected authentication or sender configuration."
            : "Email verification service could not deliver the OTP right now. Please try again shortly.",
        );
      }

      let data: { id?: string } | null = null;
      try {
        data = (await res.json()) as { id?: string };
      } catch {
        data = null;
      }
      if (!data?.id) {
        throw new Error(
          "Email verification provider did not confirm delivery receipt. Please retry.",
        );
      }

      return {
        deliveredExternal: true,
        provider: "resend",
        providerMessageId: data.id,
      };
    }

    if (strict) {
      throw new Error(
        "Live email OTP delivery is not configured (missing RESEND_API_KEY). Contact administrator.",
      );
    }

    return {
      deliveredExternal: false,
      provider: "sandbox",
      previewCode: args.code,
    };
  }

  // SMS channel (Twilio)
  const normalizedPhone = normalizeAndValidatePhone(args.target);
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber = getTwilioFromNumber();

  if (sid && token && fromNumber) {
    const auth = btoa(`${sid}:${token}`);
    const body = new URLSearchParams({
      To: normalizedPhone,
      From: fromNumber,
      Body: `KanoonKOSH ${args.purposeLabel} OTP: ${args.code} (valid 10 mins). Never share this code.`,
    });

    let res: Response;
    try {
      res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          authorization: `Basic ${auth}`,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
    } catch {
      throw new Error(
        "SMS verification service is temporarily unreachable. Please try again shortly.",
      );
    }

    if (!res.ok) {
      throw new Error(
        res.status === 401 || res.status === 403
          ? "SMS verification provider rejected account credentials."
          : res.status === 400
            ? "SMS provider rejected the destination mobile number."
            : "SMS verification service could not deliver the OTP right now.",
      );
    }

    let data: { sid?: string; status?: string } | null = null;
    try {
      data = (await res.json()) as { sid?: string; status?: string };
    } catch {
      data = null;
    }
    if (!data?.sid || data.status === "failed" || data.status === "undelivered") {
      throw new Error("SMS provider failed to accept the verification message. Please retry.");
    }

    return {
      deliveredExternal: true,
      provider: "twilio",
      providerMessageId: data.sid,
    };
  }

  if (strict) {
    throw new Error(
      "Live SMS OTP delivery is not configured (missing Twilio credentials or TWILIO_PHONE_NUMBER). Contact administrator.",
    );
  }

  return {
    deliveredExternal: false,
    provider: "sandbox",
    previewCode: args.code,
  };
}
