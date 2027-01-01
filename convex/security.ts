import {
  getAuthSessionId,
  getAuthUserId,
  invalidateSessions,
  modifyAccountCredentials,
} from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { normalizeEmailAddress, validatePasswordStrength } from "./lib/authPolicy";
import { dispatchOtpMessage, generateSixDigitCode, normalizeAndValidatePhone, sha256Hex } from "./lib/otp";
import { verifyPasswordAccountInAction } from "./lib/passwordActionVerify";
import { consumeRateLimitBucket } from "./rateLimits";
import {
  audit,
  clearAllMfaApprovalsForUser,
  createNotification,
  currentUserId,
  getUserProfile,
  isSessionMfaSatisfied,
  markSessionMfaVerified,
} from "./model/access";

const PURPOSE_LABELS: Record<string, string> = {
  email_verify: "Email Verification",
  phone_verify: "Mobile Number Verification",
  mfa_challenge: "Two-Factor Login",
  admin_mfa: "Administrator Security Verification",
};

export const getUserTargetInternal = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const [user, profile] = await Promise.all([
      ctx.db.get(userId),
      getUserProfile(ctx, userId),
    ]);
    return {
      email: (profile?.email || user?.email || "").trim().toLowerCase(),
      phone: (profile?.phone || user?.phone || "").trim(),
      hasProfile: Boolean(profile),
    };
  },
});

