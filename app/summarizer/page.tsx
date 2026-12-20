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
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { prepareDocumentForBackend, type PreparedBackendDoc } from "@/lib/uploadForSummary";
import Nav from "@/components/Nav";
import WorkspaceShell from "@/components/WorkspaceShell";
import LegalIntelWorkspace from "@/components/dashboards/LegalIntelWorkspace";
import OcrQueuePanel from "@/components/billing/OcrQueuePanel";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdvocateWorkspaceNav, getCitizenWorkspaceNav } from "@/lib/workspaceNav";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";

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
  const me = useQuery(api.accounts.me);
  const myAnalyses = useQuery(api.summarizer.listMyAnalyses);
  const generateUploadUrl = useMutation(api.summarizer.generateUploadUrl);
  const analyzeDocument = useAction(api.summarizer.analyzeDocument);
  const deleteAnalysis = useMutation(api.summarizer.deleteAnalysis);

  const [title, setTitle] = useState("");
  const [preparedDoc, setPreparedDoc] = useState<PreparedBackendDoc | null>(null);
  const [showManualPaste, setShowManualPaste] = useState(false);
  const [manualText, setManualText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace("/signup");
    }
  }, [authLoading, isAuthenticated, router]);

  if (authLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#081a33]">
        <Nav />
        <main className="page-container flex-1 flex items-center justify-center py-16">
          <div className="kanoon-card max-w-md w-full text-center py-10 space-y-3">
            <Loader2 size={28} className="mx-auto animate-spin text-blue-600" />
            <h1 className="text-lg font-black text-[#081a33]">
              {lang === "HI" ? "साइन अप पृष्ठ पर जा रहे हैं..." : "Sign Up Required"}
            </h1>
            <p className="text-xs text-slate-500">
              {lang === "HI"
                ? "AI Legal Summarizer का उपयोग करने के लिए कृपया खाता बनाएं या लॉग इन करें।"
                : "Please create an account or sign in to access the AI Legal Document Summarizer."}
            </p>
            <Link href="/signup" className="btn-primary text-xs px-5 py-2.5 inline-flex">
              {lang === "HI" ? "साइन अप पर जाएं" : "Continue to Sign Up"}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const mode: "citizen" | "advocate" = me?.accountType === "advocate" ? "advocate" : "citizen";

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setExtracting(true);
    setPreparedDoc(null);
    setExtractNotice(
      lang === "HI" ? `${file.name} प्रोसेस हो रहा है...` : `Reading ${file.name}...`,
    );
    if (!title.trim()) setTitle(file.name.replace(/\.[^/.]+$/, ""));

    try {
      const prepared = await prepareDocumentForBackend(file, {
        ocrLang: "eng",
        onStatus: (msg) => setExtractNotice(msg),
        generateUploadUrl,
      });
      setPreparedDoc(prepared);
      setShowManualPaste(false);
      setManualText("");
      const pagesLabel = prepared.pageCount ? `${prepared.pageCount} pages · ` : "";
      setExtractNotice(
        lang === "HI"
          ? `${prepared.fileName} (${pagesLabel}वॉल्ट में सुरक्षित) — सारांश के लिए तैयार।`
          : `${prepared.fileName} (${pagesLabel}secured in vault) — ready to summarize.`,
      );
    } catch (err) {
      setPreparedDoc(null);
      setExtractNotice(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not read file. Try a clearer PDF (up to 1,000 pages), DOCX, TXT, or photo.",
      );
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!preparedDoc && !manualText.trim()) {
      setError(
        lang === "HI"
          ? "सारांश बनाने के लिए पहले PDF/DOCX/फोटो अपलोड करें या टेक्स्ट पेस्ट करें।"
          : "Please upload a document (up to 1,000 pages) or paste text manually first.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const resolvedTitle = title.trim() || preparedDoc?.title || "Legal Document Summary";
      const res = await analyzeDocument({
        title: resolvedTitle,
        fileName: preparedDoc?.fileName,
        storageId: preparedDoc?.storageId,
        extractedTextStorageId: preparedDoc?.extractedTextStorageId,
        pageCount: preparedDoc?.pageCount,
        text: preparedDoc ? preparedDoc.inlineText : manualText.trim(),
        mode,
        language: lang,
      });
      setResult({ ...res, title: resolvedTitle });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to summarize document.");
    } finally {
      setBusy(false);
    }
  }

  function buildSections(item: any) {
    const itemMode = item.role === "advocate" || mode === "advocate" ? "advocate" : "citizen";
    return [
      {
        heading: itemMode === "advocate" ? "Case / Statutory Brief" : "Plain-Language Summary",
        body: item.summary,
      },
      { heading: "Important Points", items: item.importantPoints },
      ...(itemMode === "advocate" && item.legalProvisions?.length
        ? [{ heading: "Applicable Acts & Legal Provisions", items: item.legalProvisions }]
        : []),
      ...(itemMode === "advocate" && item.factsAndArguments?.length
        ? [{ heading: "Material Facts & Legal Arguments", items: item.factsAndArguments }]
        : []),
      { heading: "Key Clauses", items: item.keyClauses },
      { heading: "Deadlines & Obligations", body: item.deadlinesAndObligations },
    ];
  }

  function handleDownloadPdf(item: any) {
    const itemMode = item.role === "advocate" || mode === "advocate" ? "advocate" : "citizen";
    exportFormattedPdf({
      title: item.title || "Legal Document Summary",
      badge: item.riskLevel,
      subtitle:
        itemMode === "advocate"
          ? "Advocate Statutory & Case Intelligence Brief"
          : "Client Plain-Language Legal Summary",
      sections: buildSections(item),
    });
  }

  function handleDownloadWord(item: any) {
    const itemMode = item.role === "advocate" || mode === "advocate" ? "advocate" : "citizen";
    exportSummaryDocx({
      title: item.title || "Legal Document Summary",
      badge: item.riskLevel,
      subtitle:
        itemMode === "advocate"
          ? "Advocate Statutory & Case Intelligence Brief"
          : "Client Plain-Language Legal Summary",
      sections: buildSections(item),
    });
  }

  return (
    <WorkspaceShell
      roleLabel={mode === "advocate" ? "Advocate Chambers" : "Client Workspace"}
      workspaceTitle={
        mode === "advocate"
          ? t.pages.summarizerTitleLawyer
          : t.pages.summarizerTitleCitizen
      }
      workspaceSubtitle="Supports PDFs up to 1,000 pages, DOCX, TXT & images with Word & PDF export"
      navItems={
        mode === "advocate"
          ? getAdvocateWorkspaceNav(t)
          : getCitizenWorkspaceNav(t)
      }
      activeId="summarizer"
    >
      <div className="space-y-6">
        {/* Header */}
        <section className="rounded-3xl bg-[#081a33] p-6 sm:p-8 text-white shadow-xl">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
                <FileSearch size={14} />
                <span>AI Legal Document Summarizer · Up to 1,000 Pages</span>
              </div>
              <h1 className="mt-3 text-2xl sm:text-3xl font-black">
                {mode === "advocate"
                  ? t.pages.summarizerTitleLawyer
                  : t.pages.summarizerTitleCitizen}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-300 max-w-2xl">
                {mode === "advocate"
                  ? "Advocate Statutory Mode: Extract specific Indian Acts, Sections, BNS/BNSS/BSA provisions, facts, clauses, and limitation windows — download as PDF or Word."
                  : "Client Simplified Mode: Upload legal notices or contracts (up to 1,000 pages) and get everyday plain-language guidance — download as PDF or Word."}
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold self-start">
              {mode === "advocate" ? (
                <span className="text-amber-300">Advocate Mode · Acts &amp; Sections</span>
              ) : (
                <span className="text-emerald-300">Client Mode · Simple Terms</span>
              )}
            </div>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Input Column */}
          <div className="space-y-4 lg:col-span-5">
            <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="kanoon-card space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-[#081a33]">Upload Legal Document</h2>
                <span className="badge text-[10px]">
                  <ShieldCheck size={11} className="mr-1" />
                  {mode === "citizen" ? "Privacy Protected" : "Privileged Chambers"}
                </span>
              </div>

              <div>
                <label className="label" htmlFor="doc-title">Document Title</label>
                <input
                  id="doc-title"
                  className="input text-xs"
                  placeholder="e.g. Rental Agreement / Legal Notice / Writ Petition"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label className="label">Upload PDF (up to 1,000 pages), DOCX, or Photo</label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
                  {extracting ? (
                    <Loader2 size={24} className="animate-spin text-blue-600 mb-2" />
                  ) : (
                    <Upload size={24} className="text-blue-600 mb-2" />
                  )}
                  <span className="text-xs font-bold text-slate-700">
                    {extracting
                      ? "Reading and securing document..."
                      : preparedDoc
                        ? `Ready: ${preparedDoc.fileName}`
                        : "Click to upload .pdf (up to 1,000 pages), .docx, .txt, or photo"}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-400">
                    Extracted text stays private &amp; encrypted inside KanoonKOSH Secure Vault
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
                    className="hidden"
                    disabled={extracting}
                    onChange={(e) => void handleFileChange(e)}
                  />
                </label>

                {preparedDoc && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                      <span className="truncate font-semibold">
                        {preparedDoc.fileName}
                        {preparedDoc.pageCount ? ` (${preparedDoc.pageCount} pages)` : ""} · Secured in Vault
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPreparedDoc(null);
                        setExtractNotice(null);
                      }}
                      className="text-emerald-700 hover:text-red-600 shrink-0"
                      title="Remove document"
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
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowManualPaste((v) => !v)}
                    className="text-[11px] font-bold text-blue-600 hover:underline"
                  >
                    {showManualPaste ? "Hide manual text box" : "Or paste notice text manually"}
                  </button>
                  <div className="flex gap-2">
                    {SAMPLE_DOCS.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setPreparedDoc(null);
                          setExtractNotice(null);
                          setShowManualPaste(true);
                          setTitle(s.title);
                          setManualText(s.text);
                        }}
                        className="text-[10px] font-bold text-slate-500 hover:text-blue-600 hover:underline"
                      >
                        Sample {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                {showManualPaste && (
                  <textarea
                    id="doc-text"
                    rows={6}
                    className="input mt-2.5 text-xs leading-relaxed"
                    placeholder="Paste legal notice or contract text manually..."
                    value={manualText}
                    onChange={(e) => {
                      setPreparedDoc(null);
                      setManualText(e.target.value);
                    }}
                  />
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || extracting}
                className="btn-primary w-full py-3 text-xs sm:text-sm font-bold"
              >
                <Sparkles size={15} />
                <span>
                  {extracting
                    ? "Processing Document..."
                    : busy
                      ? "Summarizing with AI..."
                      : mode === "advocate"
                        ? "Generate Statutory Case Summary"
                        : "Generate Plain-Language Summary"}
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
                setExtractNotice("OCR extracted text loaded from Secure Vault. Click Summarize to analyze.");
              }
            }}
          />
          </div>

          {/* Output Column */}
          <div className="space-y-4 lg:col-span-7">
            {!result ? (
              <div className="kanoon-card text-center py-16">
                <FileSearch size={40} className="mx-auto text-slate-300" />
                <h3 className="mt-3 text-base font-black text-[#081a33]">
                  Ready to Summarize Your Legal Document
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-500">
                  Upload any PDF (up to 1,000 pages), DOCX, or image notice. Original document text stays confidential, and you can export clean summaries as PDF or Word (.docx).
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="kanoon-card border-blue-200 bg-gradient-to-br from-white to-blue-50/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="badge text-[10px] font-bold">
                      {mode === "advocate"
                        ? "Advocate Statutory Brief"
                        : "Client Plain-Language Summary"}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge-gold text-[10px] font-bold">{result.riskLevel}</span>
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
                        <span>Export PDF</span>
                      </button>
                    </div>
                  </div>
                  <h2 className="mt-3 text-lg font-black text-[#081a33]">{result.title}</h2>
                  <p className="mt-2 whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-700">
                    {result.summary}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="kanoon-card">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#081a33]">
                      <CheckCircle2 size={16} className="text-[#3157d5]" />
                      <span>Important Points</span>
                    </div>
                    <ul className="mt-3 space-y-2 text-xs text-slate-600">
                      {result.importantPoints?.map((pt: string, i: number) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="font-bold text-[#3157d5]">•</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="kanoon-card">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#081a33]">
                      <Clock size={16} className="text-amber-600" />
                      <span>Important Dates &amp; Obligations</span>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-700">
                      {result.deadlinesAndObligations}
                    </p>
                  </div>
                </div>

                <div className="kanoon-card">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#081a33]">
                    <Scale size={16} className="text-emerald-600" />
                    <span>Key Clauses</span>
                  </div>
                  <ul className="mt-3 space-y-2 text-xs text-slate-600">
                    {result.keyClauses?.map((c: string, i: number) => (
                      <li key={i} className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                        {c}
                      </li>
                    ))}
                  </ul>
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
              </div>
            )}

            {/* Phase 6: Deep Legal NLP, Judgment/Contract Intelligence, Timeline & Multi-Doc Analysis */}
            <LegalIntelWorkspace
              analyses={myAnalyses ?? []}
              activeDoc={result ? { ...result, _id: result._id || result.analysisId } : null}
            />

            {/* Saved History for Signed-in Users */}
            {myAnalyses && myAnalyses.length > 0 && (
              <div className="kanoon-card space-y-3">
                <h3 className="text-sm font-black text-[#081a33]">
                  Your Saved Document Summaries ({myAnalyses.length})
                </h3>
                <div className="divide-y divide-slate-100">
                  {myAnalyses.slice(0, 6).map((item: any) => (
                    <div key={item._id} className="flex items-center justify-between gap-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setResult(item)}
                        className="text-left flex items-center gap-2.5 min-w-0 flex-1 hover:text-blue-700"
                      >
                        <FileText size={15} className="text-blue-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{item.title}</p>
                          <p className="text-[10px] text-slate-400">
                            {new Date(item.createdAt).toLocaleDateString("en-IN")} · {item.role}
                            {item.pageCount ? ` · ${item.pageCount} pages` : ""}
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
                          title="Delete"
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
