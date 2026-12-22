import { describe, expect, test } from "vitest";
import {
  getOAuthErrorMessage,
  scrubInternalDetails,
  toStructuredFriendlyError,
  toUserFriendlyError,
} from "./errorMessage";

describe("Phase 8 Global User-Friendly Error Handling & Secret Scrubbing", () => {
  test("never leaks API keys, env vars, database/provider names, or stack paths", () => {
    const rawMissingKey = new Error(
      "[Request ID: abc123def456] Server Error: RESEND_API_KEY missing at handler (convex/lib/otp.ts:42:11)",
    );
    const info = toStructuredFriendlyError(rawMissingKey, { lang: "EN" });
    expect(info.title).toBe("Service Temporarily Unavailable");
    expect(info.message).not.toMatch(/RESEND_API_KEY|convex\/|otp\.ts|at handler/i);
    expect(info.nextStep.length).toBeGreaterThan(8);
    expect(info.referenceId).toBe("REF-ABC123DEF4");

    const hiInfo = toStructuredFriendlyError(rawMissingKey, { lang: "HI" });
    expect(hiInfo.title).toMatch(/सेवा/);
    expect(hiInfo.message).not.toMatch(/RESEND_API_KEY|convex/i);
  });

  test("maps Convex internal mutation failures and Razorpay secrets cleanly", () => {
    const rawMutation =
      "Internal server error: Convex mutation failed with ValidatorError on table userProfiles: RAZORPAY_KEY_SECRET not configured";
    const cleaned = toUserFriendlyError(rawMutation);
    expect(cleaned).not.toMatch(/Convex|ValidatorError|userProfiles|RAZORPAY_KEY_SECRET/i);
    expect(cleaned).toContain("try again");

    const scrubbed = scrubInternalDetails(
      "Error using re_test_secret12345 and C:\\Users\\hp\\Nayasetu-prod\\convex\\auth.ts with eyJhbGciOiJIUzI1NiJ9.payload.sig",
    );
    expect(scrubbed).not.toContain("re_test_secret12345");
    expect(scrubbed).not.toContain("C:\\Users\\hp");
    expect(scrubbed).not.toContain("eyJhbGciOiJIUzI1NiJ9");
  });

  test("provides calm bilingual OAuth guidance and structured role/network guidance", () => {
    expect(getOAuthErrorMessage("cancelled", "EN")).toMatch(/cancelled/i);
    expect(getOAuthErrorMessage("cancelled", "HI")).toMatch(/रद्द/);

    const roleErr = toStructuredFriendlyError(
      new Error("Role mismatch: This email is registered as a Lawyer / Advocate."),
      { lang: "EN" },
    );
    expect(roleErr.code).toBe("ROLE_MISMATCH");
    expect(roleErr.retryable).toBe(false);

    const netErr = toStructuredFriendlyError(new Error("WebSocket timeout connecting"), {
      lang: "HI",
    });
    expect(netErr.code).toBe("NETWORK_ERROR");
    expect(netErr.retryable).toBe(true);
    expect(netErr.message).toMatch(/इंटरनेट|KanoonKOSH/);
  });
});
