"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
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
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { extractTextFromFile } from "@/lib/extractText";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import { useLanguage } from "@/components/LanguageProvider";
import { exportFormattedPdf } from "@/lib/pdfExport";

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
  const { lang, t } = useLanguage();
  const me = useQuery(api.accounts.me);
  const myAnalyses = useQuery(api.summarizer.listMyAnalyses);
  const generateUploadUrl = useMutation(api.summarizer.generateUploadUrl);
  const analyzeDocument = useAction(api.summarizer.analyzeDocument);
  const deleteAnalysis = useMutation(api.summarizer.deleteAnalysis);

  const [mode, setMode] = useState<"citizen" | "advocate">("citizen");
  const [title, setTitle] = useState("");
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [storageId, setStorageId] = useState<string | undefined>(undefined);
  const [text, setText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);

  useEffect(() => {
    if (me?.accountType === "advocate") {
      setMode("advocate");
    }
  }, [me?.accountType]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setExtracting(true);
    setStorageId(undefined);
    setExtractNotice(
      lang === "HI" ? `${file.name} पढ़ा जा रहा है...` : `Reading ${file.name}...`,
    );
    setFileName(file.name);
    if (!title.trim()) setTitle(file.name.replace(/\.[^/.]+$/, ""));

    try {
      const extracted = await extractTextFromFile(file, {
        ocrLang: lang === "HI" ? "eng+hin" : "eng",
        onStatus: (msg) => setExtractNotice(msg),
      });
      if (extracted) {
        setText(extracted);
        setExtractNotice(
          `Extracted ${extracted.split(/\s+/).length} words from ${file.name}. Ready to summarize.`,
        );
      } else {
        setText("");
        setExtractNotice(null);
        setError(
          `Could not detect readable text in ${file.name}. Please paste the document text below or upload a clearer PDF/image.`,
        );
      }

      if (me) {
        try {
          const uploadUrl = await generateUploadUrl({});
          const uploadRes = await fetch(uploadUrl, {
            method: "POST",
            headers: { "Content-Type": file.type || "application/octet-stream" },
            body: file,
          });
          if (uploadRes.ok) {
            const json = await uploadRes.json();
            setStorageId(json.storageId);
          }
        } catch {
          // Storage attachment is optional; text extraction already succeeded.
        }
      }
    } catch (err) {
      setText("");
      setExtractNotice(null);
      setError(
        err instanceof Error
          ? err.message
          : "Could not read file. You can paste the document text directly below.",
      );
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  }

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) {
      setError(
        lang === "HI"
          ? "सारांश बनाने के लिए पहले दस्तावेज़ का टेक्स्ट पेस्ट करें या साफ़ PDF/DOCX/TXT अपलोड करें।"
          : "No readable text found yet. Please paste the document text above or upload a clearer PDF/DOCX/TXT.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await analyzeDocument({
        title: title.trim() || fileName || "Legal Document Summary",
        fileName,
        storageId: storageId as any,
        text,
        mode,
        language: lang,
      });
      setResult({ ...res, title: title.trim() || fileName || "Legal Document Summary" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to summarize document.");
    } finally {
      setBusy(false);
    }
  }

  function downloadSummary(item: any) {
    const lines = [
      `NYAYASETU LEGAL DOCUMENT SUMMARY (${mode === "advocate" ? "ADVOCATE MODE" : "CITIZEN MODE"})`,
      `Title: ${item.title || "Legal Document"}`,
      `Risk / Exposure: ${item.riskLevel}`,
      "",
      "SUMMARY:",
      item.summary,
      "",
      "IMPORTANT POINTS:",
      ...(item.importantPoints || []).map((p: string) => `- ${p}`),
      "",
      "KEY CLAUSES:",
      ...(item.keyClauses || []).map((c: string) => `- ${c}`),
      "",
      ...(mode === "advocate" && item.legalProvisions?.length
        ? ["LEGAL PROVISIONS:", ...item.legalProvisions.map((l: string) => `- ${l}`), ""]
        : []),
      ...(mode === "advocate" && item.factsAndArguments?.length
        ? ["KEY FACTS & ARGUMENTS:", ...item.factsAndArguments.map((f: string) => `- ${f}`), ""]
        : []),
      "DEADLINES & OBLIGATIONS:",
      item.deadlinesAndObligations,
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(item.title || "legal-summary").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-[#081a33]">
      <Nav />

      <main className="page-container flex-1 py-8 space-y-6">
        {/* Header */}
        <section className="rounded-3xl bg-[#081a33] p-6 sm:p-8 text-white shadow-xl">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
                <FileSearch size={14} />
                <span>AI Legal Document Summarizer</span>
              </div>
              <h1 className="mt-3 text-2xl sm:text-3xl font-black">
                {mode === "advocate"
                  ? t.pages.summarizerTitleLawyer
                  : t.pages.summarizerTitleCitizen}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-300 max-w-2xl">
                {mode === "advocate"
                  ? "Extract statutory provisions, key facts & arguments, material clauses, and procedural deadlines from pleadings and case files."
                  : "Upload PDFs or paste legal notices and contracts to get plain-English explanations, key obligations, and downloadable summaries."}
              </p>
            </div>

            {/* Mode Switcher */}
            <div className="flex items-center gap-1 rounded-2xl bg-white/10 p-1.5 border border-white/15 self-start">
              <button
                type="button"
                onClick={() => setMode("citizen")}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  mode === "citizen"
                    ? "bg-white text-[#081a33]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Client / Simplified Mode
              </button>
              <button
                type="button"
                onClick={() => setMode("advocate")}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  mode === "advocate"
                    ? "bg-amber-400 text-[#081a33]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Lawyer / Case Mode
              </button>
            </div>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Input Column */}
          <form onSubmit={handleAnalyze} className="space-y-4 lg:col-span-5">
            <div className="kanoon-card space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-[#081a33]">Upload or Paste Document</h2>
                <span className="badge text-[10px]">
                  <ShieldCheck size={11} className="mr-1" />
                  {mode === "citizen" ? "PII Masked" : "Privileged"}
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
                <label className="label">Upload PDF or Text File</label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
                  {extracting ? (
                    <Loader2 size={22} className="animate-spin text-blue-600 mb-1.5" />
                  ) : (
                    <Upload size={22} className="text-blue-600 mb-1.5" />
                  )}
                  <span className="text-xs font-bold text-slate-700">
                    {extracting
                      ? "Extracting text..."
                      : fileName
                        ? `Selected: ${fileName}`
                        : "Click to upload .pdf, .docx, .txt, or photo"}
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-400">
                    {me ? "Saved securely to your Convex account" : "Sign in to save summaries to your dashboard"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
                    className="hidden"
                    disabled={extracting}
                    onChange={(e) => void handleFileChange(e)}
                  />
                </label>
                {extractNotice && (
                  <p className="mt-1.5 text-[11px] font-medium text-blue-700">{extractNotice}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label mb-0" htmlFor="doc-text">Document Text *</label>
                  <div className="flex gap-1.5">
                    {SAMPLE_DOCS.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setTitle(s.title);
                          setText(s.text);
                        }}
                        className="text-[10px] font-bold text-blue-600 hover:underline"
                      >
                        Sample {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  id="doc-text"
                  rows={8}
                  className="input text-xs leading-relaxed"
                  placeholder="Paste legal notice, contract, FIR, or court order text here..."
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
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
                    ? "Extracting Document Text..."
                    : busy
                      ? "Summarizing with AI..."
                      : mode === "advocate"
                        ? "Generate Structured Case Summary"
                        : "Generate Plain-Language Summary"}
                </span>
              </button>
            </div>
          </form>

          {/* Output Column */}
          <div className="space-y-4 lg:col-span-7">
            {!result ? (
              <div className="kanoon-card text-center py-16">
                <FileSearch size={40} className="mx-auto text-slate-300" />
                <h3 className="mt-3 text-base font-black text-[#081a33]">
                  Ready to Summarize Your Legal Document
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-500">
                  Upload a PDF/text file or load one of the sample notices on the left to extract important points, clauses, deadlines, and statutory provisions.
                </p>
                {!me && (
                  <p className="mt-4 text-xs text-slate-500">
                    <Link href="/login" className="font-bold text-blue-600 hover:underline">
                      Sign in
                    </Link>{" "}
                    to persist your uploaded documents and summaries in your dashboard.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="kanoon-card border-blue-200 bg-gradient-to-br from-white to-blue-50/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="badge text-[10px] font-bold">
                      {mode === "advocate" ? "Lawyer Structured Summary" : "Simplified Explanation"}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="badge-gold text-[10px] font-bold">{result.riskLevel}</span>
                      <button
                        type="button"
                        onClick={() => downloadSummary(result)}
                        className="btn-outline py-1.5 px-3 text-[11px]"
                      >
                        <Download size={13} />
                        <span>.TXT</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          exportFormattedPdf({
                            title: result.title || "Legal Document Summary",
                            badge: result.riskLevel,
                            subtitle: mode === "advocate" ? "Advocate Structured Brief" : "Plain-Language Citizen Summary",
                            sections: [
                              { heading: "Executive Summary", body: result.summary },
                              { heading: "Important Points", items: result.importantPoints },
                              { heading: "Key Clauses", items: result.keyClauses },
                              { heading: "Deadlines & Obligations", body: result.deadlinesAndObligations },
                            ],
                          })
                        }
                        className="btn-primary py-1.5 px-3 text-[11px]"
                      >
                        <FileText size={13} />
                        <span>Export PDF</span>
                      </button>
                    </div>
                  </div>
                  <h2 className="mt-3 text-lg font-black text-[#081a33]">{result.title}</h2>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-700">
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
                      <span>Important Dates & Obligations</span>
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
                        <span>Important Legal Provisions</span>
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
                        <span>Key Facts & Arguments</span>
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
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => downloadSummary(item)}
                          className="p-1.5 text-slate-500 hover:text-blue-600"
                          title="Download Summary"
                        >
                          <Download size={14} />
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
      </main>

      <Footer />
    </div>
  );
}
