"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Script from "next/script";
import { useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { exportGstInvoicePdf } from "@/lib/invoicePdf";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => { open: () => void };
  }
}

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function QuotaBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const safeLimit = Math.max(1, limit);
  const pct = Math.min(100, Math.round((used / safeLimit) * 100));
  const isDanger = used >= safeLimit;
  const isWarn = !isDanger && pct >= 80;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink-800 dark:text-cream-100">{label}</span>
        <span
          className={`font-semibold tabular-nums ${
            isDanger
              ? "text-red-600 dark:text-red-400"
              : isWarn
                ? "text-amber-600 dark:text-amber-400"
                : "text-ink-600 dark:text-ink-300"
          }`}
        >
          {used} / {limit}
        </span>
      </div>
      <div className="h-2 w-full rounded-full bg-ink-100 dark:bg-ink-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isDanger
              ? "bg-red-500"
              : isWarn
                ? "bg-amber-500"
                : "bg-navy-600 dark:bg-saffron-400"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function BillingWorkspacePanel({
  firmId,
  compact = false,
}: {
  firmId?: Id<"firms">;
  compact?: boolean;
}) {
  const workspace = useQuery(api.billing.getMyBillingWorkspace, firmId ? { firmId } : {});
  const upsertCustomer = useMutation(api.billing.upsertBillingCustomerDetails);
  const activateFree = useMutation(api.billing.activateFreePlanDirect);
  const cancelSub = useMutation(api.billing.cancelOrScheduleDowngrade);
  const createOrder = useAction(api.razorpay.createCheckoutOrder);
  const verifyPayment = useAction(api.razorpay.verifyAndActivatePayment);
  const reconcilePending = useAction(api.razorpay.reconcilePendingPayments);

  const [interval, setInterval] = useState<"monthly" | "annual">("monthly");
  const [billingName, setBillingName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [billingPhone, setBillingPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [billingAddress, setBillingAddress] = useState("");

  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [razorpayReady, setRazorpayReady] = useState(false);

  useEffect(() => {
    if (workspace?.customer) {
      setBillingName(workspace.customer.billingName || "");
      setBillingEmail(workspace.customer.billingEmail || "");
      setBillingPhone(workspace.customer.billingPhone || "");
      setGstin(workspace.customer.gstin || "");
      setBillingAddress(workspace.customer.billingAddress || "");
    }
  }, [workspace?.customer]);

  if (!workspace) {
    return (
      <div className="rounded-2xl border border-ink-200/70 dark:border-ink-800 bg-white dark:bg-ink-900 p-6 animate-pulse space-y-4">
        <div className="h-5 w-48 rounded bg-ink-200 dark:bg-ink-800" />
        <div className="h-24 rounded-xl bg-ink-100 dark:bg-ink-800/60" />
      </div>
    );
  }

  const {
    ownerType,
    isBillingAdmin,
    activePlan,
    subscription,
    effectiveStatus,
    usageSummary,
    plans,
    taxSettings,
    invoices,
    payments,
    events,
    razorpayConfigured,
  } = workspace;

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCustomer(true);
    setStatusMessage(null);
    try {
      await upsertCustomer({
        firmId,
        billingName,
        billingEmail,
        billingPhone: billingPhone || undefined,
        gstin: gstin || undefined,
        billingAddress: billingAddress || undefined,
      });
      setStatusMessage({
        type: "success",
        text: "Billing & GST invoice details saved successfully.",
      });
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: toUserFriendlyError(err, "Could not save billing details."),
      });
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleCheckout = async (planId: "professional" | "enterprise") => {
    setBusyPlan(planId);
    setStatusMessage(null);
    try {
      const order = await createOrder({ firmId, planId, interval });
      if (!window.Razorpay) {
        setStatusMessage({
          type: "info",
          text: `Order ${order.orderId} created (${formatInr(
            order.amountPaise,
          )}), but Razorpay Checkout script is still loading. Please retry in a second.`,
        });
        setBusyPlan(null);
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: "KanoonKOSH",
        description: `${order.planName} (${order.interval})`,
        order_id: order.orderId,
        prefill: {
          name: order.customerName,
          email: order.customerEmail,
          contact: order.customerPhone || undefined,
        },
        theme: { color: "#15325b" },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await verifyPayment({
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            setStatusMessage({
              type: "success",
              text: `${order.planName} is now active! Your GST Tax Invoice is ready below.`,
            });
          } catch (vErr: any) {
            setStatusMessage({
              type: "error",
              text: toUserFriendlyError(
                vErr,
                "Payment verification pending. Use Reconcile Pending Payments if amount was debited.",
              ),
            });
          } finally {
            setBusyPlan(null);
          }
        },
        modal: {
          ondismiss: () => {
            setBusyPlan(null);
            setStatusMessage({
              type: "info",
              text: "Checkout closed before payment completion. No charges were applied.",
            });
          },
        },
      });
      rzp.open();
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: toUserFriendlyError(err, "Unable to start checkout right now. Please try again later."),
      });
      setBusyPlan(null);
    }
  };

  const handleActivateFree = async () => {
    setBusyPlan("free");
    setStatusMessage(null);
    try {
      await activateFree({ firmId });
      setStatusMessage({
        type: "success",
        text: "Starter / Free workspace entitlement synchronized.",
      });
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: toUserFriendlyError(err, "Could not update subscription."),
      });
    } finally {
      setBusyPlan(null);
    }
  };

  const handleCancelRenewal = async () => {
    setBusyPlan("cancel");
    setStatusMessage(null);
    try {
      await cancelSub({ firmId, action: "cancel_at_period_end" });
      setStatusMessage({
        type: "info",
        text: "Renewal cancelled cleanly. Paid access remains active until period end.",
      });
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: toUserFriendlyError(err, "Could not schedule cancellation."),
      });
    } finally {
      setBusyPlan(null);
    }
  };

  const handleReconcile = async () => {
    setReconciling(true);
    setStatusMessage(null);
    try {
      const res = await reconcilePending({ firmId });
      setStatusMessage({
        type: "info",
        text: `Checked ${res.checked} pending order(s); reconciled ${res.reconciled} payment(s).`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: toUserFriendlyError(err, "Could not reconcile pending orders."),
      });
    } finally {
      setReconciling(false);
    }
  };

  const renewalDate = subscription?.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "No expiry (Free tier)";

  const planById = Object.fromEntries(plans.map((p: any) => [p.id, p]));
  const planCards: Array<"free" | "professional" | "enterprise"> = [
    "free",
    "professional",
    "enterprise",
  ];

  return (
    <div className="space-y-6">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="lazyOnload"
        onLoad={() => setRazorpayReady(true)}
      />

      {/* Current Subscription Summary Banner */}
      <div className="rounded-2xl border border-ink-200/80 dark:border-ink-800 bg-gradient-to-br from-white via-cream-50/40 to-white dark:from-ink-900 dark:via-ink-900 dark:to-navy-950/40 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-100 dark:bg-navy-900/60 px-3 py-1 text-xs font-semibold text-navy-800 dark:text-saffron-300">
                <CreditCard className="h-3.5 w-3.5" />
                {ownerType === "firm" ? "Law Firm Subscription" : "Individual Workspace Plan"}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                  effectiveStatus === "active" || effectiveStatus === "trialing" || effectiveStatus === "free"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                    : effectiveStatus === "past_due"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                      : "bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-300"
                }`}
              >
                {effectiveStatus.replace("_", " ")}
              </span>
              {!taxSettings.ownerApprovedPricing && (
                <span className="inline-flex items-center rounded-full border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                  Configurable Draft Tariff
                </span>
              )}
              {!razorpayConfigured && (
                <span className="inline-flex items-center rounded-full border border-ink-300 dark:border-ink-700 bg-ink-50 dark:bg-ink-800 px-2.5 py-0.5 text-[11px] font-medium text-ink-700 dark:text-ink-300">
                  Gateway Keys Pending
                </span>
              )}
            </div>
            <h3 className="text-xl font-bold text-ink-900 dark:text-cream-50">
              {activePlan.name}
            </h3>
            <p className="text-xs sm:text-sm text-ink-600 dark:text-ink-300">
              Period: {usageSummary.periodKey} · Next Renewal / End Date:{" "}
              <span className="font-semibold text-ink-900 dark:text-cream-100">{renewalDate}</span>
              {subscription?.cancelAtPeriodEnd ? " (Cancellation scheduled at period end)" : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isBillingAdmin && (
              <button
                type="button"
                onClick={handleReconcile}
                disabled={reconciling}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-800 px-3 py-2 text-xs font-semibold text-ink-700 dark:text-cream-100 hover:bg-cream-50 dark:hover:bg-ink-700 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${reconciling ? "animate-spin" : ""}`} />
                Reconcile Pending
              </button>
            )}
            {isBillingAdmin &&
              subscription &&
              subscription.status === "active" &&
              !subscription.cancelAtPeriodEnd && (
                <button
                  type="button"
                  onClick={handleCancelRenewal}
                  disabled={busyPlan === "cancel"}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100/70 transition-colors"
                >
                  Cancel at Period End
                </button>
              )}
          </div>
        </div>

        {!isBillingAdmin && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Viewing Law Firm billing summary in read-only mode. Only a Firm Admin can manage upgrades, GSTIN details, or payments.
          </div>
        )}

        {statusMessage && (
          <div
            className={`mt-4 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
              statusMessage.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
                : statusMessage.type === "error"
                  ? "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-300"
                  : "border-navy-200 bg-navy-50 text-navy-800 dark:border-navy-800 dark:bg-navy-950/30 dark:text-navy-200"
            }`}
          >
            {statusMessage.type === "error" ? (
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Usage Quota Meters */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-ink-200/70 dark:border-ink-800">
          <QuotaBar
            label="AI Queries"
            used={usageSummary.aiQueries.used}
            limit={usageSummary.aiQueries.limit}
          />
          <QuotaBar
            label="Doc Summaries"
            used={usageSummary.docAnalyses.used}
            limit={usageSummary.docAnalyses.limit}
          />
          <QuotaBar
            label="Precedent Research"
            used={usageSummary.researchOps.used}
            limit={usageSummary.researchOps.limit}
          />
          <QuotaBar
            label="Multi-Doc / Compare"
            used={usageSummary.multiDocOps.used}
            limit={usageSummary.multiDocOps.limit}
          />
          <QuotaBar
            label="OCR Pages"
            used={usageSummary.ocrPages.used}
            limit={usageSummary.ocrPages.limit}
          />
        </div>
      </div>

      {/* Upgrade / Plan Selection */}
      {isBillingAdmin && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-bold text-ink-900 dark:text-cream-50">
                Available SaaS Plans
              </h4>
              <p className="text-xs text-ink-600 dark:text-ink-300">
                Prices exclude GST ({taxSettings.gstEnabled ? `${taxSettings.gstRatePercent}%` : "configurable"}) unless finalized by organization settings.
                {razorpayReady ? "" : ""}
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setInterval("monthly")}
                className={`rounded-lg px-3 py-1.5 transition-colors ${
                  interval === "monthly"
                    ? "bg-navy-800 text-white dark:bg-saffron-500 dark:text-ink-950"
                    : "text-ink-600 dark:text-ink-300"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setInterval("annual")}
                className={`rounded-lg px-3 py-1.5 transition-colors ${
                  interval === "annual"
                    ? "bg-navy-800 text-white dark:bg-saffron-500 dark:text-ink-950"
                    : "text-ink-600 dark:text-ink-300"
                }`}
              >
                Annual
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {planCards.map((pid) => {
              const p = planById[pid];
              if (!p) return null;
              const isCurrent = activePlan.id === pid;
              const pricePaise = interval === "annual" ? p.annualInrPaise : p.monthlyInrPaise;

              return (
                <div
                  key={pid}
                  className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                    isCurrent
                      ? "border-navy-600 dark:border-saffron-400 bg-navy-50/40 dark:bg-navy-950/30 shadow-sm"
                      : "border-ink-200/80 dark:border-ink-800 bg-white dark:bg-ink-900"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="font-bold text-ink-900 dark:text-cream-50">{p.name}</h5>
                      {p.badge && (
                        <span className="rounded-full bg-saffron-100 dark:bg-saffron-900/40 px-2.5 py-0.5 text-[10px] font-bold uppercase text-saffron-800 dark:text-saffron-300">
                          {p.badge}
                        </span>
                      )}
                    </div>
                    <div className="text-2xl font-extrabold text-ink-900 dark:text-cream-50 tabular-nums">
                      {pricePaise === 0 ? "₹0" : formatInr(pricePaise)}
                      <span className="text-xs font-medium text-ink-500 dark:text-ink-400">
                        {pricePaise === 0 ? " / forever" : interval === "annual" ? " / year" : " / month"}
                      </span>
                    </div>
                    <p className="text-xs text-ink-600 dark:text-ink-300">{p.tagline}</p>
                    <ul className="space-y-1.5 text-xs text-ink-700 dark:text-ink-300 pt-1">
                      <li>• {p.quotas.aiQueriesPerMonth} AI queries / mo</li>
                      <li>• {p.quotas.docAnalysesPerMonth} doc analyses / mo · {p.quotas.ocrPagesPerMonth} OCR pages</li>
                      <li>• Up to {p.quotas.seatLimit} firm seat(s) · {p.quotas.storageMb} MB vault</li>
                    </ul>
                  </div>

                  <div className="mt-5">
                    {isCurrent ? (
                      <div className="w-full rounded-xl bg-navy-100 dark:bg-navy-900/50 py-2 text-center text-xs font-semibold text-navy-800 dark:text-saffron-300">
                        Current Active Plan
                      </div>
                    ) : pid === "free" ? (
                      <button
                        type="button"
                        onClick={handleActivateFree}
                        disabled={busyPlan === "free"}
                        className="w-full rounded-xl border border-ink-300 dark:border-ink-700 py-2 text-xs font-semibold text-ink-800 dark:text-cream-100 hover:bg-cream-50 dark:hover:bg-ink-800 transition-colors disabled:opacity-50"
                      >
                        {busyPlan === "free" ? "Updating..." : "Switch to Starter / Free"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCheckout(pid)}
                        disabled={busyPlan === pid}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy-800 dark:bg-saffron-500 py-2.5 text-xs font-semibold text-white dark:text-ink-950 hover:bg-navy-900 dark:hover:bg-saffron-400 transition-colors disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {busyPlan === pid ? "Opening Razorpay..." : `Upgrade via Razorpay`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* GST Details & Invoices Grid */}
      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {isBillingAdmin && (
            <form
              onSubmit={handleSaveCustomer}
              className="rounded-2xl border border-ink-200/80 dark:border-ink-800 bg-white dark:bg-ink-900 p-5 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-navy-700 dark:text-saffron-400" />
                <h4 className="font-bold text-sm text-ink-900 dark:text-cream-50">
                  Billing Profile & GSTIN Details
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-ink-600 dark:text-ink-300 font-medium">Billing Name / Firm *</span>
                  <input
                    required
                    value={billingName}
                    onChange={(e) => setBillingName(e.target.value)}
                    className="w-full rounded-xl border border-ink-200 dark:border-ink-700 bg-cream-50/40 dark:bg-ink-800 px-3 py-2 text-ink-900 dark:text-cream-50"
                    placeholder="Chambers / Client Legal Name"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-600 dark:text-ink-300 font-medium">Invoice Email *</span>
                  <input
                    required
                    type="email"
                    value={billingEmail}
                    onChange={(e) => setBillingEmail(e.target.value)}
                    className="w-full rounded-xl border border-ink-200 dark:border-ink-700 bg-cream-50/40 dark:bg-ink-800 px-3 py-2 text-ink-900 dark:text-cream-50"
                    placeholder="accounts@chambers.in"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-600 dark:text-ink-300 font-medium">Phone</span>
                  <input
                    value={billingPhone}
                    onChange={(e) => setBillingPhone(e.target.value)}
                    className="w-full rounded-xl border border-ink-200 dark:border-ink-700 bg-cream-50/40 dark:bg-ink-800 px-3 py-2 text-ink-900 dark:text-cream-50"
                    placeholder="98XXXXXXXX"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-600 dark:text-ink-300 font-medium">Customer GSTIN (optional)</span>
                  <input
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-ink-200 dark:border-ink-700 bg-cream-50/40 dark:bg-ink-800 px-3 py-2 text-ink-900 dark:text-cream-50 uppercase"
                    placeholder="07ABCDE1234F1Z5"
                  />
                </label>
              </div>
              <label className="block space-y-1 text-xs">
                <span className="text-ink-600 dark:text-ink-300 font-medium">Registered Billing Address</span>
                <input
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  className="w-full rounded-xl border border-ink-200 dark:border-ink-700 bg-cream-50/40 dark:bg-ink-800 px-3 py-2 text-ink-900 dark:text-cream-50"
                  placeholder="Office No., City, State, PIN"
                />
              </label>
              <button
                type="submit"
                disabled={savingCustomer}
                className="rounded-xl bg-navy-800 dark:bg-saffron-500 px-4 py-2 text-xs font-semibold text-white dark:text-ink-950 hover:bg-navy-900 transition-colors disabled:opacity-50"
              >
                {savingCustomer ? "Saving..." : "Save Billing Details"}
              </button>
            </form>
          )}

          {/* GST Invoices & Payment Activity */}
          <div className="rounded-2xl border border-ink-200/80 dark:border-ink-800 bg-white dark:bg-ink-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-navy-700 dark:text-saffron-400" />
                <h4 className="font-bold text-sm text-ink-900 dark:text-cream-50">
                  GST Tax Invoices & Receipts
                </h4>
              </div>
              <span className="text-[11px] text-ink-500">{invoices.length} invoice(s)</span>
            </div>

            {invoices.length === 0 ? (
              <p className="text-xs text-ink-500 dark:text-ink-400 py-4 text-center">
                No paid subscription invoices generated yet. Verified Razorpay payments automatically issue downloadable GST invoices here.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {invoices.map((inv: any) => (
                  <div
                    key={inv._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-100 dark:border-ink-800 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-ink-900 dark:text-cream-100">
                        {inv.invoiceNumber} · {inv.planName}
                      </div>
                      <div className="text-[11px] text-ink-500 dark:text-ink-400">
                        {new Date(inv.issuedAt).toLocaleDateString("en-IN")} · {formatInr(inv.totalPaise)} ({inv.status})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => exportGstInvoicePdf(inv)}
                      className="inline-flex items-center gap-1 rounded-lg border border-ink-200 dark:border-ink-700 px-2.5 py-1.5 text-[11px] font-semibold text-navy-700 dark:text-saffron-300 hover:bg-cream-50 dark:hover:bg-ink-800"
                    >
                      <Download className="h-3 w-3" />
                      GST PDF
                    </button>
                  </div>
                ))}
              </div>
            )}

            {(payments.length > 0 || events.length > 0) && (
              <div className="pt-3 border-t border-ink-100 dark:border-ink-800 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                  Recent Billing Events
                </div>
                {events.slice(0, 4).map((ev: any) => (
                  <div
                    key={ev._id}
                    className="flex items-center justify-between text-[11px] text-ink-600 dark:text-ink-300"
                  >
                    <span className="truncate">{ev.summary}</span>
                    <span className="shrink-0 text-ink-400 ml-2">
                      {new Date(ev.createdAt).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
