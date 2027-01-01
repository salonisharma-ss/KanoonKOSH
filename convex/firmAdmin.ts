import { v } from "convex/values";
import { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { getEffectivePlanForOwner, loadCatalogueAndTax } from "./billing";
import { audit, createNotification, requireAdvocate, requireFirmMember, requireUser } from "./model/access";

const PLAN_SEAT_LIMITS: Record<string, number> = {
  basic: 3,
  free: 3,
  professional: 10,
  enterprise: 50,
};

function getFirmSeatLimit(firm: any): number {
  return firm?.seatLimit ?? PLAN_SEAT_LIMITS[firm?.plan || "basic"] ?? 3;
}

async function resolveEffectiveSeatLimit(ctx: any, firm: any): Promise<number> {
  if (!firm) return 3;
  const [{ plans }, eff] = await Promise.all([
    loadCatalogueAndTax(ctx),
    getEffectivePlanForOwner(ctx, { ownerKey: `firm:${firm._id}`, firmId: firm._id }),
  ]);
  const baseLimit = getFirmSeatLimit(firm);
  if (eff.subscription && (eff.subscription.status === "active" || eff.subscription.status === "trialing")) {
    const catalogueSeats = plans[eff.planId]?.quotas.seatLimit ?? baseLimit;
    return Math.max(baseLimit, catalogueSeats);
  }
  return baseLimit;
}

async function generateInviteTokenHash(seed: string): Promise<{ raw: string; hash: string }> {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const raw = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${raw}:${seed}`));
  const hash = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { raw, hash };
}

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
    const [memberships, clients, matters, tasks, hearings, invoices, timeEntries, firmDocs, auditLogs, invitations] =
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
        ctx.db.query("firmInvitations").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").take(30),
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

    const seatLimit = await resolveEffectiveSeatLimit(ctx, firm);
    const activeTeamCount = team.filter((t) => t.active !== false).length;

    return {
      firm,
      seatLimit,
      team,
      invitations: invitations.filter((inv) => inv.status !== "expired"),
      clients,
      matters: enrichedMatters,
      tasks,
      hearings,
      invoices,
      firmDocs: docsWithUrls,
      auditLogs,
      stats: {
        teamCount: activeTeamCount,
        seatLimit,
        pendingInvitesCount: invitations.filter((inv) => inv.status === "pending" && inv.expiresAt > Date.now()).length,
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

    const [firm, firmMembers] = await Promise.all([
      ctx.db.get(args.firmId),
      ctx.db.query("memberships").withIndex("by_firm", (q) => q.eq("firmId", args.firmId)).collect(),
    ]);
    const seatLimit = await resolveEffectiveSeatLimit(ctx, firm);
    const activeSeats = firmMembers.filter((m) => m.active !== false).length;

    const existing = await ctx.db
      .query("memberships")
      .withIndex("by_user_firm", (q) => q.eq("userId", account.userId).eq("firmId", args.firmId))
      .unique();

    const user = await ctx.db.get(account.userId);
    if (existing) {
      if (existing.active === false && activeSeats >= seatLimit) {
        throw new Error(`Seat limit reached (${activeSeats}/${seatLimit}). Upgrade plan or deactivate a seat first.`);
      }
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

    if (activeSeats >= seatLimit) {
      throw new Error(`Firm seat limit reached (${activeSeats}/${seatLimit}). Revoke an unused seat or upgrade plan.`);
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
    const assigneeMem = await ctx.db
      .query("memberships")
      .withIndex("by_user_firm", (q) =>
        q.eq("userId", args.assignedToUserId).eq("firmId", args.firmId),
      )
      .unique();
    if (!assigneeMem || assigneeMem.active === false) {
      throw new Error("Assigned advocate must be an active member of your firm.");
    }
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
    matterId: v.optional(v.id("matters")),
    title: v.string(),
    category: v.string(),
    fileName: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    if (args.matterId) {
      const matter = await ctx.db.get(args.matterId);
      if (!matter || matter.firmId !== args.firmId) {
        throw new Error("Matter does not belong to your firm.");
      }
    }
    const u = await ctx.db.get(userId);
    const id = await ctx.db.insert("firmDocuments", {
      firmId: args.firmId,
      ...(args.matterId ? { matterId: args.matterId } : {}),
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
      ...(args.matterId ? { matterId: args.matterId } : {}),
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
    if (doc.storageId) {
      await ctx.storage.delete(doc.storageId).catch(() => undefined);
    }
    await ctx.db.delete(docId);
    await audit(ctx, "firm.doc_delete", `firmDocuments/${docId}`, firmId);
    return { ok: true };
  },
});

export const createFirmInvitation = mutation({
  args: {
    firmId: v.id("firms"),
    email: v.string(),
    role: v.union(v.literal("firm_admin"), v.literal("lawyer")),
    specialty: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmAdmin(ctx, args.firmId);
    const cleanEmail = args.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Please enter a valid advocate email address.");
    }

    const [firm, inviter, memberships, existingInvites] = await Promise.all([
      ctx.db.get(args.firmId),
      ctx.db.get(userId),
      ctx.db.query("memberships").withIndex("by_firm", (q) => q.eq("firmId", args.firmId)).collect(),
      ctx.db.query("firmInvitations").withIndex("by_firm", (q) => q.eq("firmId", args.firmId)).collect(),
    ]);

    const seatLimit = await resolveEffectiveSeatLimit(ctx, firm);
    const activeMembers = memberships.filter((m) => m.active !== false).length;
    const activeInvites = existingInvites.filter(
      (i) => i.status === "pending" && i.expiresAt > Date.now(),
    ).length;
    if (activeMembers + activeInvites >= seatLimit) {
      throw new Error(`Seat quota reached (${activeMembers} active + ${activeInvites} pending of ${seatLimit} seats).`);
    }

    const existingPending = existingInvites.find(
      (i) => i.email === cleanEmail && i.status === "pending" && i.expiresAt > Date.now(),
    );
    if (existingPending) {
      throw new Error("An active invitation is already pending for this email.");
    }

    const { raw, hash } = await generateInviteTokenHash(cleanEmail);
    const now = Date.now();
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000;
    const invId = await ctx.db.insert("firmInvitations", {
      firmId: args.firmId,
      email: cleanEmail,
      role: args.role,
      specialty: args.specialty?.trim() || undefined,
      tokenHash: hash,
      status: "pending",
      invitedByUserId: userId,
      invitedByName: inviter?.name || "Firm Admin",
      expiresAt,
      createdAt: now,
    });

    const targetAccount = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", cleanEmail),
      )
      .unique();
    if (targetAccount) {
      await createNotification(ctx, {
        userId: targetAccount.userId,
        title: `Chambers Invitation: ${firm?.name || "Law Firm"}`,
        message: `${inviter?.name || "A managing partner"} invited you to join as ${args.role.replace("_", " ")}. Review in Profile → Security.`,
        type: "system",
        link: "/profile",
      });
    }

    await audit(ctx, "firm.invitation_create", `firmInvitations/${invId}`, args.firmId, {
      email: cleanEmail,
      role: args.role,
    });

    return { invitationId: invId, inviteCode: raw, expiresAt };
  },
});

export const revokeFirmInvitation = mutation({
  args: { firmId: v.id("firms"), invitationId: v.id("firmInvitations") },
  handler: async (ctx, { firmId, invitationId }) => {
    await requireFirmAdmin(ctx, firmId);
    const inv = await ctx.db.get(invitationId);
    if (!inv || inv.firmId !== firmId) throw new Error("Invitation not found.");
    await ctx.db.patch(invitationId, { status: "revoked" });
    await audit(ctx, "firm.invitation_revoke", `firmInvitations/${invitationId}`, firmId, {
      email: inv.email,
    });
    return { ok: true };
  },
});

export const acceptFirmInvitation = mutation({
  args: { invitationId: v.id("firmInvitations") },
  handler: async (ctx, { invitationId }) => {
    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    const inv = await ctx.db.get(invitationId);
    if (!inv) throw new Error("Invitation not found.");
    if (inv.status !== "pending" || inv.expiresAt < Date.now()) {
      throw new Error("This firm invitation is no longer valid.");
    }
    const userEmail = (user?.email || "").trim().toLowerCase();
    if (!userEmail || userEmail !== inv.email) {
      throw new Error("This invitation belongs to a different email address.");
    }

    const existingMem = await ctx.db
      .query("memberships")
      .withIndex("by_user_firm", (q) => q.eq("userId", userId).eq("firmId", inv.firmId))
      .unique();

    const [firm, memberships] = await Promise.all([
      ctx.db.get(inv.firmId),
      ctx.db.query("memberships").withIndex("by_firm", (q) => q.eq("firmId", inv.firmId)).collect(),
    ]);
    const seatLimit = await resolveEffectiveSeatLimit(ctx, firm);
    const activeSeats = memberships.filter((m) => m.active !== false).length;
    if ((!existingMem || existingMem.active === false) && activeSeats >= seatLimit) {
      throw new Error(`Firm seat quota reached (${activeSeats}/${seatLimit}). Ask the managing partner to upgrade seats.`);
    }

    if (existingMem) {
      await ctx.db.patch(existingMem._id, {
        role: inv.role,
        specialty: inv.specialty || existingMem.specialty,
        active: true,
      });
    } else {
      await ctx.db.insert("memberships", {
        userId,
        firmId: inv.firmId,
        role: inv.role,
        displayName: user?.name || userEmail,
        email: userEmail,
        specialty: inv.specialty,
        active: true,
        invitedAt: inv.createdAt,
      });
    }

    await ctx.db.patch(inv._id, { status: "accepted", acceptedAt: Date.now() });
    await audit(ctx, "firm.invitation_accept", `firmInvitations/${inv._id}`, inv.firmId, {
      email: userEmail,
      role: inv.role,
    });
    return { ok: true, firmId: inv.firmId };
  },
});

export const removeFirmMember = mutation({
  args: { firmId: v.id("firms"), membershipId: v.id("memberships") },
  handler: async (ctx, { firmId, membershipId }) => {
    const { userId } = await requireFirmAdmin(ctx, firmId);
    const membership = await ctx.db.get(membershipId);
    if (!membership || membership.firmId !== firmId) {
      throw new Error("Team member not found.");
    }
    if (membership.userId === userId) {
      throw new Error("Firm admin cannot remove their own seat.");
    }
    await ctx.db.delete(membershipId);
    await createNotification(ctx, {
      userId: membership.userId,
      title: "Law Firm Access Revoked",
      message: "Your chambers membership access was removed by the firm administrator.",
      type: "system",
    });
    await audit(ctx, "firm.member_remove", `memberships/${membershipId}`, firmId, {
      email: membership.email,
    });
    return { ok: true };
  },
});
