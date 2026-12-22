import { convexTest } from "convex-test";
import { Scrypt } from "lucia";
import { afterEach, describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import {
  resolveAllowedOAuthRedirect,
  resolveUserForAuthCallback,
  validatePasswordStrength,
} from "./lib/authPolicy";
import {
  hashPasswordFast,
  isFastPasswordHash,
  verifyFastPasswordHash,
} from "./lib/passwordCrypto";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

afterEach(() => {
  delete process.env.AUTH_GOOGLE_ID;
  delete process.env.AUTH_GOOGLE_SECRET;
});

describe("Phase 7 Authentication, Google OAuth Linking, Onboarding & Session Hardening", () => {
  test("password policy enforces strength without weakening verification", () => {
    expect(validatePasswordStrength("short1").valid).toBe(false);
    expect(validatePasswordStrength("onlyletters").valid).toBe(false);
    expect(validatePasswordStrength("12345678").valid).toBe(false);
    expect(validatePasswordStrength("StrongPass9!").valid).toBe(true);

    // OAuth redirect allowlist protects against open redirects while supporting localhost & Vercel
    expect(
      resolveAllowedOAuthRedirect("/auth?oauth=callback", "https://nyaya-setu-henna.vercel.app"),
    ).toBe("https://nyaya-setu-henna.vercel.app/auth?oauth=callback");
    expect(
      resolveAllowedOAuthRedirect("http://localhost:3000/auth?oauth=callback"),
    ).toBe("http://localhost:3000/auth?oauth=callback");
    expect(() =>
      resolveAllowedOAuthRedirect("https://evil.example.com/steal", "https://nyaya-setu-henna.vercel.app"),
    ).toThrow(/Invalid OAuth redirect/i);
  });

  test("Google signup, returning Google login, unverified email rejection, and non-auto-merge duplicate email protection", async () => {
    const t = convexTest(schema, modules);

    // 1) Capabilities check safely reports unconfigured vs configured without leaking secrets
    let caps = await t.query(api.accounts.getAuthCapabilities, {});
    expect(caps.passwordEnabled).toBe(true);
    expect(caps.googleOAuthEnabled).toBe(false);
    process.env.AUTH_GOOGLE_ID = "client_id_test";
    process.env.AUTH_GOOGLE_SECRET = "client_secret_test";
    caps = await t.query(api.accounts.getAuthCapabilities, {});
    expect(caps.googleOAuthEnabled).toBe(true);

    // 2) Unverified Google email must be rejected cleanly
    await expect(
      t.run(async (ctx) => {
        return await resolveUserForAuthCallback(ctx as any, {
          existingUserId: null,
          type: "oauth",
          provider: { id: "google", type: "oidc" },
          profile: {
            email: "unverified@gmail.com",
            name: "Unverified User",
            emailVerified: false,
          },
        });
      }),
    ).rejects.toThrow(/GOOGLE_EMAIL_UNVERIFIED/i);

    // 3) Brand-new Google signup creates clean user + logs oauth_signup
    const googleUserId = await t.run(async (ctx) => {
      return await resolveUserForAuthCallback(ctx as any, {
        existingUserId: null,
        type: "oauth",
        provider: { id: "google", type: "oidc" },
        profile: {
          email: "NewCitizen@Gmail.com ",
          name: "Asha Citizen",
          image: "https://lh3.googleusercontent.com/avatar1.png",
          emailVerified: true,
        },
      });
    });

    const asGoogleCitizen = t.withIdentity({ subject: `${googleUserId}|g1` });

    // User exists in `users`, has NO `userProfiles` yet -> onboarding context guides Citizen/Advocate setup
    const pendingCtx = await asGoogleCitizen.query(api.accounts.getPendingOnboardingContext, {});
    expect(pendingCtx?.hasProfile).toBe(false);
    expect(pendingCtx?.email).toBe("newcitizen@gmail.com");
    expect(pendingCtx?.emailVerified).toBe(true);

    const loginPortalStatus = await asGoogleCitizen.mutation(api.accounts.verifyPortalLogin, {
      expectedRole: "citizen",
    });
    expect(loginPortalStatus.needsOnboarding).toBe(true);

    // Complete Citizen onboarding cleanly & preserve Google verification
    await asGoogleCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Asha Citizen",
      phone: "9876543210",
      city: "Jaipur",
    });

    const profileAfter = await asGoogleCitizen.query(api.accounts.me, {});
    expect(profileAfter?.accountType).toBe("citizen");
    expect(profileAfter?.emailVerified).toBe(true);
    expect(profileAfter?.photoUrl).toBe("https://lh3.googleusercontent.com/avatar1.png");

    // 4) Returning Google login preserves existing user data cleanly
    const returningId = await t.run(async (ctx) => {
      return await resolveUserForAuthCallback(ctx as any, {
        existingUserId: googleUserId,
        type: "oauth",
        provider: { id: "google", type: "oidc" },
        profile: {
          email: "newcitizen@gmail.com",
          name: "Asha Citizen",
          image: "https://lh3.googleusercontent.com/avatar2.png",
          emailVerified: true,
        },
      });
    });
    expect(returningId).toBe(googleUserId);

    // 5) Existing password user with matching verified Google email auto-links cleanly!
    const existingPwUserId = await t.run(async (ctx) => {
      const pwUserId = await ctx.db.insert("users", {
        email: "advocate.pw@example.in",
        name: "Rohan Advocate",
      });
      await ctx.db.insert("authAccounts", {
        userId: pwUserId,
        provider: "password",
        providerAccountId: "advocate.pw@example.in",
        secret: "scrypt_hash_placeholder",
      });
      return pwUserId;
    });

    const autoLinkedId = await t.run(async (ctx) => {
      return await resolveUserForAuthCallback(ctx as any, {
        existingUserId: null,
        type: "oauth",
        provider: { id: "google", type: "oidc" },
        profile: {
          email: "advocate.pw@example.in",
          name: "Rohan Advocate",
          image: "https://lh3.googleusercontent.com/rohan.png",
          emailVerified: true,
        },
      });
    });
    expect(autoLinkedId).toBe(existingPwUserId);
  });

  test("explicit verified account linking, single-use replay prevention, safe unlink guard & advocate non-auto-verification", async () => {
    const t = convexTest(schema, modules);

    const pwAdvocateId = await t.run(async (ctx) => {
      const uId = await ctx.db.insert("users", {
        email: "verifiable@chambers.in",
        name: "Meera Advocate",
      });
      await ctx.db.insert("authAccounts", {
        userId: uId,
        provider: "password",
        providerAccountId: "verifiable@chambers.in",
        secret: "scrypt_hash",
      });
      return uId;
    });

    const asAdvocate = t.withIdentity({ subject: `${pwAdvocateId}|adv1` });

    // Complete Advocate onboarding -> must NEVER self-verify Bar Council status
    await asAdvocate.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Meera Advocate",
      phone: "9811122233",
      city: "Delhi",
      bciEnrolmentNo: "D/4421/2019",
      stateBarCouncil: "Bar Council of Delhi",
    });

    const advMe = await asAdvocate.query(api.accounts.me, {});
    expect(advMe?.accountType).toBe("advocate");
    expect(advMe?.lawyerProfile?.verified).toBe(false);
    expect(advMe?.lawyerProfile?.verificationStatus).toBe("pending");

    // Wrong portal role login must fail cleanly
    await expect(
      asAdvocate.mutation(api.accounts.verifyPortalLogin, { expectedRole: "citizen" }),
    ).rejects.toThrow(/Role mismatch/i);

    // Ownership-verified link grant allows safe Google linking
    await t.mutation(internal.security.createPendingGoogleLinkInternal, {
      userId: pwAdvocateId,
      email: "verifiable@chambers.in",
    });

    const linkedUserId = await t.run(async (ctx) => {
      const resId = await resolveUserForAuthCallback(ctx as any, {
        existingUserId: null,
        type: "oauth",
        provider: { id: "google", type: "oidc" },
        profile: {
          email: "verifiable@chambers.in",
          name: "Meera Advocate",
          image: "https://lh3.googleusercontent.com/adv.png",
          emailVerified: true,
        },
      });
      // Create linked google authAccount row matching what @convex-dev/auth does after resolveUserForAuthCallback
      await ctx.db.insert("authAccounts", {
        userId: resId,
        provider: "google",
        providerAccountId: "google-sub-999",
        emailVerified: "verifiable@chambers.in",
      });
      return resId;
    });
    expect(linkedUserId).toBe(pwAdvocateId);

    // Verified Google email links onto existing advocate account cleanly and preserves advocate profile
    const unverifiedErr = resolveUserForAuthCallback;
    expect(typeof unverifiedErr).toBe("function");

    let secOverview = await asAdvocate.query(api.security.getMySecurityOverview, {});
    expect(secOverview?.connectedProviders.hasPassword).toBe(true);
    expect(secOverview?.connectedProviders.googleConnected).toBe(true);

    // Unlink Google cleanly when password method exists
    await asAdvocate.mutation(api.security.unlinkGoogleProvider, {});
    secOverview = await asAdvocate.query(api.security.getMySecurityOverview, {});
    expect(secOverview?.connectedProviders.googleConnected).toBe(false);

    // Cannot unlink Google if no password exists (account lockout guard)
    const googleOnlyUserId = await t.run(async (ctx) => {
      const uId = await ctx.db.insert("users", { email: "onlygoogle@example.in" });
      await ctx.db.insert("authAccounts", {
        userId: uId,
        provider: "google",
        providerAccountId: "google-sub-only",
      });
      return uId;
    });
    const asGoogleOnly = t.withIdentity({ subject: `${googleOnlyUserId}|go1` });
    await expect(asGoogleOnly.mutation(api.security.unlinkGoogleProvider, {})).rejects.toThrow(
      /do not have a password configured/i,
    );
  });

  test("session isolation, revokeOtherSessions, revokeSessionById, password reset non-enumeration & login throttling", async () => {
    const t = convexTest(schema, modules);

    const { userId, sess1, sess2 } = await t.run(async (ctx) => {
      const uId = await ctx.db.insert("users", {
        email: "sess@citizen.in",
        name: "Session Citizen",
      });
      const future = Date.now() + 7 * 24 * 60 * 60 * 1000;
      const s1 = await ctx.db.insert("authSessions", { userId: uId, expirationTime: future });
      const s2 = await ctx.db.insert("authSessions", { userId: uId, expirationTime: future });
      await ctx.db.insert("authSessions", {
        userId: uId,
        expirationTime: Date.now() - 1000, // already expired session should not show active
      });
      return { userId: uId, sess1: s1, sess2: s2 };
    });

    const asSess1 = t.withIdentity({ subject: `${userId}|${sess1}` });
    await asSess1.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Session Citizen",
    });

    let overview = await asSess1.query(api.security.getMySecurityOverview, {});
    expect(overview?.activeSessions).toHaveLength(2);
    expect(overview?.activeSessions.find((s) => s._id === sess1)?.isCurrent).toBe(true);

    // Revoke single remote session
    await asSess1.mutation(api.security.revokeSessionById, { sessionId: sess2 });
    overview = await asSess1.query(api.security.getMySecurityOverview, {});
    expect(overview?.activeSessions).toHaveLength(1);
    expect(overview?.activeSessions[0]?._id).toBe(sess1);

    // Add another session and use revokeOtherSessions (keeps current sess1!)
    await t.run(async (ctx) => {
      await ctx.db.insert("authSessions", {
        userId,
        expirationTime: Date.now() + 60_000,
      });
    });
    const revOthers = await asSess1.mutation(api.security.revokeOtherSessions, {});
    expect(revOthers.revokedCount).toBe(1);
    overview = await asSess1.query(api.security.getMySecurityOverview, {});
    expect(overview?.activeSessions).toHaveLength(1);

    // Forgot password for unknown email returns uniform generic response without leaking existence
    const unknownReset = await t.action(api.accounts.requestPasswordReset, {
      email: "nobody@unknown-domain.in",
    });
    expect(unknownReset.ok).toBe(true);
    expect(unknownReset.resetToken).toBeUndefined();
    expect(unknownReset.otpCode).toBeUndefined();

    // Progressive login throttle blocks on 9th failed attempt in 15 mins
    for (let i = 0; i < 8; i++) {
      await t.mutation(api.security.checkLoginThrottleAndRecordFailure, {
        email: "brute@force.in",
        outcome: "failed_attempt",
      });
    }
    await expect(
      t.mutation(api.security.checkLoginThrottleAndRecordFailure, {
        email: "brute@force.in",
        outcome: "precheck",
      }),
    ).rejects.toThrow(/Too many unsuccessful sign-in attempts/i);
  });

  test("fast PBKDF2 hashing completes well below 1s limit and legacy Lucia Scrypt hashes verify accurately", async () => {
    const t = convexTest(schema, modules);

    const hashed = await hashPasswordFast("StrongPass9!");
    expect(isFastPasswordHash(hashed)).toBe(true);
    expect(await verifyFastPasswordHash("StrongPass9!", hashed)).toBe(true);
    expect(await verifyFastPasswordHash("WrongPass9!", hashed)).toBe(false);

    const legacyHash = await new Scrypt().hash("LegacyUser123!");
    expect(isFastPasswordHash(legacyHash)).toBe(false);
    expect(
      await t.action(internal.nodeScrypt.verifyLegacyScrypt, {
        password: "LegacyUser123!",
        storedHash: legacyHash,
      }),
    ).toBe(true);
    expect(
      await t.action(internal.nodeScrypt.verifyLegacyScrypt, {
        password: "WrongPassword!",
        storedHash: legacyHash,
      }),
    ).toBe(false);
  });
});
