"use client";

import { useQuery } from "convex/react";
import { CheckCircle2, Info, Scale, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import { useLanguage } from "@/components/LanguageProvider";

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PricingPage() {
  const { lang } = useLanguage();
  const hi = lang === "HI";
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
            <div className="flex justify-center">
              <PageBreadcrumb items={[{ label: hi ? "मूल्य निर्धारण और प्लान" : "Plans & Pricing" }]} />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-bold text-blue-800">
              <Sparkles size={13} aria-hidden="true" />{" "}
              {hi ? "कानूनकोश SaaS प्लान्स" : "KanoonKOSH SaaS Plans"}
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#081a33]">
              {hi
                ? "नागरिकों, अधिवक्ताओं और लॉ फर्मों के लिए पारदर्शी प्लान"
                : "Transparent Plans for Citizens, Advocates & Law Firms"}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {hi
                ? "व्यक्तिगत कानूनी दस्तावेज़ सारांश से लेकर पूर्ण मल्टी-सीट चैंबर्स संचालन तक विस्तार करें — Razorpay चेकआउट और GST चालान के साथ।"
                : "Scale from individual legal document summaries to full multi-seat chambers operations with server-enforced allowances, Razorpay checkout, and GST tax invoices."}
            </p>

            {/* Configurable Draft Tariff Disclosure */}
            <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5 text-left">
              <Info size={16} className="shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
              <span>
                <strong>{hi ? "समायोज्य शुल्क सूचना:" : "Configurable Tariff Notice:"}</strong>{" "}
                {hi
                  ? `नीचे दिखाए गए प्लान मूल्य, ट्रायल अवधि और सीमाएं कानूनकोश प्रशासकों द्वारा समायोज्य हैं (${taxSettings?.gstEnabled !== false ? `${taxSettings?.gstRatePercent ?? 18}% GST SAC ${taxSettings?.sacCode ?? "998314"} लागू` : "कर-समायोज्य"})। वकील डायरेक्टरी BCI नियम 36 के अनुरूप तटस्थ रहती है।`
                  : `Plan prices, trial windows, and quota limits shown below are centrally configurable by KanoonKOSH Administrators (${taxSettings?.gstEnabled !== false ? `subject to ${taxSettings?.gstRatePercent ?? 18}% GST SAC ${taxSettings?.sacCode ?? "998314"} where applicable` : "tax-configurable"}) until final commercial sign-off. Paid marketplace discovery remains neutral and BCI Rule 36 compliant.`}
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
                {hi ? "मासिक बिलिंग" : "Monthly Billing"}
              </button>
              <button
                type="button"
                onClick={() => setInterval("annual")}
                className={`rounded-xl px-5 py-2 text-xs font-bold transition ${
                  interval === "annual" ? "bg-[#081a33] text-white" : "text-slate-600 hover:text-[#081a33]"
                }`}
              >
                {hi ? "वार्षिक बिलिंग (20% बचत)" : "Annual Billing (20% Indicative Savings)"}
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
                            ? hi
                              ? "आजीवन"
                              : "forever"
                            : interval === "annual"
                              ? hi
                                ? "/ वर्ष + GST"
                                : "/ year + GST"
                              : hi
                                ? "/ माह + GST"
                                : "/ month + GST"}
                        </span>
                      </div>
                      {plan.trialDays > 0 && (
                        <p className="mt-1 text-xs font-semibold text-emerald-700">
                          {hi
                            ? `समायोज्य ${plan.trialDays}-दिन ट्रायल पात्रता`
                            : `Configurable ${plan.trialDays}-day trial eligibility`}
                        </p>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{plan.tagline}</p>

                    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-600">{hi ? "AI सहायक प्रश्न / माह" : "AI Assistant Queries / mo"}</span>
                        <strong className="text-[#081a33]">{plan.quotas.aiQueriesPerMonth}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">{hi ? "दस्तावेज़ सारांश / माह" : "Document Summaries / mo"}</span>
                        <strong className="text-[#081a33]">{plan.quotas.docAnalysesPerMonth}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">{hi ? "उद्धरण शोध / माह" : "Citation Research / mo"}</span>
                        <strong className="text-[#081a33]">{plan.quotas.researchOpsPerMonth}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">{hi ? "OCR स्कैन पृष्ठ / माह" : "OCR Scanned Pages / mo"}</span>
                        <strong className="text-[#081a33]">{plan.quotas.ocrPagesPerMonth}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">{hi ? "लॉ फर्म सीट सीमा" : "Law Firm Seat Cap"}</span>
                        <strong className="text-[#081a33]">
                          {plan.quotas.seatLimit} {hi ? "सीटें" : "seat(s)"}
                        </strong>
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
                        ? hi
                          ? "मुफ़्त कार्यक्षेत्र शुरू करें"
                          : "Start Free Workspace"
                        : hi
                          ? `${plan.name} चुनें व अपग्रेड करें`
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
                <Scale size={16} className="text-blue-600" aria-hidden="true" />
                <span>
                  {hi
                    ? "कोटा सीमा के बाद भी क्या हमेशा उपलब्ध रहता है"
                    : "What Always Stays Accessible (Even at Quota Limit)"}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {hi
                  ? "कानूनकोश केवल मीटर्ड AI और OCR कार्यों पर मासिक सीमा लागू करता है। आपके सहेजे गए कानूनी दस्तावेज़, केस इतिहास, सुनवाई कैलेंडर, GST कर चालान, क्लाइंट रिकॉर्ड और DPDP डेटा निर्यात हमेशा बिना किसी रुकावट के सुलभ रहते हैं।"
                  : "KanoonKOSH enforces allowances only on metered AI and OCR operations. Your saved legal documents, case history, hearing calendars, GST tax invoices, client records, and DPDP data exports always remain accessible without interruption."}
              </p>
            </div>
            <div className="kanoon-card space-y-3">
              <div className="flex items-center gap-2 text-sm font-black text-[#081a33]">
                <ShieldCheck size={16} className="text-emerald-600" aria-hidden="true" />
                <span>
                  {hi
                    ? "GST बिलिंग, Razorpay सुरक्षा और फर्म शासन"
                    : "GST Billing, Razorpay Security & Firm Governance"}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {hi
                  ? "प्रत्येक सत्यापित अपग्रेड क्रिप्टोग्राफ़िक HMAC-SHA256 Razorpay हस्ताक्षर जांचता है, नवीनीकरण व रिफंड के लिए इडेम्पोटेंट वेबहुक प्रोसेस करता है, और डाउनलोड करने योग्य टैक्स चालान PDF तैयार करता है।"
                  : "Every verified upgrade checks cryptographic HMAC-SHA256 Razorpay signatures, processes idempotent webhooks for renewals and refunds, computes intra-state CGST/SGST vs. inter-state IGST, and generates downloadable Tax Invoice PDFs."}
              </p>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
