import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { complete } from "./lib/llm";
import { redactPii } from "./lib/pii";
import {
  createNotification,
  currentUserId,
  requireCitizen,
  requireOnboardedUser,
} from "./model/access";

function extractDatesFromText(text: string): string[] {
  const matches = text.match(
    /\b(?:\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4})\b/gi,
  );
  return Array.from(new Set((matches ?? []).map((m) => m.trim()))).slice(0, 12);
}

function extractLegalProvisions(text: string): string[] {
  const matches = text.match(
    /\b(?:Section|Sec\.|Article|Art\.|Order|Rule)\s+\d+[A-Za-z0-9()/-]*(?:\s+(?:of|u\/s)\s+[A-Z][A-Za-z0-9\s,&]{2,40})?|\b(?:BNS|BNSS|BSA|IPC|CrPC|CPC|NI Act|IT Act|CPA|DPDP|RERA)\b/gi,
  );
  return Array.from(new Set((matches ?? []).map((m) => m.trim()))).slice(0, 15);
}

function parseJsonObject(raw: string): Record<string, any> | null {
  const cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s === -1 || e <= s) return null;
  try {
    return JSON.parse(cleaned.slice(s, e + 1));
  } catch {
    return null;
  }
}

async function logCaseEvent(
  ctx: any,
  args: {
    caseId: Id<"citizenCases">;
    citizenUserId: Id<"users">;
    actorRole: "citizen" | "advocate" | "system";
    actorName: string;
    eventType: string;
    title: string;
    detail: string;
  },
) {
  await ctx.db.insert("citizenCaseEvents", {
    ...args,
    createdAt: Date.now(),
  });
  await ctx.db.patch(args.caseId, {
    lastActivitySummary: args.title,
    updatedAt: Date.now(),
  });
}

export const createCase = mutation({
  args: {
    title: v.string(),
    category: v.string(),
    description: v.string(),
    nextHearingDate: v.optional(v.string()),
    courtName: v.optional(v.string()),
    caseNumber: v.optional(v.string()),
    assignedLawyerName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    const now = Date.now();
    const cleanTitle = args.title.trim();
    const id = await ctx.db.insert("citizenCases", {
      citizenUserId: userId,
      title: cleanTitle,
      category: args.category.trim(),
      description: args.description.trim(),
      status: args.assignedLawyerName?.trim() ? "counsel_assigned" : "open",
      assignedLawyerName: args.assignedLawyerName?.trim() || undefined,
      courtName: args.courtName?.trim() || undefined,
      caseNumber: args.caseNumber?.trim() || undefined,
      nextHearingDate: args.nextHearingDate?.trim() || undefined,
      lastActivitySummary: "Case registered in Citizen Workspace",
      createdAt: now,
      updatedAt: now,
    });

    await logCaseEvent(ctx, {
      caseId: id,
      citizenUserId: userId,
      actorRole: "citizen",
      actorName: profile.displayName || "Citizen",
      eventType: "case_created",
      title: "Case Registered",
      detail: `Matter "${cleanTitle}" (${args.category.trim()}) created.${
        args.nextHearingDate ? ` Initial hearing/deadline: ${args.nextHearingDate}.` : ""
      }`,
    });

    if (args.nextHearingDate?.trim()) {
      await ctx.db.insert("citizenCaseHearings", {
        caseId: id,
        citizenUserId: userId,
        hearingDate: args.nextHearingDate.trim(),
        courtName: args.courtName?.trim() || "District / Relevant Forum",
        caseNumber: args.caseNumber?.trim() || undefined,
        stage: "Initial Appearance / Notice",
        purpose: "Scheduled initial date",
        status: "upcoming",
        reminderEnabled: true,
        createdAt: now,
      });
    }

    await createNotification(ctx, {
      userId,
      title: "Legal Matter Created",
      message: `"${cleanTitle}" has been added to My Cases with timeline & intelligence tracking.`,
      type: "case",
      link: "/user-dashboard",
    });
    return id;
  },
});

export const listMyCases = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("citizenCases")
      .withIndex("by_citizen", (q) => q.eq("citizenUserId", userId))
      .order("desc")
      .collect();
  },
});

function computeCaseProgress(status: string, explicit?: number): number {
  if (typeof explicit === "number") return Math.min(100, Math.max(0, Math.round(explicit)));
  if (status === "closed") return 100;
  if (status === "counsel_assigned") return 65;
  if (status === "in_review") return 40;
  return 20;
}

