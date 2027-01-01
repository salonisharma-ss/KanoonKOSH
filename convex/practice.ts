import { v } from "convex/values";
import { Id } from "./_generated/dataModel";
import { MutationCtx, QueryCtx, mutation, query } from "./_generated/server";
import { audit, createNotification, requireAdvocate, requireFirmMember } from "./model/access";

/** Ensure a matter belongs strictly to the caller's authorized firm. */
async function assertFirmMatter(
  ctx: QueryCtx | MutationCtx,
  firmId: Id<"firms">,
  matterId: Id<"matters">,
) {
  const matter = await ctx.db.get(matterId);
  if (!matter || matter.firmId !== firmId) {
    throw new Error("Matter does not belong to your firm.");
  }
  return matter;
}

/** Ensure a client belongs strictly to the caller's authorized firm. */
async function assertFirmClient(
  ctx: QueryCtx | MutationCtx,
  firmId: Id<"firms">,
  clientId: Id<"clients">,
) {
  const client = await ctx.db.get(clientId);
  if (!client || client.firmId !== firmId) {
    throw new Error("Client does not belong to your firm.");
  }
  return client;
}

const DEFAULT_CLAUSES = [
  {
    title: "Notice Period & Statutory Cure Clause (Sec 138 NI Act)",
    category: "Commercial / Cheque Bounce",
    body: "That under Section 138(b) of the Negotiable Instruments Act, 1881, you are hereby called upon to make payment of the dishonoured cheque amount within 15 (fifteen) days from the receipt of this Statutory Legal Notice, failing which my client shall be constrained to initiate criminal prosecution and civil recovery proceedings at your sole risk and cost.",
  },
  {
    title: "Arbitration & Seat of Jurisdiction Clause",
    category: "Contracts & Arbitration",
    body: "All disputes, differences, or claims arising out of or in connection with this Agreement shall be referred to and finally resolved by arbitration under the Arbitration and Conciliation Act, 1996, before a sole arbitrator mutually appointed by the Parties. The seat and venue of arbitration shall be New Delhi and the language shall be English.",
  },
  {
    title: "Bail Grounds — Triple Test & Parity Undertaking (BNSS Sec 480/482)",
    category: "Criminal Defense (BNSS)",
    body: "That the Applicant has deep roots in society, is not a flight risk, undertakes to join investigation as and when directed, and shall neither tamper with prosecution evidence nor influence any material witness, satisfying the settled triple test parameters for grant of bail.",
  },
  {
    title: "Confidentiality & DPDP Act 2023 Data Safeguard",
    category: "Privacy & Corporate",
    body: "Both Parties shall process personal and sensitive case data strictly for lawful performance of obligations in compliance with the Digital Personal Data Protection Act, 2023, maintaining reasonable security safeguards and purpose limitation.",
  },
];

// ── Practice Overview Metrics ────────────────────────────────────────────────

export const getPracticeOverview = query({
  args: { firmId: v.id("firms") },
  handler: async (ctx, { firmId }) => {
    await requireFirmMember(ctx, firmId);
    const [matters, tasks, hearings, invoices, timeEntries, clients, calendarEvents] = await Promise.all([
      ctx.db.query("matters").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterTasks").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterHearings").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterInvoices").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterTimeEntries").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("clients").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterCalendarEvents").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
    ]);

    const collectedRevenueInr = invoices
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + i.amountInr + i.taxInr, 0);
    const pendingRevenueInr = invoices
      .filter((i) => i.status === "sent" || i.status === "overdue")
      .reduce((sum, i) => sum + i.amountInr + i.taxInr, 0);

    const openTasks = tasks.filter((t) => t.status !== "completed");
    const completedTasksCount = tasks.filter((t) => t.status === "completed").length;
    const upcomingHearings = hearings
      .filter((h) => h.status === "upcoming")
      .sort((a, b) => a.hearingDate.localeCompare(b.hearingDate));
    const totalBillableMinutes = timeEntries
      .filter((e) => e.billable)
      .reduce((sum, e) => sum + e.minutes, 0);

    const workloadByType: Record<string, number> = {
      research: 0,
      drafting: 0,
      hearing: 0,
      consultation: 0,
      filing: 0,
    };
    for (const te of timeEntries) {
      workloadByType[te.workType] = (workloadByType[te.workType] ?? 0) + te.minutes;
    }

    const matterPerformance = matters
      .slice(0, 8)
      .map((m) => {
        const mMinutes = timeEntries
          .filter((e) => e.matterId === m._id)
          .reduce((s, e) => s + e.minutes, 0);
        const mTasksDone = tasks.filter(
          (t) => t.matterId === m._id && t.status === "completed",
        ).length;
        const mTasksTotal = tasks.filter((t) => t.matterId === m._id).length;
        return {
          _id: m._id,
          title: m.title,
          status: m.status,
          hoursLogged: Math.round((mMinutes / 60) * 10) / 10,
          tasksDone: mTasksDone,
          tasksTotal: mTasksTotal,
        };
      });

    return {
      clientsCount: clients.length,
      totalMatters: matters.length,
      activeMatters: matters.filter((m) => m.status === "active").length,
      pendingMatters: matters.filter((m) => m.status !== "closed").length,
      closedMatters: matters.filter((m) => m.status === "closed").length,
      openTasksCount: openTasks.length,
      completedTasksCount,
      urgentTasksCount: openTasks.filter((t) => t.priority === "urgent" || t.priority === "high").length,
      upcomingHearings: upcomingHearings.slice(0, 6),
      calendarEventsCount: calendarEvents.length,
      collectedRevenueInr,
      pendingRevenueInr,
      totalBillableHours: Math.round((totalBillableMinutes / 60) * 10) / 10,
      workloadByType,
      matterPerformance,
    };
  },
});

