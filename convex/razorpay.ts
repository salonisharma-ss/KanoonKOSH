import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery } from "./_generated/server";
import {
  computePeriodEndTimestamp,
  loadCatalogueAndTax,
  resolveBillingContextForUser,
} from "./billing";
import {
  BillingInterval,
  CanonicalPlanId,
  computeCheckoutTotals,
  mapPlanToFirmPlanAlias,
  normalizePlanId,
} from "./lib/plans";
import { audit, createNotification } from "./model/access";

export async function computeHmacSha256Hex(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyHmacSignature(
  payload: string,
  providedHex: string,
  secret: string,
): Promise<boolean> {
  if (!payload || !providedHex || !secret) return false;
  const expected = await computeHmacSha256Hex(payload, secret);
  if (expected.length !== providedHex.length) return false;
  let diff = 0;
  const normalized = providedHex.trim().toLowerCase();
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ normalized.charCodeAt(i);
  }
  return diff === 0;
}

function getRazorpayCreds() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  return { keyId, keySecret };
}

export const getPendingPaymentByOrderInternal = internalQuery({
  args: { razorpayOrderId: v.string() },
  handler: async (ctx, { razorpayOrderId }) => {
    return ctx.db
      .query("billingPayments")
      .withIndex("by_order", (q) => q.eq("razorpayOrderId", razorpayOrderId))
      .first();
  },
});

export const getPendingPaymentsForOwnerInternal = internalQuery({
  args: { userId: v.id("users"), firmId: v.optional(v.id("firms")) },
  handler: async (ctx, args) => {
    const ownerCtx = await resolveBillingContextForUser(ctx, args.userId, args.firmId);
    const payments = await ctx.db
      .query("billingPayments")
      .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
      .order("desc")
      .take(15);
    return payments.filter(
      (p) => (p.status === "created" || p.status === "authorized") && Boolean(p.razorpayOrderId),
    );
  },
});