export const getCaseWorkspace = query({
  args: { caseId: v.id("citizenCases") },
  handler: async (ctx, { caseId }) => {
    const { userId } = await requireOnboardedUser(ctx);
    const caseItem = await ctx.db.get(caseId);
    if (!caseItem || (caseItem.citizenUserId !== userId && caseItem.lawyerUserId !== userId)) {
      throw new Error("Case not found or unauthorized.");
    }
    const isCitizenOwner = caseItem.citizenUserId === userId;

    const [events, hearings, vaultDocs, rawNotes, linkedAnalyses] = await Promise.all([
      ctx.db
        .query("citizenCaseEvents")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .order("desc")
        .collect(),
      ctx.db
        .query("citizenCaseHearings")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .order("desc")
        .collect(),
      ctx.db
        .query("citizenVaultDocs")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .order("desc")
        .collect(),
      ctx.db
        .query("citizenCaseNotes")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .order("desc")
        .collect(),
      ctx.db
        .query("documentAnalyses")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .order("desc")
        .collect(),
    ]);

    const notes = rawNotes.filter(
      (n) => isCitizenOwner || n.visibility === "shared_counsel" || n.authorUserId === userId,
    );

    const vaultDocsWithUrls = await Promise.all(
      vaultDocs.map(async (d) => ({
        ...d,
        fileUrl: d.storageId ? await ctx.storage.getUrl(d.storageId) : undefined,
      })),
    );

    return {
      caseItem: {
        ...caseItem,
        progressPercent: computeCaseProgress(caseItem.status, caseItem.progressPercent),
      },
      events,
      hearings,
      vaultDocs: vaultDocsWithUrls,
      notes,
      linkedAnalyses: linkedAnalyses.map(({ extractedText: _omit, ...rest }) => rest),
    };
  },
});

export const updateCaseStatus = mutation({
  args: {
    caseId: v.id("citizenCases"),
    status: v.union(
      v.literal("open"),
      v.literal("in_review"),
      v.literal("counsel_assigned"),
      v.literal("closed"),
    ),
    note: v.optional(v.string()),
    progressPercent: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) {
      throw new Error("Case not found or unauthorized.");
    }
    const progressPercent = computeCaseProgress(args.status, args.progressPercent);
    await ctx.db.patch(args.caseId, {
      status: args.status,
      progressPercent,
      archived: args.status === "closed" ? item.archived : false,
      updatedAt: Date.now(),
    });
    await logCaseEvent(ctx, {
      caseId: args.caseId,
      citizenUserId: userId,
      actorRole: "citizen",
      actorName: profile.displayName || "Citizen",
      eventType: "status_updated",
      title: `Status Changed to ${args.status.replace("_", " ").toUpperCase()}`,
      detail: args.note?.trim() || `Case status updated from ${item.status} to ${args.status}.`,
    });
    await createNotification(ctx, {
      userId,
      title: "Case Status Updated",
      message: `"${item.title}" is now marked ${args.status.replace("_", " ")}.`,
      type: "case",
      link: "/user-dashboard",
    });
    return { ok: true };
  },
});

export const updateCaseDetails = mutation({
  args: {
    caseId: v.id("citizenCases"),
    courtName: v.optional(v.string()),
    caseNumber: v.optional(v.string()),
    assignedLawyerName: v.optional(v.string()),
    lawyerUserId: v.optional(v.id("users")),
    progressPercent: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) {
      throw new Error("Case not found or unauthorized.");
    }
    const nextAssignedName = args.assignedLawyerName?.trim() || undefined;
    const nextStatus =
      nextAssignedName && item.status === "open" ? ("counsel_assigned" as const) : item.status;
    await ctx.db.patch(args.caseId, {
      courtName: args.courtName?.trim() || undefined,
      caseNumber: args.caseNumber?.trim() || undefined,
      assignedLawyerName: nextAssignedName,
      lawyerUserId: args.lawyerUserId ?? item.lawyerUserId,
      status: nextStatus,
      progressPercent: computeCaseProgress(nextStatus, args.progressPercent),
      updatedAt: Date.now(),
    });
    await logCaseEvent(ctx, {
      caseId: args.caseId,
      citizenUserId: userId,
      actorRole: "citizen",
      actorName: profile.displayName || "Citizen",
      eventType: "details_updated",
      title: "Court / Counsel Details Updated",
      detail: `Court: ${args.courtName || "N/A"}, Case No: ${args.caseNumber || "N/A"}, Advocate: ${nextAssignedName || "Unassigned"}.`,
    });
    return { ok: true };
  },
});

