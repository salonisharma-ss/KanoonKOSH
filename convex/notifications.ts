import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { createNotification, currentUserId, requireUser } from "./model/access";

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

/**
 * Scheduled daily sweep that delivers deduplicated in-app hearing reminders
 * for Citizen & Advocate hearings occurring within the next 48 hours.
 */
export const syncUpcomingHearingReminders = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const horizonMs = now + 48 * 60 * 60 * 1000;
    let remindersCreated = 0;

    const citizenHearings = await ctx.db.query("citizenCaseHearings").collect();
    for (const h of citizenHearings) {
      if (h.status !== "upcoming" || !h.reminderEnabled || h.reminderNotifiedAt) continue;
      const parsedTs = Date.parse(h.hearingDate);
      if (!Number.isFinite(parsedTs)) continue;
      if (parsedTs >= now - 12 * 60 * 60 * 1000 && parsedTs <= horizonMs) {
        await createNotification(ctx, {
          userId: h.citizenUserId,
          title: `Upcoming Hearing Reminder · ${h.hearingDate}`,
          message: `Court: ${h.courtName} · Purpose: ${h.purpose}. Keep your documents and questions ready.`,
          type: "case",
          link: "/user-dashboard?tab=hearings",
        });
        await ctx.db.patch(h._id, { reminderNotifiedAt: now });
        remindersCreated++;
      }
    }

    const matterHearings = await ctx.db.query("matterHearings").collect();
    for (const mh of matterHearings) {
      if (mh.status !== "upcoming" || mh.reminderNotifiedAt) continue;
      const parsedTs = Date.parse(mh.hearingDate);
      if (!Number.isFinite(parsedTs)) continue;
      if (parsedTs >= now - 12 * 60 * 60 * 1000 && parsedTs <= horizonMs) {
        await createNotification(ctx, {
          userId: mh.createdBy,
          title: `Chamber Hearing Alert · ${mh.hearingDate}`,
          message: `Court: ${mh.courtName}${mh.caseNumber ? ` (${mh.caseNumber})` : ""} · ${mh.purpose}`,
          type: "case",
          link: `/dashboard/matter/${mh.matterId}`,
        });
        await ctx.db.patch(mh._id, { reminderNotifiedAt: now });
        remindersCreated++;
      }
    }

    return { ok: true, remindersCreated };
  },
});
