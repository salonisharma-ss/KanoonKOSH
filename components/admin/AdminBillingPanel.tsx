"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Database,
  RefreshCw,
  Server,
  ShieldAlert,
} from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { useLanguage } from "@/components/LanguageProvider";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AdminBillingPanel({ activeKey }: { activeKey?: string }) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const keyArg = activeKey ? { adminKey: activeKey } : {};
  const data = useQuery(api.admin.adminGetBillingMonitoring, keyArg);
  const catalogue = useQuery(api.billing.getPlanCatalogue, {});
  const upsertPlanConfig = useMutation(api.billing.upsertPlanConfigAdmin);
  const reconcilePending = useAction(api.razorpay.reconcilePendingPayments);

  const [editPlanId, setEditPlanId] = useState<"free" | "professional" | "enterprise">("professional");
  const [monthlyInr, setMonthlyInr] = useState("1499");
  const [annualInr, setAnnualInr] = useState("14390");
  const [aiQuota, setAiQuota] = useState("300");
  const [seatCap, setSeatCap] = useState("10");
  const [gstRate, setGstRate] = useState("18");
  const [ownerApproved, setOwnerApproved] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (data === undefined) {
    return (
      <div className="kanoon-card py-12 text-center text-xs text-slate-500">
        {hi
          ? "SaaS बिलिंग, वेबहुक सत्यापन लॉग्स, OCR कतार और बैकअप रन लोड हो रहे हैं…"
          : "Loading SaaS billing, webhook verification logs, OCR queue, and backup runs…"}
      </div>
    );
  }

  const handleSavePlanOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    setBillingError(null);
    const existing = catalogue?.plans.find((p: any) => p.id === editPlanId);
    try {
      const tax = catalogue?.taxSettings;
      await upsertPlanConfig({
        ...(activeKey ? { adminKey: activeKey } : {}),
        planId: editPlanId,
        monthlyInrPaise: Math.max(0, Math.round(Number(monthlyInr) * 100)),
        annualInrPaise: Math.max(0, Math.round(Number(annualInr) * 100)),
        trialDays: existing?.trialDays ?? 7,
        aiQueriesPerMonth: Math.max(1, Number(aiQuota) || 25),
        docAnalysesPerMonth: existing?.quotas.docAnalysesPerMonth ?? 50,
        researchOpsPerMonth: existing?.quotas.researchOpsPerMonth ?? 50,
        multiDocOpsPerMonth: existing?.quotas.multiDocOpsPerMonth ?? 20,
        ocrPagesPerMonth: existing?.quotas.ocrPagesPerMonth ?? 100,
        storageMb: existing?.quotas.storageMb ?? 1024,
        seatLimit: Math.max(1, Number(seatCap) || 3),
        gstEnabled: tax?.gstEnabled ?? true,
        gstRatePercent: Math.max(0, Number(gstRate) || 18),
        sacCode: tax?.sacCode ?? "998314",
        sellerLegalName: tax?.sellerLegalName ?? "KanoonKOSH LegalTech SaaS",
        sellerGstin: tax?.sellerGstin ?? "CONFIG_PENDING_GSTIN",
        sellerAddress: tax?.sellerAddress ?? "India",
        sellerStateCode: tax?.sellerStateCode ?? "07",
        ownerApproved,
      });
      setFeedback(
        hi
          ? `"${editPlanId}" के लिए केंद्रीय प्लान कॉन्फ़िगरेशन अपडेट किया गया।`
          : `Updated central plan config for "${editPlanId}".`,
      );
    } catch (err: any) {
      setBillingError(
        toUserFriendlyError(
          err,
          hi
            ? "इस समय प्लान कैटलॉग अपडेट नहीं हो सका।"
            : "Could not update plan catalogue right now.",
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {billingError && (
        <FriendlyErrorBanner
          error={billingError}
          lang={lang}
          onDismiss={() => setBillingError(null)}
        />
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase text-slate-400">
            {hi ? "सक्रिय सब्सक्रिप्शन" : "Active Subscriptions"}
          </p>
          <p className="mt-1 text-2xl font-black text-[#081a33]">
            {data.summary.activeSubscriptions}
          </p>
          <p className="text-[11px] text-slate-500">
            {data.summary.pastDueSubscriptions} {hi ? "बकाया (Past Due)" : "past due"}
          </p>
        </div>
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase text-slate-400">
            {hi ? "सत्यापित राजस्व" : "Verified Revenue"}
          </p>
          <p className="mt-1 text-2xl font-black text-emerald-700">
            {formatInr(data.summary.capturedRevenuePaise)}
          </p>
          <p className="text-[11px] text-slate-500">
            {data.summary.invoicesIssued} {hi ? "GST चालान" : "GST invoice(s)"} ·{" "}
            {data.summary.refundedPaymentsCount} {hi ? "रिफंड" : "refund(s)"}
          </p>
        </div>
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase text-slate-400">
            {hi ? "वेबहुक व OCR कतार" : "Webhooks & OCR Queue"}
          </p>
          <p className="mt-1 text-2xl font-black text-blue-700">
            {data.summary.webhooksLogged}
          </p>
          <p className="text-[11px] text-slate-500">
            {data.summary.ocrQueuedOrActive} {hi ? "सक्रिय OCR" : "active OCR"} ·{" "}
            {data.summary.ocrFailed} {hi ? "विफल" : "failed"}
          </p>
        </div>
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase text-slate-400">
            {hi ? "नवीनतम बैकअप रन" : "Latest Backup Run"}
          </p>
          <p className="mt-1 text-2xl font-black text-[#081a33] uppercase">
            {data.summary.latestBackupStatus}
          </p>
          <p className="text-[11px] text-slate-500">
            {data.backupRuns.length} {hi ? "दर्ज बैकअप रन" : "logged backup run(s)"}
          </p>
        </div>
      </div>

      {/* Central Plan & GST Configurator */}
      <form onSubmit={handleSavePlanOverride} className="kanoon-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CreditCard size={16} className="text-blue-600 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-black text-[#081a33]">
              {hi
                ? "केंद्रीय प्लान कैटलॉग और GST कॉन्फ़िगरेशन"
                : "Central Plan Catalogue & GST Configuration"}
            </h3>
          </div>
          <button
            type="button"
            onClick={async () => {
              setBillingError(null);
              try {
                const res = await reconcilePending({});
                setFeedback(
                  hi
                    ? `लंबित ऑर्डर जांच पूर्ण: ${res.reconciled}/${res.checked} समन्वयित।`
                    : `Pending order check completed: ${res.reconciled}/${res.checked} reconciled.`,
                );
              } catch (err: any) {
                setBillingError(
                  toUserFriendlyError(
                    err,
                    hi
                      ? "ऑर्डर समन्वय चलाने के लिए एडमिन खाते से लॉगिन करें।"
                      : "Sign in with an admin account to run reconciliation.",
                  ),
                );
              }
            }}
            className="btn-outline text-xs py-1.5 px-3 inline-flex items-center gap-1"
          >
            <RefreshCw size={12} aria-hidden="true" />{" "}
            {hi ? "लंबित ऑर्डर जांचें" : "Reconcile Pending Orders"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          <label className="space-y-1">
            <span className="font-bold text-slate-600">{hi ? "प्लान स्तर" : "Plan Tier"}</span>
            <select
              className="input text-xs"
              value={editPlanId}
              onChange={(e) => setEditPlanId(e.target.value as any)}
            >
              <option value="free">{hi ? "स्टार्टर / मुफ़्त" : "Starter / Free"}</option>
              <option value="professional">{hi ? "प्रोफेशनल चैंबर्स" : "Professional Chambers"}</option>
              <option value="enterprise">{hi ? "लॉ फर्म एंटरप्राइज़" : "Law Firm Enterprise"}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-600">{hi ? "मासिक (INR)" : "Monthly (INR)"}</span>
            <input
              type="number"
              className="input text-xs"
              value={monthlyInr}
              onChange={(e) => setMonthlyInr(e.target.value)}
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-600">{hi ? "वार्षिक (INR)" : "Annual (INR)"}</span>
            <input
              type="number"
              className="input text-xs"
              value={annualInr}
              onChange={(e) => setAnnualInr(e.target.value)}
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-600">
              {hi ? "AI प्रश्न / माह" : "AI Queries / mo"}
            </span>
            <input
              type="number"
              className="input text-xs"
              value={aiQuota}
              onChange={(e) => setAiQuota(e.target.value)}
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-600">{hi ? "फर्म सीट सीमा" : "Firm Seat Cap"}</span>
            <input
              type="number"
              className="input text-xs"
              value={seatCap}
              onChange={(e) => setSeatCap(e.target.value)}
            />
          </label>
          <label className="space-y-1">
            <span className="font-bold text-slate-600">{hi ? "GST दर (%)" : "GST Rate (%)"}</span>
            <input
              type="number"
              className="input text-xs"
              value={gstRate}
              onChange={(e) => setGstRate(e.target.value)}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={ownerApproved}
              onChange={(e) => setOwnerApproved(e.target.checked)}
            />
            {hi
              ? "वाणिज्यिक मूल्य निर्धारण को स्वामी-अनुमोदित (Owner-Approved) के रूप में चिह्नित करें"
              : "Mark commercial pricing as Owner-Approved (removes draft tariff banner)"}
          </label>
          <button type="submit" disabled={busy} className="btn-primary text-xs px-4 py-2">
            {busy
              ? hi
                ? "सहेजा जा रहा है..."
                : "Saving..."
              : hi
                ? "केंद्रीय प्लान ओवरराइड सहेजें"
                : "Save Central Plan Override"}
          </button>
        </div>
        {feedback && <p className="text-xs font-semibold text-blue-700">{feedback}</p>}
      </form>

      {/* Webhooks + Backups Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="kanoon-card space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-[#081a33]">
            <Activity size={16} className="text-blue-600 shrink-0" aria-hidden="true" />
            <span>
              {hi ? "Razorpay वेबहुक सत्यापन लॉग्स" : "Razorpay Webhook Verification Logs"} (
              {data.webhookLogs.length})
            </span>
          </div>
          {data.webhookLogs.length === 0 ? (
            <p className="text-xs text-slate-500">
              {hi ? "अभी कोई वेबहुक डिलीवरी दर्ज नहीं हुई है।" : "No webhook deliveries logged yet."}
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {data.webhookLogs.slice(0, 15).map((log: any) => (
                <div
                  key={log._id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#081a33] break-words">
                      {log.eventType} ({log.status})
                    </div>
                    <div className="text-[11px] text-slate-500 break-words">{log.payloadSummary}</div>
                  </div>
                  {log.signatureValid ? (
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0" aria-label={hi ? "वैध हस्ताक्षर" : "Valid signature"} />
                  ) : (
                    <ShieldAlert size={15} className="text-rose-600 shrink-0" aria-label={hi ? "अमान्य हस्ताक्षर" : "Invalid signature"} />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="kanoon-card space-y-3">
          <div className="flex items-center gap-2 text-sm font-black text-[#081a33]">
            <Database size={16} className="text-emerald-600 shrink-0" aria-hidden="true" />
            <span>
              {hi ? "स्वचालित बैकअप और पुनर्स्थापना सत्यापन" : "Automated Backup & Restore Verification"} (
              {data.backupRuns.length})
            </span>
          </div>
          {data.backupRuns.length === 0 ? (
            <p className="text-xs text-slate-500">
              {hi
                ? "अभी कोई बैकअप रन दर्ज नहीं है। सत्यापन के लिए बैकअप स्क्रिप्ट चलाएं।"
                : "No backup runs recorded yet. Execute `node scripts/backup_convex.mjs` & `node scripts/restore_convex_verify.mjs`."}
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
              {data.backupRuns.slice(0, 12).map((run: any) => (
                <div
                  key={run._id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[#081a33] break-words">
                      {run.backupId} · {run.target} ({run.status})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {run.tablesCount} {hi ? "तालिकाएं" : "tables"} · {run.recordsCount}{" "}
                      {hi ? "रिकॉर्ड" : "records"} · SHA-256{" "}
                      {String(run.checksumSha256).slice(0, 12)}…
                    </div>
                  </div>
                  <Server size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
