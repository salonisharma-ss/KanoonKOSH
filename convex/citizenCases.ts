import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { createNotification, currentUserId, requireCitizen } from "./model/access";

export const createCase = mutation({
  args: {
    title: v.string(),
    category: v.string(),
    description: v.string(),
    nextHearingDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireCitizen(ctx);
    const now = Date.now();
    const id = await ctx.db.insert("citizenCases", {
      citizenUserId: userId,
      title: args.title.trim(),
      category: args.category.trim(),
      description: args.description.trim(),
      status: "open",
      nextHearingDate: args.nextHearingDate?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
    await createNotification(ctx, {
      userId,
      title: "Legal Matter Created",
      message: `"${args.title.trim()}" has been added to My Cases.`,
      type: "case",
      link: "/user-dashboard",
    });
    return id;
  },
});

export const listMyCases = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("citizenCases")
      .withIndex("by_citizen", (q) => q.eq("citizenUserId", userId))
      .order("desc")
      .collect();
  },
});

export const updateCaseStatus = mutation({
  args: {
    caseId: v.id("citizenCases"),
    status: v.union(
      v.literal("open"),
      v.literal("in_review"),
      v.literal("counsel_assigned"),
      v.literal("closed"),
    ),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) {
      throw new Error("Case not found or unauthorized.");
    }
    await ctx.db.patch(args.caseId, {
      status: args.status,
      updatedAt: Date.now(),
    });
    return { ok: true };
  },
});

export const updateCaseHearingDate = mutation({
  args: {
    caseId: v.id("citizenCases"),
    nextHearingDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) {
      throw new Error("Case not found or unauthorized.");
    }
    await ctx.db.patch(args.caseId, {
      nextHearingDate: args.nextHearingDate?.trim() || undefined,
      updatedAt: Date.now(),
    });
    return { ok: true };
  },
});

export const deleteCase = mutation({
  args: { caseId: v.id("citizenCases") },
  handler: async (ctx, { caseId }) => {
    const { userId } = await requireCitizen(ctx);
    const item = await ctx.db.get(caseId);
    if (!item || item.citizenUserId !== userId) {
      throw new Error("Case not found or unauthorized.");
    }
    await ctx.db.delete(caseId);
    return { ok: true };
  },
});
