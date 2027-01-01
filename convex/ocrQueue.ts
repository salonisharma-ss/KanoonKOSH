import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalQuery, mutation, query } from "./_generated/server";
import { complete } from "./lib/llm";
import { redactPii } from "./lib/pii";
import {
  audit,
  createNotification,
  requireOnboardedUser,
} from "./model/access";

/**
 * Large Scanned-Document Background OCR Queue (Phase 6).
 * Preserves existing direct 1,000-page text extraction + 3-page browser OCR fast path
 * in `lib/extractText.ts`, while providing durable queued OCR tracking, page-by-page
 * status updates, retry support, and quota enforcement for multi-page scanned PDFs.
 */

export const createOcrJob = mutation({
  args: {
    fileName: v.string(),
    title: v.optional(v.string()),
    totalPages: v.number(),
    ocrLanguage: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    firmId: v.optional(v.id("firms")),
    idempotencyKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireOnboardedUser(ctx);
    const totalPages = Math.max(1, Math.min(1000, Math.round(args.totalPages)));

    if (args.firmId) {
      const mem = await ctx.db
        .query("memberships")
        .withIndex("by_user_firm", (q) => q.eq("userId", userId).eq("firmId", args.firmId!))
        .unique();
      if (!mem || mem.active === false) {
        throw new Error("Forbidden: You do not belong to this Law Firm workspace.");
      }
    }

    // Reserve OCR page quota cleanly before queuing work
    await ctx.runMutation(internal.billing.consumeMeteredUsage, {
      userId,
      firmId: args.firmId,
      metric: "ocrPages",
      amount: totalPages,
      idempotencyKey: args.idempotencyKey,
    });

    const now = Date.now();
    const cleanFileName = args.fileName.trim() || "scanned-document.pdf";
    const jobId = await ctx.db.insert("ocrJobs", {
      userId,
      firmId: args.firmId,
      title: args.title?.trim() || cleanFileName.replace(/\.(pdf|docx?|txt)$/i, ""),
      fileName: cleanFileName,
      storageId: args.storageId,
      totalPages,
      processedPages: 0,
      ocrLanguage: args.ocrLanguage ?? "eng+hin",
      status: "queued",
      attempts: 0,
      idempotencyKey: args.idempotencyKey,
      createdAt: now,
      updatedAt: now,
    });

    await audit(ctx, "ocr.job_created", `ocrJobs/${jobId}`, args.firmId, {
      fileName: cleanFileName,
      totalPages,
    });

    return jobId;
  },
});

export const updateOcrJobStatus = mutation({
  args: {
    jobId: v.id("ocrJobs"),
    status: v.union(
      v.literal("uploaded"),
      v.literal("queued"),
      v.literal("processing"),
      v.literal("completed"),
      v.literal("failed"),
      v.literal("retry_available"),
    ),
    processedPages: v.optional(v.number()),
    extractedTextStorageId: v.optional(v.id("_storage")),
    previewSnippet: v.optional(v.string()),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireOnboardedUser(ctx);
    const job = await ctx.db.get(args.jobId);
    if (!job || job.userId !== userId) {
      throw new Error("OCR job not found.");
    }
    if (job.status === "completed" && args.status !== "completed") {
      throw new Error("Completed OCR jobs cannot be reverted to an active state.");
    }

    const now = Date.now();
    const isStarting = args.status === "processing" && job.status !== "processing";
    await ctx.db.patch(args.jobId, {
      status: args.status,
      processedPages:
        typeof args.processedPages === "number"
          ? Math.max(0, Math.min(job.totalPages, Math.round(args.processedPages)))
          : job.processedPages,
      extractedTextStorageId: args.extractedTextStorageId ?? job.extractedTextStorageId,
      previewSnippet: args.previewSnippet ?? job.previewSnippet,
      error: args.error,
      attempts: isStarting ? job.attempts + 1 : job.attempts,
      updatedAt: now,
    });

    if (args.status === "completed") {
      await createNotification(ctx, {
        userId,
        title: "Large Scanned PDF OCR Complete",
        message: `"${job.fileName}" (${job.totalPages} pages) finished OCR text extraction and is ready for legal summarization.`,
        type: "case",
        link: "/summarizer",
      });
    }

    return { ok: true };
  },
});

export const retryOcrJob = mutation({
  args: { jobId: v.id("ocrJobs") },
  handler: async (ctx, { jobId }) => {
    const { userId } = await requireOnboardedUser(ctx);
    const job = await ctx.db.get(jobId);
    if (!job || job.userId !== userId) {
      throw new Error("OCR job not found.");
    }
    if (job.status === "completed" || job.status === "processing") {
      return { ok: true, status: job.status };
    }
    await ctx.db.patch(jobId, {
      status: "queued",
      error: undefined,
      updatedAt: Date.now(),
    });
    return { ok: true, status: "queued" };
  },
});

export const listMyOcrJobs = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireOnboardedUser(ctx);
    return await ctx.db
      .query("ocrJobs")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(25);
  },
});

export const assertOwnedOcrJobInternal = internalQuery({
  args: { jobId: v.id("ocrJobs"), userId: v.id("users") },
  handler: async (ctx, { jobId, userId }) => {
    const job = await ctx.db.get(jobId);
    if (!job || job.userId !== userId) {
      throw new Error("OCR job not found.");
    }
    return job._id;
  },
});

export const runServerOcrSummaryPass = action({
  args: {
    jobId: v.id("ocrJobs"),
    extractedText: v.string(),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    jobId: string;
    storedTextStorageId?: string;
    summaryPreview: string;
  }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Authentication required.");
    }
    const accountType = await ctx.runQuery(internal.summarizer.getCallerRole, { userId });
    await ctx.runQuery(internal.ocrQueue.assertOwnedOcrJobInternal, {
      jobId: args.jobId,
      userId,
    });
    const mode = accountType === "advocate" ? "advocate" : "citizen";
    const cleanText =
      mode === "citizen" ? redactPii(args.extractedText).text : args.extractedText;

    let storedTextStorageId: any = undefined;
    try {
      storedTextStorageId = await ctx.storage.store(
        new Blob([cleanText], { type: "text/plain;charset=utf-8" }),
      );
    } catch {
      // Optional in isolated test context
    }

    const res = await complete(
      mode === "advocate" ? "privileged" : "general",
      args.language === "HI"
        ? "Summarize the extracted OCR Indian legal document faithfully in simple Hindi without fabricating dates or citations."
        : "Summarize the extracted OCR Indian legal document faithfully in plain structured English without fabricating dates or citations.",
      cleanText.slice(0, 12000),
      { maxTokens: 900 },
    );

    return {
      jobId: args.jobId,
      storedTextStorageId,
      summaryPreview: res.text.trim(),
    };
  },
});
