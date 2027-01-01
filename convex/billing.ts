import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  MutationCtx,
  query,
  QueryCtx,
} from "./_generated/server";
import {
  BASE_PLAN_CATALOGUE,
  BillingInterval,
  CanonicalPlanId,
  currentBillingPeriodKey,
  DEFAULT_TAX_SETTINGS,
  mapPlanToFirmPlanAlias,
  normalizePlanId,
  PlanDefinition,
  resolvePlanDefinition,
  TaxSettings,
} from "./lib/plans";
import {
  audit,
  createNotification,
  currentUserId,
  getUserProfile,
  requireOnboardedUser,
} from "./model/access";

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export type MeterMetric =
  | "aiQueries"
  | "docAnalyses"
  | "researchOps"
  | "multiDocOps"
  | "ocrPages"
  | "storageBytes";

export async function loadCatalogueAndTax(ctx: QueryCtx | MutationCtx): Promise<{
  plans: Record<CanonicalPlanId, PlanDefinition>;
  taxSettings: TaxSettings;
}> {
  const configs = await ctx.db.query("planCatalogueConfigs").collect();
  const byPlan = new Map(configs.map((c) => [c.planId, c]));

  const plans: Record<CanonicalPlanId, PlanDefinition> = {
    free: resolvePlanDefinition("free", byPlan.get("free") ?? null),
    professional: resolvePlanDefinition("professional", byPlan.get("professional") ?? null),
    enterprise: resolvePlanDefinition("enterprise", byPlan.get("enterprise") ?? null),
  };

  // Tax configuration is pulled from the primary config row (enterprise/professional/free fallback)
  const taxSource =
    byPlan.get("professional") ?? byPlan.get("enterprise") ?? byPlan.get("free");
  const taxSettings: TaxSettings = {
    gstEnabled: taxSource?.gstEnabled ?? DEFAULT_TAX_SETTINGS.gstEnabled,
    gstRatePercent: taxSource?.gstRatePercent ?? DEFAULT_TAX_SETTINGS.gstRatePercent,
    sacCode: taxSource?.sacCode?.trim() || DEFAULT_TAX_SETTINGS.sacCode,
    sellerLegalName: taxSource?.sellerLegalName?.trim() || DEFAULT_TAX_SETTINGS.sellerLegalName,
    sellerGstin: taxSource?.sellerGstin?.trim() || DEFAULT_TAX_SETTINGS.sellerGstin,
    sellerAddress: taxSource?.sellerAddress?.trim() || DEFAULT_TAX_SETTINGS.sellerAddress,
    sellerStateCode: taxSource?.sellerStateCode?.trim() || DEFAULT_TAX_SETTINGS.sellerStateCode,
    ownerApprovedPricing: Boolean(taxSource?.ownerApproved),
  };

  return { plans, taxSettings };
}

export async function resolveBillingContextForUser(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
  requestedFirmId?: Id<"firms">,
): Promise<{
  ownerType: "user" | "firm";
  ownerKey: string;
  userId: Id<"users">;
  firmId?: Id<"firms">;
  firmName?: string;
  isBillingAdmin: boolean;
}> {
  if (requestedFirmId) {
    const firm = await ctx.db.get(requestedFirmId);
    if (!firm) throw new Error("Law Firm workspace not found.");
    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_user_firm", (q) => q.eq("userId", userId).eq("firmId", requestedFirmId))
      .unique();
    if (!membership || membership.active === false) {
      throw new Error("Forbidden: You do not belong to this Law Firm workspace.");
    }
    const isAdmin = membership.role === "firm_admin" || firm.ownerUserId === userId;
    return {
      ownerType: "firm",
      ownerKey: `firm:${requestedFirmId}`,
      userId,
      firmId: requestedFirmId,
      firmName: firm.name,
      isBillingAdmin: isAdmin,
    };
  }

  // Default to firm billing context automatically if caller belongs to an active firm
  const mem = await ctx.db
    .query("memberships")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
  if (mem && mem.active !== false) {
    const firm = await ctx.db.get(mem.firmId);
    if (firm) {
      return {
        ownerType: "firm",
        ownerKey: `firm:${mem.firmId}`,
        userId,
        firmId: mem.firmId,
        firmName: firm.name,
        isBillingAdmin: mem.role === "firm_admin" || firm.ownerUserId === userId,
      };
    }
  }

  return {
    ownerType: "user",
    ownerKey: `user:${userId}`,
    userId,
    isBillingAdmin: true,
  };
}

