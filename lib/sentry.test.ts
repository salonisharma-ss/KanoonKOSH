import { describe, expect, test } from "vitest";
import { parseSentryDsn, sanitizeTelemetryContext, scrubSensitiveText } from "./sentry";

describe("Phase 6 privacy-safe Sentry error scrubbing", () => {
  test("scrubs Aadhaar, PAN, phone, email, API secrets, and document fields", () => {
    const raw =
      "User 1234 5678 9012 ABCDE1234F email user@law.in phone +91 9876543210 failed with whsec_abcdef12345";
    const clean = scrubSensitiveText(raw);
    expect(clean).not.toContain("1234 5678 9012");
    expect(clean).not.toContain("ABCDE1234F");
    expect(clean).not.toContain("user@law.in");
    expect(clean).not.toContain("9876543210");
    expect(clean).not.toContain("whsec_abcdef12345");

    const ctx = sanitizeTelemetryContext({
      route: "/api/extract-document",
      extractedText: "Confidential notice text with facts",
      razorpaySignature: "deadbeef",
      userEmail: "citizen@example.in",
    });
    expect(ctx.route).toBe("/api/extract-document");
    expect(ctx.extractedText).toBe("[REDACTED_FIELD]");
    expect(ctx.razorpaySignature).toBe("[REDACTED_FIELD]");
    expect(ctx.userEmail).toBe("[REDACTED_EMAIL]");
  });

  test("parses valid Sentry DSN into envelope endpoint safely", () => {
    const parsed = parseSentryDsn("https://abc123def@o100001.ingest.sentry.io/4500001");
    expect(parsed?.endpoint).toBe("https://o100001.ingest.sentry.io/api/4500001/envelope/");
    expect(parsed?.publicKey).toBe("abc123def");
    expect(parseSentryDsn("not-a-dsn")).toBeNull();
  });
});