export const addCaseDeadline = mutation({
  args: {
    caseId: v.id("citizenCases"),
    title: v.string(),
    dueDate: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) throw new Error("Case not found.");
    const title = args.title.trim();
    const dueDate = args.dueDate.trim();
    if (!title || !dueDate) throw new Error("Deadline title and date are required.");
    const next = [
      ...(item.importantDeadlines ?? []),
      { id: `${Date.now()}`, title, dueDate, completed: false },
    ];
    await ctx.db.patch(args.caseId, { importantDeadlines: next, updatedAt: Date.now() });
    await logCaseEvent(ctx, {
      caseId: args.caseId,
      citizenUserId: userId,
      actorRole: "citizen",
      actorName: profile.displayName || "Citizen",
      eventType: "deadline_added",
      title: `Deadline Added: ${dueDate}`,
      detail: title,
    });
    return { ok: true };
  },
});

export const toggleCaseDeadline = mutation({
  args: { caseId: v.id("citizenCases"), deadlineId: v.string() },
  handler: async (ctx, args) => {
    const { userId } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) throw new Error("Case not found.");
    const next = (item.importantDeadlines ?? []).map((d) =>
      d.id === args.deadlineId ? { ...d, completed: !d.completed } : d,
    );
    await ctx.db.patch(args.caseId, { importantDeadlines: next, updatedAt: Date.now() });
    return { ok: true };
  },
});

export const addCaseNote = mutation({
  args: {
    caseId: v.id("citizenCases"),
    visibility: v.union(v.literal("private"), v.literal("shared_counsel")),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireOnboardedUser(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || (item.citizenUserId !== userId && item.lawyerUserId !== userId)) {
      throw new Error("Case not found or unauthorized.");
    }
    const body = args.body.trim();
    if (!body) throw new Error("Note content cannot be empty.");
    const authorRole = item.citizenUserId === userId ? ("citizen" as const) : ("advocate" as const);
    const authorName = profile?.displayName || (authorRole === "advocate" ? "Assigned Advocate" : "Citizen");
    await ctx.db.insert("citizenCaseNotes", {
      caseId: args.caseId,
      citizenUserId: item.citizenUserId,
      authorUserId: userId,
      authorRole,
      authorName,
      visibility: args.visibility,
      body,
      createdAt: Date.now(),
    });
    await logCaseEvent(ctx, {
      caseId: args.caseId,
      citizenUserId: item.citizenUserId,
      actorRole: authorRole,
      actorName: authorName,
      eventType: "note_added",
      title: args.visibility === "shared_counsel" ? "Shared Case Note Added" : "Private Workspace Note Added",
      detail: body.slice(0, 140),
    });
    return { ok: true };
  },
});

export const closeAndArchiveCase = mutation({
  args: {
    caseId: v.id("citizenCases"),
    closureSummary: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) throw new Error("Case not found or unauthorized.");
    const summary = args.closureSummary.trim();
    if (!summary) throw new Error("Please enter a concise closure & outcome note before archiving.");
    const now = Date.now();
    await ctx.db.patch(args.caseId, {
      status: "closed",
      archived: true,
      progressPercent: 100,
      closureSummary: summary,
      closedAt: now,
      updatedAt: now,
    });
    await logCaseEvent(ctx, {
      caseId: args.caseId,
      citizenUserId: userId,
      actorRole: "citizen",
      actorName: profile.displayName || "Citizen",
      eventType: "case_archived",
      title: "Case Closed & Archived",
      detail: summary,
    });
    await createNotification(ctx, {
      userId,
      title: "Case Closed & Archived",
      message: `"${item.title}" has been archived with closure summary and full report access.`,
      type: "case",
      link: "/user-dashboard?tab=cases",
    });
    return { ok: true };
  },
});

export const updateCaseHearingDate = mutation({
  args: {
    caseId: v.id("citizenCases"),
    nextHearingDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) {
      throw new Error("Case not found or unauthorized.");
    }
    await ctx.db.patch(args.caseId, {
      nextHearingDate: args.nextHearingDate?.trim() || undefined,
      updatedAt: Date.now(),
    });
    await logCaseEvent(ctx, {
      caseId: args.caseId,
      citizenUserId: userId,
      actorRole: "citizen",
      actorName: profile.displayName || "Citizen",
      eventType: "hearing_updated",
      title: "Next Hearing Date Updated",
      detail: args.nextHearingDate
        ? `Next scheduled date set to ${args.nextHearingDate}.`
        : "Scheduled hearing date cleared.",
    });
    return { ok: true };
  },
});