export async function getEffectivePlanForOwner(
  ctx: QueryCtx | MutationCtx,
  opts: { ownerKey: string; firmId?: Id<"firms">; now?: number },
): Promise<{
  planId: CanonicalPlanId;
  subscription: any | null;
  status: string;
}> {
  const now = opts.now ?? Date.now();
  const sub = await ctx.db
    .query("subscriptions")
    .withIndex("by_owner", (q) => q.eq("ownerKey", opts.ownerKey))
    .order("desc")
    .first();

  if (sub) {
    const isWithinActivePeriod = sub.currentPeriodEnd >= now;
    if (
      (sub.status === "active" || sub.status === "trialing" || (sub.status === "cancelled" && isWithinActivePeriod)) &&
      isWithinActivePeriod
    ) {
      return {
        planId: normalizePlanId(sub.planId),
        subscription: sub,
        status: sub.status,
      };
    }
    if (sub.status === "past_due") {
      // Grace visibility: keep reading current plan record while restricting further paid upgrades cleanly
      return {
        planId: isWithinActivePeriod ? normalizePlanId(sub.planId) : "free",
        subscription: sub,
        status: sub.status,
      };
    }
    return {
      planId: "free",
      subscription: sub,
      status: sub.status,
    };
  }

  if (opts.firmId) {
    const firm = await ctx.db.get(opts.firmId);
    if (firm) {
      return {
        planId: normalizePlanId(firm.plan),
        subscription: null,
        status: firm.plan === "basic" ? "free" : "active",
      };
    }
  }

  return {
    planId: "free",
    subscription: null,
    status: "free",
  };
}