// ── Matter Details & Closure ─────────────────────────────────────────────────

export const updateMatterMeta = mutation({
  args: {
    matterId: v.id("matters"),
    courtName: v.optional(v.string()),
    caseNumber: v.optional(v.string()),
    nextHearingDate: v.optional(v.string()),
    opposingParty: v.optional(v.string()),
    opposingCounsel: v.optional(v.string()),
    assignedToName: v.optional(v.string()),
    importantDates: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const matter = await ctx.db.get(args.matterId);
    if (!matter) throw new Error("Matter not found.");
    await requireFirmMember(ctx, matter.firmId);
    await ctx.db.patch(args.matterId, {
      ...(args.courtName !== undefined ? { courtName: args.courtName.trim() || undefined } : {}),
      ...(args.caseNumber !== undefined ? { caseNumber: args.caseNumber.trim() || undefined } : {}),
      ...(args.nextHearingDate !== undefined
        ? { nextHearingDate: args.nextHearingDate.trim() || undefined }
        : {}),
      ...(args.opposingParty !== undefined
        ? { opposingParty: args.opposingParty.trim() || undefined }
        : {}),
      ...(args.opposingCounsel !== undefined
        ? { opposingCounsel: args.opposingCounsel.trim() || undefined }
        : {}),
      ...(args.assignedToName !== undefined
        ? { assignedToName: args.assignedToName.trim() || undefined }
        : {}),
      ...(args.importantDates !== undefined ? { importantDates: args.importantDates } : {}),
    });
    await audit(ctx, "matter.update_meta", `matters/${args.matterId}`, matter.firmId);
    return { ok: true };
  },
});

export const closeMatterAndGenerateReport = mutation({
  args: {
    matterId: v.id("matters"),
    outcomeNotes: v.string(),
  },
  handler: async (ctx, { matterId, outcomeNotes }) => {
    const matter = await ctx.db.get(matterId);
    if (!matter) throw new Error("Matter not found.");
    const { userId } = await requireFirmMember(ctx, matter.firmId);
    const client = await ctx.db.get(matter.clientId);
    const [hearings, invoices, timeEntries, drafts] = await Promise.all([
      ctx.db.query("matterHearings").withIndex("by_matter", (q) => q.eq("matterId", matterId)).collect(),
      ctx.db.query("matterInvoices").withIndex("by_matter", (q) => q.eq("matterId", matterId)).collect(),
      ctx.db.query("matterTimeEntries").withIndex("by_matter", (q) => q.eq("matterId", matterId)).collect(),
      ctx.db.query("drafts").withIndex("by_matter", (q) => q.eq("matterId", matterId)).collect(),
    ]);

    const totalHours =
      Math.round((timeEntries.reduce((s, e) => s + e.minutes, 0) / 60) * 10) / 10;
    const billed = invoices.reduce((s, i) => s + i.amountInr + i.taxInr, 0);

    const report =
      `MATTER CLOSURE REPORT — ${matter.title}\n` +
      `Client: ${client?.name ?? "Client"} | Category: ${matter.category} / ${matter.subcategory}\n` +
      `Court / Case No.: ${matter.courtName || "N/A"} (${matter.caseNumber || "N/A"})\n` +
      `Hearings Recorded: ${hearings.length} | Drafts Prepared: ${drafts.length}\n` +
      `Logged Time: ${totalHours} hrs | Total Billed: INR ${billed.toLocaleString("en-IN")}\n` +
      `Final Outcome & Advocate Notes:\n${outcomeNotes.trim()}`;

    await ctx.db.patch(matterId, {
      status: "closed",
      closureReport: report,
      closedAt: Date.now(),
      closedBy: userId,
    });
    await audit(ctx, "matter.close", `matters/${matterId}`, matter.firmId, { billed, totalHours });
    return { report };
  },
});

