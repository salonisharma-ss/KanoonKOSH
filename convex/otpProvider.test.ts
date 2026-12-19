import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import {
  dispatchOtpMessage,
  isStrictOtpMode,
  normalizeAndValidatePhone,
  sha256Hex,
} from "./lib/otp";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

const ENV_KEYS = [
  "RESEND_API_KEY",
  "OTP_FROM_EMAIL",
  "RESEND_FROM_EMAIL",
  "TWILIO_ACCOUNT_SID",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_PHONE_NUMBER",
  "TWILIO_FROM_NUMBER",
  "OTP_PROVIDER_ENABLED",
  "ALLOW_SANDBOX_OTP_PREVIEW",
  "RATE_LIMIT_SHARED_SECRET",
  "NODE_ENV",
] as const;

let savedEnv: Record<string, string | undefined>;
const originalFetch = globalThis.fetch;

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("Phase 5 Live Email/SMS OTP Dispatch & Production Safety", () => {
  test("delivers email OTP cleanly via Resend API when configured and accepted", async () => {
    process.env.RESEND_API_KEY = "re_test_valid_key";
    process.env.OTP_FROM_EMAIL = "KanoonKOSH Security <verify@kanoonkosh.in>";
    process.env.OTP_PROVIDER_ENABLED = "true";

    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.resend.com/emails");
      expect(init?.method).toBe("POST");
      const parsed = JSON.parse(String(init?.body || "{}"));
      expect(parsed.to).toEqual(["citizen@example.com"]);
      expect(parsed.from).toBe("KanoonKOSH Security <verify@kanoonkosh.in>");
      expect(parsed.text).toContain("654321");
      return new Response(JSON.stringify({ id: "email_msg_123" }), { status: 200 });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const res = await dispatchOtpMessage({
      channel: "email",
      target: "Citizen@Example.com",
      code: "654321",
      purposeLabel: "Email Verification",
    });

    expect(res.deliveredExternal).toBe(true);
    expect(res.provider).toBe("resend");
    expect(res.providerMessageId).toBe("email_msg_123");
    expect(res.previewCode).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("delivers SMS OTP cleanly via Twilio using TWILIO_PHONE_NUMBER and normalizes Indian mobile", async () => {
    process.env.TWILIO_ACCOUNT_SID = "ACtest00000000000000000000000000";
    process.env.TWILIO_AUTH_TOKEN = "twilio_secret_token";
    process.env.TWILIO_PHONE_NUMBER = "+15550001111";
    process.env.OTP_PROVIDER_ENABLED = "true";

    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toContain("https://api.twilio.com/2010-04-01/Accounts/ACtest");
      const form = new URLSearchParams(String(init?.body || ""));
      expect(form.get("To")).toBe("+919876543210");
      expect(form.get("From")).toBe("+15550001111");
      expect(form.get("Body")).toContain("123456");
      return new Response(JSON.stringify({ sid: "SM999", status: "queued" }), { status: 201 });
    });
    globalThis.fetch = fetchMock as typeof fetch;

    const res = await dispatchOtpMessage({
      channel: "sms",
      target: "98765-43210",
      code: "123456",
      purposeLabel: "Mobile Verification",
    });

    expect(res.deliveredExternal).toBe(true);
    expect(res.provider).toBe("twilio");
    expect(res.providerMessageId).toBe("SM999");
    expect(res.previewCode).toBeUndefined();
  });

  test("rejects missing credentials, bad provider auth, network errors & invalid phones without sandbox fallback", async () => {
    // Strict mode when OTP_PROVIDER_ENABLED=true must fail loudly when keys missing
    process.env.OTP_PROVIDER_ENABLED = "true";
    expect(isStrictOtpMode()).toBe(true);

    await expect(
      dispatchOtpMessage({
        channel: "email",
        target: "user@example.com",
        code: "111222",
        purposeLabel: "Test",
      }),
    ).rejects.toThrow(/missing RESEND_API_KEY/i);

    await expect(
      dispatchOtpMessage({
        channel: "sms",
        target: "9876543210",
        code: "111222",
        purposeLabel: "Test",
      }),
    ).rejects.toThrow(/missing Twilio credentials/i);

    // Also strict in NODE_ENV=production unless ALLOW_SANDBOX_OTP_PREVIEW=true
    delete process.env.OTP_PROVIDER_ENABLED;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    expect(isStrictOtpMode()).toBe(true);
    await expect(
      dispatchOtpMessage({
        channel: "email",
        target: "user@example.com",
        code: "111222",
        purposeLabel: "Prod Check",
      }),
    ).rejects.toThrow(/not configured/i);

    // Resend HTTP 401 -> must NOT claim success or return previewCode
    process.env.RESEND_API_KEY = "re_invalid";
    globalThis.fetch = vi.fn(async () => new Response("Unauthorized", { status: 401 })) as typeof fetch;
    await expect(
      dispatchOtpMessage({
        channel: "email",
        target: "user@example.com",
        code: "111222",
        purposeLabel: "Bad Key",
      }),
    ).rejects.toThrow(/rejected authentication/i);

    // Resend network throw -> explicit delivery error
    globalThis.fetch = vi.fn(async () => {
      throw new Error("DNS unreachable");
    }) as typeof fetch;
    await expect(
      dispatchOtpMessage({
        channel: "email",
        target: "user@example.com",
        code: "111222",
        purposeLabel: "Network Fail",
      }),
    ).rejects.toThrow(/temporarily unreachable/i);

    // Invalid phone number rejected
    expect(() => normalizeAndValidatePhone("12345")).toThrow(/Invalid destination mobile/i);
    expect(normalizeAndValidatePhone("09876543210")).toBe("+919876543210");
  });

  test("preserves dev sandbox preview when OTP_PROVIDER_ENABLED is off and hides password reset codes in strict mode", async () => {
    const t = convexTest(schema, modules);

    const { userId, email } = await t.run(async (ctx) => {
      const e = "strict.reset@example.com";
      const uid = await ctx.db.insert("users", { email: e, name: "Strict User", phone: "9812345678" });
      await ctx.db.insert("authAccounts", {
        userId: uid,
        provider: "password",
        providerAccountId: e,
      });
      return { userId: uid, email: e };
    });

    // Dev mode -> sandbox returns previewCode
    const devRes = await dispatchOtpMessage({
      channel: "email",
      target: email,
      code: "777888",
      purposeLabel: "Dev Test",
    });
    expect(devRes.provider).toBe("sandbox");
    expect(devRes.deliveredExternal).toBe(false);
    expect(devRes.previewCode).toBe("777888");

    // Strict mode on password reset with live Resend mocked -> hides otpCode and resetToken
    process.env.OTP_PROVIDER_ENABLED = "true";
    process.env.RESEND_API_KEY = "re_live_mock";
    globalThis.fetch = vi.fn(
      async () => new Response(JSON.stringify({ id: "re_reset_1" }), { status: 200 }),
    ) as typeof fetch;

    const resetRes = await t.action(api.accounts.requestPasswordReset, { email });
    expect(resetRes.ok).toBe(true);
    expect(resetRes.otpCode).toBeUndefined();
    expect(resetRes.resetToken).toBeUndefined();

    // Failed external OTP delivery expires created challenge so unusable codes don't linger
    const asUser = t.withIdentity({ subject: `${userId}|u1` });
    globalThis.fetch = vi.fn(async () => new Response("Forbidden", { status: 403 })) as typeof fetch;
    await expect(
      asUser.action(api.security.requestVerificationOtp, {
        purpose: "email_verify",
        channel: "email",
      }),
    ).rejects.toThrow(/rejected authentication/i);

    const activeUnexpired = await t.run(async (ctx) => {
      const now = Date.now();
      const rows = await ctx.db
        .query("otpVerifications")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect();
      return rows.filter((r) => r.expiresAt >= now);
    });
    expect(activeUnexpired.length).toBe(0);
  });

  test("enforces expired OTP rejection, cross-session failed verification lockout & persistent extract rate limit", async () => {
    const t = convexTest(schema, modules);

    const userId = await t.run(async (ctx) => {
      return ctx.db.insert("users", {
        email: "expired.otp@example.com",
        phone: "9811112222",
        name: "Expired OTP Tester",
      });
    });

    const asUser = t.withIdentity({ subject: `${userId}|e1` });
    await asUser.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Expired OTP Tester",
      phone: "9811112222",
    });

    // Manually insert an expired OTP challenge to test strict expiry boundary
    const expHash = await sha256Hex("123456");
    await t.run(async (ctx) => {
      await ctx.db.insert("otpVerifications", {
        userId,
        target: "expired.otp@example.com",
        purpose: "email_verify",
        channel: "email",
        codeHash: expHash,
        expiresAt: Date.now() - 5000,
        attempts: 0,
        createdAt: Date.now() - 700_000,
      });
    });

    await expect(
      asUser.action(api.security.verifyOtpChallenge, {
        purpose: "email_verify",
        code: "123456",
      }),
    ).rejects.toThrow(/expired or not requested/i);

    // Distributed Convex rate limiter blocks >20 document extraction requests per IP within 60s
    process.env.RATE_LIMIT_SHARED_SECRET = "test-dist-secret";

    await expect(
      t.mutation(api.rateLimits.consumeExtractUploadRateLimit, {
        clientIp: "203.0.113.10",
        sharedSecret: "wrong-secret",
      }),
    ).rejects.toThrow(/Unauthorized rate-limit verification/i);

    for (let i = 0; i < 20; i++) {
      const okRes = await t.mutation(api.rateLimits.consumeExtractUploadRateLimit, {
        clientIp: "203.0.113.10",
        sharedSecret: "test-dist-secret",
      });
      expect(okRes.allowed).toBe(true);
    }

    const blockedRes = await t.mutation(api.rateLimits.consumeExtractUploadRateLimit, {
      clientIp: "203.0.113.10",
      sharedSecret: "test-dist-secret",
    });
    expect(blockedRes.allowed).toBe(false);
    expect(blockedRes.retryAfterSeconds).toBeGreaterThan(0);

    // Another client IP remains unaffected
    const otherIpRes = await t.mutation(api.rateLimits.consumeExtractUploadRateLimit, {
      clientIp: "203.0.113.99",
      sharedSecret: "test-dist-secret",
    });
    expect(otherIpRes.allowed).toBe(true);
  });

  test("throttles OTP destination churn across multiple accounts and cross-session OTP verification abuse", async () => {
    const t = convexTest(schema, modules);

    const { u1, u2 } = await t.run(async (ctx) => {
      const a = await ctx.db.insert("users", { email: "churn1@example.com", name: "Churn 1" });
      const b = await ctx.db.insert("users", { email: "churn2@example.com", name: "Churn 2" });
      return { u1: a, u2: b };
    });

    const as1 = t.withIdentity({ subject: `${u1}|c1` });
    const as2 = t.withIdentity({ subject: `${u2}|c2` });

    // Both accounts request SMS OTP targeting the exact same shared phone number (max 8 per 15m across accounts)
    for (let i = 0; i < 4; i++) {
      await as1.action(api.security.requestVerificationOtp, {
        purpose: "phone_verify",
        channel: "sms",
        overrideTarget: "9899998888",
      });
      await as2.action(api.security.requestVerificationOtp, {
        purpose: "phone_verify",
        channel: "sms",
        overrideTarget: "+919899998888",
      });
    }

    await expect(
      as2.action(api.security.requestVerificationOtp, {
        purpose: "phone_verify",
        channel: "sms",
        overrideTarget: "9899998888",
      }),
    ).rejects.toThrow(/Too many verification requests sent to this email\/mobile/i);

    // Account-wide verification failure throttling across multiple freshly requested codes (12 failures -> lockout)
    for (let round = 0; round < 3; round++) {
      await as1.action(api.security.requestVerificationOtp, {
        purpose: "email_verify",
        channel: "email",
      });
      for (let attempt = 0; attempt < 4; attempt++) {
        await expect(
          as1.action(api.security.verifyOtpChallenge, {
            purpose: "email_verify",
            code: "999999",
          }),
        ).rejects.toThrow(/Incorrect 6-digit code|Too many invalid OTP/i);
      }
    }

    // 13th bad attempt after regenerating codes still remains locked at account-wide verifier
    await as1.action(api.security.requestVerificationOtp, {
      purpose: "email_verify",
      channel: "email",
    });
    await expect(
      as1.action(api.security.verifyOtpChallenge, {
        purpose: "email_verify",
        code: "999999",
      }),
    ).rejects.toThrow(/Too many invalid OTP verification attempts/i);
  });
});