export async function consumeMeteredUsageInDb(
  ctx: MutationCtx,
  args: {
    userId: Id<"users">;
    firmId?: Id<"firms">;
    metric: MeterMetric;
    amount?: number;
    idempotencyKey?: string;
  },
): Promise<{
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  warning: boolean;
  planId: CanonicalPlanId;
}> {
  const now = Date.now();
  const periodKey = currentBillingPeriodKey(now);
  const amount = Math.max(1, Math.round(args.amount ?? 1));
  const ownerCtx = await resolveBillingContextForUser(ctx, args.userId, args.firmId);

  if (args.idempotencyKey) {
    const existingEv = await ctx.db
      .query("usageEvents")
      .withIndex("by_idempotency", (q) => q.eq("idempotencyKey", args.idempotencyKey!))
      .unique();
    if (existingEv) {
      const meter = await ctx.db
        .query("usageMeters")
        .withIndex("by_owner_period", (q) =>
          q.eq("ownerKey", ownerCtx.ownerKey).eq("periodKey", periodKey),
        )
        .unique();
      const eff = await getEffectivePlanForOwner(ctx, {
        ownerKey: ownerCtx.ownerKey,
        firmId: ownerCtx.firmId,
        now,
      });
      const { plans } = await loadCatalogueAndTax(ctx);
      const quotas = plans[eff.planId].quotas;
      const limit = getMetricLimit(quotas, args.metric);
      const used = getMeterField(meter, args.metric);
      return {
        allowed: true,
        used,
        limit,
        remaining: Math.max(0, limit - used),
        warning: used >= Math.floor(limit * 0.8),
        planId: eff.planId,
      };
    }
  }

  const [{ plans }, eff, existingMeter] = await Promise.all([
    loadCatalogueAndTax(ctx),
    getEffectivePlanForOwner(ctx, {
      ownerKey: ownerCtx.ownerKey,
      firmId: ownerCtx.firmId,
      now,
    }),
    ctx.db
      .query("usageMeters")
      .withIndex("by_owner_period", (q) =>
        q.eq("ownerKey", ownerCtx.ownerKey).eq("periodKey", periodKey),
      )
      .unique(),
  ]);

  const plan = plans[eff.planId];
  const limit = getMetricLimit(plan.quotas, args.metric);
  const currentUsed = getMeterField(existingMeter, args.metric);

  if (currentUsed + amount > limit) {
    const labelMap: Record<MeterMetric, string> = {
      aiQueries: "AI Legal Assistant Queries",
      docAnalyses: "Document Summarization & Analysis",
      researchOps: "Citation-Locked Precedent Research",
      multiDocOps: "Multi-Document / Judgment Comparison",
      ocrPages: "OCR Scanned Pages",
      storageBytes: "Document Vault Storage",
    };
    throw new Error(
      `Monthly ${plan.name} limit reached for ${labelMap[args.metric]} (${currentUsed}/${limit}). Existing documents, chats, and account exports remain safe. Upgrade your plan in Billing to continue.`,
    );
  }

  if (existingMeter) {
    await ctx.db.patch(existingMeter._id, {
      ...(args.metric === "aiQueries" ? { aiQueriesCount: existingMeter.aiQueriesCount + amount } : {}),
      ...(args.metric === "docAnalyses" ? { docAnalysesCount: existingMeter.docAnalysesCount + amount } : {}),
      ...(args.metric === "researchOps" ? { researchOpsCount: existingMeter.researchOpsCount + amount } : {}),
      ...(args.metric === "multiDocOps" ? { multiDocOpsCount: existingMeter.multiDocOpsCount + amount } : {}),
      ...(args.metric === "ocrPages" ? { ocrPagesCount: existingMeter.ocrPagesCount + amount } : {}),
      ...(args.metric === "storageBytes" ? { storageBytesUsed: existingMeter.storageBytesUsed + amount } : {}),
      updatedAt: now,
    });
  } else {
    await ctx.db.insert("usageMeters", {
      ownerKey: ownerCtx.ownerKey,
      ownerType: ownerCtx.ownerType,
      userId: ownerCtx.userId,
      firmId: ownerCtx.firmId,
      periodKey,
      aiQueriesCount: args.metric === "aiQueries" ? amount : 0,
      docAnalysesCount: args.metric === "docAnalyses" ? amount : 0,
      researchOpsCount: args.metric === "researchOps" ? amount : 0,
      multiDocOpsCount: args.metric === "multiDocOps" ? amount : 0,
      ocrPagesCount: args.metric === "ocrPages" ? amount : 0,
      storageBytesUsed: args.metric === "storageBytes" ? amount : 0,
      updatedAt: now,
    });
  }

  if (args.idempotencyKey) {
    await ctx.db.insert("usageEvents", {
      idempotencyKey: args.idempotencyKey,
      ownerKey: ownerCtx.ownerKey,
      metric: args.metric,
      amount,
      periodKey,
      createdAt: now,
    });
  }

  const nextUsed = currentUsed + amount;
  return {
    allowed: true,
    used: nextUsed,
    limit,
    remaining: Math.max(0, limit - nextUsed),
    warning: nextUsed >= Math.floor(limit * 0.8),
    planId: eff.planId,
  };
}

function getMetricLimit(quotas: PlanDefinition["quotas"], metric: MeterMetric): number {
  switch (metric) {
    case "aiQueries":
      return quotas.aiQueriesPerMonth;
    case "docAnalyses":
      return quotas.docAnalysesPerMonth;
    case "researchOps":
      return quotas.researchOpsPerMonth;
    case "multiDocOps":
      return quotas.multiDocOpsPerMonth;
    case "ocrPages":
      return quotas.ocrPagesPerMonth;
    case "storageBytes":
      return quotas.storageMb * 1024 * 1024;
  }
}

