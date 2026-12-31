import { convexTest } from "convex-test";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import {
  BASE_PLAN_CATALOGUE,
  computeCheckoutTotals,
  DEFAULT_TAX_SETTINGS,
  normalizePlanId,
} from "./lib/plans";
import { computeHmacSha256Hex, verifyHmacSignature } from "./razorpay";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

afterEach(() => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Phase 6 Commercial SaaS Billing, Quotas, Razorpay HMAC/Webhooks, GST & OCR Queue", () => {
  test("computes configurable GST breakdown (CGST+SGST intra-state vs IGST inter-state) & plan aliases", () => {
    expect(normalizePlanId("basic")).toBe("free");
    expect(normalizePlanId("professional")).toBe("professional");
    expect(normalizePlanId("enterprise")).toBe("enterprise");

    const intraState = computeCheckoutTotals({
      baseAmountPaise: BASE_PLAN_CATALOGUE.professional.monthlyInrPaise,
      taxSettings: DEFAULT_TAX_SETTINGS,
      customerGstin: "07ABCDE1234F1Z5", // same state code 07 as sellerStateCode
    });
    expect(intraState.igstPaise).toBe(0);
    expect(intraState.cgstPaise).toBeGreaterThan(0);
    expect(intraState.sgstPaise).toBe(intraState.cgstPaise);
    expect(intraState.totalPaise).toBe(intraState.taxablePaise + intraState.gstPaise);

    const interState = computeCheckoutTotals({
      baseAmountPaise: BASE_PLAN_CATALOGUE.enterprise.monthlyInrPaise,
      taxSettings: DEFAULT_TAX_SETTINGS,
      customerGstin: "27ABCDE1234F1Z5", // Maharashtra vs Delhi 07
    });
    expect(interState.cgstPaise).toBe(0);
    expect(interState.sgstPaise).toBe(0);
    expect(interState.igstPaise).toBe(interState.gstPaise);
  });

  test("verified Razorpay HMAC checkout activates paid subscription, issues GST invoice, and syncs firm seats", async () => {
    const t = convexTest(schema, modules);

    const { ownerId, associateId, firmId } = await t.run(async (ctx) => {
      const oId = await ctx.db.insert("users", {
        email: "managing@chambers.in",
        name: "Managing Partner",
      });
      const aId = await ctx.db.insert("users", {
        email: "associate@chambers.in",
        name: "Junior Associate",
      });
      for (const [uid, dn, em] of [
        [oId, "Managing Partner", "managing@chambers.in"],
        [aId, "Junior Associate", "associate@chambers.in"],
      ] as const) {
        await ctx.db.insert("userProfiles", {
          userId: uid,
          accountType: "advocate",
          roleCategory: "advocate",
          displayName: dn,
          email: em,
          onboardingComplete: true,
          createdAt: Date.now(),
        });
      }
      const fId = await ctx.db.insert("firms", {
        name: "Chambers Lex LLP",
        ownerUserId: oId,
        plan: "basic",
        seatLimit: 3,
      });
      await ctx.db.insert("memberships", {
        userId: oId,
        firmId: fId,
        role: "firm_admin",
        email: "managing@chambers.in",
        displayName: "Managing Partner",
        active: true,
        invitedAt: Date.now(),
      });
      await ctx.db.insert("memberships", {
        userId: aId,
        firmId: fId,
        role: "lawyer",
        email: "associate@chambers.in",
        displayName: "Junior Associate",
        active: true,
        invitedAt: Date.now(),
      });
      return { ownerId: oId, associateId: aId, firmId: fId };
    });

    const asFirmAdmin = t.withIdentity({ subject: `${ownerId}|b1` });
    const asAssociate = t.withIdentity({ subject: `${associateId}|b2` });

    // Non-admin firm member cannot initiate firm billing checkout or update firm billing profile
    await expect(
      asAssociate.mutation(api.billing.upsertBillingCustomerDetails, {
        firmId,
        billingName: "Unauthorized",
        billingEmail: "associate@chambers.in",
      }),
    ).rejects.toThrow(/Firm Admin/i);

    await asFirmAdmin.mutation(api.billing.upsertBillingCustomerDetails, {
      firmId,
      billingName: "Chambers Lex LLP",
      billingEmail: "accounts@chambers.in",
      gstin: "27ABCDE1234F1Z5",
      billingAddress: "Fort, Mumbai",
    });

    process.env.RAZORPAY_KEY_ID = "rzp_test_kk123";
    process.env.RAZORPAY_KEY_SECRET = "rzp_secret_kk_test";

    const expectedOrderId = "order_KK_test_101";
    const expectedPaymentId = "pay_KK_test_202";

    const cat = await asFirmAdmin.query(api.billing.getPlanCatalogue, {});
    const proPlan = cat.plans.find((p) => p.id === "professional")!;
    const expectedTotal = computeCheckoutTotals({
      baseAmountPaise: proPlan.monthlyInrPaise,
      taxSettings: cat.taxSettings,
      customerGstin: "27ABCDE1234F1Z5",
    }).totalPaise;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        const u = String(url);
        if (u.endsWith("/v1/orders") && init?.method === "POST") {
          const body = JSON.parse(String(init.body));
          expect(body.amount).toBe(expectedTotal);
          return new Response(
            JSON.stringify({ id: expectedOrderId, amount: body.amount, currency: "INR" }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (u.includes(`/v1/payments/${expectedPaymentId}`)) {
          return new Response(
            JSON.stringify({
              id: expectedPaymentId,
              order_id: expectedOrderId,
              amount: expectedTotal,
              currency: "INR",
              status: "captured",
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("Not found", { status: 404 });
      }),
    );

    const order = await asFirmAdmin.action(api.razorpay.createCheckoutOrder, {
      firmId,
      planId: "professional",
      interval: "monthly",
    });
    expect(order.orderId).toBe(expectedOrderId);
    expect(order.amountPaise).toBe(expectedTotal);

    // Invalid signature must NEVER activate entitlement
    await expect(
      asFirmAdmin.action(api.razorpay.verifyAndActivatePayment, {
        razorpayOrderId: expectedOrderId,
        razorpayPaymentId: expectedPaymentId,
        razorpaySignature: "0".repeat(64),
      }),
    ).rejects.toThrow(/signature verification failed/i);

    const validSig = await computeHmacSha256Hex(
      `${expectedOrderId}|${expectedPaymentId}`,
      process.env.RAZORPAY_KEY_SECRET,
    );
    const verified = await asFirmAdmin.action(api.razorpay.verifyAndActivatePayment, {
      razorpayOrderId: expectedOrderId,
      razorpayPaymentId: expectedPaymentId,
      razorpaySignature: validSig,
    });
    expect(verified.ok).toBe(true);
    expect(verified.alreadyProcessed).toBe(false);

    // Re-verifying is idempotent and does not duplicate invoices
    const secondVerify = await asFirmAdmin.action(api.razorpay.verifyAndActivatePayment, {
      razorpayOrderId: expectedOrderId,
      razorpayPaymentId: expectedPaymentId,
      razorpaySignature: validSig,
    });
    expect(secondVerify.alreadyProcessed).toBe(true);

    const workspace = await asFirmAdmin.query(api.billing.getMyBillingWorkspace, { firmId });
    expect(workspace?.activePlan.id).toBe("professional");
    expect(workspace?.invoices).toHaveLength(1);
    expect(workspace?.invoices[0]?.igstPaise).toBeGreaterThan(0);

    const firmDash = await asFirmAdmin.query(api.firmAdmin.getFirmDashboard, { firmId });
    expect(firmDash.seatLimit).toBe(10);
  });

  test("webhook HMAC verification rejects tampered payloads, deduplicates replays, handles payment failures, renewals, and full refunds", async () => {
    const t = convexTest(schema, modules);

    const webhookSecret = "whsec_test_12345";
    const payloadStr = JSON.stringify({ event: "payment.captured", payload: {} });
    const sig = await computeHmacSha256Hex(payloadStr, webhookSecret);
    expect(await verifyHmacSignature(payloadStr, sig, webhookSecret)).toBe(true);
    expect(await verifyHmacSignature(payloadStr + "x", sig, webhookSecret)).toBe(false);

    const userId = await t.run(async (ctx) => {
      return await ctx.db.insert("users", { email: "sub@citizen.in", name: "Citizen Subscriber" });
    });

    const { orderId, paymentId, totalPaise } = await t.run(async (ctx) => {
      const total = 176882;
      const oId = "order_wh_001";
      const pId = "pay_wh_001";
      await ctx.db.insert("billingPayments", {
        ownerKey: `user:${userId}`,
        ownerType: "user",
        userId,
        planId: "professional",
        interval: "monthly",
        razorpayOrderId: oId,
        razorpaySignatureVerified: false,
        taxablePaise: 149900,
        gstPaise: 26982,
        totalPaise: total,
        currency: "INR",
        status: "created",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      return { orderId: oId, paymentId: pId, totalPaise: total };
    });

    // Reject invalid webhook signature cleanly
    const rejected = await t.mutation(internal.razorpay.processWebhookPayloadInternal, {
      razorpayEventId: "evt_bad_1",
      eventType: "payment.captured",
      signatureValid: false,
      payload: {},
    });
    expect(rejected.status).toBe("rejected");

    // Process valid payment.captured webhook with razorpaySubscriptionId attached
    const capturedPayload = {
      event: "payment.captured",
      payload: {
        payment: { entity: { id: paymentId, order_id: orderId, amount: totalPaise } },
        subscription: { entity: { id: "sub_rzp_999" } },
      },
    };
    const processed = await t.mutation(internal.razorpay.processWebhookPayloadInternal, {
      razorpayEventId: "evt_cap_1",
      eventType: "payment.captured",
      signatureValid: true,
      payload: capturedPayload,
    });
    expect(processed.status).toBe("processed");

    // Duplicate delivery returns duplicate and avoids duplicate invoices
    const duplicate = await t.mutation(internal.razorpay.processWebhookPayloadInternal, {
      razorpayEventId: "evt_cap_1",
      eventType: "payment.captured",
      signatureValid: true,
      payload: capturedPayload,
    });
    expect(duplicate.status).toBe("duplicate");

    const asCitizen = t.withIdentity({ subject: `${userId}|wh1` });
    let ws = await asCitizen.query(api.billing.getMyBillingWorkspace, {});
    expect(ws?.activePlan.id).toBe("professional");
    expect(ws?.invoices).toHaveLength(1);

    // Renewal extends currentPeriodEnd
    const priorEnd = ws!.subscription!.currentPeriodEnd;
    await t.mutation(internal.razorpay.processWebhookPayloadInternal, {
      razorpayEventId: "evt_ren_1",
      eventType: "subscription.charged",
      signatureValid: true,
      payload: { payload: { subscription: { entity: { id: "sub_rzp_999" } } } },
    });
    ws = await asCitizen.query(api.billing.getMyBillingWorkspace, {});
    expect(ws!.subscription!.currentPeriodEnd).toBeGreaterThan(priorEnd);

    // Payment failure marks subscription past_due without wiping docs
    await t.mutation(internal.razorpay.processWebhookPayloadInternal, {
      razorpayEventId: "evt_fail_1",
      eventType: "payment.failed",
      signatureValid: true,
      payload: {
        payload: {
          payment: { entity: { id: "pay_fail_9", order_id: orderId, error_description: "Card declined" } },
          subscription: { entity: { id: "sub_rzp_999" } },
        },
      },
    });
    ws = await asCitizen.query(api.billing.getMyBillingWorkspace, {});
    expect(ws!.subscription!.status).toBe("past_due");

    // Full refund revokes entitlement and marks invoice refunded
    await t.mutation(internal.razorpay.processWebhookPayloadInternal, {
      razorpayEventId: "evt_ref_1",
      eventType: "refund.processed",
      signatureValid: true,
      payload: {
        payload: {
          refund: { entity: { id: "rfnd_1", payment_id: paymentId, amount: totalPaise } },
        },
      },
    });
    ws = await asCitizen.query(api.billing.getMyBillingWorkspace, {});
    expect(ws!.activePlan.id).toBe("free");
    expect(ws!.invoices[0]?.status).toBe("refunded");
  });

  test("quota exhaustion blocks new metered AI calls non-destructively while keeping user docs & DPDP export intact, plus OCR queue lifecycle", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run(async (ctx) => {
      const uId = await ctx.db.insert("users", { email: "quota@user.in", name: "Quota Citizen" });
      await ctx.db.insert("documentAnalyses", {
        userId: uId,
        title: "Existing Notice",
        role: "citizen",
        extractedText: "Legal notice demanding payment within 15 days.",
        summary: "Saved summary must remain intact.",
        importantPoints: ["Saved notice point"],
        keyClauses: ["Pay within 15 days"],
        deadlinesAndObligations: "15 days",
        riskLevel: "Medium Risk",
        createdAt: Date.now(),
      });
      return uId;
    });

    const asCitizen = t.withIdentity({ subject: `${userId}|q1` });
    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Quota Citizen",
    });

    // Consume all 25 free AI queries cleanly
    for (let i = 0; i < 25; i++) {
      const res = await t.mutation(internal.billing.consumeMeteredUsage, {
        userId,
        metric: "aiQueries",
        idempotencyKey: `q-${i}`,
      });
      expect(res.allowed).toBe(true);
    }

    // 26th must fail cleanly with upgrade guidance
    await expect(
      t.mutation(internal.billing.consumeMeteredUsage, {
        userId,
        metric: "aiQueries",
      }),
    ).rejects.toThrow(/limit reached/i);

    // Existing documents AND privacy export must remain accessible when quota is full!
    const existingSummaries = await asCitizen.query(api.summarizer.listMyAnalyses, {});
    expect(existingSummaries).toHaveLength(1);
    const exported = await asCitizen.mutation(api.citizenCases.exportMyPersonalData, {});
    expect(exported.exportedAt).toBeTruthy();

    // OCR Job queue lifecycle: create (reserves 10 of 15 pages) -> fail -> retry -> complete
    const jobId = await asCitizen.mutation(api.ocrQueue.createOcrJob, {
      fileName: "scanned-sale-deed.pdf",
      totalPages: 10,
      ocrLanguage: "eng+hin",
    });
    await asCitizen.mutation(api.ocrQueue.updateOcrJobStatus, {
      jobId,
      status: "failed",
      processedPages: 4,
      error: "Transient page render timeout on page 5",
    });
    await asCitizen.mutation(api.ocrQueue.retryOcrJob, { jobId });
    await asCitizen.mutation(api.ocrQueue.updateOcrJobStatus, {
      jobId,
      status: "completed",
      processedPages: 10,
      previewSnippet: "Sale Deed executed between...",
    });

    const jobs = await asCitizen.query(api.ocrQueue.listMyOcrJobs, {});
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.status).toBe("completed");
    expect(jobs[0]?.processedPages).toBe(10);

    // Exceeding remaining 5 free OCR pages cleanly blocks 20-page queued scan without corrupting existing job
    await expect(
      asCitizen.mutation(api.ocrQueue.createOcrJob, {
        fileName: "huge-scanned-petition.pdf",
        totalPages: 20,
      }),
    ).rejects.toThrow(/limit reached/i);
  });
});
