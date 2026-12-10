import { v } from "convex/values";
import { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { audit, createNotification, requireAdvocate, requireFirmMember } from "./model/access";

async function requireFirmAdmin(ctx: any, firmId: Id<"firms">) {
  const { userId, role } = await requireFirmMember(ctx, firmId);
  if (role !== "firm_admin") {
    throw new Error("Forbidden: Law Firm Admin privileges required.");
  }
  return { userId, role };
}

export const getFirmDashboard = query({
  args: { firmId: v.id("firms") },
  handler: async (ctx, { firmId }) => {
    await requireFirmMember(ctx, firmId);
    const firm = await ctx.db.get(firmId);
    const [memberships, clients, matters, tasks, hearings, invoices, timeEntries, firmDocs, auditLogs] =
      await Promise.all([
        ctx.db.query("memberships").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
        ctx.db.query("clients").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect(),
        ctx.db.query("matters").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect(),
        ctx.db.query("matterTasks").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect(),
        ctx.db.query("matterHearings").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect(),
        ctx.db.query("matterInvoices").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect(),
        ctx.db.query("matterTimeEntries").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
        ctx.db.query("firmDocuments").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect(),
        ctx.db.query("auditLogs").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").take(50),
      ]);

    const team = await Promise.all(
      memberships.map(async (m) => {
        const [u, profile, lp] = await Promise.all([
          ctx.db.get(m.userId),
          ctx.db.query("userProfiles").withIndex("by_user", (q) => q.eq("userId", m.userId)).unique(),
          ctx.db.query("lawyerProfiles").withIndex("by_user", (q) => q.eq("userId", m.userId)).unique(),
        ]);
        const assignedMatters = matters.filter(
          (mat) => mat.assignedToUserId === m.userId && mat.status !== "closed",
        ).length;
        const openTasks = tasks.filter(
          (tsk) => tsk.assignedToUserId === m.userId && tsk.status !== "completed",
        ).length;
        const loggedMinutes = timeEntries
          .filter((e) => e.userId === m.userId)
          .reduce((sum, e) => sum + e.minutes, 0);

        return {
          ...m,
          name: m.displayName || lp?.displayName || u?.name || profile?.displayName || "Advocate",
          email: m.email || u?.email || profile?.email || "",
          verified: lp?.verified ?? false,
          bciEnrolmentNo: lp?.bciEnrolmentNo ?? null,
          assignedMatters,
          openTasks,
          loggedHours: Math.round((loggedMinutes / 60) * 10) / 10,
        };
      }),
    );

    const enrichedMatters = await Promise.all(
      matters.map(async (mat) => ({
        ...mat,
        clientName: clients.find((c) => c._id === mat.clientId)?.name ?? "Client",
      })),
    );

    const docsWithUrls = await Promise.all(
      firmDocs.map(async (d) => ({
        ...d,
        fileUrl: d.storageId ? await ctx.storage.getUrl(d.storageId) : undefined,
      })),
    );

    const totalRevenueInr = invoices
      .filter((i) => i.status === "paid")
      .reduce((s, i) => s + i.amountInr + i.taxInr, 0);
    const outstandingInr = invoices
      .filter((i) => i.status === "sent" || i.status === "overdue")
      .reduce((s, i) => s + i.amountInr + i.taxInr, 0);

    return {
      firm,
      team,
      clients,
      matters: enrichedMatters,
      tasks,
      hearings,
      invoices,
      firmDocs: docsWithUrls,
      auditLogs,
      stats: {
        teamCount: team.filter((t) => t.active !== false).length,
        clientsCount: clients.length,
        activeMattersCount: matters.filter((m) => m.status !== "closed").length,
        pendingTasksCount: tasks.filter((t) => t.status !== "completed").length,
        upcomingHearingsCount: hearings.filter((h) => h.status === "upcoming").length,
        totalRevenueInr,
        outstandingInr,
      },
    };
  },
});

export const addFirmMemberByEmail = mutation({
  args: {
    firmId: v.id("firms"),
    email: v.string(),
    role: v.union(v.literal("firm_admin"), v.literal("lawyer")),
    specialty: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireFirmAdmin(ctx, args.firmId);
    const cleanEmail = args.email.trim().toLowerCase();
    if (!cleanEmail) throw new Error("Valid registered advocate email is required.");

    const account = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", cleanEmail),
      )
      .unique();

    if (!account) {
      throw new Error(
        "No KanoonKOSH account found for this email. Ask the advocate to sign up on KanoonKOSH first.",
      );
    }

    const profile = await ctx.db
      .query("userProfiles")
      .withIndex("by_user", (q) => q.eq("userId", account.userId))
      .unique();
    if (profile && profile.accountType !== "advocate") {
      throw new Error("Only Lawyer / Advocate accounts can be added to a law firm team.");
    }

    const existing = await ctx.db
      .query("memberships")
      .withIndex("by_user_firm", (q) => q.eq("userId", account.userId).eq("firmId", args.firmId))
      .unique();

    const user = await ctx.db.get(account.userId);
    if (existing) {
      await ctx.db.patch(existing._id, {
        role: args.role,
        specialty: args.specialty?.trim() || existing.specialty,
        active: true,
      });
      await audit(ctx, "firm.member_update", `memberships/${existing._id}`, args.firmId, {
        email: cleanEmail,
        role: args.role,
      });
      return existing._id;
    }

    const id = await ctx.db.insert("memberships", {
      userId: account.userId,
      firmId: args.firmId,
      role: args.role,
      displayName: user?.name || profile?.displayName || cleanEmail,
      email: cleanEmail,
      specialty: args.specialty?.trim() || undefined,
      active: true,
      invitedAt: Date.now(),
    });

    await createNotification(ctx, {
      userId: account.userId,
      title: "Added to Law Firm Workspace",
      message: `You were added to a chambers team as ${args.role.replace("_", " ")}.`,
      type: "system",
      link: "/dashboard",
    });

    await audit(ctx, "firm.member_add", `memberships/${id}`, args.firmId, {
      email: cleanEmail,
      role: args.role,
    });
    return id;
  },
});