function getMeterField(meter: any | null, metric: MeterMetric): number {
  if (!meter) return 0;
  switch (metric) {
    case "aiQueries":
      return meter.aiQueriesCount ?? 0;
    case "docAnalyses":
      return meter.docAnalysesCount ?? 0;
    case "researchOps":
      return meter.researchOpsCount ?? 0;
    case "multiDocOps":
      return meter.multiDocOpsCount ?? 0;
    case "ocrPages":
      return meter.ocrPagesCount ?? 0;
    case "storageBytes":
      return meter.storageBytesUsed ?? 0;
  }
}

export const consumeMeteredUsage = internalMutation({
  args: {
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    metric: v.union(
      v.literal("aiQueries"),
      v.literal("docAnalyses"),
      v.literal("researchOps"),
      v.literal("multiDocOps"),
      v.literal("ocrPages"),
      v.literal("storageBytes"),
    ),
    amount: v.optional(v.number()),
    idempotencyKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return consumeMeteredUsageInDb(ctx, args);
  },
});

export const getPlanCatalogue = query({
  args: {},
  handler: async (ctx) => {
    const { plans, taxSettings } = await loadCatalogueAndTax(ctx);
    return {
      plans: [plans.free, plans.professional, plans.enterprise],
      taxSettings,
    };
  },
});

export const getMyBillingWorkspace = query({
  args: { firmId: v.optional(v.id("firms")) },
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;

    const ownerCtx = await resolveBillingContextForUser(ctx, userId, args.firmId);
    const periodKey = currentBillingPeriodKey();
    const [{ plans, taxSettings }, eff, meter, customer, invoices, payments, events, user, profile] =
      await Promise.all([
        loadCatalogueAndTax(ctx),
        getEffectivePlanForOwner(ctx, {
          ownerKey: ownerCtx.ownerKey,
          firmId: ownerCtx.firmId,
        }),
        ctx.db
          .query("usageMeters")
          .withIndex("by_owner_period", (q) =>
            q.eq("ownerKey", ownerCtx.ownerKey).eq("periodKey", periodKey),
          )
          .unique(),
        ctx.db
          .query("billingCustomers")
          .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
          .unique(),
        ctx.db
          .query("billingInvoices")
          .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
          .order("desc")
          .take(25),
        ctx.db
          .query("billingPayments")
          .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
          .order("desc")
          .take(25),
        ctx.db
          .query("billingEvents")
          .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
          .order("desc")
          .take(25),
        ctx.db.get(userId),
        getUserProfile(ctx, userId),
      ]);

    const activePlan = plans[eff.planId];
    let seatsUsed = 1;
    let pendingInvites = 0;
    if (ownerCtx.firmId) {
      const [mems, invs] = await Promise.all([
        ctx.db.query("memberships").withIndex("by_firm", (q) => q.eq("firmId", ownerCtx.firmId!)).collect(),
        ctx.db.query("firmInvitations").withIndex("by_firm", (q) => q.eq("firmId", ownerCtx.firmId!)).collect(),
      ]);
      seatsUsed = mems.filter((m) => m.active !== false).length;
      pendingInvites = invs.filter(
        (i) => i.status === "pending" && i.expiresAt > Date.now(),
      ).length;
    }

    const usageSummary = {
      periodKey,
      aiQueries: { used: meter?.aiQueriesCount ?? 0, limit: activePlan.quotas.aiQueriesPerMonth },
      docAnalyses: { used: meter?.docAnalysesCount ?? 0, limit: activePlan.quotas.docAnalysesPerMonth },
      researchOps: { used: meter?.researchOpsCount ?? 0, limit: activePlan.quotas.researchOpsPerMonth },
      multiDocOps: { used: meter?.multiDocOpsCount ?? 0, limit: activePlan.quotas.multiDocOpsPerMonth },
      ocrPages: { used: meter?.ocrPagesCount ?? 0, limit: activePlan.quotas.ocrPagesPerMonth },
      storageMb: {
        used: Math.round(((meter?.storageBytesUsed ?? 0) / (1024 * 1024)) * 100) / 100,
        limit: activePlan.quotas.storageMb,
      },
      seats: {
        used: seatsUsed,
        pendingInvites,
        limit: activePlan.quotas.seatLimit,
      },
    };

    const warnings: string[] = [];
    if (usageSummary.aiQueries.used >= usageSummary.aiQueries.limit * 0.8) {
      warnings.push("AI Query monthly allowance is approaching or at limit.");
    }
    if (usageSummary.docAnalyses.used >= usageSummary.docAnalyses.limit * 0.8) {
      warnings.push("Document Summarization monthly allowance is approaching or at limit.");
    }
    if (ownerCtx.firmId && seatsUsed + pendingInvites >= activePlan.quotas.seatLimit) {
      warnings.push("Firm seat utilization has reached plan capacity.");
    }

    return {
      ownerType: ownerCtx.ownerType,
      ownerKey: ownerCtx.ownerKey,
      firmId: ownerCtx.firmId ?? null,
      firmName: ownerCtx.firmName ?? null,
      isBillingAdmin: ownerCtx.isBillingAdmin,
      activePlan,
      plans: [plans.free, plans.professional, plans.enterprise],
      subscription: eff.subscription,
      effectiveStatus: eff.status,
      usageSummary,
      warnings,
      customer: customer ?? {
        billingName: ownerCtx.firmName || profile?.displayName || user?.name || "KanoonKOSH User",
        billingEmail: profile?.email || user?.email || "",
        billingPhone: profile?.phone || user?.phone || "",
        gstin: "",
        billingAddress: profile?.address || profile?.city || "",
      },
      invoices,
      payments,
      events,
      taxSettings,
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
    };
  },
});

