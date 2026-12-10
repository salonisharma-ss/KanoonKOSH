import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { audit, createNotification, currentUserId, requireAdvocate, requireFirmMember } from "./model/access";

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
    const [matters, tasks, hearings, invoices, timeEntries, clients] = await Promise.all([
      ctx.db.query("matters").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterTasks").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterHearings").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterInvoices").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("matterTimeEntries").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
      ctx.db.query("clients").withIndex("by_firm", (q) => q.eq("firmId", firmId)).collect(),
    ]);

    const collectedRevenueInr = invoices
      .filter((i) => i.status === "paid")
      .reduce((sum, i) => sum + i.amountInr + i.taxInr, 0);
    const pendingRevenueInr = invoices
      .filter((i) => i.status === "sent" || i.status === "overdue")
      .reduce((sum, i) => sum + i.amountInr + i.taxInr, 0);

    const openTasks = tasks.filter((t) => t.status !== "completed");
    const upcomingHearings = hearings
      .filter((h) => h.status === "upcoming")
      .sort((a, b) => a.hearingDate.localeCompare(b.hearingDate));
    const totalBillableMinutes = timeEntries
      .filter((e) => e.billable)
      .reduce((sum, e) => sum + e.minutes, 0);

    return {
      clientsCount: clients.length,
      totalMatters: matters.length,
      pendingMatters: matters.filter((m) => m.status !== "closed").length,
      closedMatters: matters.filter((m) => m.status === "closed").length,
      openTasksCount: openTasks.length,
      urgentTasksCount: openTasks.filter((t) => t.priority === "urgent" || t.priority === "high").length,
      upcomingHearings: upcomingHearings.slice(0, 6),
      collectedRevenueInr,
      pendingRevenueInr,
      totalBillableHours: Math.round((totalBillableMinutes / 60) * 10) / 10,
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
    priority: v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent")),
    assignedToUserId: v.optional(v.id("users")),
    assignedToName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireFirmMember(ctx, args.firmId);
    const user = await ctx.db.get(userId);
    const id = await ctx.db.insert("matterTasks", {
      firmId: args.firmId,
      matterId: args.matterId,
      title: args.title.trim(),
      description: args.description?.trim() || undefined,
      assignedToUserId: args.assignedToUserId ?? userId,
      assignedToName: args.assignedToName?.trim() || user?.name || "Advocate",
      dueDate: args.dueDate?.trim() || undefined,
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
    const client = await ctx.db.get(args.clientId);
    if (!client) throw new Error("Client not found.");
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
    const userId = await currentUserId(ctx);
    if (!userId) throw new Error("Authentication required.");
    const doc = await ctx.db.get(analysisId);
    if (!doc || doc.userId !== userId) throw new Error("Analysis not found.");
    await ctx.db.patch(analysisId, { advocateAnnotation: annotation.trim() });
    return { ok: true };
  },
});