// ── Task Management ──────────────────────────────────────────────────────────

export const createTask = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    title: v.string(),
    description: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    reminderAt: v.optional(v.string()),
    workflowStage: v.optional(
      v.union(
        v.literal("research"),
        v.literal("drafting"),
        v.literal("filing"),
        v.literal("hearing"),
        v.literal("client_followup"),
      ),
    ),
    priority: v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent")),
    assignedToUserId: v.optional(v.id("users")),
    assignedToName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    if (args.matterId) await assertFirmMatter(ctx, args.firmId, args.matterId);
    const user = await ctx.db.get(userId);
    const id = await ctx.db.insert("matterTasks", {
      firmId: args.firmId,
      matterId: args.matterId,
      title: args.title.trim(),
      description: args.description?.trim() || undefined,
      assignedToUserId: args.assignedToUserId ?? userId,
      assignedToName: args.assignedToName?.trim() || user?.name || "Advocate",
      dueDate: args.dueDate?.trim() || undefined,
      reminderAt: args.reminderAt?.trim() || undefined,
      workflowStage: args.workflowStage ?? "research",
      priority: args.priority,
      status: "todo",
      createdBy: userId,
      createdAt: Date.now(),
    });
    await audit(ctx, "task.create", `matterTasks/${id}`, args.firmId);
    return id;
  },
});

export const listFirmTasks = query({
  args: { firmId: v.id("firms"), matterId: v.optional(v.id("matters")) },
  handler: async (ctx, { firmId, matterId }) => {
    await requireFirmMember(ctx, firmId);
    if (matterId) await assertFirmMatter(ctx, firmId, matterId);
    const rows = matterId
      ? await ctx.db.query("matterTasks").withIndex("by_matter", (q) => q.eq("matterId", matterId)).order("desc").collect()
      : await ctx.db.query("matterTasks").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect();
    return Promise.all(
      rows.map(async (t) => ({
        ...t,
        matterTitle: t.matterId ? ((await ctx.db.get(t.matterId))?.title ?? "Matter") : "Firm Task",
      })),
    );
  },
});

export const updateTaskStatus = mutation({
  args: {
    taskId: v.id("matterTasks"),
    status: v.union(v.literal("todo"), v.literal("in_progress"), v.literal("completed")),
  },
  handler: async (ctx, { taskId, status }) => {
    const task = await ctx.db.get(taskId);
    if (!task) throw new Error("Task not found.");
    await requireFirmMember(ctx, task.firmId);
    await ctx.db.patch(taskId, {
      status,
      completedAt: status === "completed" ? Date.now() : undefined,
    });
    return { ok: true };
  },
});

export const deleteTask = mutation({
  args: { taskId: v.id("matterTasks") },
  handler: async (ctx, { taskId }) => {
    const task = await ctx.db.get(taskId);
    if (!task) throw new Error("Task not found.");
    await requireFirmMember(ctx, task.firmId);
    await ctx.db.delete(taskId);
    return { ok: true };
  },
});

// ── Hearing Management ───────────────────────────────────────────────────────