export const storeOtpChallenge = internalMutation({
  args: {
    userId: v.id("users"),
    target: v.string(),
    purpose: v.union(
      v.literal("email_verify"),
      v.literal("phone_verify"),
      v.literal("mfa_challenge"),
      v.literal("admin_mfa"),
    ),
    channel: v.union(v.literal("email"), v.literal("sms")),
    codeHash: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const recent = await ctx.db
      .query("otpVerifications")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(15);
    const recentCount = recent.filter(
      (r) => r.purpose === args.purpose && now - r.createdAt < 15 * 60 * 1000,
    ).length;
    if (recentCount >= 5) {
      throw new Error(
        "Too many OTP requests in the last 15 minutes. Please wait before requesting another verification code.",
      );
    }

    // Persistent distributed rate limit across all purposes + per-destination churn protection
    const userBucket = await consumeRateLimitBucket(ctx, {
      key: `otp_send:user:${args.userId}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
      now,
    });
    if (!userBucket.allowed) {
      throw new Error(
        `Too many OTP requests across your account. Please retry in ${userBucket.retryAfterSeconds}s.`,
      );
    }

    const targetHash = await sha256Hex(`${args.channel}:${args.target.toLowerCase()}`);
    const targetBucket = await consumeRateLimitBucket(ctx, {
      key: `otp_send:target:${targetHash}`,
      limit: 8,
      windowMs: 15 * 60 * 1000,
      now,
    });
    if (!targetBucket.allowed) {
      throw new Error(
        "Too many verification requests sent to this email/mobile number. Please try again later.",
      );
    }

    // Expire any earlier unverified OTP challenges for this user & purpose so superseded or locked-out codes stay inert.
    for (const old of recent) {
      if (old.purpose === args.purpose && old.verifiedAt === undefined && old.expiresAt >= now) {
        await ctx.db.patch(old._id, { expiresAt: now - 1 });
      }
    }

    return ctx.db.insert("otpVerifications", {
      userId: args.userId,
      target: args.target,
      purpose: args.purpose,
      channel: args.channel,
      codeHash: args.codeHash,
      expiresAt: args.expiresAt,
      attempts: 0,
      createdAt: now,
    });
  },
});

export const expireOtpChallengeInternal = internalMutation({
  args: { challengeId: v.id("otpVerifications") },
  handler: async (ctx, { challengeId }) => {
    await ctx.db.patch(challengeId, { expiresAt: Date.now() - 1 });
  },
});

export const requestVerificationOtp = action({
  args: {
    purpose: v.union(
      v.literal("email_verify"),
      v.literal("phone_verify"),
      v.literal("mfa_challenge"),
      v.literal("admin_mfa"),
    ),
    channel: v.union(v.literal("email"), v.literal("sms")),
    overrideTarget: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    ok: boolean;
    maskedTarget: string;
    provider: string;
    deliveredExternal: boolean;
    previewCode?: string;
    expiresInMinutes: number;
  }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const info = await ctx.runQuery(internal.security.getUserTargetInternal, { userId });
    const rawTarget = (
      args.overrideTarget?.trim() ||
      (args.channel === "email" ? info.email : info.phone)
    ).trim();

    if (!rawTarget) {
      throw new Error(
        args.channel === "email"
          ? "No email address found on your account."
          : "Add your 10-digit mobile number in Profile before requesting SMS OTP.",
      );
    }

    const validatedTarget =
      args.channel === "sms" ? normalizeAndValidatePhone(rawTarget) : rawTarget.toLowerCase();

    const code = generateSixDigitCode();
    const codeHash = await sha256Hex(code);
    const expiresAt = Date.now() + 10 * 60 * 1000;

    const challengeId = await ctx.runMutation(internal.security.storeOtpChallenge, {
      userId,
      target: validatedTarget.toLowerCase(),
      purpose: args.purpose,
      channel: args.channel,
      codeHash,
      expiresAt,
    });

    let dispatched;
    try {
      dispatched = await dispatchOtpMessage({
        channel: args.channel,
        target: validatedTarget,
        code,
        purposeLabel: PURPOSE_LABELS[args.purpose] || "Account Verification",
      });
    } catch (err) {
      await ctx.runMutation(internal.security.expireOtpChallengeInternal, { challengeId });
      throw err;
    }

    const maskedTarget =
      args.channel === "email"
        ? validatedTarget.replace(/(^.).*(@.*$)/, "$1***$2")
        : validatedTarget.replace(/.(?=.{4})/g, "*");

    return {
      ok: true,
      maskedTarget,
      provider: dispatched.provider,
      deliveredExternal: dispatched.deliveredExternal,
      previewCode: dispatched.previewCode,
      expiresInMinutes: 10,
    };
  },
});

export const attemptVerifyOtpChallenge = internalMutation({
  args: {
    userId: v.id("users"),
    purpose: v.union(
      v.literal("email_verify"),
      v.literal("phone_verify"),
      v.literal("mfa_challenge"),
      v.literal("admin_mfa"),
    ),
    codeHash: v.string(),
    phoneToSave: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<
    | { ok: true; purpose: "email_verify" | "phone_verify" | "mfa_challenge" | "admin_mfa" }
    | { ok: false; error: string }
  > => {
    const now = Date.now();
    const candidates = await ctx.db
      .query("otpVerifications")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(10);

    const latest = candidates.find(
      (c) => c.purpose === args.purpose && c.verifiedAt === undefined && c.expiresAt >= now,
    );
    if (!latest) {
      return {
        ok: false,
        error: "Verification code expired or not requested. Please request a new code.",
      };
    }
    if (latest.attempts >= 5) {
      return {
        ok: false,
        error: "Too many invalid OTP attempts. Please request a fresh code.",
      };
    }

    if (latest.codeHash !== args.codeHash) {
      const nextAttempts = latest.attempts + 1;
      await ctx.db.patch(latest._id, { attempts: nextAttempts });
      const failBucket = await consumeRateLimitBucket(ctx, {
        key: `otp_verify_fail:user:${args.userId}`,
        limit: 12,
        windowMs: 15 * 60 * 1000,
        blockDurationMs: 15 * 60 * 1000,
        now,
      });
      await ctx.db.insert("loginEvents", {
        userId: args.userId,
        email: latest.channel === "email" ? latest.target : undefined,
        eventType:
          args.purpose === "mfa_challenge" || args.purpose === "admin_mfa"
            ? "mfa_verified"
            : args.purpose === "email_verify"
              ? "email_verified"
              : "phone_verified",
        status: "failed",
        detail: `Invalid 6-digit OTP attempt (${args.purpose}, attempt ${nextAttempts}/5)`,
        createdAt: now,
      });
      return {
        ok: false,
        error:
          !failBucket.allowed
            ? `Too many invalid OTP verification attempts across sessions. Wait ${failBucket.retryAfterSeconds}s before trying again.`
            : nextAttempts >= 5
              ? "Too many invalid OTP attempts. Please request a fresh code."
              : "Incorrect 6-digit code. Please double-check and try again.",
      };
    }

    await ctx.db.patch(latest._id, { verifiedAt: now });
    const profile = await getUserProfile(ctx, args.userId);

    if (args.purpose === "mfa_challenge" || args.purpose === "admin_mfa") {
      await markSessionMfaVerified(ctx, args.userId);
    }

    if (profile) {
      if (args.purpose === "email_verify") {
        await ctx.db.patch(profile._id, { emailVerified: true, emailVerifiedAt: now });
      } else if (args.purpose === "phone_verify") {
        await ctx.db.patch(profile._id, {
          mobileVerified: true,
          mobileVerifiedAt: now,
          ...(args.phoneToSave?.trim() ? { phone: args.phoneToSave.trim() } : {}),
        });
        if (args.phoneToSave?.trim()) {
          await ctx.db.patch(args.userId, { phone: args.phoneToSave.trim() });
        }
      }
    }

    const eventType =
      args.purpose === "email_verify"
        ? "email_verified"
        : args.purpose === "phone_verify"
          ? "phone_verified"
          : "mfa_verified";

    await ctx.db.insert("loginEvents", {
      userId: args.userId,
      email: profile?.email,
      eventType,
      status: "success",
      detail: `${PURPOSE_LABELS[args.purpose] || "OTP"} verified via ${latest.channel.toUpperCase()}`,
      createdAt: now,
    });

    await createNotification(ctx, {
      userId: args.userId,
      title: `${PURPOSE_LABELS[args.purpose] || "Verification"} Completed`,
      message: `Your ${latest.channel.toUpperCase()} OTP verification was confirmed on ${new Date(now).toLocaleString("en-IN")}.`,
      type: "system",
    });

    return { ok: true, purpose: args.purpose };
  },
});

export const verifyOtpChallenge = action({
  args: {
    purpose: v.union(
      v.literal("email_verify"),
      v.literal("phone_verify"),
      v.literal("mfa_challenge"),
      v.literal("admin_mfa"),
    ),
    code: v.string(),
    phoneToSave: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ ok: true; purpose: "email_verify" | "phone_verify" | "mfa_challenge" | "admin_mfa" }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const cleanCode = args.code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error("Please enter the valid 6-digit verification code.");
    }

    const codeHash = await sha256Hex(cleanCode);
    const result = await ctx.runMutation(internal.security.attemptVerifyOtpChallenge, {
      userId,
      purpose: args.purpose,
      codeHash,
      phoneToSave: args.phoneToSave,
    });
    if (!result.ok) {
      throw new Error(result.error);
    }
    return { ok: true, purpose: result.purpose };
  },
});

export const toggleMfa = mutation({
  args: {
    enabled: v.boolean(),
    channel: v.union(v.literal("email"), v.literal("phone")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const profile = await getUserProfile(ctx, userId);
    if (!profile) throw new Error("Profile not found.");

    if (args.enabled) {
      if (args.channel === "email" && !profile.emailVerified) {
        throw new Error("Please verify your email via OTP before enabling Email 2FA.");
      }
      if (args.channel === "phone" && !profile.mobileVerified) {
        throw new Error("Please verify your mobile number via OTP before enabling SMS 2FA.");
      }
    }

    const now = Date.now();
    await ctx.db.patch(profile._id, {
      mfaEnabled: args.enabled,
      mfaChannel: args.channel,
    });
    if (args.enabled) {
      await markSessionMfaVerified(ctx, userId);
    } else {
      await clearAllMfaApprovalsForUser(ctx, userId);
    }

    await ctx.db.insert("loginEvents", {
      userId,
      email: profile.email,
      eventType: args.enabled ? "mfa_enabled" : "mfa_disabled",
      status: "success",
      detail: args.enabled
        ? `Multi-factor authentication enabled (${args.channel.toUpperCase()})`
        : "Multi-factor authentication turned off",
      createdAt: now,
    });
    await audit(ctx, args.enabled ? "security.mfa_enabled" : "security.mfa_disabled", `userProfiles/${profile._id}`);
    return { ok: true, mfaEnabled: args.enabled, mfaChannel: args.channel };
  },
});

export const recordSignInActivity = mutation({
  args: { summary: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const [profile, authUser] = await Promise.all([
      getUserProfile(ctx, userId),
      ctx.db.get(userId),
    ]);
    const now = Date.now();
    if (profile) {
      await ctx.db.patch(profile._id, { lastLoginAt: now });
    }
    const verifiedEmail = normalizeEmailAddress(profile?.email || authUser?.email || "");
    if (verifiedEmail) {
      const emailHash = await sha256Hex(verifiedEmail);
      const bucket = await ctx.db
        .query("rateLimits")
        .withIndex("by_key", (q) => q.eq("key", `login_attempt:${emailHash}`))
        .unique();
      if (bucket && (bucket.count > 0 || bucket.blockedUntil)) {
        await ctx.db.patch(bucket._id, { count: 0, blockedUntil: undefined, updatedAt: now });
      }
    }
    await ctx.db.insert("loginEvents", {
      userId,
      email: profile?.email || authUser?.email,
      eventType: "sign_in",
      status: "success",
      detail: args.summary?.trim() || "Authenticated web workspace session",
      createdAt: now,
    });
    return { ok: true };
  },
});

export const logSignOutAllEvent = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    await clearAllMfaApprovalsForUser(ctx, userId);
    const profile = await getUserProfile(ctx, userId);
    await ctx.db.insert("loginEvents", {
      userId,
      email: profile?.email,
      eventType: "sign_out_all",
      status: "success",
      detail: "Signed out of all active browser & mobile sessions",
      createdAt: Date.now(),
    });
  },
});

export const revokeAllSessions = action({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    await invalidateSessions(ctx, { userId });
    await ctx.runMutation(internal.security.logSignOutAllEvent, { userId });
    return { ok: true };
  },
});

export const revokeOtherSessions = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const currentSessionId = await getAuthSessionId(ctx);
    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", userId))
      .collect();

    const now = Date.now();
    let revokedCount = 0;
    for (const sess of sessions) {
      if (currentSessionId && sess._id === currentSessionId) continue;
      const tokens = await ctx.db
        .query("authRefreshTokens")
        .withIndex("sessionId", (q) => q.eq("sessionId", sess._id))
        .collect();
      for (const tok of tokens) {
        await ctx.db.delete(tok._id);
      }
      await ctx.db.delete(sess._id);
      if (sess.expirationTime > now) {
        revokedCount++;
      }
    }

    const mfaRows = await ctx.db
      .query("mfaSessionApprovals")
      .withIndex("by_user_session", (q) => q.eq("userId", userId))
      .collect();
    for (const m of mfaRows) {
      if (currentSessionId && m.sessionKey === String(currentSessionId)) continue;
      await ctx.db.delete(m._id);
    }

    const profile = await getUserProfile(ctx, userId);
    await ctx.db.insert("loginEvents", {
      userId,
      email: profile?.email,
      eventType: "sign_out_others",
      status: "success",
      detail: `Signed out of ${revokedCount} other browser/device session(s)`,
      createdAt: Date.now(),
    });
    await audit(ctx, "security.revoke_other_sessions", `users/${userId}`, undefined, {
      revokedCount,
    });
    return { ok: true, revokedCount };
  },
});

export const revokeSessionById = mutation({
  args: { sessionId: v.id("authSessions") },
  handler: async (ctx, { sessionId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const currentSessionId = await getAuthSessionId(ctx);
    const sess = await ctx.db.get(sessionId);
    if (!sess || sess.userId !== userId) {
      throw new Error("Session not found.");
    }
    const tokens = await ctx.db
      .query("authRefreshTokens")
      .withIndex("sessionId", (q) => q.eq("sessionId", sess._id))
      .collect();
    for (const tok of tokens) {
      await ctx.db.delete(tok._id);
    }
    await ctx.db.delete(sess._id);

    const mfaRows = await ctx.db
      .query("mfaSessionApprovals")
      .withIndex("by_user_session", (q) =>
        q.eq("userId", userId).eq("sessionKey", String(sessionId)),
      )
      .collect();
    for (const m of mfaRows) {
      await ctx.db.delete(m._id);
    }

    await audit(ctx, "security.revoke_session", `authSessions/${sessionId}`);
    return { ok: true, wasCurrentSession: currentSessionId === sessionId };
  },
});

export const recordOAuthSecurityEventInternal = internalMutation({
  args: {
    provider: v.string(),
    eventType: v.string(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("oauthSecurityEvents", {
      provider: args.provider,
      eventType: args.eventType,
      reason: args.reason,
      createdAt: Date.now(),
    });
  },
});

export const getRecentOAuthFailureReasonInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    const recent = await ctx.db
      .query("oauthSecurityEvents")
      .withIndex("by_created")
      .order("desc")
      .first();
    if (!recent || Date.now() - recent.createdAt > 15_000) return null;
    return recent.reason;
  },
});

export const checkLoginThrottleAndRecordFailure = mutation({
  args: {
    email: v.string(),
    outcome: v.union(v.literal("precheck"), v.literal("failed_attempt"), v.literal("succeeded")),
  },
  handler: async (ctx, args) => {
    const email = normalizeEmailAddress(args.email);
    if (!email) return { allowed: true };
    const now = Date.now();
    const emailHash = await sha256Hex(email);
    const key = `login_attempt:${emailHash}`;

    if (args.outcome === "precheck") {
      const bucket = await ctx.db
        .query("rateLimits")
        .withIndex("by_key", (q) => q.eq("key", key))
        .unique();
      if (
        (bucket?.blockedUntil && bucket.blockedUntil > now) ||
        (bucket && now - bucket.windowStart < 15 * 60 * 1000 && bucket.count >= 8)
      ) {
        const waitSec = bucket.blockedUntil
          ? Math.max(1, Math.ceil((bucket.blockedUntil - now) / 1000))
          : 900;
        throw new Error(
          `Too many unsuccessful sign-in attempts. Please wait ${waitSec}s or reset your password.`,
        );
      }
      return { allowed: true };
    }

    if (args.outcome === "failed_attempt") {
      const res = await consumeRateLimitBucket(ctx, {
        key,
        limit: 8,
        windowMs: 15 * 60 * 1000,
        blockDurationMs: 15 * 60 * 1000,
        now,
      });
      if (!res.allowed) {
        throw new Error(
          `Too many unsuccessful sign-in attempts. Please wait ${res.retryAfterSeconds}s before trying again.`,
        );
      }
      return { allowed: true, remaining: res.remaining };
    }

    // Clear throttle bucket on valid sign-in only for the matching authenticated user
    const authUserId = await getAuthUserId(ctx);
    if (!authUserId) {
      throw new Error("Authentication required to reset login throttle.");
    }
    const authUser = await ctx.db.get(authUserId);
    const authEmail = normalizeEmailAddress(authUser?.email || "");
    if (!authEmail || authEmail !== email) {
      throw new Error("Forbidden: Authenticated user email mismatch.");
    }
    const existing = await ctx.db
      .query("rateLimits")
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { count: 0, blockedUntil: undefined, updatedAt: now });
    }
    return { allowed: true };
  },
});

export const createPendingGoogleLinkInternal = internalMutation({
  args: { userId: v.id("users"), email: v.string() },
  handler: async (ctx, { userId, email }) => {
    const now = Date.now();
    const cleanEmail = normalizeEmailAddress(email);
    const existing = await ctx.db
      .query("pendingProviderLinks")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const row of existing) {
      if (row.consumedAt === undefined && row.expiresAt > now) {
        await ctx.db.patch(row._id, { expiresAt: now - 1 });
      }
    }
    const expiresAt = now + 10 * 60 * 1000;
    const id = await ctx.db.insert("pendingProviderLinks", {
      userId,
      provider: "google",
      targetEmail: cleanEmail,
      expiresAt,
      createdAt: now,
    });
    return { linkId: id, expiresAt };
  },
});

export const getUserPasswordLinkContextInternal = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const [user, profile, passwordAcc, googleAcc] = await Promise.all([
      ctx.db.get(userId),
      getUserProfile(ctx, userId),
      ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "password"))
        .first(),
      ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "google"))
        .first(),
    ]);
    const email = normalizeEmailAddress(profile?.email || user?.email || passwordAcc?.providerAccountId);
    return {
      email,
      hasPassword: Boolean(passwordAcc),
      googleConnected: Boolean(googleAcc),
      emailVerified: Boolean(profile?.emailVerified || user?.emailVerificationTime),
      mfaEnabled: Boolean(profile?.mfaEnabled),
      mfaSatisfied: await isSessionMfaSatisfied(ctx, userId, profile),
    };
  },
});

export const prepareGoogleAccountLink = action({
  args: {
    currentPassword: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ ok: boolean; expiresAt: number; targetEmail: string }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const info = await ctx.runQuery(internal.security.getUserPasswordLinkContextInternal, {
      userId,
    });
    if (!info.email) {
      throw new Error("A registered email address is required before linking Google sign-in.");
    }
    if (info.googleConnected) {
      throw new Error("A Google account is already linked to your KanoonKOSH account.");
    }

    // Verify account ownership when password exists before linking Google
    if (info.hasPassword && args.currentPassword) {
      try {
        const retrieved = await verifyPasswordAccountInAction(
          ctx as any,
          info.email,
          args.currentPassword,
        );
        if (!retrieved || retrieved.user._id !== userId) {
          throw new Error("Incorrect password.");
        }
      } catch {
        throw new Error("Incorrect current password. Google account linking was not authorized.");
      }
    }

    const res = await ctx.runMutation(internal.security.createPendingGoogleLinkInternal, {
      userId,
      email: info.email,
    });
    return { ok: true, expiresAt: res.expiresAt, targetEmail: info.email };
  },
});

export const unlinkGoogleProvider = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const [passwordAcc, googleAccs, profile] = await Promise.all([
      ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "password"))
        .first(),
      ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "google"))
        .collect(),
      getUserProfile(ctx, userId),
    ]);

    if (googleAccs.length === 0) {
      throw new Error("Google sign-in is not currently linked to this account.");
    }
    if (!passwordAcc) {
      throw new Error(
        "Cannot unlink Google because you do not have a password configured. Use Forgot Password or contact support to add a password first.",
      );
    }

    for (const acc of googleAccs) {
      await ctx.db.delete(acc._id);
    }

    const now = Date.now();
    await ctx.db.insert("loginEvents", {
      userId,
      email: profile?.email,
      eventType: "oauth_unlinked",
      status: "success",
      detail: "Google sign-in provider unlinked; password authentication remains active",
      createdAt: now,
    });
    await createNotification(ctx, {
      userId,
      title: "Google Sign-In Unlinked",
      message: "Google sign-in was removed from your KanoonKOSH account.",
      type: "system",
    });
    await audit(ctx, "auth.provider_unlinked", `users/${userId}`, undefined, { provider: "google" });
    return { ok: true };
  },
});

export const logPasswordChangedInternal = internalMutation({
  args: { userId: v.id("users"), email: v.string() },
  handler: async (ctx, { userId, email }) => {
    await clearAllMfaApprovalsForUser(ctx, userId);
    const now = Date.now();
    await ctx.db.insert("loginEvents", {
      userId,
      email,
      eventType: "password_changed",
      status: "success",
      detail: "Password updated cleanly from Security settings and prior sessions invalidated",
      createdAt: now,
    });
    await createNotification(ctx, {
      userId,
      title: "Account Password Changed",
      message: "Your KanoonKOSH account password was updated and all prior sessions were signed out.",
      type: "system",
    });
    await audit(ctx, "security.password_changed", `users/${userId}`);
  },
});

export const changeMyPassword = action({
  args: {
    currentPassword: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, args): Promise<{ ok: boolean }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const info = await ctx.runQuery(internal.security.getUserPasswordLinkContextInternal, {
      userId,
    });
    if (!info.hasPassword || !info.email) {
      throw new Error(
        "Your account signs in with Google and does not have a local password yet. Use Forgot Password from the login screen to set an initial password.",
      );
    }

    const strength = validatePasswordStrength(args.newPassword);
    if (!strength.valid) {
      throw new Error(strength.message || "Please choose a stronger password.");
    }
    if (args.currentPassword === args.newPassword) {
      throw new Error("New password must be different from your current password.");
    }

    try {
      const verified = await verifyPasswordAccountInAction(
        ctx as any,
        info.email,
        args.currentPassword,
      );
      if (!verified || verified.user._id !== userId) {
        throw new Error("Current password is incorrect.");
      }
    } catch {
      throw new Error("Current password is incorrect.");
    }

    await modifyAccountCredentials(ctx, {
      provider: "password",
      account: { id: info.email, secret: args.newPassword },
    });
    await invalidateSessions(ctx, { userId });
    await ctx.runMutation(internal.security.logPasswordChangedInternal, {
      userId,
      email: info.email,
    });
    return { ok: true };
  },
});

export const getMySecurityOverview = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;
    const now = Date.now();
    const [
      user,
      profile,
      events,
      sessions,
      passwordAcc,
      googleAcc,
      pendingLinks,
      currentSessionId,
    ] = await Promise.all([
      ctx.db.get(userId),
      getUserProfile(ctx, userId),
      ctx.db
        .query("loginEvents")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .take(15),
      ctx.db
        .query("authSessions")
        .withIndex("userId", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "password"))
        .first(),
      ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "google"))
        .first(),
      ctx.db
        .query("pendingProviderLinks")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      getAuthSessionId(ctx),
    ]);

    const cleanEmail = (profile?.email || user?.email || "").trim().toLowerCase();
    const pendingInvites = cleanEmail
      ? await ctx.db
          .query("firmInvitations")
          .withIndex("by_email", (q) => q.eq("email", cleanEmail))
          .order("desc")
          .take(10)
      : [];

    const activeInvites = await Promise.all(
      pendingInvites
        .filter((inv) => inv.status === "pending" && inv.expiresAt > now)
        .map(async (inv) => {
          const firm = await ctx.db.get(inv.firmId);
          return {
            _id: inv._id,
            firmId: inv.firmId,
            firmName: firm?.name || "Law Firm Chambers",
            role: inv.role,
            specialty: inv.specialty,
            invitedByName: inv.invitedByName,
            createdAt: inv.createdAt,
            expiresAt: inv.expiresAt,
          };
        }),
    );

    const activeSessions = sessions
      .filter((s) => s.expirationTime > now)
      .sort((a, b) => b._creationTime - a._creationTime)
      .map((s) => ({
        _id: s._id,
        createdAt: s._creationTime,
        expiresAt: s.expirationTime,
        isCurrent: Boolean(currentSessionId && s._id === currentSessionId),
      }));

    const activeLink = pendingLinks.find((l) => l.consumedAt === undefined && l.expiresAt > now);

    return {
      email: cleanEmail,
      phone: profile?.phone || user?.phone || "",
      emailVerified: Boolean(profile?.emailVerified || user?.emailVerificationTime),
      emailVerifiedAt: profile?.emailVerifiedAt ?? user?.emailVerificationTime,
      mobileVerified: Boolean(profile?.mobileVerified),
      mobileVerifiedAt: profile?.mobileVerifiedAt,
      mfaEnabled: Boolean(profile?.mfaEnabled),
      mfaChannel: profile?.mfaChannel ?? "email",
      mfaSatisfiedForSession: await isSessionMfaSatisfied(ctx, userId, profile),
      lastLoginAt: profile?.lastLoginAt,
      events,
      pendingFirmInvites: activeInvites,
      activeSessions,
      connectedProviders: {
        hasPassword: Boolean(passwordAcc),
        googleConnected: Boolean(googleAcc),
        googleEmail: googleAcc?.emailVerified || (googleAcc ? cleanEmail : undefined),
        pendingGoogleLinkExpiresAt: activeLink?.expiresAt ?? null,
      },
    };
  },
});
