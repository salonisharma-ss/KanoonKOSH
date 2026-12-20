"use client";

import { useQuery } from "convex/react";
import { CheckCircle2, Info, Scale, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PricingPage() {
  const catalogue = useQuery(api.billing.getPlanCatalogue, {});
  const [interval, setInterval] = useState<"monthly" | "annual">("monthly");

  const plans = catalogue?.plans ?? [
    {
      id: "free",
      name: "Starter / Free",
      tagline: "For everyday citizens and solo advocates evaluating core AI & case tracking",
      monthlyInrPaise: 0,
      annualInrPaise: 0,
      trialDays: 0,
      isConfigurableDraftRate: false,
      quotas: {
        aiQueriesPerMonth: 25,
        docAnalysesPerMonth: 10,
        researchOpsPerMonth: 10,
        multiDocOpsPerMonth: 5,
        ocrPagesPerMonth: 15,
        storageMb: 250,
        seatLimit: 3,
      },
      highlights: [
        "Bilingual EN ↔ HI Legal AI Assistant",
        "Document Summarizer (up to 1,000-page extraction)",
        "Citizen Cases, Calendar & Document Vault",
        "Verified Advocate Discovery & 2FA Security",
      ],
    },
    {
      id: "professional",
      name: "Professional Chambers",
      tagline: "For practicing Indian advocates and boutique chambers needing high-volume AI & drafting",
      badge: "Most Popular",
      monthlyInrPaise: 149900,
      annualInrPaise: 1439000,
      trialDays: 7,
      isConfigurableDraftRate: true,
      quotas: {
        aiQueriesPerMonth: 300,
        docAnalysesPerMonth: 100,
        researchOpsPerMonth: 150,
        multiDocOpsPerMonth: 40,
        ocrPagesPerMonth: 300,
        storageMb: 5120,
        seatLimit: 10,
      },
      highlights: [
        "300 AI Assistant queries & 150 citation-locked research runs/mo",
        "100 full document analyses + 40 judgment comparisons/mo",
        "Dedicated Legal Drafting Studio & Priority OCR Queue",
        "Up to 10 firm seats & automated GST tax invoices",
      ],
    },
    {
      id: "enterprise",
      name: "Law Firm Enterprise",
      tagline: "Full multi-seat chambers governance, high-throughput OCR, and audit compliance",
      badge: "Law Firms",
      monthlyInrPaise: 499900,
      annualInrPaise: 4799000,
      trialDays: 14,
      isConfigurableDraftRate: true,
      quotas: {
        aiQueriesPerMonth: 1500,
        docAnalysesPerMonth: 500,
        researchOpsPerMonth: 750,
        multiDocOpsPerMonth: 200,
        ocrPagesPerMonth: 1500,
        storageMb: 25600,
        seatLimit: 50,
      },
      highlights: [
        "Up to 50 multi-seat chambers members & delegated Admin RBAC",
        "1,500 AI queries & 1,500 scanned OCR pages per month",
        "Full Firm Matter Assignment, CRM, Audit Logs & Reports",
        "Priority GST B2B invoicing & isolated backup assurance",
      ],
    },
  ];

  const taxSettings = catalogue?.taxSettings;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#081a33]">
      <Nav />

      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-bold text-blue-800">
              <Sparkles size={13} /> KanoonKOSH SaaS Plans
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#081a33]">
              Transparent Plans for Citizens, Advocates &amp; Law Firms
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Scale from individual legal document summaries to full multi-seat chambers operations with server-enforced allowances, Razorpay checkout, and GST tax invoices.
            </p>

            {/* Configurable Draft Tariff Disclosure */}
            <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5 text-left">
              <Info size={16} className="shrink-0 mt-0.5 text-amber-700" />
              <span>
                <strong>Configurable Tariff Notice:</strong> Plan prices, trial windows, and quota limits shown below are centrally configurable by KanoonKOSH Administrators ({taxSettings?.gstEnabled !== false ? `subject to ${taxSettings?.gstRatePercent ?? 18}% GST SAC ${taxSettings?.sacCode ?? "998314"} where applicable` : "tax-configurable"}) until final commercial sign-off. Paid marketplace discovery remains neutral and BCI Rule 36 compliant.
              </span>
            </div>

            {/* Monthly / Annual Switch */}
            <div className="inline-flex items-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              <button
                type="button"
                onClick={() => setInterval("monthly")}
                className={`rounded-xl px-5 py-2 text-xs font-bold transition ${
                  interval === "monthly" ? "bg-[#081a33] text-white" : "text-slate-600 hover:text-[#081a33]"
                }`}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                onClick={() => setInterval("annual")}
                className={`rounded-xl px-5 py-2 text-xs font-bold transition ${
                  interval === "annual" ? "bg-[#081a33] text-white" : "text-slate-600 hover:text-[#081a33]"
                }`}
              >
                Annual Billing (20% Indicative Savings)
              </button>
            </div>
          </div>

          {/* Plan Cards */}
          <div className="grid gap-6 lg:grid-cols-3">
            {plans.map((plan: any) => {
              const pricePaise =
                interval === "annual" ? plan.annualInrPaise : plan.monthlyInrPaise;
              const isHighlighted = plan.id === "professional";

              return (
                <div
                  key={plan.id}
                  className={`rounded-3xl border p-6 sm:p-8 flex flex-col justify-between transition ${
                    isHighlighted
                      ? "border-blue-600 bg-white shadow-xl ring-1 ring-blue-600/20"
                      : "border-slate-200 bg-white shadow-sm"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xl font-black text-[#081a33]">{plan.name}</h2>
                      {plan.badge && (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-800">
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl sm:text-4xl font-black text-[#081a33] tabular-nums">
                          {pricePaise === 0 ? "₹0" : formatInr(pricePaise)}
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {pricePaise === 0
                            ? "forever"
                            : interval === "annual"
                              ? "/ year + GST"
                              : "/ month + GST"}
                        </span>
                      </div>
                      {plan.trialDays > 0 && (
                        <p className="mt-1 text-xs font-semibold text-emerald-700">
                          Configurable {plan.trialDays}-day trial eligibility
                        </p>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{plan.tagline}</p>

                    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-600">AI Assistant Queries / mo</span>
                        <strong className="text-[#081a33]">{plan.quotas.aiQueriesPerMonth}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Document Summaries / mo</span>
                        <strong className="text-[#081a33]">{plan.quotas.docAnalysesPerMonth}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Citation Research / mo</span>
                        <strong className="text-[#081a33]">{plan.quotas.researchOpsPerMonth}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">OCR Scanned Pages / mo</span>
                        <strong className="text-[#081a33]">{plan.quotas.ocrPagesPerMonth}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Law Firm Seat Cap</span>
                        <strong className="text-[#081a33]">{plan.quotas.seatLimit} seat(s)</strong>
                      </div>
                    </div>

                    <ul className="space-y-2 pt-2">
                      {plan.highlights.map((h: string, i: number) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-slate-700">
                          <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-100">
                    <Link
                      href={plan.id === "free" ? "/signup" : "/user-dashboard?tab=settings"}
                      className={`block w-full rounded-2xl py-3 text-center text-xs font-bold transition ${
                        isHighlighted
                          ? "bg-[#081a33] text-white hover:bg-blue-950"
                          : "border border-slate-300 bg-white text-[#081a33] hover:bg-slate-50"
                      }`}
                    >
                      {plan.id === "free"
                        ? "Start Free Workspace"
                        : `Configure & Upgrade to ${plan.name}`}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Comparison + FAQ */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="kanoon-card space-y-3">
              <div className="flex items-center gap-2 text-sm font-black text-[#081a33]">
                <Scale size={16} className="text-blue-600" />
                <span>What Always Stays Accessible (Even at Quota Limit)</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                KanoonKOSH enforces allowances only on metered AI and OCR operations. Your saved legal documents, case history, hearing calendars, GST tax invoices, client records, and DPDP data exports always remain accessible without interruption.
              </p>
            </div>
            <div className="kanoon-card space-y-3">
              <div className="flex items-center gap-2 text-sm font-black text-[#081a33]">
                <ShieldCheck size={16} className="text-emerald-600" />
                <span>GST Billing, Razorpay Security &amp; Firm Governance</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Every verified upgrade checks cryptographic HMAC-SHA256 Razorpay signatures, processes idempotent webhooks for renewals and refunds, computes intra-state CGST/SGST vs. inter-state IGST, and generates downloadable Tax Invoice PDFs.
              </p>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