export const createHearing = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    hearingDate: v.string(),
    courtName: v.string(),
    caseNumber: v.optional(v.string()),
    purpose: v.string(),
    nextAction: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    await assertFirmMatter(ctx, args.firmId, args.matterId);
    const id = await ctx.db.insert("matterHearings", {
      firmId: args.firmId,
      matterId: args.matterId,
      hearingDate: args.hearingDate.trim(),
      courtName: args.courtName.trim(),
      caseNumber: args.caseNumber?.trim() || undefined,
      purpose: args.purpose.trim(),
      nextAction: args.nextAction?.trim() || undefined,
      status: "upcoming",
      createdBy: userId,
      createdAt: Date.now(),
    });
    await ctx.db.patch(args.matterId, {
      nextHearingDate: args.hearingDate.trim(),
      courtName: args.courtName.trim(),
      ...(args.caseNumber?.trim() ? { caseNumber: args.caseNumber.trim() } : {}),
    });
    await audit(ctx, "hearing.create", `matterHearings/${id}`, args.firmId);
    return id;
  },
});

export const listFirmHearings = query({
  args: { firmId: v.id("firms"), matterId: v.optional(v.id("matters")) },
  handler: async (ctx, { firmId, matterId }) => {
    await requireFirmMember(ctx, firmId);
    if (matterId) await assertFirmMatter(ctx, firmId, matterId);
    const rows = matterId
      ? await ctx.db.query("matterHearings").withIndex("by_matter", (q) => q.eq("matterId", matterId)).order("desc").collect()
      : await ctx.db.query("matterHearings").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect();
    return Promise.all(
      rows.map(async (h) => ({
        ...h,
        matterTitle: (await ctx.db.get(h.matterId))?.title ?? "Matter",
      })),
    );
  },
});

export const updateHearingStatus = mutation({
  args: {
    hearingId: v.id("matterHearings"),
    status: v.union(v.literal("upcoming"), v.literal("completed"), v.literal("adjourned")),
    outcome: v.optional(v.string()),
    nextAction: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const h = await ctx.db.get(args.hearingId);
    if (!h) throw new Error("Hearing not found.");
    await requireFirmMember(ctx, h.firmId);
    await ctx.db.patch(args.hearingId, {
      status: args.status,
      ...(args.outcome !== undefined ? { outcome: args.outcome.trim() || undefined } : {}),
      ...(args.nextAction !== undefined ? { nextAction: args.nextAction.trim() || undefined } : {}),
    });
    return { ok: true };
  },
});

// ── Private Matter Notes & Matter-Specific Communication ─────────────────────

export const addMatterNote = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    content: v.string(),
    isPinned: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    await assertFirmMatter(ctx, args.firmId, args.matterId);
    const user = await ctx.db.get(userId);
    const now = Date.now();
    return ctx.db.insert("matterNotes", {
      firmId: args.firmId,
      matterId: args.matterId,
      authorUserId: userId,
      authorName: user?.name || "Advocate",
      content: args.content.trim(),
      isPinned: args.isPinned ?? false,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const listMatterNotes = query({
  args: { matterId: v.id("matters") },
  handler: async (ctx, { matterId }) => {
    const m = await ctx.db.get(matterId);
    if (!m) return [];
    await requireFirmMember(ctx, m.firmId);
    return ctx.db.query("matterNotes").withIndex("by_matter", (q) => q.eq("matterId", matterId)).order("desc").collect();
  },
});

export const deleteMatterNote = mutation({
  args: { noteId: v.id("matterNotes") },
  handler: async (ctx, { noteId }) => {
    const note = await ctx.db.get(noteId);
    if (!note) throw new Error("Note not found.");
    await requireFirmMember(ctx, note.firmId);
    await ctx.db.delete(noteId);
    return { ok: true };
  },
});

export const sendMatterMessage = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, role } = await requireFirmMember(ctx, args.firmId);
    await assertFirmMatter(ctx, args.firmId, args.matterId);
    const user = await ctx.db.get(userId);
    return ctx.db.insert("matterMessages", {
      firmId: args.firmId,
      matterId: args.matterId,
      senderUserId: userId,
      senderRole: role === "firm_admin" ? "firm_admin" : "advocate",
      senderName: user?.name || "Advocate",
      body: args.body.trim(),
      createdAt: Date.now(),
    });
  },
});

export const listMatterMessages = query({
  args: { matterId: v.id("matters") },
  handler: async (ctx, { matterId }) => {
    const m = await ctx.db.get(matterId);
    if (!m) return [];
    await requireFirmMember(ctx, m.firmId);
    return ctx.db
      .query("matterMessages")
      .withIndex("by_matter", (q) => q.eq("matterId", matterId))
      .order("asc")
      .collect();
  },
});

// ── Billing & Invoices + Time Tracking ───────────────────────────────────────