export const upsertBillingCustomerDetails = mutation({
  args: {
    firmId: v.optional(v.id("firms")),
    billingName: v.string(),
    billingEmail: v.string(),
    billingPhone: v.optional(v.string()),
    gstin: v.optional(v.string()),
    billingAddress: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireOnboardedUser(ctx);
    const ownerCtx = await resolveBillingContextForUser(ctx, userId, args.firmId);
    if (!ownerCtx.isBillingAdmin) {
      throw new Error("Forbidden: Only the Law Firm Admin may update billing details.");
    }

    const cleanName = args.billingName.trim();
    const cleanEmail = args.billingEmail.trim().toLowerCase();
    const cleanGstin = args.gstin?.trim().toUpperCase() || undefined;
    if (!cleanName) throw new Error("Billing name is required.");
    if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("Valid billing email is required.");
    if (cleanGstin && !GSTIN_REGEX.test(cleanGstin)) {
      throw new Error("Invalid GSTIN format. Expected 15-character GSTIN (e.g. 27ABCDE1234F1Z5).");
    }

    const now = Date.now();
    const stateCode = cleanGstin ? cleanGstin.slice(0, 2) : undefined;
    const existing = await ctx.db
      .query("billingCustomers")
      .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        billingName: cleanName,
        billingEmail: cleanEmail,
        billingPhone: args.billingPhone?.trim() || undefined,
        gstin: cleanGstin,
        billingAddress: args.billingAddress?.trim() || undefined,
        stateCode,
        updatedAt: now,
      });
      return existing._id;
    }

    return ctx.db.insert("billingCustomers", {
      ownerKey: ownerCtx.ownerKey,
      ownerType: ownerCtx.ownerType,
      userId,
      firmId: ownerCtx.firmId,
      billingName: cleanName,
      billingEmail: cleanEmail,
      billingPhone: args.billingPhone?.trim() || undefined,
      gstin: cleanGstin,
      billingAddress: args.billingAddress?.trim() || undefined,
      stateCode,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const cancelOrScheduleDowngrade = mutation({
  args: {
    firmId: v.optional(v.id("firms")),
    action: v.union(v.literal("cancel_at_period_end"), v.literal("resume"), v.literal("downgrade_free")),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireOnboardedUser(ctx);
    const ownerCtx = await resolveBillingContextForUser(ctx, userId, args.firmId);
    if (!ownerCtx.isBillingAdmin) {
      throw new Error("Forbidden: Only authorized billing administrators can modify subscriptions.");
    }

    const sub = await ctx.db
      .query("subscriptions")
      .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
      .order("desc")
      .first();

    if (!sub) {
      throw new Error("No active paid subscription record found to modify.");
    }

    const now = Date.now();
    if (args.action === "resume") {
      await ctx.db.patch(sub._id, {
        cancelAtPeriodEnd: false,
        pendingDowngradePlanId: undefined,
        status: sub.currentPeriodEnd >= now ? "active" : sub.status,
        updatedAt: now,
      });
      await ctx.db.insert("billingEvents", {
        ownerKey: ownerCtx.ownerKey,
        userId,
        firmId: ownerCtx.firmId,
        eventType: "subscription.resumed",
        summary: "Subscription renewal resumed by billing administrator.",
        createdAt: now,
      });
      return { ok: true, status: "active" };
    }

    const downgrade = args.action === "downgrade_free";
    await ctx.db.patch(sub._id, {
      cancelAtPeriodEnd: true,
      cancelledAt: now,
      ...(downgrade ? { pendingDowngradePlanId: "free" as const } : {}),
      updatedAt: now,
    });

    await ctx.db.insert("billingEvents", {
      ownerKey: ownerCtx.ownerKey,
      userId,
      firmId: ownerCtx.firmId,
      eventType: downgrade ? "subscription.downgrade_scheduled" : "subscription.cancel_scheduled",
      summary: downgrade
        ? "Downgrade to Starter/Free scheduled at end of billing cycle; access remains active until period end."
        : "Cancellation scheduled at end of current billing period.",
      createdAt: now,
    });

    await createNotification(ctx, {
      userId,
      title: "Subscription Cancellation Scheduled",
      message: `Your ${sub.planId} plan remains active until ${new Date(sub.currentPeriodEnd).toLocaleDateString("en-IN")} and will not renew automatically.`,
      type: "system",
    });

    await audit(ctx, "billing.subscription_cancel_scheduled", `subscriptions/${sub._id}`, ownerCtx.firmId);
    return { ok: true, cancelAtPeriodEnd: true, currentPeriodEnd: sub.currentPeriodEnd };
  },
});

export const getCheckoutContextInternal = internalQuery({
  args: {
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    planId: v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
  },
  handler: async (ctx, args) => {
    const ownerCtx = await resolveBillingContextForUser(ctx, args.userId, args.firmId);
    if (!ownerCtx.isBillingAdmin) {
      throw new Error("Forbidden: Only the Law Firm Admin can initiate firm subscription checkout.");
    }
    const [{ plans, taxSettings }, customer, user, profile] = await Promise.all([
      loadCatalogueAndTax(ctx),
      ctx.db
        .query("billingCustomers")
        .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
        .unique(),
      ctx.db.get(args.userId),
      getUserProfile(ctx, args.userId),
    ]);

    return {
      ownerCtx,
      plan: plans[args.planId],
      taxSettings,
      customer: {
        name:
          customer?.billingName ||
          ownerCtx.firmName ||
          profile?.displayName ||
          user?.name ||
          "KanoonKOSH Subscriber",
        email: customer?.billingEmail || profile?.email || user?.email || "",
        phone: customer?.billingPhone || profile?.phone || user?.phone || "",
        gstin: customer?.gstin,
        address: customer?.billingAddress || profile?.address || profile?.city || "",
      },
    };
  },
});

export const upsertPlanConfigAdmin = mutation({
  args: {
    adminKey: v.optional(v.string()),
    planId: v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
    monthlyInrPaise: v.number(),
    annualInrPaise: v.number(),
    trialDays: v.number(),
    aiQueriesPerMonth: v.number(),
    docAnalysesPerMonth: v.number(),
    researchOpsPerMonth: v.number(),
    multiDocOpsPerMonth: v.number(),
    ocrPagesPerMonth: v.number(),
    storageMb: v.number(),
    seatLimit: v.number(),
    gstEnabled: v.boolean(),
    gstRatePercent: v.number(),
    sacCode: v.string(),
    sellerLegalName: v.string(),
    sellerGstin: v.string(),
    sellerAddress: v.string(),
    sellerStateCode: v.string(),
    ownerApproved: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { assertAdminAccess } = await import("./admin");
    const auth = await assertAdminAccess(ctx, args.adminKey, ["super_admin"]);
    const existing = await ctx.db
      .query("planCatalogueConfigs")
      .withIndex("by_plan", (q) => q.eq("planId", args.planId))
      .unique();

    const payload = {
      planId: args.planId,
      monthlyInrPaise: Math.max(0, Math.round(args.monthlyInrPaise)),
      annualInrPaise: Math.max(0, Math.round(args.annualInrPaise)),
      trialDays: Math.max(0, Math.round(args.trialDays)),
      aiQueriesPerMonth: Math.max(1, Math.round(args.aiQueriesPerMonth)),
      docAnalysesPerMonth: Math.max(1, Math.round(args.docAnalysesPerMonth)),
      researchOpsPerMonth: Math.max(1, Math.round(args.researchOpsPerMonth)),
      multiDocOpsPerMonth: Math.max(1, Math.round(args.multiDocOpsPerMonth)),
      ocrPagesPerMonth: Math.max(1, Math.round(args.ocrPagesPerMonth)),
      storageMb: Math.max(10, Math.round(args.storageMb)),
      seatLimit: Math.max(1, Math.round(args.seatLimit)),
      gstEnabled: args.gstEnabled,
      gstRatePercent: Math.min(28, Math.max(0, args.gstRatePercent)),
      sacCode: args.sacCode.trim() || "998314",
      sellerLegalName: args.sellerLegalName.trim(),
      sellerGstin: args.sellerGstin.trim().toUpperCase(),
      sellerAddress: args.sellerAddress.trim(),
      sellerStateCode: args.sellerStateCode.trim(),
      ownerApproved: args.ownerApproved,
      updatedBy: auth.adminEmail || auth.via,
      updatedAt: Date.now(),
    };

    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return existing._id;
    }
    return ctx.db.insert("planCatalogueConfigs", payload);
  },
});

export const activateFreePlanDirect = mutation({
  args: { firmId: v.optional(v.id("firms")) },
  handler: async (ctx, args) => {
    const { userId } = await requireOnboardedUser(ctx);
    const ownerCtx = await resolveBillingContextForUser(ctx, userId, args.firmId);
    if (!ownerCtx.isBillingAdmin) {
      throw new Error("Forbidden: Only Firm Admin can adjust plan settings.");
    }
    const now = Date.now();
    const periodEnd = now + 30 * 24 * 60 * 60 * 1000;
    const existing = await ctx.db
      .query("subscriptions")
      .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
      .order("desc")
      .first();

    if (existing && existing.status === "active" && existing.planId !== "free") {
      throw new Error("Use Cancel / Downgrade to switch off an active paid subscription.");
    }

    if (existing) {
      await ctx.db.patch(existing._id, {
        planId: "free",
        interval: "monthly",
        status: "free",
        cancelAtPeriodEnd: false,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("subscriptions", {
        ownerKey: ownerCtx.ownerKey,
        ownerType: ownerCtx.ownerType,
        userId,
        firmId: ownerCtx.firmId,
        planId: "free",
        interval: "monthly",
        status: "free",
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (ownerCtx.firmId) {
      await ctx.db.patch(ownerCtx.firmId, {
        plan: mapPlanToFirmPlanAlias("free"),
        seatLimit: BASE_PLAN_CATALOGUE.free.quotas.seatLimit,
      });
    }
    return { ok: true, planId: "free" };
  },
});

export function computePeriodEndTimestamp(startMs: number, interval: BillingInterval): number {
  const days = interval === "annual" ? 365 : 30;
  return startMs + days * 24 * 60 * 60 * 1000;
}
