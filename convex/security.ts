import { getAuthUserId, invalidateSessions } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { dispatchOtpMessage, generateSixDigitCode, normalizeAndValidatePhone, sha256Hex } from "./lib/otp";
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
    const profile = await getUserProfile(ctx, userId);
    const now = Date.now();
    if (profile) {
      await ctx.db.patch(profile._id, { lastLoginAt: now });
    }
    await ctx.db.insert("loginEvents", {
      userId,
      email: profile?.email,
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

export const getMySecurityOverview = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;
    const [user, profile, events] = await Promise.all([
      ctx.db.get(userId),
      getUserProfile(ctx, userId),
      ctx.db
        .query("loginEvents")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .take(15),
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
        .filter((inv) => inv.status === "pending" && inv.expiresAt > Date.now())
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

    return {
      email: cleanEmail,
      phone: profile?.phone || user?.phone || "",
      emailVerified: Boolean(profile?.emailVerified),
      emailVerifiedAt: profile?.emailVerifiedAt,
      mobileVerified: Boolean(profile?.mobileVerified),
      mobileVerifiedAt: profile?.mobileVerifiedAt,
      mfaEnabled: Boolean(profile?.mfaEnabled),
      mfaChannel: profile?.mfaChannel ?? "email",
      mfaSatisfiedForSession: await isSessionMfaSatisfied(ctx, userId, profile),
      lastLoginAt: profile?.lastLoginAt,
      events,
      pendingFirmInvites: activeInvites,
    };
  },
});
