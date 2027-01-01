"use client";

import { useAction, useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  FileSearch,
  Upload,
  Sparkles,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Download,
  FileText,
  Scale,
  AlertTriangle,
  Trash2,
  BookOpen,
  Loader2,
  X,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Languages,
  Send,
  Eye,
  Info,
  RefreshCw,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { prepareDocumentForBackend, type PreparedBackendDoc } from "@/lib/uploadForSummary";
import Nav from "@/components/Nav";
import WorkspaceShell from "@/components/WorkspaceShell";
import AuthLoadingState from "@/components/ui/AuthLoadingState";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";
import LegalIntelWorkspace from "@/components/dashboards/LegalIntelWorkspace";
import OcrQueuePanel from "@/components/billing/OcrQueuePanel";
import { useLanguage } from "@/components/LanguageProvider";
import { FriendlyErrorInfo, toStructuredFriendlyError } from "@/lib/errorMessage";
import { getAdvocateWorkspaceNav, getCitizenWorkspaceNav } from "@/lib/workspaceNav";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";
import {
  INDIAN_SUMMARY_LANGUAGES,
  getLanguageMeta,
  normalizeLanguageCode,
} from "@/lib/indianLanguages";

type ExplanationLanguage = string;
type ExplanationLevel = "very_simple" | "simple" | "detailed" | "professional";
type ProcessingStage =
  | "idle"
  | "uploaded"
  | "extracting"
  | "securing"
  | "ready"
  | "analyzing"
  | "completed"
  | "failed";

const SAMPLE_DOCS = [
  {
    title: "Tenancy Eviction Notice (Sec 106 TPA)",
    text: `LEGAL NOTICE UNDER SECTION 106 OF THE TRANSFER OF PROPERTY ACT, 1882\n\nTo: Mr. R. Sharma (Tenant)\nWhereas you have defaulted on monthly rent for 3 consecutive months amounting to INR 60,000 for premises Flat 302, Green Park, New Delhi.\nYou are hereby called upon to quit, vacate, and deliver peaceful vacant possession of the scheduled premises within 15 days of receipt of this notice, failing which legal proceedings for eviction and recovery of mesne profits will be initiated against you at your sole cost and consequence.\n\nDate: 12th October 2026\nAdvocate for Landlord`,
  },
  {
    title: "Consumer Defective Goods Demand Notice",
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
  const generateUploadUrl = useMutation(api.summarizer.generateUploadUrl);
  const analyzeDocument = useAction(api.summarizer.analyzeDocument);
  const reexplainSavedAnalysis = useAction(api.summarizer.reexplainSavedAnalysis);
  const getOriginalDocumentExcerpts = useAction(api.summarizer.getOriginalDocumentExcerpts);
  const askDocumentFollowUp = useAction(api.summarizer.askDocumentFollowUp);
  const deleteAnalysis = useMutation(api.summarizer.deleteAnalysis);

  const [title, setTitle] = useState("");
  const [preparedDoc, setPreparedDoc] = useState<PreparedBackendDoc | null>(null);
  const [showManualPaste, setShowManualPaste] = useState(false);
  const [manualText, setManualText] = useState("");
  const [stage, setStage] = useState<ProcessingStage>("idle");
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [errorInfo, setErrorInfo] = useState<FriendlyErrorInfo | null>(null);

  // Independent language & complexity controls
  const [explanationLanguage, setExplanationLanguage] = useState<ExplanationLanguage>(
    lang === "HI" ? "hi" : "en",
  );
  const [explanationLevel, setExplanationLevel] = useState<ExplanationLevel>("simple");
  const [summaryFormat, setSummaryFormat] = useState<
    "overview" | "detailed" | "sections" | "rights_obligations" | "dates_money" | "risks_actions"
  >("overview");
  const [reexplainBusy, setReexplainBusy] = useState(false);
  const [showEnglishRef, setShowEnglishRef] = useState(false);

  const [result, setResult] = useState<any | null>(null);
  const [copiedPointIdx, setCopiedPointIdx] = useState<number | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [showOriginalPanel, setShowOriginalPanel] = useState(false);
  const [originalBusy, setOriginalBusy] = useState(false);
  const [originalExcerpts, setOriginalExcerpts] = useState<
    Array<{ paraNo: number; text: string }>
  >([]);

  // Document Follow-Up Q&A
  const [qaInput, setQaInput] = useState("");
  const [qaBusy, setQaBusy] = useState(false);
  const [qaList, setQaList] = useState<Array<{ q: string; a: string }>>([]);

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

  useEffect(() => {
    if (!result) {
      setExplanationLanguage(lang === "HI" ? "hi" : "en");
    }
  }, [lang, result]);

  useEffect(() => {
    if (me?.accountType === "advocate" && !result) {
      setExplanationLevel("professional");
    }
  }, [me?.accountType, result]);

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
  const extracting = stage === "uploaded" || stage === "extracting" || stage === "securing";
  const analyzing = stage === "analyzing";

  function toggleSection(key: string) {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorInfo(null);
    setPreparedDoc(null);
    setStage("uploaded");
    setExtractNotice(hi ? `${file.name} अपलोड हुआ, पाठ पढ़ा जा रहा है...` : `${file.name} uploaded — preparing extraction...`);
    if (!title.trim()) setTitle(file.name.replace(/\.[^/.]+$/, ""));

    try {
      setStage("extracting");
      const prepared = await prepareDocumentForBackend(file, {
        ocrLang: normalizeLanguageCode(explanationLanguage) === "hi" ? "eng+hin" : "eng",
        onStatus: (msg) => {
          if (/vault/i.test(msg)) setStage("securing");
          setExtractNotice(msg);
        },
        generateUploadUrl,
      });
      setPreparedDoc(prepared);
      setShowManualPaste(false);
      setManualText("");
      setStage("ready");
      const pagesLabel = prepared.pageCount
        ? hi
          ? `${prepared.pageCount} पृष्ठ · `
          : `${prepared.pageCount} pages · `
        : "";
      setExtractNotice(
        hi
          ? `${prepared.fileName} (${pagesLabel}वॉल्ट में सुरक्षित) — सारांश के लिए तैयार।`
          : `${prepared.fileName} (${pagesLabel}secured in vault) — ready to summarize.`,
      );
    } catch (err) {
      setPreparedDoc(null);
      setExtractNotice(null);
      setStage("failed");
      setErrorInfo(
        toStructuredFriendlyError(err, {
          lang,
          fallback: hi
            ? "दस्तावेज़ पढ़ा नहीं जा सका। कृपया स्पष्ट PDF (1,000 पृष्ठ तक), DOCX, TXT या फ़ोटो अपलोड करें।"
            : "Could not read file. Try a clearer PDF (up to 1,000 pages), DOCX, TXT, or photo.",
        }),
      );
    } finally {
      e.target.value = "";
    }
  }

  async function runAnalyzeRequest() {
    if (!preparedDoc && !manualText.trim()) {
      setErrorInfo(
        toStructuredFriendlyError(
          hi
            ? "सारांश बनाने के लिए पहले दस्तावेज़ अपलोड करें या पाठ पेस्ट करें।"
            : "Please upload a document (up to 1,000 pages) or paste text manually first.",
          { lang },
        ),
      );
      return;
    }

    setStage("analyzing");
    setErrorInfo(null);
    setShowOriginalPanel(false);
    setOriginalExcerpts([]);
    setQaList([]);
    try {
      const resolvedTitle = title.trim() || preparedDoc?.title || "Legal Document Summary";
      const res = await analyzeDocument({
        title: resolvedTitle,
        fileName: preparedDoc?.fileName,
        storageId: preparedDoc?.storageId,
        extractedTextStorageId: preparedDoc?.extractedTextStorageId,
        pageCount: preparedDoc?.pageCount,
        text: preparedDoc ? preparedDoc.inlineText : manualText.trim(),
        mode: me?.accountType === "advocate" ? "advocate" : "citizen",
        language: normalizeLanguageCode(explanationLanguage) === "hi" ? "hi" : "en",
        explanationLanguage: normalizeLanguageCode(explanationLanguage),
        explanationLevel,
      });
      setShowEnglishRef(false);
      setResult({ ...res, title: resolvedTitle, _id: res.analysisId });
      setStage("completed");
    } catch (err) {
      setStage("failed");
      setErrorInfo(
        toStructuredFriendlyError(err, {
          lang,
          fallback: hi
            ? "दस्तावेज़ का सारांश अभी तैयार नहीं हो सका। कृपया पुनः प्रयास करें।"
            : "Could not summarize document right now. Please try again.",
        }),
      );
    }
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    await runAnalyzeRequest();
  }

  async function handleReexplainWithoutReupload(
    nextLang: ExplanationLanguage,
    nextLevel: ExplanationLevel,
  ) {
    const id = result?._id || result?.analysisId;
    if (!id) return;
    setExplanationLanguage(nextLang);
    setExplanationLevel(nextLevel);
    setReexplainBusy(true);
    setErrorInfo(null);
    try {
      const updated = await reexplainSavedAnalysis({
        analysisId: id,
        explanationLanguage: nextLang,
        explanationLevel: nextLevel,
      });
      setResult({ ...updated, analysisId: updated._id || id });
    } catch (err) {
      setErrorInfo(
        toStructuredFriendlyError(err, {
          lang,
          fallback: hi
            ? "भाषा या सरलता स्तर अभी बदला नहीं जा सका।"
            : "Could not update explanation language or level right now.",
        }),
      );
    } finally {
      setReexplainBusy(false);
    }
  }

  async function handleToggleOriginalSource() {
    const id = result?._id || result?.analysisId;
    if (showOriginalPanel) {
      setShowOriginalPanel(false);
      return;
    }
    setShowOriginalPanel(true);
    if (!id || originalExcerpts.length > 0) return;
    setOriginalBusy(true);
    try {
      const res = await getOriginalDocumentExcerpts({ analysisId: id, limit: 12 });
      setOriginalExcerpts(res.paragraphs);
    } catch (err) {
      setErrorInfo(toStructuredFriendlyError(err, { lang }));
    } finally {
      setOriginalBusy(false);
    }
  }

  async function handleFollowUpSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = qaInput.trim();
    const id = result?._id || result?.analysisId;
    if (!q || !id || qaBusy) return;
    setQaBusy(true);
    setErrorInfo(null);
    try {
      const res = await askDocumentFollowUp({
        analysisId: id,
        question: q,
        explanationLanguage,
        explanationLevel,
      });
      setQaList((prev) => [...prev, { q, a: res.answer }]);
      setQaInput("");
    } catch (err) {
      setErrorInfo(toStructuredFriendlyError(err, { lang }));
    } finally {
      setQaBusy(false);
    }
  }

  function buildSections(item: any) {
    const itemMode = item.role === "advocate" || mode === "advocate" ? "advocate" : "citizen";
    return [
      ...(item.purpose ? [{ heading: hi ? "दस्तावेज़ का उद्देश्य" : "Document Purpose", body: item.purpose }] : []),
      {
        heading: itemMode === "advocate" ? "Case / Statutory Brief" : hi ? "सरल सारांश" : "Plain-Language Summary",
        body: item.summary,
      },
      ...(item.sideBySideSummary?.hi
        ? [{ heading: "हिंदी सारांश (Hindi Translation)", body: item.sideBySideSummary.hi }]
        : []),
      { heading: hi ? "मुख्य बिंदु" : "Important Points", items: item.importantPoints },
      ...(item.rightsAndProtections?.length
        ? [{ heading: hi ? "अधिकार और सुरक्षा" : "Rights & Protections", items: item.rightsAndProtections }]
        : []),
      ...(item.obligationsAndResponsibilities?.length
        ? [{ heading: hi ? "दायित्व और शर्तें" : "Obligations & Responsibilities", items: item.obligationsAndResponsibilities }]
        : []),
      ...(item.legalProvisions?.length
        ? [{ heading: hi ? "लागू कानून और धाराएं" : "Applicable Acts & Legal Provisions", items: item.legalProvisions }]
        : []),
      ...(item.financialAmounts?.length
        ? [{ heading: hi ? "वित्तीय राशि" : "Financial Amounts", items: item.financialAmounts }]
        : []),
      ...(itemMode === "advocate" && item.factsAndArguments?.length
        ? [{ heading: "Material Facts & Legal Arguments", items: item.factsAndArguments }]
        : []),
      { heading: hi ? "प्रमुख खंड" : "Key Clauses", items: item.keyClauses },
      ...(item.risksAndConditions?.length
        ? [{ heading: hi ? "जोखिम और मुख्य शर्तें" : "Risks & Conditions", items: item.risksAndConditions }]
        : []),
      ...(item.requiredActions?.length
        ? [{ heading: hi ? "आवश्यक कदम" : "Required Actions & Next Steps", items: item.requiredActions }]
        : []),
      { heading: hi ? "महत्वपूर्ण तिथियाँ और दायित्व" : "Deadlines & Obligations", body: item.deadlinesAndObligations },
      ...(item.translationDisclaimer
        ? [{ heading: "Language & Translation Disclosure", body: item.translationDisclaimer }]
        : []),
    ];
  }

  function handleDownloadPdf(item: any) {
    const itemMode = item.role === "advocate" || me?.accountType === "advocate" ? "advocate" : "citizen";
    const meta = getLanguageMeta(item.explanationLanguage || explanationLanguage);
    exportFormattedPdf({
      title: item.title || "Legal Document Summary",
      badge: item.riskLevel,
      subtitle:
        itemMode === "advocate"
          ? "Advocate Statutory & Case Intelligence Brief"
          : "Client Plain-Language Legal Summary",
      langCode: meta?.bcp47,
      dir: meta?.rtl ? "rtl" : "ltr",
      sections: buildSections(item),
    });
  }

  function handleDownloadWord(item: any) {
    const itemMode = item.role === "advocate" || me?.accountType === "advocate" ? "advocate" : "citizen";
    const meta = getLanguageMeta(item.explanationLanguage || explanationLanguage);
    exportSummaryDocx({
      title: item.title || "Legal Document Summary",
      badge: item.riskLevel,
      subtitle:
        itemMode === "advocate"
          ? "Advocate Statutory & Case Intelligence Brief"
          : "Client Plain-Language Legal Summary",
      dir: meta?.rtl ? "rtl" : "ltr",
      sections: buildSections(item),
    });
  }

  function handleDownloadTxt(item: any) {
    const lines: string[] = [
      item.title || "Legal Document Summary",
      item.requestedLanguageName ? `Language: ${item.requestedLanguageName}` : "",
      item.translationDisclaimer ? `Notice: ${item.translationDisclaimer}` : "",
      "",
      ...buildSections(item).flatMap((sec: any) => [
        `## ${sec.heading}`,
        ...(sec.body ? [sec.body] : []),
        ...(sec.items ? sec.items.map((x: string) => `- ${x}`) : []),
        "",
      ]),
    ].filter((x) => x !== undefined);
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(item.title || "kanoonkosh-summary").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const mode: "citizen" | "advocate" = me?.accountType === "advocate" ? "advocate" : "citizen";
  const activeLangMeta = getLanguageMeta(result?.explanationLanguage || explanationLanguage);

  function copyPoint(idx: number, text: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedPointIdx(idx);
    setTimeout(() => setCopiedPointIdx(null), 1600);
  }

  const stageLabel = (() => {
    switch (stage) {
      case "uploaded":
        return hi ? "अपलोड हो गया" : "Uploaded";
      case "extracting":
        return hi ? "दस्तावेज़ से पाठ निकाला जा रहा है" : "Extracting Text";
      case "securing":
        return hi ? "वॉल्ट में सुरक्षित किया जा रहा है" : "Securing in Vault";
      case "ready":
        return hi ? "विश्लेषण के लिए तैयार" : "Ready to Analyze";
      case "analyzing":
        return hi ? "सारांश और कानूनी विश्लेषण हो रहा है" : "Analyzing Document";
      case "completed":
        return hi ? "पूर्ण हुआ" : "Completed";
      case "failed":
        return hi ? "त्रुटि — पुनः प्रयास करें" : "Failed (Retry Ready)";
      default:
        return null;
    }
  })();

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
          ? "1,000 पृष्ठों तक PDF, DOCX, TXT और फोटो — सरल हिंदी/अंग्रेजी व्याख्या, Word व PDF निर्यात"
          : "Supports PDFs up to 1,000 pages, DOCX, TXT & images with bilingual explanations and Word/PDF export"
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
                    ? "कानूनी दस्तावेज़ सारांशक · 1,000 पृष्ठों तक"
                    : "Legal Document Summarizer · Up to 1,000 Pages"}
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
                    ? "अधिवक्ता मोड: अधिनियम, धाराएं, BNS/BNSS/BSA प्रावधान, तथ्य, जोखिम और समय-सीमा निकालें — Word या PDF में डाउनलोड करें।"
                    : "Advocate Statutory Mode: Extract Indian Acts, Sections, BNS/BNSS/BSA provisions, facts, clauses, and limitation windows — download as PDF or Word."
                  : hi
                    ? "नागरिक सरल मोड: कानूनी नोटिस या अनुबंध अपलोड करें और अपनी चुनी हुई भाषा व सरलता स्तर में आसान जानकारी पाएं।"
                    : "Client Simplified Mode: Upload legal notices or contracts (up to 1,000 pages) and get plain-language explanations in Hindi, English, or side-by-side."}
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

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Input Column */}
          <div className="space-y-4 lg:col-span-5">
            <form onSubmit={handleAnalyze} className="space-y-4">
              <div className="kanoon-card space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-black text-[#081a33]">
                    {hi ? "दस्तावेज़ अपलोड करें" : "Upload Legal Document"}
                  </h2>
                  <span className="badge text-[10px]">
                    <ShieldCheck size={11} className="mr-1" />
                    {mode === "citizen"
                      ? hi ? "गोपनीयता सुरक्षित" : "Privacy Protected"
                      : hi ? "विशेषाधिकार प्राप्त चैंबर्स" : "Privileged Chambers"}
                  </span>
                </div>

                <div>
                  <label className="label" htmlFor="doc-title">
                    {hi ? "दस्तावेज़ का शीर्षक" : "Document Title"}
                  </label>
                  <input
                    id="doc-title"
                    className="input text-xs"
                    placeholder={
                      hi
                        ? "जैसे: किराया अनुबंध / कानूनी नोटिस / रिट याचिका"
                        : "e.g. Rental Agreement / Legal Notice / Writ Petition"
                    }
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                {/* Independent Explanation Language & Simplicity Level Controls */}
                <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <div>
                    <label
                      htmlFor="exp-lang"
                      className="block text-[11px] font-bold text-[#081a33] mb-1"
                    >
                      {hi ? "व्याख्या की भाषा" : "Explanation Language"}
                    </label>
                    <select
                      id="exp-lang"
                      className="input text-xs bg-white py-1.5"
                      value={normalizeLanguageCode(explanationLanguage)}
                      onChange={(e) => setExplanationLanguage(e.target.value)}
                    >
                      {INDIAN_SUMMARY_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.nativeName} ({l.name})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="exp-level"
                      className="block text-[11px] font-bold text-[#081a33] mb-1"
                    >
                      {hi ? "व्याख्या का स्तर (सरलता)" : "Explanation Complexity"}
                    </label>
                    <select
                      id="exp-level"
                      className="input text-xs bg-white py-1.5"
                      value={explanationLevel}
                      onChange={(e) =>
                        setExplanationLevel(e.target.value as ExplanationLevel)
                      }
                    >
                      <option value="very_simple">
                        {hi ? "बहुत सरल (बिना कानूनी ज्ञान)" : "Very Simple (No Legal Background)"}
                      </option>
                      <option value="simple">
                        {hi ? "सरल (आम बोलचाल)" : "Simple (Everyday Language)"}
                      </option>
                      <option value="detailed">
                        {hi ? "विस्तृत (Detailed Legal)" : "Detailed Legal Explanation"}
                      </option>
                      <option value="professional">
                        {hi ? "पेशेवर (वकील / कानूनी शब्दावली)" : "Professional (Legal Terminology)"}
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="label">
                    {hi
                      ? "PDF (1,000 पृष्ठ तक), DOCX, TXT या फ़ोटो चुनें"
                      : "Upload PDF (up to 1,000 pages), DOCX, or Photo"}
                  </label>
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
                    {extracting ? (
                      <Loader2 size={24} className="animate-spin text-blue-600 mb-2" />
                    ) : (
                      <Upload size={24} className="text-blue-600 mb-2" />
                    )}
                    <span className="text-xs font-bold text-slate-700">
                      {extracting
                        ? stageLabel || (hi ? "दस्तावेज़ पढ़ा जा रहा है..." : "Reading document...")
                        : preparedDoc
                          ? `${hi ? "तैयार:" : "Ready:"} ${preparedDoc.fileName}`
                          : hi
                            ? ".pdf (1,000 पृष्ठ तक), .docx, .txt या फ़ोटो अपलोड करने के लिए क्लिक करें"
                            : "Click to upload .pdf (up to 1,000 pages), .docx, .txt, or photo"}
                    </span>
                    <span className="mt-1 text-[11px] text-slate-400">
                      {hi
                        ? "निकाला गया पाठ KanoonKOSH सुरक्षित वॉल्ट में गोपनीय रहता है"
                        : "Extracted text stays private inside KanoonKOSH Secure Vault"}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
                      className="hidden"
                      disabled={extracting || analyzing}
                      onChange={(e) => void handleFileChange(e)}
                    />
                  </label>

                  {/* Backend Processing Stage Bar */}
                  {stageLabel && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 text-[11px]">
                      <span className="font-bold text-[#081a33] flex items-center gap-1.5">
                        {(extracting || analyzing) && <Loader2 size={12} className="animate-spin text-blue-600" />}
                        {stage === "completed" && <CheckCircle2 size={13} className="text-emerald-600" />}
                        <span>{hi ? "प्रक्रिया स्थिति:" : "Processing Stage:"} {stageLabel}</span>
                      </span>
                      {preparedDoc?.pageCount && (
                        <span className="font-mono text-[10px] text-slate-600">
                          {preparedDoc.pageCount} {hi ? "पृष्ठ" : "pages"}
                        </span>
                      )}
                    </div>
                  )}

                  {preparedDoc && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                        <span className="truncate font-semibold">
                          {preparedDoc.fileName} · {hi ? "सुरक्षित वॉल्ट में सहेजा गया" : "Secured in Vault"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPreparedDoc(null);
                          setExtractNotice(null);
                          setStage("idle");
                        }}
                        className="text-emerald-700 hover:text-red-600 shrink-0"
                        aria-label={hi ? "दस्तावेज़ हटाएं" : "Remove document"}
                        title={hi ? "दस्तावेज़ हटाएं" : "Remove document"}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {extractNotice && !preparedDoc && (
                    <p className="mt-1.5 text-[11px] font-medium text-blue-700">{extractNotice}</p>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowManualPaste((v) => !v)}
                      className="text-[11px] font-bold text-blue-600 hover:underline"
                    >
                      {showManualPaste
                        ? hi ? "टेक्स्ट बॉक्स छुपाएं" : "Hide manual text box"
                        : hi ? "या दस्तावेज़ का पाठ यहाँ पेस्ट करें" : "Or paste notice text manually"}
                    </button>
                    <div className="flex gap-2">
                      {SAMPLE_DOCS.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setPreparedDoc(null);
                            setExtractNotice(null);
                            setStage("ready");
                            setShowManualPaste(true);
                            setTitle(s.title);
                            setManualText(s.text);
                          }}
                          className="text-[10px] font-bold text-slate-500 hover:text-blue-600 hover:underline"
                        >
                          {hi ? `नमूना ${idx + 1}` : `Sample ${idx + 1}`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {showManualPaste && (
                    <textarea
                      id="doc-text"
                      rows={6}
                      className="input mt-2.5 text-xs leading-relaxed"
                      placeholder={
                        hi
                          ? "यहाँ कानूनी नोटिस या अनुबंध का पाठ पेस्ट करें..."
                          : "Paste legal notice or contract text manually..."
                      }
                      value={manualText}
                      onChange={(e) => {
                        setPreparedDoc(null);
                        setManualText(e.target.value);
                      }}
                    />
                  )}
                </div>

                {errorInfo && (
                  <FriendlyErrorBanner
                    error={errorInfo}
                    lang={lang}
                    onRetry={() => void runAnalyzeRequest()}
                    onDismiss={() => setErrorInfo(null)}
                  />
                )}

                <button
                  type="submit"
                  disabled={analyzing || extracting}
                  className="btn-primary w-full py-3 text-xs sm:text-sm font-bold"
                >
                  <Sparkles size={15} />
                  <span>
                    {extracting
                      ? stageLabel || (hi ? "दस्तावेज़ प्रोसेस हो रहा है..." : "Processing Document...")
                      : analyzing
                        ? hi ? "AI सारांश तैयार कर रहा है..." : "Summarizing with AI..."
                        : mode === "advocate"
                          ? hi ? "कानूनी केस सारांश तैयार करें" : "Generate Statutory Case Summary"
                          : hi ? "सरल भाषा सारांश तैयार करें" : "Generate Plain-Language Summary"}
                  </span>
                </button>
              </div>
            </form>

            <OcrQueuePanel
              onSelectCompletedText={(docTitle, storageId) => {
                if (!title) setTitle(docTitle);
                if (storageId) {
                  setPreparedDoc({
                    title: docTitle,
                    fileName: `${docTitle}.txt`,
                    storageId: undefined,
                    extractedTextStorageId: storageId,
                    pageCount: 1,
                    wordCount: 0,
                  });
                  setStage("ready");
                  setExtractNotice(
                    hi
                      ? "OCR द्वारा निकाला गया पाठ सुरक्षित वॉल्ट से लोड हो गया। सारांश बटन दबाएं।"
                      : "OCR extracted text loaded from Secure Vault. Click Summarize to analyze.",
                  );
                }
              }}
            />
          </div>

          {/* Output Column */}
          <div className="space-y-4 lg:col-span-7">
            {!result ? (
              <div className="kanoon-card text-center py-16 space-y-2">
                <FileSearch size={40} className="mx-auto text-slate-300" />
                <h3 className="mt-3 text-base font-black text-[#081a33]">
                  {hi
                    ? "अपने कानूनी दस्तावेज़ का सारांश पाने के लिए तैयार"
                    : "Ready to Summarize Your Legal Document"}
                </h3>
                <p className="mx-auto max-w-md text-xs text-slate-500 leading-relaxed">
                  {hi
                    ? "1,000 पृष्ठों तक की कोई भी PDF, DOCX या नोटिस फ़ोटो अपलोड करें। आप ऊपर सरल हिंदी, सरल अंग्रेजी या दोनों भाषाएं और सरलता का स्तर अलग-अलग चुन सकते हैं।"
                    : "Upload any PDF (up to 1,000 pages), DOCX, or image notice. Choose Simple Hindi, Simple English, or Side-by-Side output and adjust explanation complexity anytime."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary Result Header + Instant Switch Without Re-upload */}
                <div className="kanoon-card border-blue-200 bg-gradient-to-br from-white to-blue-50/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge text-[10px] font-bold">
                        {result.documentType || (mode === "advocate" ? "Advocate Brief" : "Legal Summary")}
                      </span>
                      {result.sourceLanguage && (
                        <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {hi ? "मूल भाषा:" : "Source:"} {result.sourceLanguage}
                        </span>
                      )}
                      {result.explanationLanguage && (
                        <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                          {hi ? "व्याख्या:" : "Explained:"} {result.explanationLanguage}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge-gold text-[10px] font-bold">{result.riskLevel}</span>
                      <button
                        type="button"
                        onClick={() => handleDownloadTxt(result)}
                        className="btn-outline py-1.5 px-3 text-[11px]"
                      >
                        <Download size={13} />
                        <span>UTF-8 (.txt)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadWord(result)}
                        className="btn-outline py-1.5 px-3 text-[11px]"
                      >
                        <Download size={13} />
                        <span>Word (.docx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadPdf(result)}
                        className="btn-primary py-1.5 px-3 text-[11px]"
                      >
                        <FileText size={13} />
                        <span>{hi ? "PDF डाउनलोड" : "Export PDF"}</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-lg font-black text-[#081a33]">{result.title}</h2>
                    {result.purpose && (
                      <p className="mt-1 text-xs font-semibold text-blue-900">
                        {hi ? "उद्देश्य: " : "Purpose: "}
                        {result.purpose}
                      </p>
                    )}
                  </div>

                  {/* Instant Language & Complexity Switcher WITHOUT Re-Uploading */}
                  {(result._id || result.analysisId) && (
                    <div className="rounded-2xl border border-slate-200 bg-white/90 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-[#081a33]">
                        <Languages size={14} className="text-blue-600" />
                        <span>
                          {hi
                            ? "दोबारा अपलोड किए बिना भाषा/स्तर बदलें:"
                            : "Switch output without re-uploading:"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={hi ? "व्याख्या की भाषा बदलें" : "Change explanation language"}
                          className="input py-1 px-2 text-xs w-auto bg-slate-50"
                          value={normalizeLanguageCode(explanationLanguage)}
                          disabled={reexplainBusy}
                          onChange={(e) =>
                            void handleReexplainWithoutReupload(
                              e.target.value,
                              explanationLevel,
                            )
                          }
                        >
                          {INDIAN_SUMMARY_LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.nativeName} ({l.name})
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label={hi ? "सरलता स्तर बदलें" : "Change complexity level"}
                          className="input py-1 px-2 text-xs w-auto bg-slate-50"
                          value={explanationLevel}
                          disabled={reexplainBusy}
                          onChange={(e) =>
                            void handleReexplainWithoutReupload(
                              explanationLanguage,
                              e.target.value as ExplanationLevel,
                            )
                          }
                        >
                          <option value="very_simple">{hi ? "बहुत सरल" : "Very Simple"}</option>
                          <option value="simple">{hi ? "सरल" : "Simple"}</option>
                          <option value="detailed">{hi ? "विस्तृत" : "Detailed"}</option>
                          <option value="professional">{hi ? "पेशेवर" : "Professional"}</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleToggleOriginalSource()}
                          className="btn-outline py-1 px-2.5 text-[11px]"
                        >
                          <Eye size={12} />
                          <span>
                            {showOriginalPanel
                              ? hi ? "मूल अंश छुपाएं" : "Hide Original"
                              : hi ? "मूल दस्तावेज़ देखें" : "View Original"}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {reexplainBusy && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                      <RefreshCw size={13} className="animate-spin" />
                      <span>
                        {hi
                          ? "चुनी गई भाषा और स्तर के अनुसार नया सारांश तैयार हो रहा है..."
                          : "Updating explanation in your chosen language & level..."}
                      </span>
                    </div>
                  )}

                  {/* Summary Format View Switcher (8 Formats Supported) */}
                  <div className="flex flex-wrap gap-1.5 border-b border-slate-200/80 pb-2.5">
                    {(
                      [
                        { id: "overview", label: hi ? "त्वरित अवलोकन" : "Quick Overview" },
                        { id: "detailed", label: hi ? "विस्तृत सारांश" : "Detailed Summary" },
                        { id: "sections", label: hi ? "अनुच्छेद-वार व्याख्या" : "Section-by-Section" },
                        { id: "rights_obligations", label: hi ? "अधिकार और दायित्व" : "Rights & Obligations" },
                        { id: "dates_money", label: hi ? "तिथियाँ व राशि" : "Dates & Money" },
                        { id: "risks_actions", label: hi ? "जोखिम और अगले कदम" : "Risks & Actions" },
                      ] as const
                    ).map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setSummaryFormat(fmt.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                          summaryFormat === fmt.id
                            ? "bg-[#081a33] text-white"
                            : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>

                  {/* Honest Multilingual Accuracy & Unavailable Fallback Disclosure */}
                  {result.translationDisclaimer && (
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        result.translationStatus === "english_fallback_unavailable"
                          ? "border-amber-300 bg-amber-50 text-amber-950"
                          : "border-blue-200 bg-blue-50/70 text-blue-950"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <Info size={15} className="shrink-0 mt-0.5" />
                        <span>{result.translationDisclaimer}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {result.translationStatus === "english_fallback_unavailable" && (
                          <>
                            <button
                              type="button"
                              disabled={reexplainBusy}
                              onClick={() =>
                                void handleReexplainWithoutReupload(explanationLanguage, explanationLevel)
                              }
                              className="btn-outline py-1 px-2.5 text-[11px] bg-white"
                            >
                              Retry
                            </button>
                            <button
                              type="button"
                              disabled={reexplainBusy}
                              onClick={() =>
                                void handleReexplainWithoutReupload("en", explanationLevel)
                              }
                              className="btn-outline py-1 px-2.5 text-[11px] bg-white"
                            >
                              Switch to English
                            </button>
                          </>
                        )}
                        {result.englishReferenceSummary &&
                          result.translationStatus !== "english_fallback_unavailable" && (
                            <button
                              type="button"
                              onClick={() => setShowEnglishRef((v) => !v)}
                              className="font-bold text-blue-800 hover:underline text-[11px]"
                            >
                              {showEnglishRef ? "Hide English Reference" : "Compare English Reference"}
                            </button>
                          )}
                      </div>
                    </div>
                  )}

                  {showEnglishRef && result.englishReferenceSummary && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 leading-relaxed">
                      <p className="font-bold text-[#081a33] mb-1">
                        English Legal Reference (For Statutory Term Verification):
                      </p>
                      <p className="whitespace-pre-line">{result.englishReferenceSummary}</p>
                    </div>
                  )}

                  {/* Format View Content */}
                  <div dir={activeLangMeta?.rtl ? "rtl" : "ltr"}>
                  {summaryFormat === "overview" && (
                    <div className="space-y-3">
                      <p className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-700">
                        {result.shortSummary || result.summary}
                      </p>
                      {result.sideBySideSummary && (
                        <div className="grid gap-3 sm:grid-cols-2 pt-1">
                          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed">
                            <p className="font-black text-[#081a33] mb-1">English Explanation</p>
                            <p className="text-slate-700 whitespace-pre-line">{result.sideBySideSummary.en}</p>
                          </div>
                          <div className="rounded-xl border border-blue-200 bg-white p-3 text-xs leading-relaxed">
                            <p className="font-black text-blue-900 mb-1">सरल हिंदी व्याख्या (Hindi)</p>
                            <p className="text-slate-700 whitespace-pre-line">{result.sideBySideSummary.hi}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {summaryFormat === "detailed" && (
                    <p className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-700">
                      {result.detailedSummary || result.summary}
                    </p>
                  )}

                  {summaryFormat === "sections" && (
                    <div className="space-y-2 text-xs">
                      {(result.sectionWiseSummary ?? []).length === 0 ? (
                        <p className="text-slate-500">
                          {hi ? "कोई अनुच्छेद संदर्भ उपलब्ध नहीं है।" : "No paragraph references found."}
                        </p>
                      ) : (
                        result.sectionWiseSummary.map((sec: any, i: number) => (
                          <div key={i} className="rounded-xl border border-slate-200 bg-white p-3">
                            <div className="flex items-center justify-between font-bold text-[#081a33]">
                              <span>{sec.section}</span>
                              {sec.paraRef && (
                                <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] text-blue-700">
                                  {sec.paraRef}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-slate-600 leading-relaxed">{sec.summary}</p>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {summaryFormat === "rights_obligations" && (
                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-xl bg-white border border-emerald-200 p-3 space-y-1.5">
                        <p className="font-bold text-emerald-900">
                          {hi ? "अधिकार और सुरक्षा" : "Rights & Protections"}
                        </p>
                        {(result.rightsAndProtections ?? []).map((r: string, i: number) => (
                          <p key={i} className="text-slate-700">• {r}</p>
                        ))}
                      </div>
                      <div className="rounded-xl bg-white border border-amber-200 p-3 space-y-1.5">
                        <p className="font-bold text-amber-900">
                          {hi ? "दायित्व और जिम्मेदारियां" : "Obligations & Responsibilities"}
                        </p>
                        {(result.obligationsAndResponsibilities ?? []).map((o: string, i: number) => (
                          <p key={i} className="text-slate-700">• {o}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {summaryFormat === "dates_money" && (
                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                        <p className="font-bold text-[#081a33]">
                          {hi ? "तिथियाँ व समय-सीमा" : "Dates & Deadlines"}
                        </p>
                        {(result.extractedDates ?? []).map((d: string, i: number) => (
                          <p key={i} className="text-slate-700">• {d}</p>
                        ))}
                        <p className="text-slate-600 pt-1">{result.deadlinesAndObligations}</p>
                      </div>
                      <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                        <p className="font-bold text-[#081a33]">
                          {hi ? "पक्षकार व वित्तीय राशि" : "Parties & Financial Amounts"}
                        </p>
                        {(result.extractedParties ?? []).map((p: string, i: number) => (
                          <p key={i} className="text-slate-700">• {p}</p>
                        ))}
                        {(result.financialAmounts ?? []).map((f: string, i: number) => (
                          <p key={`f-${i}`} className="font-semibold text-blue-900">₹ {f}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {summaryFormat === "risks_actions" && (
                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-xl bg-white border border-rose-200 p-3 space-y-1.5">
                        <p className="font-bold text-rose-900">
                          {hi ? "जोखिम व शर्तें" : "Risks & Conditions"}
                        </p>
                        {(result.risksAndConditions ?? []).map((r: string, i: number) => (
                          <p key={i} className="text-slate-700">• {r}</p>
                        ))}
                      </div>
                      <div className="rounded-xl bg-white border border-blue-200 p-3 space-y-1.5">
                        <p className="font-bold text-blue-900">
                          {hi ? "आवश्यक कदम" : "Required Actions & Next Steps"}
                        </p>
                        {(result.requiredActions ?? []).map((a: string, i: number) => (
                          <p key={i} className="text-slate-700">• {a}</p>
                        ))}
                      </div>
                    </div>
                  )}
                  </div>

                  {/* Transparency & Non-Advice Banner */}
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2">
                    <Info size={14} className="shrink-0 mt-0.5 text-amber-700" />
                    <span>
                      {hi
                        ? "पारदर्शिता सूचना: ऊपर दिया गया सरल विवरण अपलोड किए गए दस्तावेज़ के मूल पाठ पर आधारित AI सहायता है। नाम, तिथियाँ और धाराएं मूल दस्तावेज़ से ली गई हैं — यह औपचारिक कानूनी सलाह का विकल्प नहीं है।"
                        : "Transparency Note: Names, dates, monetary values, and statutory sections above are preserved directly from your source document. This simplified explanation is informational AI assistance — not a substitute for advice from a qualified advocate."}
                    </span>
                  </div>

                  {/* Missing / Unclear Text Warnings */}
                  {result.unclearOrMissingNotes?.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-700 space-y-1">
                      <p className="font-bold text-[#081a33]">
                        {hi ? "अस्पष्ट या अनुपलब्ध जानकारी जांच:" : "Missing or Unclear Information Flags:"}
                      </p>
                      {result.unclearOrMissingNotes.map((n: string, i: number) => (
                        <p key={i}>• {n}</p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Side-by-Side Original Source Excerpts Panel */}
                {showOriginalPanel && (
                  <div className="kanoon-card border-slate-300 bg-slate-50/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black text-[#081a33]">
                        {hi ? "मूल दस्तावेज़ के संदर्भ अनुच्छेद ([Para X])" : "Original Document Excerpts ([Para X])"}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowOriginalPanel(false)}
                        className="text-xs font-bold text-slate-500 hover:text-slate-800"
                      >
                        {hi ? "बंद करें" : "Close"}
                      </button>
                    </div>
                    {originalBusy ? (
                      <div className="flex items-center gap-2 text-xs text-slate-600 py-3">
                        <Loader2 size={14} className="animate-spin text-blue-600" />
                        <span>{hi ? "मूल अनुच्छेद लोड हो रहे हैं..." : "Loading source paragraphs..."}</span>
                      </div>
                    ) : (
                      <div className="max-h-72 overflow-y-auto space-y-2 pr-1 text-xs">
                        {originalExcerpts.map((ex) => (
                          <div key={ex.paraNo} className="rounded-xl border border-slate-200 bg-white p-2.5">
                            <span className="inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 mb-1">
                              Para {ex.paraNo}
                            </span>
                            <p className="text-slate-700 leading-relaxed">{ex.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Collapsible Important Points (with Copy!) & Dates */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="kanoon-card">
                    <button
                      type="button"
                      onClick={() => toggleSection("points")}
                      className="flex w-full items-center justify-between text-xs font-bold text-[#081a33]"
                    >
                      <span className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-[#3157d5]" />
                        <span>{hi ? "महत्वपूर्ण बिंदु" : "Important Points"}</span>
                      </span>
                      {collapsedSections.points ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </button>
                    {!collapsedSections.points && (
                      <ul className="mt-3 space-y-2 text-xs text-slate-600">
                        {result.importantPoints?.map((pt: string, i: number) => (
                          <li key={i} className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-2">
                            <span className="leading-relaxed">• {pt}</span>
                            <button
                              type="button"
                              onClick={() => copyPoint(i, pt)}
                              aria-label={hi ? "बिंदु कॉपी करें" : "Copy point"}
                              title={hi ? "कॉपी करें" : "Copy point"}
                              className="shrink-0 rounded p-1 text-slate-400 hover:bg-white hover:text-blue-600"
                            >
                              {copiedPointIdx === i ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="kanoon-card">
                    <button
                      type="button"
                      onClick={() => toggleSection("deadlines")}
                      className="flex w-full items-center justify-between text-xs font-bold text-[#081a33]"
                    >
                      <span className="flex items-center gap-2">
                        <Clock size={16} className="text-amber-600" />
                        <span>{hi ? "महत्वपूर्ण तिथियाँ और दायित्व" : "Important Dates & Obligations"}</span>
                      </span>
                      {collapsedSections.deadlines ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </button>
                    {!collapsedSections.deadlines && (
                      <p className="mt-3 text-xs leading-relaxed text-slate-700">
                        {result.deadlinesAndObligations}
                      </p>
                    )}
                  </div>
                </div>

                {/* Collapsible Key Clauses & Simple Legal Glossary */}
                <div className="kanoon-card space-y-3">
                  <button
                    type="button"
                    onClick={() => toggleSection("clauses")}
                    className="flex w-full items-center justify-between text-xs font-bold text-[#081a33]"
                  >
                    <span className="flex items-center gap-2">
                      <Scale size={16} className="text-emerald-600" />
                      <span>{hi ? "मुख्य शर्तें और कानूनी शब्दावली" : "Key Clauses & Legal Terms Explained"}</span>
                    </span>
                    {collapsedSections.clauses ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                  </button>
                  {!collapsedSections.clauses && (
                    <div className="space-y-3">
                      <ul className="space-y-2 text-xs text-slate-600">
                        {result.keyClauses?.map((c: string, i: number) => (
                          <li key={i} className="rounded-xl bg-slate-50 p-2.5 border border-slate-100 leading-relaxed">
                            {c}
                          </li>
                        ))}
                      </ul>
                      {result.legalGlossary?.length > 0 && (
                        <div className="pt-2 border-t border-slate-100">
                          <p className="text-[11px] font-black text-[#081a33] mb-2">
                            {hi ? "कठिन कानूनी शब्दों का सरल अर्थ:" : "Difficult Legal Terms Explained Simply:"}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2 text-xs">
                            {result.legalGlossary.map((g: { term: string; explanation: string }, i: number) => (
                              <div key={i} className="rounded-xl border border-blue-100 bg-blue-50/40 p-2.5">
                                <p className="font-bold text-blue-900">{g.term}</p>
                                <p className="text-slate-600 mt-0.5 leading-relaxed">{g.explanation}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {mode === "advocate" && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="kanoon-card">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#081a33]">
                        <BookOpen size={16} className="text-blue-600" />
                        <span>Applicable Acts &amp; Sections</span>
                      </div>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                        {result.legalProvisions?.map((lp: string, i: number) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="font-bold text-amber-600">§</span>
                            <span>{lp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="kanoon-card">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#081a33]">
                        <AlertTriangle size={16} className="text-amber-600" />
                        <span>Key Facts &amp; Arguments</span>
                      </div>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                        {result.factsAndArguments?.map((fa: string, i: number) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="font-bold text-blue-600">•</span>
                            <span>{fa}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Document Follow-Up Q&A */}
                {(result._id || result.analysisId) && (
                  <div className="kanoon-card space-y-3 border-blue-200/80">
                    <h3 className="text-xs font-black text-[#081a33]">
                      {hi ? "इस दस्तावेज़ के बारे में प्रश्न पूछें" : "Ask Follow-Up Questions About This Document"}
                    </h3>
                    {qaList.length > 0 && (
                      <div className="space-y-2.5 text-xs">
                        {qaList.map((item, idx) => (
                          <div key={idx} className="space-y-1 rounded-xl bg-slate-50 p-3 border border-slate-200">
                            <p className="font-bold text-[#081a33]">Q: {item.q}</p>
                            <p className="text-slate-700 whitespace-pre-line leading-relaxed">{item.a}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    <form onSubmit={handleFollowUpSubmit} className="flex flex-wrap gap-2">
                      <input
                        className="input text-xs flex-1 min-w-[220px]"
                        placeholder={
                          hi
                            ? "जैसे: मुझे कितने दिनों में जवाब देना होगा? / इसमें कौन सी धारा लागू है?"
                            : "e.g., How many days do I have to reply? / Which sections apply here?"
                        }
                        value={qaInput}
                        onChange={(e) => setQaInput(e.target.value)}
                      />
                      <button
                        type="submit"
                        disabled={qaBusy || !qaInput.trim()}
                        className="btn-primary py-2 px-4 text-xs inline-flex items-center gap-1.5"
                      >
                        {qaBusy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                        <span>{qaBusy ? (hi ? "खोज रहा है..." : "Asking...") : (hi ? "पूछें" : "Ask")}</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* Deep Legal NLP, Judgment/Contract Intelligence, Timeline & Multi-Doc Analysis */}
            <LegalIntelWorkspace
              analyses={myAnalyses ?? []}
              activeDoc={result ? { ...result, _id: result._id || result.analysisId } : null}
            />

            {/* Saved History for Signed-in Users */}
            {myAnalyses && myAnalyses.length > 0 && (
              <div className="kanoon-card space-y-3">
                <h3 className="text-sm font-black text-[#081a33]">
                  {hi
                    ? `आपके सहेजे गए दस्तावेज़ सारांश (${myAnalyses.length})`
                    : `Your Saved Document Summaries (${myAnalyses.length})`}
                </h3>
                <div className="divide-y divide-slate-100">
                  {myAnalyses.slice(0, 8).map((item: any) => (
                    <div key={item._id} className="flex items-center justify-between gap-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResult({ ...item, analysisId: item._id });
                          setShowOriginalPanel(false);
                          setOriginalExcerpts([]);
                          setQaList([]);
                          if (item.explanationLanguage) {
                            setExplanationLanguage(item.explanationLanguage);
                          }
                          if (item.explanationLevel) {
                            setExplanationLevel(item.explanationLevel);
                          }
                        }}
                        className="text-left flex items-center gap-2.5 min-w-0 flex-1 hover:text-blue-700"
                      >
                        <FileText size={15} className="text-blue-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{item.title}</p>
                          <p className="text-[10px] text-slate-400">
                            {new Date(item.createdAt).toLocaleDateString("en-IN")} · {item.role}
                            {item.pageCount ? ` · ${item.pageCount} pages` : ""}
                            {item.explanationLanguage ? ` · ${item.explanationLanguage}` : ""}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDownloadWord(item)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-blue-700"
                          title="Download Word (.docx)"
                        >
                          DOCX
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(item)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-blue-700"
                          title="Download PDF"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteAnalysis({ analysisId: item._id })}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                          title={hi ? "हटाएं" : "Delete"}
                          aria-label={hi ? "सारांश हटाएं" : "Delete saved summary"}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </WorkspaceShell>
  );
}
