import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  audit,
  currentUserId,
  getUserProfile,
  primaryFirm,
  requireAdvocate,
} from "./model/access";

/** Called after sign-up: create the advocate's firm + firm_admin membership (idempotent). */
export const bootstrap = mutation({
  args: { firmName: v.string() },
  handler: async (ctx, { firmName }) => {
    const { userId } = await requireAdvocate(ctx);
    const existing = await ctx.db
      .query("memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (existing) return existing.firmId;

    const firmId = await ctx.db.insert("firms", {
      name: firmName.trim() || "My Legal Chambers",
      ownerUserId: userId,
      plan: "basic",
    });
    await ctx.db.insert("memberships", { userId, firmId, role: "firm_admin" });
    await audit(ctx, "firm.create", `firms/${firmId}`, firmId, { firmName });
    return firmId;
  },
});

/** Current user + their primary firm + role. Drives the advocate workspace shell. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    const profile = await getUserProfile(ctx, userId);
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    const firm = membership ? await ctx.db.get(membership.firmId) : null;
    const lawyerProfile = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return {
      userId,
      email: (user as any)?.email ?? profile?.email ?? null,
      name: (user as any)?.name ?? profile?.displayName ?? null,
      accountType: profile?.accountType ?? null,
      roleCategory: profile?.roleCategory ?? profile?.accountType ?? null,
      onboardingComplete: Boolean(profile?.onboardingComplete),
      firmId: membership?.firmId ?? null,
      firmName: firm?.name ?? null,
      role: membership?.role ?? null,
      lawyerProfile: lawyerProfile ?? null,
    };
  },
});

export const myFirmId = query({
  args: {},
  handler: async (ctx) => primaryFirm(ctx),
});