export const createInvoice = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    clientId: v.optional(v.id("clients")),
    title: v.string(),
    amountInr: v.number(),
    taxInr: v.number(),
    dueDate: v.string(),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    if (args.matterId) await assertFirmMatter(ctx, args.firmId, args.matterId);
    if (args.clientId) await assertFirmClient(ctx, args.firmId, args.clientId);
    const existing = await ctx.db
      .query("matterInvoices")
      .withIndex("by_firm", (q) => q.eq("firmId", args.firmId))
      .collect();
    const invoiceNumber = `NS-${new Date().getFullYear()}-${String(existing.length + 101).padStart(4, "0")}`;
    const id = await ctx.db.insert("matterInvoices", {
      firmId: args.firmId,
      matterId: args.matterId,
      clientId: args.clientId,
      invoiceNumber,
      title: args.title.trim(),
      amountInr: Math.max(0, args.amountInr),
      taxInr: Math.max(0, args.taxInr),
      dueDate: args.dueDate.trim(),
      status: "sent",
      notes: args.notes?.trim() || undefined,
      createdBy: userId,
      createdAt: Date.now(),
    });
    await audit(ctx, "invoice.create", `matterInvoices/${id}`, args.firmId, { invoiceNumber });
    return id;
  },
});

export const listFirmInvoices = query({
  args: { firmId: v.id("firms"), matterId: v.optional(v.id("matters")) },
  handler: async (ctx, { firmId, matterId }) => {
    await requireFirmMember(ctx, firmId);
    if (matterId) await assertFirmMatter(ctx, firmId, matterId);
    const rows = matterId
      ? await ctx.db.query("matterInvoices").withIndex("by_matter", (q) => q.eq("matterId", matterId)).order("desc").collect()
      : await ctx.db.query("matterInvoices").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect();
    return Promise.all(
      rows.map(async (inv) => ({
        ...inv,
        matterTitle: inv.matterId ? ((await ctx.db.get(inv.matterId))?.title ?? "Matter") : "General Retainer",
        clientName: inv.clientId ? ((await ctx.db.get(inv.clientId))?.name ?? "Client") : undefined,
      })),
    );
  },
});

export const updateInvoiceStatus = mutation({
  args: {
    invoiceId: v.id("matterInvoices"),
    status: v.union(v.literal("draft"), v.literal("sent"), v.literal("paid"), v.literal("overdue")),
  },
  handler: async (ctx, { invoiceId, status }) => {
    const inv = await ctx.db.get(invoiceId);
    if (!inv) throw new Error("Invoice not found.");
    await requireFirmMember(ctx, inv.firmId);
    await ctx.db.patch(invoiceId, {
      status,
      paidAt: status === "paid" ? Date.now() : undefined,
    });
    await audit(ctx, "invoice.status", `matterInvoices/${invoiceId}`, inv.firmId, { status });
    return { ok: true };
  },
});

export const logTimeEntry = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    workType: v.union(
      v.literal("research"),
      v.literal("drafting"),
      v.literal("hearing"),
      v.literal("consultation"),
      v.literal("filing"),
    ),
    minutes: v.number(),
    hourlyRateInr: v.optional(v.number()),
    billable: v.boolean(),
    description: v.string(),
    entryDate: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    await assertFirmMatter(ctx, args.firmId, args.matterId);
    const user = await ctx.db.get(userId);
    return ctx.db.insert("matterTimeEntries", {
      firmId: args.firmId,
      matterId: args.matterId,
      userId,
      userName: user?.name || "Advocate",
      workType: args.workType,
      minutes: Math.max(1, args.minutes),
      hourlyRateInr: args.hourlyRateInr,
      billable: args.billable,
      description: args.description.trim(),
      entryDate: args.entryDate.trim(),
      createdAt: Date.now(),
    });
  },
});

export const listTimeEntries = query({
  args: { firmId: v.id("firms"), matterId: v.optional(v.id("matters")) },
  handler: async (ctx, { firmId, matterId }) => {
    await requireFirmMember(ctx, firmId);
    if (matterId) await assertFirmMatter(ctx, firmId, matterId);
    const rows = matterId
      ? await ctx.db.query("matterTimeEntries").withIndex("by_matter", (q) => q.eq("matterId", matterId)).order("desc").collect()
      : await ctx.db.query("matterTimeEntries").withIndex("by_firm", (q) => q.eq("firmId", firmId)).order("desc").collect();
    return Promise.all(
      rows.map(async (e) => ({
        ...e,
        matterTitle: (await ctx.db.get(e.matterId))?.title ?? "Matter",
      })),
    );
  },
});

