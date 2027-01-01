import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { sha256Hex } from "./lib/otp";
import { consumeRateLimitBucket } from "./rateLimits";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

export const submitMessage = mutation({
  args: {
    name: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    userType: v.union(v.literal("citizen"), v.literal("lawyer"), v.literal("organization")),
    subject: v.string(),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const name = args.name.trim();
    const email = args.email.trim().toLowerCase();
    const phone = args.phone?.trim() || undefined;
    const subject = args.subject.trim();
    const message = args.message.trim();

    if (!name || name.length < 2 || name.length > 120) {
      throw new Error("Please enter a valid name (2-120 characters).");
    }
    if (!email || email.length > 160 || !EMAIL_REGEX.test(email)) {
      throw new Error("Please enter a valid email address.");
    }
    if (phone && !PHONE_REGEX.test(phone)) {
      throw new Error("Please enter a valid contact phone number.");
    }
    if (!subject || subject.length < 3 || subject.length > 200) {
      throw new Error("Please enter a clear subject (3-200 characters).");
    }
    if (!message || message.length < 10 || message.length > 4000) {
      throw new Error("Please enter a message between 10 and 4000 characters.");
    }

    const now = Date.now();
    const emailHash = await sha256Hex(email);
    const rate = await consumeRateLimitBucket(ctx, {
      key: `contact_email:${emailHash}`,
      limit: 3,
      windowMs: 15 * 60_000,
      blockDurationMs: 15 * 60_000,
      now,
    });
    if (!rate.allowed) {
      throw new Error(
        `Too many contact submissions from this email. Please retry after ${rate.retryAfterSeconds}s.`,
      );
    }

    const recentMessages = await ctx.db
      .query("contactMessages")
      .order("desc")
      .take(40);
    const tenMinutesAgo = now - 10 * 60_000;
    const duplicate = recentMessages.find(
      (m) =>
        m.createdAt >= tenMinutesAgo &&
        m.email === email &&
        m.subject.toLowerCase() === subject.toLowerCase() &&
        m.message === message,
    );
    if (duplicate) {
      throw new Error("This message was already received recently. Our team will respond shortly.");
    }

    const id = await ctx.db.insert("contactMessages", {
      name,
      email,
      phone,
      userType: args.userType,
      subject,
      message,
      createdAt: now,
    });
    return { id, ok: true };
  },
});