export const recordCheckoutOrderInternal = internalMutation({
  args: {
    ownerKey: v.string(),
    ownerType: v.union(v.literal("user"), v.literal("firm")),
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    planId: v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
    interval: v.union(v.literal("monthly"), v.literal("annual")),
    razorpayOrderId: v.string(),
    taxablePaise: v.number(),
    gstPaise: v.number(),
    totalPaise: v.number(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const id = await ctx.db.insert("billingPayments", {
      ownerKey: args.ownerKey,
      ownerType: args.ownerType,
      userId: args.userId,
      firmId: args.firmId,
      planId: args.planId,
      interval: args.interval,
      razorpayOrderId: args.razorpayOrderId,
      razorpaySignatureVerified: false,
      taxablePaise: args.taxablePaise,
      gstPaise: args.gstPaise,
      totalPaise: args.totalPaise,
      currency: "INR",
      status: "created",
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("billingEvents", {
      ownerKey: args.ownerKey,
      userId: args.userId,
      firmId: args.firmId,
      eventType: "checkout.order_created",
      summary: `Created Razorpay order ${args.razorpayOrderId} for ${args.planId} (${args.interval})`,
      metadata: { orderId: args.razorpayOrderId, totalPaise: args.totalPaise },
      createdAt: now,
    });

    return id;
  },
});

async function generateSequentialInvoiceNumber(ctx: any): Promise<string> {
  const existing = await ctx.db.query("billingInvoices").withIndex("by_created").collect();
  const d = new Date();
  const fyStart = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  const fyLabel = `${String(fyStart).slice(2)}${String(fyStart + 1).slice(2)}`;
  return `KK-FY${fyLabel}-${String(existing.length + 1).padStart(4, "0")}`;
}

async function applySuccessfulPaymentInDb(
  ctx: any,
  args: {
    paymentRow: any;
    razorpayPaymentId: string;
    razorpaySubscriptionId?: string;
    source: "client_verified" | "webhook" | "reconciliation";
  },
): Promise<{ subscriptionId: Id<"subscriptions">; invoiceId: Id<"billingInvoices">; alreadyProcessed: boolean }> {
  const now = Date.now();
  const p = args.paymentRow;

  // Idempotent guard: never generate duplicate GST invoices or extend period twice for the same captured payment
  const existingInvoice = await ctx.db
    .query("billingInvoices")
    .withIndex("by_payment", (q: any) => q.eq("paymentId", p._id))
    .first();

  if (p.status === "captured" && existingInvoice) {
    return {
      subscriptionId: p.subscriptionId,
      invoiceId: existingInvoice._id,
      alreadyProcessed: true,
    };
  }

  const { plans, taxSettings } = await loadCatalogueAndTax(ctx);
  const planId = normalizePlanId(p.planId) as CanonicalPlanId;
  const planDef = plans[planId];
  const interval = p.interval as BillingInterval;

  const existingSub = await ctx.db
    .query("subscriptions")
    .withIndex("by_owner", (q: any) => q.eq("ownerKey", p.ownerKey))
    .order("desc")
    .first();

  const periodStart =
    existingSub &&
    existingSub.status === "active" &&
    existingSub.currentPeriodEnd > now &&
    existingSub.planId === planId
      ? existingSub.currentPeriodEnd
      : now;
  const periodEnd = computePeriodEndTimestamp(periodStart, interval);

  let subscriptionId: Id<"subscriptions">;
  if (existingSub) {
    await ctx.db.patch(existingSub._id, {
      planId,
      interval,
      status: "active",
      razorpaySubscriptionId: args.razorpaySubscriptionId ?? existingSub.razorpaySubscriptionId,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
      pendingDowngradePlanId: undefined,
      updatedAt: now,
    });
    subscriptionId = existingSub._id;
  } else {
    subscriptionId = await ctx.db.insert("subscriptions", {
      ownerKey: p.ownerKey,
      ownerType: p.ownerType,
      userId: p.userId,
      firmId: p.firmId,
      planId,
      interval,
      status: "active",
      razorpaySubscriptionId: args.razorpaySubscriptionId,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      cancelAtPeriodEnd: false,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Sync firm seat allowance & plan badge when subscription belongs to a Law Firm
  if (p.firmId) {
    await ctx.db.patch(p.firmId, {
      plan: mapPlanToFirmPlanAlias(planId),
      seatLimit: planDef.quotas.seatLimit,
    });
  }

  await ctx.db.patch(p._id, {
    subscriptionId,
    razorpayPaymentId: args.razorpayPaymentId,
    razorpaySubscriptionId: args.razorpaySubscriptionId ?? p.razorpaySubscriptionId,
    razorpaySignatureVerified: true,
    status: "captured",
    updatedAt: now,
  });

  // Load customer billing details for GST invoice
  const [customer, user, profile] = await Promise.all([
    ctx.db
      .query("billingCustomers")
      .withIndex("by_owner", (q: any) => q.eq("ownerKey", p.ownerKey))
      .unique(),
    ctx.db.get(p.userId),
    ctx.db
      .query("userProfiles")
      .withIndex("by_user", (q: any) => q.eq("userId", p.userId))
      .unique(),
  ]);

  const taxBreakdown = computeCheckoutTotals({
    baseAmountPaise: p.taxablePaise,
    taxSettings,
    customerGstin: customer?.gstin,
  });

  const invoiceId = existingInvoice
    ? existingInvoice._id
    : await ctx.db.insert("billingInvoices", {
        invoiceNumber: await generateSequentialInvoiceNumber(ctx),
        ownerKey: p.ownerKey,
        ownerType: p.ownerType,
        userId: p.userId,
        firmId: p.firmId,
        paymentId: p._id,
        subscriptionId,
        planId,
        planName: planDef.name,
        interval,
        customerName: customer?.billingName || profile?.displayName || user?.name || "Subscriber",
        customerEmail: customer?.billingEmail || profile?.email || user?.email || "—",
        customerGstin: customer?.gstin,
        customerAddress: customer?.billingAddress,
        sellerName: taxSettings.sellerLegalName,
        sellerGstin: taxSettings.sellerGstin,
        sellerAddress: taxSettings.sellerAddress,
        sacCode: taxSettings.sacCode,
        taxRatePercent: taxBreakdown.taxRatePercent,
        taxablePaise: p.taxablePaise,
        cgstPaise: taxBreakdown.cgstPaise,
        sgstPaise: taxBreakdown.sgstPaise,
        igstPaise: taxBreakdown.igstPaise,
        totalPaise: p.totalPaise,
        currency: "INR",
        status: "paid",
        periodStart: now,
        periodEnd,
        issuedAt: now,
        createdAt: now,
      });

  await ctx.db.insert("billingEvents", {
    ownerKey: p.ownerKey,
    userId: p.userId,
    firmId: p.firmId,
    eventType: "payment.captured",
    summary: `Verified ${planDef.name} (${interval}) payment via ${args.source}. Subscription active until ${new Date(periodEnd).toLocaleDateString("en-IN")}.`,
    metadata: {
      paymentId: args.razorpayPaymentId,
      orderId: p.razorpayOrderId,
      totalPaise: p.totalPaise,
    },
    createdAt: now,
  });

  await createNotification(ctx, {
    userId: p.userId,
    title: `${planDef.name} Activated`,
    message: `Your payment (${p.currency} ${(p.totalPaise / 100).toFixed(2)}) is verified and your GST invoice has been generated.`,
    type: "system",
  });

  await audit(ctx, "billing.subscription_activated", `subscriptions/${subscriptionId}`, p.firmId, {
    planId,
    interval,
    source: args.source,
  });

  return { subscriptionId, invoiceId, alreadyProcessed: false };
}

export const finalizeVerifiedCheckoutInternal = internalMutation({
  args: {
    userId: v.id("users"),
    razorpayOrderId: v.string(),
    razorpayPaymentId: v.string(),
    expectedTotalPaise: v.number(),
    source: v.union(v.literal("client_verified"), v.literal("reconciliation")),
  },
  handler: async (ctx, args) => {
    const paymentRow = await ctx.db
      .query("billingPayments")
      .withIndex("by_order", (q) => q.eq("razorpayOrderId", args.razorpayOrderId))
      .first();

    if (!paymentRow) {
      throw new Error("Order record not found on server.");
    }
    if (paymentRow.userId !== args.userId && paymentRow.ownerType !== "firm") {
      throw new Error("Forbidden: Order does not belong to your account.");
    }
    if (paymentRow.ownerType === "firm" && paymentRow.firmId) {
      const ownerCtx = await resolveBillingContextForUser(ctx, args.userId, paymentRow.firmId);
      if (!ownerCtx.isBillingAdmin) {
        throw new Error("Forbidden: Only Firm Admin may verify firm payments.");
      }
    }
    if (paymentRow.totalPaise !== args.expectedTotalPaise) {
      throw new Error("Security mismatch: Paid amount does not match server order amount.");
    }

    return applySuccessfulPaymentInDb(ctx, {
      paymentRow,
      razorpayPaymentId: args.razorpayPaymentId,
      source: args.source,
    });
  },
});

export const createCheckoutOrder = action({
  args: {
    firmId: v.optional(v.id("firms")),
    planId: v.union(v.literal("professional"), v.literal("enterprise")),
    interval: v.union(v.literal("monthly"), v.literal("annual")),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    keyId: string;
    orderId: string;
    amountPaise: number;
    taxablePaise: number;
    gstPaise: number;
    currency: "INR";
    planId: CanonicalPlanId;
    planName: string;
    interval: BillingInterval;
    customerName: string;
    customerEmail: string;
    customerPhone?: string;
    testMode: boolean;
  }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Please sign in to manage your subscription.");

    const { ownerCtx, plan, taxSettings, customer } = await ctx.runQuery(
      internal.razorpay.getCheckoutContextForOrder,
      {
        userId,
        firmId: args.firmId,
        planId: args.planId,
      },
    );

    const baseAmount =
      args.interval === "annual" ? plan.annualInrPaise : plan.monthlyInrPaise;
    if (baseAmount <= 0) {
      throw new Error("Selected plan does not have a payable tariff configured.");
    }

    const totals = computeCheckoutTotals({
      baseAmountPaise: baseAmount,
      taxSettings,
      customerGstin: customer.gstin,
    });

    const { keyId, keySecret } = getRazorpayCreds();
    if (!keyId || !keySecret) {
      throw new Error(
        "Razorpay checkout is awaiting live/test credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) on the Convex deployment.",
      );
    }

    const authHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
    const receipt = `kk_${Date.now()}_${String(userId).slice(-6)}`;
    let orderRes: Response;
    try {
      orderRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          authorization: authHeader,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          amount: totals.totalPaise,
          currency: "INR",
          receipt,
          notes: {
            ownerKey: ownerCtx.ownerKey,
            planId: args.planId,
            interval: args.interval,
          },
        }),
      });
    } catch {
      throw new Error("Payment gateway is temporarily unreachable. Please retry in a moment.");
    }

    if (!orderRes.ok) {
      throw new Error("Razorpay rejected checkout order creation. Verify gateway credentials.");
    }

    const orderJson = (await orderRes.json()) as { id?: string; amount?: number; currency?: string };
    if (!orderJson?.id || orderJson.amount !== totals.totalPaise) {
      throw new Error("Payment gateway returned an inconsistent order payload.");
    }

    await ctx.runMutation(internal.razorpay.recordCheckoutOrderInternal, {
      ownerKey: ownerCtx.ownerKey,
      ownerType: ownerCtx.ownerType,
      userId,
      firmId: ownerCtx.firmId,
      planId: args.planId,
      interval: args.interval,
      razorpayOrderId: orderJson.id,
      taxablePaise: totals.taxablePaise,
      gstPaise: totals.gstPaise,
      totalPaise: totals.totalPaise,
    });

    return {
      keyId,
      orderId: orderJson.id,
      amountPaise: totals.totalPaise,
      taxablePaise: totals.taxablePaise,
      gstPaise: totals.gstPaise,
      currency: "INR",
      planId: args.planId,
      planName: plan.name,
      interval: args.interval,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone || undefined,
      testMode: keyId.startsWith("rzp_test_"),
    };
  },
});

export const getCheckoutContextForOrder = internalQuery({
  args: {
    userId: v.id("users"),
    firmId: v.optional(v.id("firms")),
    planId: v.union(v.literal("free"), v.literal("professional"), v.literal("enterprise")),
  },
  handler: async (ctx, args) => {
    const ownerCtx = await resolveBillingContextForUser(ctx, args.userId, args.firmId);
    if (!ownerCtx.isBillingAdmin) {
      throw new Error("Forbidden: Only Law Firm Admin can initiate firm billing checkout.");
    }
    const [{ plans, taxSettings }, customer, user, profile] = await Promise.all([
      loadCatalogueAndTax(ctx),
      ctx.db
        .query("billingCustomers")
        .withIndex("by_owner", (q) => q.eq("ownerKey", ownerCtx.ownerKey))
        .unique(),
      ctx.db.get(args.userId),
      ctx.db
        .query("userProfiles")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .unique(),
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
      },
    };
  },
});

export const verifyAndActivatePayment = action({
  args: {
    razorpayOrderId: v.string(),
    razorpayPaymentId: v.string(),
    razorpaySignature: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ ok: boolean; subscriptionId: Id<"subscriptions">; invoiceId: Id<"billingInvoices">; alreadyProcessed: boolean }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Authentication required.");

    const { keyId, keySecret } = getRazorpayCreds();
    if (!keyId || !keySecret) {
      throw new Error("Payment verification unavailable: Razorpay credentials missing.");
    }

    const validSig = await verifyHmacSignature(
      `${args.razorpayOrderId}|${args.razorpayPaymentId}`,
      args.razorpaySignature,
      keySecret,
    );
    if (!validSig) {
      throw new Error("Payment signature verification failed. Entitlement was NOT granted.");
    }

    // Double-check authoritative payment record via Razorpay Payments API
    let rzpPaymentRes: Response;
    try {
      rzpPaymentRes = await fetch(
        `https://api.razorpay.com/v1/payments/${encodeURIComponent(args.razorpayPaymentId)}`,
        {
          headers: { authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
        },
      );
    } catch {
      throw new Error("Could not reach Razorpay to confirm payment capture.");
    }
    if (!rzpPaymentRes.ok) {
      throw new Error("Gateway failed to verify payment receipt.");
    }
    const rzpPayment = (await rzpPaymentRes.json()) as {
      id?: string;
      order_id?: string;
      amount?: number;
      currency?: string;
      status?: string;
    };

    if (
      rzpPayment.order_id !== args.razorpayOrderId ||
      rzpPayment.currency !== "INR" ||
      (rzpPayment.status !== "captured" && rzpPayment.status !== "authorized") ||
      typeof rzpPayment.amount !== "number"
    ) {
      throw new Error("Payment is not captured/authorized or order details do not match.");
    }

    const result = await ctx.runMutation(internal.razorpay.finalizeVerifiedCheckoutInternal, {
      userId,
      razorpayOrderId: args.razorpayOrderId,
      razorpayPaymentId: args.razorpayPaymentId,
      expectedTotalPaise: rzpPayment.amount,
      source: "client_verified",
    });

    return { ok: true, ...result };
  },
});

export const reconcilePendingPayments = action({
  args: { firmId: v.optional(v.id("firms")) },
  handler: async (ctx, args): Promise<{ checked: number; reconciled: number }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Authentication required.");

    const { keyId, keySecret } = getRazorpayCreds();
    if (!keyId || !keySecret) {
      return { checked: 0, reconciled: 0 };
    }

    const pending = await ctx.runQuery(internal.razorpay.getPendingPaymentsForOwnerInternal, {
      userId,
      firmId: args.firmId,
    });

    const authHeader = `Basic ${btoa(`${keyId}:${keySecret}`)}`;
    let reconciled = 0;

    for (const p of pending) {
      if (!p.razorpayOrderId) continue;
      try {
        const res = await fetch(
          `https://api.razorpay.com/v1/orders/${encodeURIComponent(p.razorpayOrderId)}/payments`,
          { headers: { authorization: authHeader } },
        );
        if (!res.ok) continue;
        const json = (await res.json()) as { items?: any[] };
        const captured = (json.items || []).find(
          (item) => item.status === "captured" && item.amount === p.totalPaise && item.currency === "INR",
        );
        if (captured?.id) {
          await ctx.runMutation(internal.razorpay.finalizeVerifiedCheckoutInternal, {
            userId: p.userId,
            razorpayOrderId: p.razorpayOrderId,
            razorpayPaymentId: captured.id,
            expectedTotalPaise: captured.amount,
            source: "reconciliation",
          });
          reconciled++;
        }
      } catch {
        // Ignore single transient API failure during sweep
      }
    }

    return { checked: pending.length, reconciled };
  },
});