export const deleteCase = mutation({
  args: { caseId: v.id("citizenCases") },
  handler: async (ctx, { caseId }) => {
    const { userId } = await requireCitizen(ctx);
    const item = await ctx.db.get(caseId);
    if (!item || item.citizenUserId !== userId) {
      throw new Error("Case not found or unauthorized.");
    }
    const [hearings, events, notes, docs] = await Promise.all([
      ctx.db.query("citizenCaseHearings").withIndex("by_case", (q) => q.eq("caseId", caseId)).collect(),
      ctx.db.query("citizenCaseEvents").withIndex("by_case", (q) => q.eq("caseId", caseId)).collect(),
      ctx.db.query("citizenCaseNotes").withIndex("by_case", (q) => q.eq("caseId", caseId)).collect(),
      ctx.db.query("citizenVaultDocs").withIndex("by_case", (q) => q.eq("caseId", caseId)).collect(),
    ]);
    for (const h of hearings) await ctx.db.delete(h._id);
    for (const e of events) await ctx.db.delete(e._id);
    for (const n of notes) await ctx.db.delete(n._id);
    for (const d of docs) {
      if (d.storageId) await ctx.storage.delete(d.storageId).catch(() => undefined);
      if (d.extractedTextStorageId) {
        await ctx.storage.delete(d.extractedTextStorageId).catch(() => undefined);
      }
      await ctx.db.delete(d._id);
    }
    await ctx.db.delete(caseId);
    return { ok: true };
  },
});

// ── Hearing Calendar & Reminders ─────────────────────────────────────────────

export const addCaseHearing = mutation({
  args: {
    caseId: v.id("citizenCases"),
    hearingDate: v.string(),
    courtName: v.string(),
    caseNumber: v.optional(v.string()),
    stage: v.optional(v.string()),
    purpose: v.string(),
    notes: v.optional(v.string()),
    reminderEnabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    const item = await ctx.db.get(args.caseId);
    if (!item || item.citizenUserId !== userId) {
      throw new Error("Case not found or unauthorized.");
    }
    const id = await ctx.db.insert("citizenCaseHearings", {
      caseId: args.caseId,
      citizenUserId: userId,
      hearingDate: args.hearingDate.trim(),
      courtName: args.courtName.trim(),
      caseNumber: args.caseNumber?.trim() || item.caseNumber,
      stage: args.stage?.trim() || undefined,
      purpose: args.purpose.trim(),
      notes: args.notes?.trim() || undefined,
      status: "upcoming",
      reminderEnabled: args.reminderEnabled ?? true,
      createdAt: Date.now(),
    });
    await ctx.db.patch(args.caseId, {
      nextHearingDate: args.hearingDate.trim(),
      updatedAt: Date.now(),
    });
    await logCaseEvent(ctx, {
      caseId: args.caseId,
      citizenUserId: userId,
      actorRole: "citizen",
      actorName: profile.displayName || "Citizen",
      eventType: "hearing_added",
      title: `Hearing Scheduled (${args.hearingDate.trim()})`,
      detail: `${args.courtName.trim()} — ${args.purpose.trim()}`,
    });
    await createNotification(ctx, {
      userId,
      title: "Hearing Reminder Scheduled",
      message: `${item.title} hearing on ${args.hearingDate.trim()} at ${args.courtName.trim()}.`,
      type: "case",
      link: "/user-dashboard",
    });
    return id;
  },
});

export const updateHearingEntry = mutation({
  args: {
    hearingId: v.id("citizenCaseHearings"),
    status: v.optional(v.union(v.literal("upcoming"), v.literal("completed"), v.literal("adjourned"))),
    reminderEnabled: v.optional(v.boolean()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    const h = await ctx.db.get(args.hearingId);
    if (!h || h.citizenUserId !== userId) throw new Error("Hearing record not found.");
    await ctx.db.patch(args.hearingId, {
      ...(args.status ? { status: args.status } : {}),
      ...(args.reminderEnabled !== undefined ? { reminderEnabled: args.reminderEnabled } : {}),
      ...(args.notes !== undefined ? { notes: args.notes } : {}),
    });
    if (args.status) {
      await logCaseEvent(ctx, {
        caseId: h.caseId,
        citizenUserId: userId,
        actorRole: "citizen",
        actorName: profile.displayName || "Citizen",
        eventType: "hearing_status",
        title: `Hearing (${h.hearingDate}) marked ${args.status}`,
        detail: args.notes || `${h.courtName} hearing updated to ${args.status}.`,
      });
    }
    return { ok: true };
  },
});

export const listMyHearings = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    const hearings = await ctx.db
      .query("citizenCaseHearings")
      .withIndex("by_citizen", (q) => q.eq("citizenUserId", userId))
      .order("desc")
      .collect();
    return Promise.all(
      hearings.map(async (h) => ({
        ...h,
        caseTitle: (await ctx.db.get(h.caseId))?.title ?? "Case Matter",
      })),
    );
  },
});

// ── Document Vault, Case Folders & Versioning ────────────────────────────────

