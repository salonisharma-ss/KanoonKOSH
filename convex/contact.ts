import { v } from "convex/values";
import { mutation } from "./_generated/server";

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
    if (!args.name.trim() || !args.email.trim() || !args.subject.trim() || !args.message.trim()) {
      throw new Error("Please fill in all required contact fields.");
    }
    const id = await ctx.db.insert("contactMessages", {
      name: args.name.trim(),
      email: args.email.trim().toLowerCase(),
      phone: args.phone?.trim() || undefined,
      userType: args.userType,
      subject: args.subject.trim(),
      message: args.message.trim(),
      createdAt: Date.now(),
    });
    return { id, ok: true };
  },
});
