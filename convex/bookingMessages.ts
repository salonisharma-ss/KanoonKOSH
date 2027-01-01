// Direct real-time Client <-> Lawyer consultation chat & file sharing scoped to a booking.
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  createNotification,
  currentUserId,
  requireOnboardedUser,
} from "./model/access";

async function loadScopedBooking(ctx: any, bookingId: any, userId: any) {
  const booking = await ctx.db.get(bookingId);
  if (!booking) throw new Error("Booking not found.");
  if (booking.citizenUserId !== userId && booking.lawyerUserId !== userId) {
    throw new Error("Forbidden: You are not a participant in this consultation.");
  }
  return booking;
}

export const generateChatAttachmentUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireOnboardedUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const listMessages = query({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, { bookingId }) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    const booking = await ctx.db.get(bookingId);
    if (!booking || (booking.citizenUserId !== userId && booking.lawyerUserId !== userId)) {
      return [];
    }

    const rows = await ctx.db
      .query("bookingMessages")
      .withIndex("by_booking", (q) => q.eq("bookingId", bookingId))
      .order("asc")
      .collect();

    return Promise.all(
      rows.map(async (m) => ({
        ...m,
        attachmentUrl: m.attachmentStorageId
          ? await ctx.storage.getUrl(m.attachmentStorageId)
          : null,
      })),
    );
  },
});

export const sendMessage = mutation({
  args: {
    bookingId: v.id("bookings"),
    body: v.string(),
    attachmentStorageId: v.optional(v.id("_storage")),
    attachmentName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireOnboardedUser(ctx);
    const booking = await loadScopedBooking(ctx, args.bookingId, userId);

    const text = args.body.trim();
    if (!text && !args.attachmentStorageId) {
      throw new Error("Message cannot be empty.");
    }
    if (text.length > 4000) {
      throw new Error("Message must be 4000 characters or fewer.");
    }

    const user = await ctx.db.get(userId);
    const senderRole: "citizen" | "advocate" =
      booking.lawyerUserId === userId ? "advocate" : "citizen";
    const senderName =
      profile?.displayName ||
      user?.name ||
      (senderRole === "advocate" ? "Advocate" : "Client");

    const id = await ctx.db.insert("bookingMessages", {
      bookingId: args.bookingId,
      senderUserId: userId,
      senderRole,
      senderName,
      body: text || (args.attachmentName ? `Shared attachment: ${args.attachmentName}` : ""),
      attachmentStorageId: args.attachmentStorageId,
      attachmentName: args.attachmentName,
      createdAt: Date.now(),
    });

    const recipientUserId =
      senderRole === "advocate" ? booking.citizenUserId : booking.lawyerUserId;

    await createNotification(ctx, {
      userId: recipientUserId,
      title: `New Message from ${senderName}`,
      message: (text || args.attachmentName || "Sent an attachment").slice(0, 120),
      type: "booking",
      link: senderRole === "advocate" ? "/user-dashboard" : "/dashboard",
    });

    return id;
  },
});
