"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FileSearch } from "lucide-react";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import WorkspaceShell from "@/components/WorkspaceShell";
import AuthLoadingState from "@/components/ui/AuthLoadingState";
import LegalIntelWorkspace from "@/components/dashboards/LegalIntelWorkspace";
import UnifiedSummarizerWorkspace from "@/components/summarizer/UnifiedSummarizerWorkspace";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdvocateWorkspaceNav, getCitizenWorkspaceNav } from "@/lib/workspaceNav";

const SAMPLE_DOCS = [
  {
    title: "Tenancy Eviction Notice (Sec 106 TPA)",
    badge: "Legal Notice",
    text: `LEGAL NOTICE UNDER SECTION 106 OF THE TRANSFER OF PROPERTY ACT, 1882\n\nTo: Mr. R. Sharma (Tenant)\nWhereas you have defaulted on monthly rent for 3 consecutive months amounting to INR 60,000 for premises Flat 302, Green Park, New Delhi.\nYou are hereby called upon to quit, vacate, and deliver peaceful vacant possession of the scheduled premises within 15 days of receipt of this notice, failing which legal proceedings for eviction and recovery of mesne profits will be initiated against you at your sole cost and consequence.\n\nDate: 12th October 2026\nAdvocate for Landlord`,
  },
  {
    title: "Consumer Defective Goods Demand Notice",
    badge: "Legal Notice",
    text: `NOTICE UNDER SECTION 35 OF THE CONSUMER PROTECTION ACT, 2019\n\nTo: Customer Grievance Cell, Apex Electronics Pvt Ltd\nSubject: Deficiency in service and supply of defective appliance (Invoice #AP-9821)\n\nThe complainant purchased the aforementioned refrigerator with a 2-year warranty. Within 30 days, the compressor failed. Despite 4 registered service complaints, no technician visited.\nDemand is hereby made to either replace the appliance with a brand new unit or refund the invoice amount of INR 45,000 with 12% interest within 7 days, failing which a complaint before the District Consumer Disputes Redressal Commission will be instituted.`,
  },
];