export const generateVaultUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireOnboardedUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const addVaultDoc = mutation({
  args: {
    caseId: v.optional(v.id("citizenCases")),
    folder: v.union(
      v.literal("notices"),
      v.literal("agreements"),
      v.literal("judgments"),
      v.literal("pleadings"),
      v.literal("identity"),
      v.literal("other"),
    ),
    title: v.string(),
    fileName: v.string(),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    extractedPreview: v.optional(v.string()),
    parentDocId: v.optional(v.id("citizenVaultDocs")),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireCitizen(ctx);
    if (args.caseId) {
      const c = await ctx.db.get(args.caseId);
      if (!c || c.citizenUserId !== userId) throw new Error("Case not found.");
    }

    let versionNumber = 1;
    if (args.parentDocId) {
      const parent = await ctx.db.get(args.parentDocId);
      if (parent && parent.citizenUserId === userId) {
        versionNumber = (parent.versionNumber || 1) + 1;
      }
    } else {
      // Check if document with same title exists in same case/folder to auto-increment version
      const existing = await ctx.db
        .query("citizenVaultDocs")
        .withIndex("by_citizen", (q) => q.eq("citizenUserId", userId))
        .collect();
      const sameTitle = existing.filter(
        (d) =>
          d.title.toLowerCase() === args.title.trim().toLowerCase() &&
          (d.caseId ?? null) === (args.caseId ?? null),
      );
      if (sameTitle.length > 0) {
        versionNumber = Math.max(...sameTitle.map((d) => d.versionNumber)) + 1;
      }
    }

    const preview = (args.extractedPreview || "").slice(0, 8000);
    const importantDates = extractDatesFromText(preview);
    const legalProvisions = extractLegalProvisions(preview);
    const now = Date.now();

    const docId = await ctx.db.insert("citizenVaultDocs", {
      citizenUserId: userId,
      caseId: args.caseId,
      folder: args.folder,
      title: args.title.trim(),
      fileName: args.fileName.trim(),
      storageId: args.storageId,
      extractedTextStorageId: args.extractedTextStorageId,
      extractedPreview: preview.slice(0, 1200) || undefined,
      importantDates,
      legalProvisions,
      versionNumber,
      parentDocId: args.parentDocId,
      createdAt: now,
      updatedAt: now,
    });

    if (args.caseId) {
      await logCaseEvent(ctx, {
        caseId: args.caseId,
        citizenUserId: userId,
        actorRole: "citizen",
        actorName: profile.displayName || "Citizen",
        eventType: "document_uploaded",
        title: `Document Uploaded (v${versionNumber}): ${args.title.trim()}`,
        detail: `Folder: ${args.folder.toUpperCase()} · ${args.fileName.trim()}${
          importantDates.length ? ` · Dates found: ${importantDates.slice(0, 3).join(", ")}` : ""
        }`,
      });
    }

    return docId;
  },
});

