import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertAdminAccess } from "./admin";
import { audit } from "./model/access";

/**
 * Automated Convex Backup & Integrity Verification Registry (Phase 6).
 * Tracks automated scheduled backup runs, artifact paths, SHA-256 checksums,
 * and isolated restore-verification results without leaking PII or credentials.
 */

export const recordBackupRun = mutation({
  args: {
    adminKey: v.optional(v.string()),
    backupId: v.string(),
    target: v.union(v.literal("s3_r2"), v.literal("local_snapshot")),
    status: v.union(
      v.literal("completed"),
      v.literal("verified_restore"),
      v.literal("failed"),
    ),
    objectKey: v.optional(v.string()),
    checksumSha256: v.string(),
    tablesCount: v.number(),
    recordsCount: v.number(),
    encrypted: v.optional(v.boolean()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "compliance_auditor",
    ]);

    const now = Date.now();
    const runId = await ctx.db.insert("backupRuns", {
      backupId: args.backupId.trim(),
      target: args.target,
      status: args.status,
      tablesCount: Math.max(0, Math.round(args.tablesCount)),
      recordsCount: Math.max(0, Math.round(args.recordsCount)),
      checksumSha256: args.checksumSha256.trim(),
      objectKey: args.objectKey?.trim() || undefined,
      encrypted: args.encrypted ?? false,
      triggeredBy: auth.adminEmail ?? auth.via,
      notes: args.notes?.trim() || undefined,
      createdAt: now,
    });

    await audit(ctx, "backup.run_recorded", `backupRuns/${runId}`, undefined, {
      backupId: args.backupId,
      target: args.target,
      status: args.status,
      tablesCount: args.tablesCount,
      recordsCount: args.recordsCount,
    });

    return runId;
  },
});

export const listBackupRuns = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await assertAdminAccess(ctx, args.adminKey, ["super_admin", "compliance_auditor"]);
    return await ctx.db.query("backupRuns").order("desc").take(30);
  },
});

export const exportBackupManifest = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await assertAdminAccess(ctx, args.adminKey, ["super_admin"]);

    const [
      firms,
      subscriptions,
      billingInvoices,
      billingPayments,
      planConfigs,
      matters,
      legalUpdates,
      ocrJobs,
    ] = await Promise.all([
      ctx.db.query("firms").collect(),
      ctx.db.query("subscriptions").collect(),
      ctx.db.query("billingInvoices").collect(),
      ctx.db.query("billingPayments").collect(),
      ctx.db.query("planCatalogueConfigs").collect(),
      ctx.db.query("matters").collect(),
      ctx.db.query("legalUpdates").collect(),
      ctx.db.query("ocrJobs").collect(),
    ]);

    return {
      exportedAt: Date.now(),
      schemaVersion: "phase6-v1",
      counts: {
        firms: firms.length,
        subscriptions: subscriptions.length,
        billingInvoices: billingInvoices.length,
        billingPayments: billingPayments.length,
        planCatalogueConfigs: planConfigs.length,
        matters: matters.length,
        legalUpdates: legalUpdates.length,
        ocrJobs: ocrJobs.length,
      },
      data: {
        planConfigs,
        firms: firms.map((f) => ({ _id: f._id, name: f.name, plan: f.plan, seatLimit: f.seatLimit })),
        subscriptions,
        billingInvoices,
        billingPayments: billingPayments.map((p) => ({
          _id: p._id,
          ownerKey: p.ownerKey,
          planId: p.planId,
          status: p.status,
          totalPaise: p.totalPaise,
          currency: p.currency,
          createdAt: p.createdAt,
        })),
        legalUpdatesCount: legalUpdates.length,
        mattersCount: matters.length,
        ocrJobsCount: ocrJobs.length,
      },
    };
  },
});