export default function SummarizerPage() {
  const router = useRouter();
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  const { lang, t } = useLanguage();
  const hi = lang === "HI";

  const me = useQuery(api.accounts.me, isAuthenticated ? {} : "skip");
  const myAnalyses = useQuery(
    api.summarizer.listMyAnalyses,
    isAuthenticated && me?.onboardingComplete ? {} : "skip",
  );
  const [activeDoc, setActiveDoc] = useState<any | null>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent("/summarizer")}`);
    } else if (
      !authLoading &&
      isAuthenticated &&
      me !== undefined &&
      (me === null || !me.onboardingComplete)
    ) {
      router.replace(`/onboarding?redirect=${encodeURIComponent("/summarizer")}`);
    }
  }, [authLoading, isAuthenticated, me, router]);

  if (authLoading) {
    return (
      <AuthLoadingState
        label={hi ? "दस्तावेज़ सारांशक तैयार हो रहा है..." : "Loading Document Summarizer..."}
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col bg-[#faf9f6] text-[#111827]">
        <Nav />
        <main className="page-container flex-1 flex items-center justify-center py-16">
          <div className="kanoon-card max-w-md w-full text-center py-10 space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eff6ff] text-[#1d4ed8]">
              <FileSearch size={22} />
            </div>
            <h1 className="font-editorial text-xl font-bold text-[#0f2342]">
              {hi ? "साइन अप आवश्यक है" : "Sign Up Required"}
            </h1>
            <p className="text-sm text-[#475569]">
              {hi
                ? "कानूनी दस्तावेज़ सारांशक का उपयोग करने के लिए कृपया खाता बनाएं या लॉग इन करें।"
                : "Please create an account or sign in to summarize legal notices and contracts."}
            </p>
            <div className="pt-2 flex justify-center gap-2.5">
              <Link href="/login?redirect=%2Fsummarizer" className="btn-primary text-xs px-5 py-2.5">
                {hi ? "लॉग इन" : "Sign In"}
              </Link>
              <Link href="/signup?redirect=%2Fsummarizer" className="btn-outline text-xs px-5 py-2.5">
                {hi ? "मुफ़्त खाता बनाएं" : "Continue to Sign Up"}
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!isAuthenticated || me === undefined || !me?.onboardingComplete) {
    return (
      <AuthLoadingState
        label={hi ? "दस्तावेज़ सारांशक तैयार हो रहा है..." : "Loading Document Summarizer..."}
      />
    );
  }

  const mode: "citizen" | "advocate" = me?.accountType === "advocate" ? "advocate" : "citizen";
  const navItems =
    mode === "advocate" ? getAdvocateWorkspaceNav(t) : getCitizenWorkspaceNav(t);

  return (
    <WorkspaceShell
      variant={mode === "advocate" ? "advocate" : "citizen"}
      roleLabel={
        mode === "advocate"
          ? hi ? "अधिवक्ता चैंबर्स" : "Advocate Chambers"
          : hi ? "नागरिक कार्यक्षेत्र" : "Client Workspace"
      }
      workspaceTitle={
        mode === "advocate"
          ? t.pages.summarizerTitleLawyer
          : t.pages.summarizerTitleCitizen
      }
      workspaceSubtitle={
        hi
          ? "1,000 पृष्ठों तक PDF, DOCX, TXT और फोटो — सत्यापित तथ्य, दस्तावेज़-प्रकार विश्लेषण, हिंदी/अंग्रेजी और Word/PDF निर्यात"
          : "Supports PDFs up to 1,000 pages, DOCX, TXT & images — unified category detection, fact-separated summaries & Word/PDF export"
      }
      navItems={navItems}
      activeId="summarizer"
    >
      <div className="space-y-6">
        {/* Concept A Mode-Differentiated Summarizer Header (Ink Charcoal for Advocate, Paper White for Citizen) */}
        <section
          className={
            mode === "advocate"
              ? "kanoon-card-dark p-6 sm:p-7"
              : "kanoon-card p-6 sm:p-7"
          }
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div
                className={`inline-flex items-center gap-2 rounded-md border px-3 py-1 text-xs font-semibold ${
                  mode === "advocate"
                    ? "border-[#3a3a3a] bg-[#252525] text-[#f5f3ee]"
                    : "border-[#d8d5ce] bg-[#f5f3ee] text-[#111111]"
                }`}
              >
                <FileSearch size={14} className={mode === "advocate" ? "text-[#d8d5ce]" : "text-[#762b3c]"} />
                <span>
                  {hi
                    ? "एकीकृत कानूनी दस्तावेज़ सारांशक · 1,000 पृष्ठों तक"
                    : "Unified Legal Document Summarizer · Up to 1,000 Pages"}
                </span>
              </div>
              <h1
                className={`font-editorial mt-3 text-2xl sm:text-3xl font-bold ${
                  mode === "advocate" ? "text-white" : "text-[#111111]"
                }`}
              >
                {mode === "advocate"
                  ? t.pages.summarizerTitleLawyer
                  : t.pages.summarizerTitleCitizen}
              </h1>
              <p
                className={`mt-1.5 text-sm max-w-2xl leading-relaxed ${
                  mode === "advocate" ? "text-[#d8d5ce]" : "text-[#4a4945]"
                }`}
              >
                {mode === "advocate"
                  ? hi
                    ? "अधिवक्ता मोड: नोटिस, निर्णय, आदेश, अनुबंध, याचिका व अधिनियम की स्वतः पहचान — सत्यापित तथ्य, धाराएं और समय-सीमा अलग-अलग देखें।"
                    : "Advocate Statutory Mode: Auto-classifies notices, judgments, orders, contracts, petitions & acts, keeping extracted statutory facts separated from AI commentary."
                  : hi
                    ? "नागरिक सरल मोड: कोई भी कानूनी दस्तावेज़ अपलोड करें — मूल तथ्य (नाम, तिथियाँ, राशि) और सरल AI व्याख्या स्पष्ट रूप से अलग-अलग पाएं।"
                    : "Client Simplified Mode: Upload any legal document (up to 1,000 pages) and view grounded document facts separately from plain-language AI explanations."}
              </p>
            </div>
            <div
              className={`rounded-md border px-4 py-2 text-xs font-semibold self-start ${
                mode === "advocate"
                  ? "border-[#3a3a3a] bg-[#181818] text-[#f5f3ee]"
                  : "border-[#d8d5ce] bg-[#f5f3ee] text-[#762b3c]"
              }`}
            >
              {mode === "advocate" ? (
                <span>
                  {hi ? "अधिवक्ता मोड · धाराएं और केस तथ्य" : "Advocate Mode · Acts & Sections"}
                </span>
              ) : (
                <span>
                  {hi ? "नागरिक मोड · सरल भाषा" : "Client Mode · Simple Terms"}
                </span>
              )}
            </div>
          </div>
        </section>

        <UnifiedSummarizerWorkspace
          mode={mode}
          samples={SAMPLE_DOCS}
          analysesOverride={myAnalyses ?? []}
          showOcrQueue
          showHistory
          onResultChange={setActiveDoc}
        />

        <LegalIntelWorkspace
          analyses={myAnalyses ?? []}
          activeDoc={activeDoc}
        />
      </div>
    </WorkspaceShell>
  );
}