export const listMyVaultDocs = query({
  args: {
    caseId: v.optional(v.id("citizenCases")),
    folder: v.optional(v.string()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    const all = await ctx.db
      .query("citizenVaultDocs")
      .withIndex("by_citizen", (q) => q.eq("citizenUserId", userId))
      .order("desc")
      .collect();

    const q = (args.search || "").trim().toLowerCase();
    const filtered = all.filter((d) => {
      if (args.caseId && d.caseId !== args.caseId) return false;
      if (args.folder && args.folder !== "all" && d.folder !== args.folder) return false;
      if (q) {
        const hay = [
          d.title,
          d.fileName,
          d.folder,
          d.extractedPreview || "",
          d.importantDates.join(" "),
          d.legalProvisions.join(" "),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return Promise.all(
      filtered.map(async (d) => ({
        ...d,
        fileUrl: d.storageId ? await ctx.storage.getUrl(d.storageId) : undefined,
        caseTitle: d.caseId ? ((await ctx.db.get(d.caseId))?.title ?? "Case") : undefined,
      })),
    );
  },
});

export const deleteVaultDoc = mutation({
  args: { docId: v.id("citizenVaultDocs") },
  handler: async (ctx, { docId }) => {
    const { userId } = await requireCitizen(ctx);
    const doc = await ctx.db.get(docId);
    if (!doc || doc.citizenUserId !== userId) throw new Error("Document not found.");
    if (doc.storageId) await ctx.storage.delete(doc.storageId).catch(() => undefined);
    if (doc.extractedTextStorageId) {
      await ctx.storage.delete(doc.extractedTextStorageId).catch(() => undefined);
    }
    await ctx.db.delete(docId);
    return { ok: true };
  },
});

// ── Activity Feed ────────────────────────────────────────────────────────────

export const listMyActivity = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    const events = await ctx.db
      .query("citizenCaseEvents")
      .withIndex("by_citizen", (q) => q.eq("citizenUserId", userId))
      .order("desc")
      .take(40);
    return Promise.all(
      events.map(async (e) => ({
        ...e,
        caseTitle: (await ctx.db.get(e.caseId))?.title ?? "Legal Matter",
      })),
    );
  },
});

// ── Internal helpers + AI Case Intelligence & Document Assistant ─────────────

export const loadCaseContextInternal = internalQuery({
  args: { caseId: v.id("citizenCases"), userId: v.id("users") },
  handler: async (ctx, { caseId, userId }) => {
    const c = await ctx.db.get(caseId);
    if (!c || c.citizenUserId !== userId) throw new Error("Case not found.");
    const [events, hearings, docs] = await Promise.all([
      ctx.db.query("citizenCaseEvents").withIndex("by_case", (q) => q.eq("caseId", caseId)).order("desc").take(15),
      ctx.db.query("citizenCaseHearings").withIndex("by_case", (q) => q.eq("caseId", caseId)).order("desc").take(10),
      ctx.db.query("citizenVaultDocs").withIndex("by_case", (q) => q.eq("caseId", caseId)).order("desc").take(10),
    ]);
    return { caseItem: c, events, hearings, docs };
  },
});

export const saveCaseIntelligenceInternal = internalMutation({
  args: {
    caseId: v.id("citizenCases"),
    citizenUserId: v.id("users"),
    intelligence: v.object({
      about: v.string(),
      happenedSoFar: v.string(),
      availableDocs: v.array(v.string()),
      importantDates: v.array(v.string()),
      nextHearing: v.string(),
      legalProvisions: v.array(v.string()),
      questionsForAdvocate: v.array(v.string()),
      generatedAt: v.number(),
    }),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.caseId, {
      aiIntelligence: args.intelligence,
      updatedAt: Date.now(),
    });
    await logCaseEvent(ctx, {
      caseId: args.caseId,
      citizenUserId: args.citizenUserId,
      actorRole: "system",
      actorName: "KanoonKOSH Case Intelligence",
      eventType: "ai_intelligence",
      title: "AI Case Intelligence Refreshed",
      detail: "Generated plain-language case explanation, dates, provisions, and advocate consultation checklist.",
    });
  },
});

export const explainCaseWithAi = action({
  args: { caseId: v.id("citizenCases") },
  handler: async (
    ctx,
    { caseId },
  ): Promise<{
    about: string;
    happenedSoFar: string;
    availableDocs: string[];
    importantDates: string[];
    nextHearing: string;
    legalProvisions: string[];
    questionsForAdvocate: string[];
    generatedAt: number;
  }> => {
    const userId: Id<"users"> = await ctx.runQuery(
      internal.citizenCases.assertCitizenUserInternal,
      {},
    );

    const data: any = await ctx.runQuery(internal.citizenCases.loadCaseContextInternal, {
      caseId,
      userId,
    });

    const docExcerpts: string[] = [];
    const collectedDates = new Set<string>();
    const collectedProvisions = new Set<string>();

    for (const d of data.docs.slice(0, 5)) {
      d.importantDates.forEach((dt: string) => collectedDates.add(dt));
      d.legalProvisions.forEach((pr: string) => collectedProvisions.add(pr));
      if (d.extractedTextStorageId) {
        const blob = await ctx.storage.get(d.extractedTextStorageId);
        if (blob) {
          const text = (await blob.text()).slice(0, 4000);
          docExcerpts.push(`[${d.title} (${d.folder} v${d.versionNumber})]:\n${text}`);
        }
      } else if (d.extractedPreview) {
        docExcerpts.push(`[${d.title} (${d.folder} v${d.versionNumber})]:\n${d.extractedPreview}`);
      }
    }

    if (data.caseItem.nextHearingDate) collectedDates.add(data.caseItem.nextHearingDate);
    data.hearings.forEach((h: any) => collectedDates.add(`${h.hearingDate} (${h.purpose})`));

    const safePrompt = redactPii(
      `CASE TITLE: ${data.caseItem.title}\n` +
        `CATEGORY: ${data.caseItem.category}\n` +
        `STATUS: ${data.caseItem.status}\n` +
        `COURT: ${data.caseItem.courtName || "Not specified"} | CASE NO: ${data.caseItem.caseNumber || "Not specified"}\n` +
        `NEXT HEARING: ${data.caseItem.nextHearingDate || "Not scheduled"}\n` +
        `DESCRIPTION: ${data.caseItem.description}\n\n` +
        `TIMELINE EVENTS:\n${data.events.map((e: any) => `- ${e.title}: ${e.detail}`).join("\n")}\n\n` +
        `HEARINGS:\n${data.hearings.map((h: any) => `- ${h.hearingDate} (${h.courtName}): ${h.purpose} [${h.status}]`).join("\n")}\n\n` +
        `DOCUMENTS:\n${docExcerpts.join("\n\n") || "No documents uploaded yet."}`,
    ).text;

    const system = `You are KanoonKOSH's Informational Case Intelligence Assistant for Indian citizens.
Explain the citizen's case clearly in plain, jargon-free language. Keep strictly informational (NOT legal advice).
Return STRICT VALID JSON ONLY:
{
  "about": "Plain-language explanation of what this case is about",
  "happenedSoFar": "Clear summary of events & filings so far",
  "importantDates": ["date 1", "date 2"],
  "nextHearing": "Clear description of the next scheduled hearing or deadline",
  "legalProvisions": ["Relevant Indian Act / Section mentioned or applicable"],
  "questionsForAdvocate": ["Practical question 1 to ask your advocate", "question 2", "question 3", "question 4"]
}`;

    const llmRes = await complete("general", system, safePrompt);

    const parsed = parseJsonObject(llmRes.text);
    const availableDocs =
      data.docs.length > 0
        ? data.docs.map((d: any) => `${d.title} (${d.folder}, v${d.versionNumber})`)
        : ["No documents uploaded to this case folder yet."];

    const fallbackDates = Array.from(collectedDates);
    const fallbackProvisions = Array.from(collectedProvisions);

    const intelligence = {
      about:
        parsed?.about ||
        `This is a ${data.caseItem.category} matter titled "${data.caseItem.title}". ${data.caseItem.description}`,
      happenedSoFar:
        parsed?.happenedSoFar ||
        (data.events.length
          ? data.events
              .slice(0, 4)
              .reverse()
              .map((e: any) => `${e.title}: ${e.detail}`)
              .join(" ")
          : "The case has been registered in your Citizen Workspace and is awaiting next steps."),
      availableDocs,
      importantDates:
        Array.isArray(parsed?.importantDates) && parsed.importantDates.length > 0
          ? parsed.importantDates.slice(0, 8)
          : fallbackDates.length > 0
            ? fallbackDates
            : ["No specific court or notice dates recorded yet."],
      nextHearing:
        parsed?.nextHearing ||
        (data.caseItem.nextHearingDate
          ? `Next hearing / deadline is scheduled for ${data.caseItem.nextHearingDate}${
              data.caseItem.courtName ? ` at ${data.caseItem.courtName}` : ""
            }.`
          : "No upcoming hearing date is currently scheduled."),
      legalProvisions:
        Array.isArray(parsed?.legalProvisions) && parsed.legalProvisions.length > 0
          ? parsed.legalProvisions.slice(0, 8)
          : fallbackProvisions.length > 0
            ? fallbackProvisions
            : [`General ${data.caseItem.category} framework`],
      questionsForAdvocate:
        Array.isArray(parsed?.questionsForAdvocate) && parsed.questionsForAdvocate.length > 0
          ? parsed.questionsForAdvocate.slice(0, 6)
          : [
              "What exact relief or outcome are we seeking at the current stage?",
              "Are all mandatory notices, limitation timelines, and supporting documents filed?",
              "What should I prepare before the next scheduled hearing date?",
              "What are the expected timelines and estimated costs for the next stage?",
            ],
      generatedAt: Date.now(),
    };

    await ctx.runMutation(internal.citizenCases.saveCaseIntelligenceInternal, {
      caseId,
      citizenUserId: userId,
      intelligence,
    });

    return intelligence;
  },
});

export const askCaseAssistant = action({
  args: {
    caseId: v.id("citizenCases"),
    question: v.string(),
  },
  handler: async (
    ctx,
    { caseId, question },
  ): Promise<{ answer: string; docsReferenced: string[] }> => {
    const userId: Id<"users"> = await ctx.runQuery(
      internal.citizenCases.assertCitizenUserInternal,
      {},
    );

    const data: any = await ctx.runQuery(internal.citizenCases.loadCaseContextInternal, {
      caseId,
      userId,
    });

    const docSnippets: string[] = [];
    for (const d of data.docs.slice(0, 5)) {
      if (d.extractedTextStorageId) {
        const blob = await ctx.storage.get(d.extractedTextStorageId);
        if (blob) {
          docSnippets.push(`[${d.title}]:\n${(await blob.text()).slice(0, 4000)}`);
        }
      } else if (d.extractedPreview) {
        docSnippets.push(`[${d.title}]:\n${d.extractedPreview}`);
      }
    }

    const safePrompt = redactPii(
      `CASE: ${data.caseItem.title} (${data.caseItem.category}, Status: ${data.caseItem.status})\n` +
        `NEXT HEARING: ${data.caseItem.nextHearingDate || "Not scheduled"}\n` +
        `DESCRIPTION: ${data.caseItem.description}\n\n` +
        `CASE DOCUMENTS:\n${docSnippets.join("\n\n") || "No documents uploaded yet."}\n\n` +
        `USER QUESTION: ${question}`,
    ).text;

    const system = `You are KanoonKOSH's Citizen Case Assistant. Answer the citizen's question in simple, clear English using their case description, hearing dates, and uploaded case documents. Always conclude with a brief note stating that this explanation is informational and not a substitute for formal advice from a qualified advocate.`;

    const res = await complete("general", system, safePrompt);

    return {
      answer:
        res.text +
        "\n\n*Informational Note: This explanation is generated for awareness and case preparation only and is not a substitute for advice from a qualified advocate.*",
      docsReferenced: data.docs.map((d: any) => d.title),
    };
  },
});

export const currentAuthUserIdInternal = internalQuery({
  args: {},
  handler: async (ctx) => currentUserId(ctx),
});

export const assertCitizenUserInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireCitizen(ctx);
    return userId;
  },
});