export const deleteTimeEntry = mutation({
  args: { entryId: v.id("matterTimeEntries") },
  handler: async (ctx, { entryId }) => {
    const row = await ctx.db.get(entryId);
    if (!row) throw new Error("Entry not found.");
    await requireFirmMember(ctx, row.firmId);
    await ctx.db.delete(entryId);
    return { ok: true };
  },
});

// ── Draft Versioning & Clause Library ────────────────────────────────────────

export const saveDraftVersion = mutation({
  args: {
    draftId: v.id("drafts"),
    changeNote: v.optional(v.string()),
  },
  handler: async (ctx, { draftId, changeNote }) => {
    const draft = await ctx.db.get(draftId);
    if (!draft) throw new Error("Draft not found.");
    const { userId } = await requireFirmMember(ctx, draft.firmId);
    const user = await ctx.db.get(userId);
    const existing = await ctx.db
      .query("draftVersions")
      .withIndex("by_draft", (q) => q.eq("draftId", draftId))
      .collect();
    const versionNumber = existing.length + 1;
    return ctx.db.insert("draftVersions", {
      draftId,
      firmId: draft.firmId,
      versionNumber,
      title: draft.title || draft.docType,
      content: draft.content,
      status: draft.status,
      savedBy: userId,
      savedByName: user?.name || "Advocate",
      changeNote: changeNote?.trim() || `Snapshot v${versionNumber}`,
      createdAt: Date.now(),
    });
  },
});

export const listDraftVersions = query({
  args: { draftId: v.id("drafts") },
  handler: async (ctx, { draftId }) => {
    const draft = await ctx.db.get(draftId);
    if (!draft) return [];
    await requireFirmMember(ctx, draft.firmId);
    return ctx.db
      .query("draftVersions")
      .withIndex("by_draft", (q) => q.eq("draftId", draftId))
      .order("desc")
      .collect();
  },
});

export const restoreDraftVersion = mutation({
  args: { versionId: v.id("draftVersions") },
  handler: async (ctx, { versionId }) => {
    const ver = await ctx.db.get(versionId);
    if (!ver) throw new Error("Draft version not found.");
    await requireFirmMember(ctx, ver.firmId);
    const draft = await ctx.db.get(ver.draftId);
    if (!draft || draft.firmId !== ver.firmId) {
      throw new Error("Draft does not belong to your firm.");
    }
    await ctx.db.patch(ver.draftId, {
      title: ver.title,
      content: ver.content,
      status: ver.status,
      updatedAt: Date.now(),
    });
    return { title: ver.title, content: ver.content, status: ver.status };
  },
});

export const listClauses = query({
  args: { firmId: v.id("firms") },
  handler: async (ctx, { firmId }) => {
    await requireFirmMember(ctx, firmId);
    const custom = await ctx.db
      .query("clauseLibrary")
      .withIndex("by_firm", (q) => q.eq("firmId", firmId))
      .order("desc")
      .collect();
    return [
      ...custom.map((c) => ({ ...c, isDefault: false })),
      ...DEFAULT_CLAUSES.map((c, idx) => ({
        _id: `default-${idx}`,
        ...c,
        isDefault: true,
      })),
    ];
  },
});

export const addCustomClause = mutation({
  args: {
    firmId: v.id("firms"),
    title: v.string(),
    category: v.string(),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    return ctx.db.insert("clauseLibrary", {
      firmId: args.firmId,
      title: args.title.trim(),
      category: args.category.trim(),
      body: args.body.trim(),
      createdBy: userId,
      createdAt: Date.now(),
    });
  },
});

// ── Client Onboarding & Availability Schedule ────────────────────────────────

export const submitClientOnboarding = mutation({
  args: {
    firmId: v.id("firms"),
    clientId: v.id("clients"),
    matterType: v.string(),
    factsSummary: v.string(),
    checklistCompleted: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    await requireFirmMember(ctx, args.firmId);
    const client = await assertFirmClient(ctx, args.firmId, args.clientId);
    return ctx.db.insert("clientOnboardings", {
      firmId: args.firmId,
      clientId: args.clientId,
      fullName: client.name,
      contact: client.phone || client.email || "Not specified",
      matterType: args.matterType.trim(),
      factsSummary: args.factsSummary.trim(),
      checklistCompleted: args.checklistCompleted,
      status: args.checklistCompleted.length >= 2 ? "completed" : "pending",
      createdAt: Date.now(),
    });
  },
});