export const updateFirmMember = mutation({
  args: {
    firmId: v.id("firms"),
    membershipId: v.id("memberships"),
    role: v.union(v.literal("firm_admin"), v.literal("lawyer")),
    active: v.boolean(),
    specialty: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmAdmin(ctx, args.firmId);
    const membership = await ctx.db.get(args.membershipId);
    if (!membership || membership.firmId !== args.firmId) {
      throw new Error("Team member not found.");
    }
    if (membership.userId === userId && (!args.active || args.role !== "firm_admin")) {
      throw new Error("Firm admin cannot deactivate or demote their own admin seat.");
    }
    await ctx.db.patch(args.membershipId, {
      role: args.role,
      active: args.active,
      ...(args.specialty !== undefined ? { specialty: args.specialty.trim() || undefined } : {}),
    });
    await audit(ctx, "firm.role_change", `memberships/${args.membershipId}`, args.firmId, {
      role: args.role,
      active: args.active,
    });
    return { ok: true };
  },
});

export const assignMatterToAdvocate = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    assignedToUserId: v.id("users"),
  },
  handler: async (ctx, args) => {
    await requireFirmAdmin(ctx, args.firmId);
    const matter = await ctx.db.get(args.matterId);
    if (!matter || matter.firmId !== args.firmId) throw new Error("Matter not found in firm.");
    const u = await ctx.db.get(args.assignedToUserId);
    const assigneeName = u?.name || "Advocate";
    await ctx.db.patch(args.matterId, {
      assignedToUserId: args.assignedToUserId,
      assignedToName: assigneeName,
    });
    await createNotification(ctx, {
      userId: args.assignedToUserId,
      title: "Matter Assigned",
      message: `You have been assigned matter "${matter.title}".`,
      type: "case",
      link: `/dashboard/matter/${args.matterId}`,
    });
    await audit(ctx, "firm.assign_matter", `matters/${args.matterId}`, args.firmId, {
      assignedToUserId: args.assignedToUserId,
      assigneeName,
    });
    return { ok: true };
  },
});

export const generateFirmDocUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdvocate(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const addFirmDocument = mutation({
  args: {
    firmId: v.id("firms"),
    title: v.string(),
    category: v.string(),
    fileName: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    const u = await ctx.db.get(userId);
    const id = await ctx.db.insert("firmDocuments", {
      firmId: args.firmId,
      title: args.title.trim(),
      category: args.category.trim(),
      fileName: args.fileName?.trim() || undefined,
      storageId: args.storageId,
      notes: args.notes?.trim() || undefined,
      uploadedBy: userId,
      uploadedByName: u?.name || "Firm Member",
      createdAt: Date.now(),
    });
    await audit(ctx, "firm.doc_upload", `firmDocuments/${id}`, args.firmId, {
      title: args.title.trim(),
    });
    return id;
  },
});

export const deleteFirmDocument = mutation({
  args: { firmId: v.id("firms"), docId: v.id("firmDocuments") },
  handler: async (ctx, { firmId, docId }) => {
    await requireFirmAdmin(ctx, firmId);
    const doc = await ctx.db.get(docId);
    if (!doc || doc.firmId !== firmId) throw new Error("Document not found.");
    await ctx.db.delete(docId);
    await audit(ctx, "firm.doc_delete", `firmDocuments/${docId}`, firmId);
    return { ok: true };
  },
});