// ── Support Centre & Privacy Governance ──────────────────────────────────────

export const createSupportTicket = mutation({
  args: {
    subject: v.string(),
    category: v.string(),
    priority: v.union(v.literal("low"), v.literal("normal"), v.literal("high")),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireOnboardedUser(ctx);
    const now = Date.now();
    const id = await ctx.db.insert("supportTickets", {
      userId,
      userRole: profile.accountType,
      subject: args.subject.trim(),
      category: args.category.trim(),
      priority: args.priority,
      description: args.description.trim(),
      status: "open",
      createdAt: now,
      updatedAt: now,
    });
    await createNotification(ctx, {
      userId,
      title: "Support Ticket Raised",
      message: `Your support request "${args.subject.trim()}" is registered and under review.`,
      type: "system",
    });
    return id;
  },
});

export const listMySupportTickets = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("supportTickets")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
  },
});

export const updatePrivacyControls = mutation({
  args: {
    aiProcessing: v.boolean(),
    lawyerDiscovery: v.boolean(),
    analytics: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { userId, profile } = await requireOnboardedUser(ctx);
    const now = Date.now();
    await ctx.db.patch(profile._id, {
      consentSettings: { ...args, updatedAt: now },
    });
    await ctx.db.insert("privacyRequests", {
      userId,
      requestType: "consent_update",
      status: "completed",
      notes: `AI=${args.aiProcessing}, Discovery=${args.lawyerDiscovery}, Analytics=${args.analytics}`,
      createdAt: now,
    });
    return { ok: true };
  },
});