export const listClientOnboardings = query({
  args: { firmId: v.id("firms") },
  handler: async (ctx, { firmId }) => {
    await requireFirmMember(ctx, firmId);
    return ctx.db
      .query("clientOnboardings")
      .withIndex("by_firm", (q) => q.eq("firmId", firmId))
      .order("desc")
      .collect();
  },
});

export const saveAvailabilitySettings = mutation({
  args: {
    availability: v.string(),
    weeklySchedule: v.array(
      v.object({
        day: v.string(),
        enabled: v.boolean(),
        startTime: v.string(),
        endTime: v.string(),
        slotMinutes: v.number(),
      }),
    ),
    blockedDates: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireAdvocate(ctx);
    const lp = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!lp) throw new Error("Lawyer profile not found.");
    await ctx.db.patch(lp._id, {
      availability: args.availability.trim(),
      weeklySchedule: args.weeklySchedule,
      blockedDates: args.blockedDates,
    });
    await createNotification(ctx, {
      userId,
      title: "Availability Schedule Updated",
      message: "Your weekly chamber schedule and blocked dates have been saved.",
      type: "system",
    });
    return { ok: true };
  },
});

export const saveSummaryAnnotation = mutation({
  args: {
    analysisId: v.id("documentAnalyses"),
    annotation: v.string(),
  },
  handler: async (ctx, { analysisId, annotation }) => {
    const { userId } = await requireAdvocate(ctx);
    const doc = await ctx.db.get(analysisId);
    if (!doc || doc.userId !== userId) throw new Error("Analysis not found.");
    await ctx.db.patch(analysisId, { advocateAnnotation: annotation.trim() });
    return { ok: true };
  },
});

// ── Professional Calendar Events (Meetings, Deadlines, Court Dates) ──────────

export const createCalendarEvent = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    title: v.string(),
    eventType: v.union(
      v.literal("meeting"),
      v.literal("court_date"),
      v.literal("deadline"),
      v.literal("reminder"),
    ),
    eventDate: v.string(),
    startTime: v.optional(v.string()),
    location: v.optional(v.string()),
    notes: v.optional(v.string()),
    reminderEnabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    if (args.matterId) await assertFirmMatter(ctx, args.firmId, args.matterId);
    const id = await ctx.db.insert("matterCalendarEvents", {
      firmId: args.firmId,
      matterId: args.matterId,
      title: args.title.trim(),
      eventType: args.eventType,
      eventDate: args.eventDate.trim(),
      startTime: args.startTime?.trim() || undefined,
      location: args.location?.trim() || undefined,
      notes: args.notes?.trim() || undefined,
      reminderEnabled: args.reminderEnabled,
      createdBy: userId,
      createdAt: Date.now(),
    });
    await audit(ctx, "calendar.create", `matterCalendarEvents/${id}`, args.firmId);
    return id;
  },
});

export const listFirmCalendarEvents = query({
  args: { firmId: v.id("firms") },
  handler: async (ctx, { firmId }) => {
    await requireFirmMember(ctx, firmId);
    const events = await ctx.db
      .query("matterCalendarEvents")
      .withIndex("by_firm", (q) => q.eq("firmId", firmId))
      .order("desc")
      .collect();
    return Promise.all(
      events.map(async (ev) => ({
        ...ev,
        matterTitle: ev.matterId ? ((await ctx.db.get(ev.matterId))?.title ?? "Matter") : "Chambers Event",
      })),
    );
  },
});

export const deleteCalendarEvent = mutation({
  args: { eventId: v.id("matterCalendarEvents") },
  handler: async (ctx, { eventId }) => {
    const ev = await ctx.db.get(eventId);
    if (!ev) throw new Error("Calendar event not found.");
    await requireFirmMember(ctx, ev.firmId);
    await ctx.db.delete(eventId);
    return { ok: true };
  },
});

// ── Advanced Legal Document Management System (DMS) ──────────────────────────

