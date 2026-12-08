import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { currentUserId, requireUser } from "./model/access";

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("notifications")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(40);
  },
});

export const markRead = mutation({
  args: { notificationId: v.id("notifications") },
  handler: async (ctx, { notificationId }) => {
    const userId = await requireUser(ctx);
    const n = await ctx.db.get(notificationId);
    if (!n || n.userId !== userId) throw new Error("Notification not found.");
    await ctx.db.patch(notificationId, { read: true });
    return { ok: true };
  },
});

export const markAllRead = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const unread = await ctx.db
      .query("notifications")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const item of unread) {
      if (!item.read) {
        await ctx.db.patch(item._id, { read: true });
      }
    }
    return { ok: true };
  },
});