export const exportMyPersonalData = mutation({
  args: {},
  handler: async (ctx) => {
    const { userId, profile } = await requireOnboardedUser(ctx);
    const [cases, hearings, vaultDocs, bookings, tickets] = await Promise.all([
      ctx.db.query("citizenCases").withIndex("by_citizen", (q) => q.eq("citizenUserId", userId)).collect(),
      ctx.db.query("citizenCaseHearings").withIndex("by_citizen", (q) => q.eq("citizenUserId", userId)).collect(),
      ctx.db.query("citizenVaultDocs").withIndex("by_citizen", (q) => q.eq("citizenUserId", userId)).collect(),
      ctx.db.query("bookings").withIndex("by_citizen", (q) => q.eq("citizenUserId", userId)).collect(),
      ctx.db.query("supportTickets").withIndex("by_user", (q) => q.eq("userId", userId)).collect(),
    ]);

    await ctx.db.insert("privacyRequests", {
      userId,
      requestType: "data_export",
      status: "completed",
      notes: "Self-service JSON archive downloaded",
      createdAt: Date.now(),
    });

    return {
      exportedAt: new Date().toISOString(),
      profile,
      cases,
      hearings,
      vaultDocuments: vaultDocs.map((d) => ({
        title: d.title,
        folder: d.folder,
        fileName: d.fileName,
        versionNumber: d.versionNumber,
        importantDates: d.importantDates,
        legalProvisions: d.legalProvisions,
      })),
      bookings,
      supportTickets: tickets,
    };
  },
});

export const requestAccountDeletion = mutation({
  args: { reason: v.optional(v.string()) },
  handler: async (ctx, { reason }) => {
    const { userId, profile } = await requireOnboardedUser(ctx);
    const now = Date.now();
    await ctx.db.patch(profile._id, { deletionRequestedAt: now });
    await ctx.db.insert("privacyRequests", {
      userId,
      requestType: "account_deletion",
      status: "queued",
      notes: reason?.trim() || "User requested DPDP Act erasure review.",
      createdAt: now,
    });
    await createNotification(ctx, {
      userId,
      title: "Account Deletion Request Recorded",
      message: "Your DPDP erasure request has been logged for compliance processing.",
      type: "system",
    });
    return { ok: true };
  },
});

export const listMyPrivacyRequests = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    return ctx.db
      .query("privacyRequests")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(15);
  },
});