export const processWebhookPayloadInternal = internalMutation({
  args: {
    razorpayEventId: v.string(),
    eventType: v.string(),
    signatureValid: v.boolean(),
    payload: v.any(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ ok: boolean; status: "processed" | "duplicate" | "rejected" }> => {
    const now = Date.now();
    if (!args.signatureValid) {
      await ctx.db.insert("billingWebhookLogs", {
        razorpayEventId: args.razorpayEventId,
        eventType: args.eventType,
        signatureValid: false,
        status: "rejected",
        payloadSummary: `Invalid HMAC signature on ${args.eventType}`,
        createdAt: now,
      });
      return { ok: false, status: "rejected" };
    }

    // Deduplicate webhook delivery strictly by event ID
    const prior = await ctx.db
      .query("billingWebhookLogs")
      .withIndex("by_event_id", (q) => q.eq("razorpayEventId", args.razorpayEventId))
      .first();
    if (prior && prior.status === "processed") {
      await ctx.db.insert("billingWebhookLogs", {
        razorpayEventId: `${args.razorpayEventId}:dup:${now}`,
        eventType: args.eventType,
        signatureValid: true,
        status: "duplicate",
        payloadSummary: `Duplicate webhook skipped for event ${args.razorpayEventId}`,
        createdAt: now,
      });
      return { ok: true, status: "duplicate" };
    }

    const paymentEntity = args.payload?.payload?.payment?.entity;
    const subscriptionEntity = args.payload?.payload?.subscription?.entity;
    const refundEntity = args.payload?.payload?.refund?.entity;

    let summary = `Handled ${args.eventType}`;

    if (args.eventType === "payment.captured" || args.eventType === "order.paid") {
      const orderId = paymentEntity?.order_id || args.payload?.payload?.order?.entity?.id;
      const paymentId = paymentEntity?.id;
      if (orderId && paymentId) {
        const paymentRow = await ctx.db
          .query("billingPayments")
          .withIndex("by_order", (q) => q.eq("razorpayOrderId", orderId))
          .first();
        if (paymentRow && paymentEntity?.amount === paymentRow.totalPaise) {
          await applySuccessfulPaymentInDb(ctx, {
            paymentRow,
            razorpayPaymentId: paymentId,
            razorpaySubscriptionId: subscriptionEntity?.id,
            source: "webhook",
          });
          summary = `Captured & activated ${orderId}`;
        }
      }
    } else if (args.eventType === "payment.failed") {
      const orderId = paymentEntity?.order_id;
      const paymentRow = orderId
        ? await ctx.db
            .query("billingPayments")
            .withIndex("by_order", (q) => q.eq("razorpayOrderId", orderId))
            .first()
        : null;
      if (paymentRow && paymentRow.status !== "captured" && paymentRow.status !== "refunded") {
        await ctx.db.patch(paymentRow._id, {
          status: "failed",
          razorpayPaymentId: paymentEntity?.id ?? paymentRow.razorpayPaymentId,
          failureReason: String(paymentEntity?.error_description || "Payment authorization failed."),
          updatedAt: now,
        });
        await ctx.db.insert("billingEvents", {
          ownerKey: paymentRow.ownerKey,
          userId: paymentRow.userId,
          firmId: paymentRow.firmId,
          eventType: "payment.failed",
          summary: `Payment failed on order ${orderId}`,
          createdAt: now,
        });
        await createNotification(ctx, {
          userId: paymentRow.userId,
          title: "Subscription Payment Failed",
          message: "Your subscription payment could not be processed. Please retry checkout in Billing.",
          type: "system",
        });
      }
      if (subscriptionEntity?.id) {
        const sub = await ctx.db
          .query("subscriptions")
          .withIndex("by_rzp_sub", (q) => q.eq("razorpaySubscriptionId", subscriptionEntity.id))
          .first();
        if (sub) {
          await ctx.db.patch(sub._id, { status: "past_due", updatedAt: now });
        }
      }
      summary = `Marked payment/renewal failed`;
    } else if (args.eventType === "subscription.charged" && subscriptionEntity?.id) {
      const sub = await ctx.db
        .query("subscriptions")
        .withIndex("by_rzp_sub", (q) => q.eq("razorpaySubscriptionId", subscriptionEntity.id))
        .first();
      if (sub) {
        const nextEnd = computePeriodEndTimestamp(
          Math.max(now, sub.currentPeriodEnd),
          sub.interval as BillingInterval,
        );
        await ctx.db.patch(sub._id, {
          status: "active",
          currentPeriodStart: now,
          currentPeriodEnd: nextEnd,
          updatedAt: now,
        });
        await ctx.db.insert("billingEvents", {
          ownerKey: sub.ownerKey,
          userId: sub.userId,
          firmId: sub.firmId,
          eventType: "subscription.renewed",
          summary: `Recurring renewal verified until ${new Date(nextEnd).toLocaleDateString("en-IN")}.`,
          createdAt: now,
        });
      }
    } else if (
      (args.eventType === "subscription.cancelled" || args.eventType === "subscription.halted") &&
      subscriptionEntity?.id
    ) {
      const sub = await ctx.db
        .query("subscriptions")
        .withIndex("by_rzp_sub", (q) => q.eq("razorpaySubscriptionId", subscriptionEntity.id))
        .first();
      if (sub) {
        const status = args.eventType === "subscription.halted" ? "halted" : "cancelled";
        await ctx.db.patch(sub._id, {
          status,
          cancelledAt: now,
          updatedAt: now,
        });
        if (sub.firmId && status === "halted") {
          await ctx.db.patch(sub.firmId, { plan: "basic", seatLimit: 3 });
        }
      }
    } else if (
      (args.eventType === "refund.created" || args.eventType === "refund.processed") &&
      (refundEntity?.payment_id || paymentEntity?.id)
    ) {
      const payId = refundEntity?.payment_id || paymentEntity?.id;
      const paymentRow = await ctx.db
        .query("billingPayments")
        .withIndex("by_payment", (q) => q.eq("razorpayPaymentId", payId))
        .first();
      if (paymentRow) {
        const refundAmount = Number(refundEntity?.amount ?? paymentRow.totalPaise);
        const isFullRefund = refundAmount >= paymentRow.totalPaise;
        await ctx.db.patch(paymentRow._id, {
          status: "refunded",
          refundId: refundEntity?.id,
          refundedPaise: refundAmount,
          refundedAt: now,
          updatedAt: now,
        });
        const inv = await ctx.db
          .query("billingInvoices")
          .withIndex("by_payment", (q) => q.eq("paymentId", paymentRow._id))
          .first();
        if (inv) {
          await ctx.db.patch(inv._id, { status: "refunded" });
        }
        if (isFullRefund && paymentRow.subscriptionId) {
          await ctx.db.patch(paymentRow.subscriptionId, {
            status: "cancelled",
            currentPeriodEnd: now - 1,
            cancelledAt: now,
            updatedAt: now,
          });
          if (paymentRow.firmId) {
            await ctx.db.patch(paymentRow.firmId, { plan: "basic", seatLimit: 3 });
          }
        }
        await ctx.db.insert("billingEvents", {
          ownerKey: paymentRow.ownerKey,
          userId: paymentRow.userId,
          firmId: paymentRow.firmId,
          eventType: "payment.refunded",
          summary: `Refund (${paymentRow.currency} ${(refundAmount / 100).toFixed(2)}) recorded on payment ${payId}.`,
          createdAt: now,
        });
        summary = `Refund recorded for ${payId}`;
      }
    }

    await ctx.db.insert("billingWebhookLogs", {
      razorpayEventId: args.razorpayEventId,
      eventType: args.eventType,
      signatureValid: true,
      status: "processed",
      payloadSummary: summary,
      createdAt: now,
    });

    return { ok: true, status: "processed" };
  },
});
