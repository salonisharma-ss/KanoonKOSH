import { getAuthUserId, invalidateSessions } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { dispatchOtpMessage, generateSixDigitCode, sha256Hex } from "./lib/otp";
import { audit, createNotification, currentUserId, getUserProfile, requireUser } from "./model/access";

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
    return ctx.db.insert("otpVerifications", {
      userId: args.userId,
      target: args.target,
      purpose: args.purpose,
      channel: args.channel,
      codeHash: args.codeHash,
      expiresAt: args.expiresAt,
      attempts: 0,
      createdAt: Date.now(),
    });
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

    const code = generateSixDigitCode();
    const codeHash = await sha256Hex(code);
    const expiresAt = Date.now() + 10 * 60 * 1000;

    await ctx.runMutation(internal.security.storeOtpChallenge, {
      userId,
      target: rawTarget.toLowerCase(),
      purpose: args.purpose,
      channel: args.channel,
      codeHash,
      expiresAt,
    });

    const dispatched = await dispatchOtpMessage({
      channel: args.channel,
      target: rawTarget,
      code,
      purposeLabel: PURPOSE_LABELS[args.purpose] || "Account Verification",
    });

    const maskedTarget =
      args.channel === "email"
        ? rawTarget.replace(/(^.).*(@.*$)/, "$1***$2")
        : rawTarget.replace(/.(?=.{4})/g, "*");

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

export const verifyOtpChallenge = mutation({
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
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const cleanCode = args.code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error("Please enter the valid 6-digit verification code.");
    }

    const now = Date.now();
    const candidates = await ctx.db
      .query("otpVerifications")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(10);

    const latest = candidates.find(
      (c) => c.purpose === args.purpose && c.verifiedAt === undefined && c.expiresAt >= now,
    );
    if (!latest) {
      throw new Error("Verification code expired or not requested. Please request a new code.");
    }
    if (latest.attempts >= 5) {
      throw new Error("Too many invalid OTP attempts. Please request a fresh code.");
    }

    const expectedHash = await sha256Hex(cleanCode);
    if (latest.codeHash !== expectedHash) {
      await ctx.db.patch(latest._id, { attempts: latest.attempts + 1 });
      await ctx.db.insert("loginEvents", {
        userId,
        email: latest.channel === "email" ? latest.target : undefined,
        eventType: args.purpose === "mfa_challenge" ? "mfa_verified" : args.purpose === "email_verify" ? "email_verified" : "phone_verified",
        status: "failed",
        detail: `Invalid 6-digit OTP attempt (${args.purpose})`,
        createdAt: now,
      });
      throw new Error("Incorrect 6-digit code. Please double-check and try again.");
    }

    await ctx.db.patch(latest._id, { verifiedAt: now });
    const profile = await getUserProfile(ctx, userId);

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
          await ctx.db.patch(userId, { phone: args.phoneToSave.trim() });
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
      userId,
      email: profile?.email,
      eventType,
      status: "success",
      detail: `${PURPOSE_LABELS[args.purpose] || "OTP"} verified via ${latest.channel.toUpperCase()}`,
      createdAt: now,
    });

    await createNotification(ctx, {
      userId,
      title: `${PURPOSE_LABELS[args.purpose] || "Verification"} Completed`,
      message: `Your ${latest.channel.toUpperCase()} OTP verification was confirmed on ${new Date(now).toLocaleString("en-IN")}.`,
      type: "system",
    });

    return { ok: true, purpose: args.purpose };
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
      lastLoginAt: profile?.lastLoginAt,
      events,
      pendingFirmInvites: activeInvites,
    };
  },
});
