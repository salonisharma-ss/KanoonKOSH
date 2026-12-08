import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { audit, createNotification, currentUserId } from "./model/access";

async function assertAdminAccess(ctx: any, adminKey?: string) {
  const userId = await currentUserId(ctx);
  const configuredEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (userId && configuredEmails.length > 0) {
    const user = await ctx.db.get(userId);
    const email = (user?.email || "").toLowerCase();
    if (email && configuredEmails.includes(email)) {
      return { via: "email" as const, actorId: userId };
    }
  }

  const configuredKey = process.env.ADMIN_ACCESS_KEY;
  if (!configuredKey) {
    throw new Error(
      "ADMIN_ACCESS_KEY is not configured in Convex environment variables. Run `npx convex env set ADMIN_ACCESS_KEY <secret>`.",
    );
  }
  if (!adminKey || adminKey !== configuredKey) {
    throw new Error("Invalid Admin Verification Key.");
  }
  return { via: "key" as const, actorId: userId ?? undefined };
}

export const getAdminOverview = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    const [lawyers, profiles, bookings, contactMessages, audits] = await Promise.all([
      ctx.db.query("lawyerProfiles").collect(),
      ctx.db.query("userProfiles").collect(),
      ctx.db.query("bookings").collect(),
      ctx.db.query("contactMessages").order("desc").take(100),
      ctx.db.query("auditLogs").order("desc").take(25),
    ]);

    return {
      lawyersTotal: lawyers.length,
      lawyersPending: lawyers.filter((l) => (l.verificationStatus ?? (l.verified ? "approved" : "pending")) === "pending").length,
      lawyersApproved: lawyers.filter((l) => l.verified).length,
      lawyersRejected: lawyers.filter((l) => l.verificationStatus === "rejected").length,
      clientsTotal: profiles.filter((p) => p.accountType === "citizen").length,
      bookingsTotal: bookings.length,
      contactsNew: contactMessages.filter((c) => (c.status ?? "new") === "new").length,
      contactsTotal: contactMessages.length,
      recentAudits: audits,
    };
  },
});

export const listLawyersForReview = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    const profiles = await ctx.db.query("lawyerProfiles").order("desc").collect();
    return Promise.all(
      profiles.map(async (p) => {
        const user = await ctx.db.get(p.userId);
        return {
          ...p,
          email: user?.email ?? "",
          phone: p.phone ?? user?.phone ?? "",
        };
      }),
    );
  },
});

export const reviewLawyerProfile = mutation({
  args: {
    adminKey: v.optional(v.string()),
    lawyerProfileId: v.id("lawyerProfiles"),
    decision: v.union(v.literal("approved"), v.literal("rejected"), v.literal("pending")),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey);
    const profile = await ctx.db.get(args.lawyerProfileId);
    if (!profile) throw new Error("Lawyer profile not found.");

    const verified = args.decision === "approved";
    await ctx.db.patch(args.lawyerProfileId, {
      verified,
      verificationStatus: args.decision,
      verifiedAt: verified ? Date.now() : undefined,
    });

    await createNotification(ctx, {
      userId: profile.userId,
      title: verified
        ? "Bar Council Profile Verified"
        : args.decision === "rejected"
          ? "Verification Needs Attention"
          : "Verification Status Updated",
      message: verified
        ? "Your Bar Council credentials have been approved. Your profile is now live in the Verified Lawyer Directory."
        : "Your Bar Council profile verification status was updated. Please review your enrolment details in Profile Settings.",
      type: "verification",
      link: "/dashboard",
    });

    await audit(ctx, `admin.lawyer.${args.decision}`, `lawyerProfiles/${args.lawyerProfileId}`, undefined, {
      via: auth.via,
      bciEnrolmentNo: profile.bciEnrolmentNo,
    });

    return { ok: true, verified };
  },
});

export const listContactMessages = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    return ctx.db.query("contactMessages").order("desc").take(100);
  },
});

export const updateContactMessageStatus = mutation({
  args: {
    adminKey: v.optional(v.string()),
    messageId: v.id("contactMessages"),
    status: v.union(v.literal("new"), v.literal("reviewed"), v.literal("resolved")),
    adminNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey);
    const msg = await ctx.db.get(args.messageId);
    if (!msg) throw new Error("Contact message not found.");

    await ctx.db.patch(args.messageId, {
      status: args.status,
      ...(args.adminNotes !== undefined ? { adminNotes: args.adminNotes.trim() || undefined } : {}),
    });

    await audit(ctx, `admin.contact.${args.status}`, `contactMessages/${args.messageId}`, undefined, {
      via: auth.via,
    });

    return { ok: true };
  },
});