export const generateDocUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdvocate(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const addFirmDocument = mutation({
  args: {
    firmId: v.id("firms"),
    matterId: v.id("matters"),
    clientId: v.optional(v.id("clients")),
    title: v.string(),
    fileName: v.string(),
    type: v.string(),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    ocrText: v.optional(v.string()),
    sharingPermission: v.optional(v.union(v.literal("firm_only"), v.literal("shared_client"))),
    annotations: v.optional(v.string()),
    parentDocId: v.optional(v.id("documents")),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    const matter = await assertFirmMatter(ctx, args.firmId, args.matterId);
    if (args.clientId) await assertFirmClient(ctx, args.firmId, args.clientId);

    let versionNumber = 1;
    if (args.parentDocId) {
      const parent = await ctx.db.get(args.parentDocId);
      if (!parent || parent.firmId !== args.firmId) {
        throw new Error("Parent document does not belong to your firm.");
      }
      versionNumber = (parent.versionNumber ?? 1) + 1;
    }

    const id = await ctx.db.insert("documents", {
      firmId: args.firmId,
      matterId: args.matterId,
      clientId: args.clientId ?? matter.clientId,
      title: args.title.trim(),
      fileName: args.fileName.trim(),
      type: args.type,
      storageId: args.storageId,
      extractedTextStorageId: args.extractedTextStorageId,
      ocrText: args.ocrText?.slice(0, 6000),
      piiRedacted: false,
      versionNumber,
      parentDocId: args.parentDocId,
      sharingPermission: args.sharingPermission ?? "firm_only",
      annotations: args.annotations?.trim() || undefined,
      archived: false,
      createdAt: Date.now(),
      uploadedBy: userId,
    });
    await audit(ctx, "document.upload", `documents/${id}`, args.firmId, { versionNumber });
    return id;
  },
});

export const listFirmDocuments = query({
  args: {
    firmId: v.id("firms"),
    matterId: v.optional(v.id("matters")),
    includeArchived: v.optional(v.boolean()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireFirmMember(ctx, args.firmId);
    if (args.matterId) await assertFirmMatter(ctx, args.firmId, args.matterId);
    const rows = args.matterId
      ? await ctx.db
          .query("documents")
          .withIndex("by_matter", (q) => q.eq("matterId", args.matterId!))
          .order("desc")
          .collect()
      : await ctx.db
          .query("documents")
          .withIndex("by_firm", (q) => q.eq("firmId", args.firmId))
          .order("desc")
          .collect();

    let filtered = rows.filter((d) => (args.includeArchived ? true : !d.archived));
    if (args.search?.trim()) {
      const q = args.search.trim().toLowerCase();
      filtered = filtered.filter((d) =>
        [d.title, d.fileName, d.type, d.annotations, d.ocrText]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }

    return Promise.all(
      filtered.map(async (d) => {
        const [matter, client, fileUrl] = await Promise.all([
          ctx.db.get(d.matterId),
          d.clientId ? ctx.db.get(d.clientId) : Promise.resolve(null),
          d.storageId ? ctx.storage.getUrl(d.storageId) : Promise.resolve(undefined),
        ]);
        return {
          ...d,
          matterTitle: matter?.title ?? "Matter",
          clientName: client?.name,
          fileUrl,
        };
      }),
    );
  },
});

export const updateFirmDocumentMeta = mutation({
  args: {
    docId: v.id("documents"),
    sharingPermission: v.optional(v.union(v.literal("firm_only"), v.literal("shared_client"))),
    annotations: v.optional(v.string()),
    archived: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const doc = await ctx.db.get(args.docId);
    if (!doc) throw new Error("Document not found.");
    await requireFirmMember(ctx, doc.firmId);
    await ctx.db.patch(args.docId, {
      ...(args.sharingPermission !== undefined ? { sharingPermission: args.sharingPermission } : {}),
      ...(args.annotations !== undefined ? { annotations: args.annotations.trim() || undefined } : {}),
      ...(args.archived !== undefined ? { archived: args.archived } : {}),
    });
    await audit(ctx, "document.update", `documents/${args.docId}`, doc.firmId);
    return { ok: true };
  },
});

export const deleteFirmDocument = mutation({
  args: { docId: v.id("documents") },
  handler: async (ctx, { docId }) => {
    const doc = await ctx.db.get(docId);
    if (!doc) throw new Error("Document not found.");
    await requireFirmMember(ctx, doc.firmId);
    if (doc.storageId) await ctx.storage.delete(doc.storageId);
    if (doc.extractedTextStorageId) await ctx.storage.delete(doc.extractedTextStorageId);
    await ctx.db.delete(docId);
    return { ok: true };
  },
});
