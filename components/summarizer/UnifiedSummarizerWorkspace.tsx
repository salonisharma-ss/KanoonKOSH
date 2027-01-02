"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  FileSearch,
  FileText,
  Info,
  Languages,
  Loader2,
  RefreshCw,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";
import OcrQueuePanel from "@/components/billing/OcrQueuePanel";
import { FriendlyErrorInfo, toStructuredFriendlyError } from "@/lib/errorMessage";
import {
  INDIAN_SUMMARY_LANGUAGES,
  getLanguageMeta,
  normalizeLanguageCode,
} from "@/lib/indianLanguages";
import {
  DOCUMENT_CATEGORY_OPTIONS,
  DocumentCategory,
  getDocumentCategoryMeta,
} from "@/lib/summarizerTypes";
import {
  exportUnifiedDocx,
  exportUnifiedPdf,
  exportUnifiedTxt,
} from "@/lib/summaryExportBuilder";
import { prepareDocumentForBackend, type PreparedBackendDoc } from "@/lib/uploadForSummary";

export type ExplanationLevel = "very_simple" | "simple" | "detailed" | "professional";
type ProcessingStage =
  | "idle"
  | "uploaded"
  | "extracting"
  | "securing"
  | "ready"
  | "analyzing"
  | "completed"
  | "failed";

export interface SampleDocOption {
  title: string;
  badge?: string;
  text: string;
}

export interface UnifiedSummarizerWorkspaceProps {
  mode: "citizen" | "advocate";
  samples?: SampleDocOption[];
  cases?: any[];
  analysesOverride?: any[];
  showHistory?: boolean;
  showOcrQueue?: boolean;
  enableAdvocateAnnotation?: boolean;
  initialDisplayFirstAnalysis?: boolean;
  compactHeader?: boolean;
  fullStudioHref?: string;
  onResultChange?: (doc: any | null) => void;
}

export default function UnifiedSummarizerWorkspace({
  mode,
  samples = [],
  cases,
  analysesOverride,
  showHistory = true,
  showOcrQueue = false,
  enableAdvocateAnnotation = false,
  initialDisplayFirstAnalysis = false,
  compactHeader = false,
  fullStudioHref,
  onResultChange,
}: UnifiedSummarizerWorkspaceProps) {
  const { lang } = useLanguage();
  const hi = lang === "HI";

  const queriedAnalyses = useQuery(
    api.summarizer.listMyAnalyses,
    analysesOverride === undefined ? {} : "skip",
  );
  const myAnalyses = analysesOverride ?? queriedAnalyses ?? [];

  const generateUploadUrl = useMutation(api.summarizer.generateUploadUrl);
  const analyzeDocument = useAction(api.summarizer.analyzeDocument);
  const reexplainSavedAnalysis = useAction(api.summarizer.reexplainSavedAnalysis);
  const getOriginalDocumentExcerpts = useAction(api.summarizer.getOriginalDocumentExcerpts);
  const askDocumentFollowUp = useAction(api.summarizer.askDocumentFollowUp);
  const deleteAnalysis = useMutation(api.summarizer.deleteAnalysis);
  const saveAnnotation = useMutation(api.practice.saveSummaryAnnotation);

  const [title, setTitle] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState("");
  const [preCategoryOverride, setPreCategoryOverride] = useState<string>("auto");
  const [preparedDoc, setPreparedDoc] = useState<PreparedBackendDoc | null>(null);
  const [showManualPaste, setShowManualPaste] = useState(false);
  const [manualText, setManualText] = useState("");
  const [selectedSampleIdx, setSelectedSampleIdx] = useState<number | null>(null);
  const [stage, setStage] = useState<ProcessingStage>("idle");
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [errorInfo, setErrorInfo] = useState<FriendlyErrorInfo | null>(null);

  const [userExpLang, setUserExpLang] = useState<string | null>(null);
  const [userExpLevel, setUserExpLevel] = useState<ExplanationLevel | null>(null);
  const [summaryFormat, setSummaryFormat] = useState<
    | "overview"
    | "detailed"
    | "sections"
    | "rights_obligations"
    | "dates_money"
    | "risks_actions"
  >("overview");
  const [reexplainBusy, setReexplainBusy] = useState(false);
  const [showEnglishRef, setShowEnglishRef] = useState(false);

  const [result, setResult] = useState<any | null>(null);
  const [pendingCategoryState, setPendingCategoryState] = useState<{
    key: string;
    value: DocumentCategory;
  } | null>(null);
  const [copiedPointIdx, setCopiedPointIdx] = useState<number | null>(null);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [showOriginalPanel, setShowOriginalPanel] = useState(false);
  const [originalBusy, setOriginalBusy] = useState(false);
  const [originalExcerpts, setOriginalExcerpts] = useState<
    Array<{ paraNo: number; text: string }>
  >([]);
  const [showFactsRefs, setShowFactsRefs] = useState(false);

  const [qaInput, setQaInput] = useState("");
  const [qaBusy, setQaBusy] = useState(false);
  const [qaList, setQaList] = useState<Array<{ q: string; a: string }>>([]);

  const [annotationText, setAnnotationText] = useState("");
  const [annotationSaved, setAnnotationSaved] = useState(false);

  const activeDoc =
    result ?? (initialDisplayFirstAnalysis && myAnalyses.length > 0 ? myAnalyses[0] : null);
  const explanationLanguage: string =
    userExpLang ?? result?.explanationLanguage ?? (lang === "HI" ? "hi" : "en");
  const explanationLevel: ExplanationLevel =
    userExpLevel ??
    (result?.explanationLevel as ExplanationLevel | undefined) ??
    (mode === "advocate" ? "professional" : "simple");
  const setExplanationLanguage = (next: string) => setUserExpLang(next);
  const setExplanationLevel = (next: ExplanationLevel) => setUserExpLevel(next);

  const activeDocCategoryKey = activeDoc
    ? String(activeDoc._id ?? activeDoc.analysisId ?? "")
    : "";
  const pendingCategoryEdit: DocumentCategory =
    pendingCategoryState && pendingCategoryState.key === activeDocCategoryKey
      ? pendingCategoryState.value
      : ((activeDoc?.documentCategory as DocumentCategory | undefined) ?? "other_legal");

  const onResultChangeRef = useRef(onResultChange);
  useEffect(() => {
    onResultChangeRef.current = onResultChange;
  }, [onResultChange]);

  const activeDocKey = activeDoc
    ? `${activeDoc._id ?? activeDoc.analysisId ?? ""}:${activeDoc.documentCategory ?? ""}:${activeDoc.explanationLanguage ?? ""}:${activeDoc.explanationLevel ?? ""}:${activeDoc.advocateAnnotation ?? ""}`
    : "";

  useEffect(() => {
    onResultChangeRef.current?.(
      activeDoc ? { ...activeDoc, _id: activeDoc._id || activeDoc.analysisId } : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDocKey]);

  const extracting = stage === "uploaded" || stage === "extracting" || stage === "securing";
  const analyzing = stage === "analyzing";

  let stageLabel = "";
  switch (stage) {
    case "uploaded":
      stageLabel = hi ? "दस्तावेज़ प्राप्त हुआ..." : "Document uploaded...";
      break;
    case "extracting":
      stageLabel = hi ? "पाठ और पृष्ठ पढ़े जा रहे हैं..." : "Reading text across pages...";
      break;
    case "securing":
      stageLabel = hi ? "सुरक्षित वॉल्ट में सहेजा जा रहा है..." : "Saving securely in vault...";
      break;
    case "ready":
      stageLabel = hi ? "सारांश के लिए तैयार" : "Ready for AI analysis";
      break;
    case "analyzing":
      stageLabel = hi
        ? "दस्तावेज़ वर्गीकृत कर तथ्य और सरल सारांश तैयार किया जा रहा है..."
        : "Classifying document, extracting grounded facts, and building structured summary...";
      break;
    case "completed":
      stageLabel = hi ? "सारांश तैयार है" : "Summary ready";
      break;
    case "failed":
      stageLabel = hi ? "पुनः प्रयास उपलब्ध" : "Failed (retry available)";
      break;
    default:
      stageLabel = "";
  }

  function toggleSection(key: string) {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorInfo(null);
    setPreparedDoc(null);
    setSelectedSampleIdx(null);
    setStage("uploaded");
    setExtractNotice(
      hi ? `${file.name} अपलोड हुआ, पाठ पढ़ा जा रहा है...` : `${file.name} uploaded — preparing extraction...`,
    );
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
    setAnnotationSaved(false);
    try {
      const resolvedTitle = title.trim() || preparedDoc?.title || "Legal Document Summary";
      const res = await analyzeDocument({
        title: resolvedTitle,
        fileName: preparedDoc?.fileName,
        caseId: selectedCaseId ? (selectedCaseId as any) : undefined,
        storageId: preparedDoc?.storageId,
        extractedTextStorageId: preparedDoc?.extractedTextStorageId,
        pageCount: preparedDoc?.pageCount,
        text: preparedDoc ? preparedDoc.inlineText : manualText.trim(),
        mode,
        language: normalizeLanguageCode(explanationLanguage) === "hi" ? "hi" : "en",
        explanationLanguage: normalizeLanguageCode(explanationLanguage),
        explanationLevel,
        documentCategoryOverride:
          preCategoryOverride !== "auto" ? (preCategoryOverride as DocumentCategory) : undefined,
      });
      setShowEnglishRef(false);
      const nextResult = { ...res, title: resolvedTitle, _id: res.analysisId };
      setResult(nextResult);
      setAnnotationText("");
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

  async function handleReexplainOrReclassify(
    nextLang: string,
    nextLevel: ExplanationLevel,
    categoryOverride?: DocumentCategory,
  ) {
    const id = activeDoc?._id || activeDoc?.analysisId;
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
        documentCategoryOverride: categoryOverride,
      });
      setResult({ ...updated, analysisId: updated._id || id });
    } catch (err) {
      setErrorInfo(
        toStructuredFriendlyError(err, {
          lang,
          fallback: hi
            ? "भाषा, स्तर या दस्तावेज़ प्रकार अभी अपडेट नहीं हो सका।"
            : "Could not update category, language, or explanation level right now.",
        }),
      );
    } finally {
      setReexplainBusy(false);
    }
  }

  async function handleToggleOriginalSource() {
    const id = activeDoc?._id || activeDoc?.analysisId;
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
    const id = activeDoc?._id || activeDoc?.analysisId;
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

  function copyPoint(idx: number, text: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedPointIdx(idx);
      setTimeout(() => setCopiedPointIdx(null), 1500);
    }
  }

  const activeLangMeta = getLanguageMeta(activeDoc?.explanationLanguage || explanationLanguage);
  const effectiveCatMeta = activeDoc?.documentCategory
    ? getDocumentCategoryMeta(activeDoc.documentCategory)
    : null;
  const detectedCatMeta = activeDoc?.detectedDocumentCategory
    ? getDocumentCategoryMeta(activeDoc.detectedDocumentCategory)
    : null;
  const wasOverridden =
    Boolean(detectedCatMeta) &&
    activeDoc?.classificationSource === "user_override" &&
    activeDoc?.detectedDocumentCategory !== activeDoc?.documentCategory;

  const missingFlags = activeDoc
    ? Array.from(
        new Set([
          ...(Array.isArray(activeDoc.factGaps) ? activeDoc.factGaps : []),
          ...(Array.isArray(activeDoc.unclearOrMissingNotes) ? activeDoc.unclearOrMissingNotes : []),
        ]),
      ).filter(Boolean)
    : [];

  return (
    <div className="space-y-6">
      {compactHeader && (
        <div className="kanoon-card flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileSearch size={18} className="text-[#762b3c]" />
              <h2 className="text-base sm:text-lg font-black text-[#081a33]">
                {mode === "advocate"
                  ? hi
                    ? "अधिवक्ता एकीकृत दस्तावेज़ सारांशक (1,000 पृष्ठ तक)"
                    : "Advocate Unified Legal Summarizer (Up to 1,000 Pages)"
                  : hi
                    ? "एकीकृत कानूनी दस्तावेज़ सारांशक (1,000 पृष्ठ तक)"
                    : "Unified Legal Document Summarizer (Up to 1,000 Pages)"}
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {hi
                ? "नोटिस, निर्णय, आदेश, अनुबंध, याचिका व अधिनियम स्वतः पहचानें — सत्यापित तथ्य और AI व्याख्या अलग-अलग देखें।"
                : "Auto-classifies notices, judgments, orders, contracts, petitions & acts — keeping extracted facts separate from AI explanations."}
            </p>
          </div>
          {fullStudioHref && (
            <Link href={fullStudioHref} className="text-xs font-bold text-blue-700 hover:underline shrink-0">
              {hi ? "पूर्ण सारांश स्टूडियो खोलें →" : "Open Full Summarizer Studio →"}
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Input Column */}
        <div className="space-y-4 lg:col-span-5">
          {samples.length > 0 && (
            <div className="kanoon-card space-y-2.5">
              <div className="flex items-center gap-2">
                <FileSearch size={16} className="text-amber-600" />
                <h3 className="text-xs font-black text-[#081a33]">
                  {hi ? "नमूना कानूनी दस्तावेज़ आज़माएं" : "Sample Legal Documents"}
                </h3>
              </div>
              <div className="space-y-2">
                {samples.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedSampleIdx(idx);
                      setPreparedDoc(null);
                      setExtractNotice(null);
                      setStage("ready");
                      setShowManualPaste(true);
                      setTitle(s.title);
                      setManualText(s.text);
                    }}
                    className={`w-full text-left rounded-xl p-2.5 border text-xs font-semibold transition ${
                      selectedSampleIdx === idx
                        ? "border-[#3157d5] bg-blue-50/70 text-[#081a33]"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{s.title}</span>
                      {s.badge && <span className="badge text-[10px] shrink-0">{s.badge}</span>}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleAnalyze} className="space-y-4">
            <div className="kanoon-card space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[#081a33]">
                  {hi ? "दस्तावेज़ अपलोड करें" : "Upload Legal Document"}
                </h2>
                <span className="badge text-[10px]">
                  <ShieldCheck size={11} className="mr-1" />
                  {mode === "citizen"
                    ? hi ? "PII गोपनीयता सुरक्षित" : "PII Privacy Protected"
                    : hi ? "विशेषाधिकार प्राप्त चैंबर्स" : "Privileged Chambers"}
                </span>
              </div>

              <div>
                <label className="label" htmlFor="unified-doc-title">
                  {hi ? "दस्तावेज़ का शीर्षक" : "Document Title"}
                </label>
                <input
                  id="unified-doc-title"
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

              {cases && (
                <div>
                  <label className="label" htmlFor="unified-case-select">
                    {hi ? "केस से जोड़ें (वैकल्पिक)" : "Attach to Case Matter (Optional)"}
                  </label>
                  <select
                    id="unified-case-select"
                    className="input text-xs bg-white"
                    value={selectedCaseId}
                    onChange={(e) => setSelectedCaseId(e.target.value)}
                  >
                    <option value="">{hi ? "कोई केस नहीं चुना गया" : "Do not attach to a case"}</option>
                    {cases.map((c: any) => (
                      <option key={c._id} value={c._id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Category hint + Language + Complexity */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <div>
                  <label
                    htmlFor="unified-cat-select"
                    className="block text-[11px] font-bold text-[#081a33] mb-1"
                  >
                    {hi ? "दस्तावेज़ प्रकार (स्वचालित पहचान या मैन्युअल चुनें)" : "Document Type (Auto-Detect or Specify)"}
                  </label>
                  <select
                    id="unified-cat-select"
                    className="input text-xs bg-white py-1.5"
                    value={preCategoryOverride}
                    onChange={(e) => setPreCategoryOverride(e.target.value)}
                  >
                    <option value="auto">
                      {hi ? "स्वचालित पहचान (अनुशंसित)" : "Auto-detect Document Type (Recommended)"}
                    </option>
                    {DOCUMENT_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {hi ? `${opt.labelHi} (${opt.labelEn})` : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="unified-exp-lang"
                      className="block text-[11px] font-bold text-[#081a33] mb-1"
                    >
                      {hi ? "व्याख्या की भाषा" : "Explanation Language"}
                    </label>
                    <select
                      id="unified-exp-lang"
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
                      htmlFor="unified-exp-level"
                      className="block text-[11px] font-bold text-[#081a33] mb-1"
                    >
                      {hi ? "व्याख्या का स्तर" : "Explanation Depth"}
                    </label>
                    <select
                      id="unified-exp-level"
                      className="input text-xs bg-white py-1.5"
                      value={explanationLevel}
                      onChange={(e) => setExplanationLevel(e.target.value as ExplanationLevel)}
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
              </div>

              <div>
                <label className="label">
                  {hi
                    ? "PDF (1,000 पृष्ठ तक), DOCX, TXT या फ़ोटो चुनें"
                    : "Upload PDF (up to 1,000 pages), DOCX, TXT, or Photo"}
                </label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
                  {extracting ? (
                    <Loader2 size={22} className="animate-spin text-blue-600 mb-2" />
                  ) : (
                    <Upload size={22} className="text-blue-600 mb-2" />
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
                      ? "मूल पाठ KanoonKOSH सुरक्षित वॉल्ट में गोपनीय रहता है"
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

                {stageLabel && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 text-[11px]">
                    <span className="font-bold text-[#081a33] flex items-center gap-1.5">
                      {(extracting || analyzing) && <Loader2 size={12} className="animate-spin text-blue-600" />}
                      {stage === "completed" && <CheckCircle2 size={13} className="text-emerald-600" />}
                      <span>{stageLabel}</span>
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
                <button
                  type="button"
                  onClick={() => setShowManualPaste((v) => !v)}
                  className="text-[11px] font-bold text-blue-600 hover:underline"
                >
                  {showManualPaste
                    ? hi ? "टेक्स्ट बॉक्स छुपाएं" : "Hide manual text box"
                    : hi ? "या दस्तावेज़ का पाठ यहाँ पेस्ट करें" : "Or paste document text manually"}
                </button>

                {showManualPaste && (
                  <textarea
                    rows={5}
                    className="input mt-2.5 text-xs leading-relaxed"
                    placeholder={
                      hi
                        ? "यहाँ कानूनी नोटिस, आदेश, अनुबंध या याचिका का पाठ पेस्ट करें..."
                        : "Paste legal notice, court order, judgment, contract, or petition text..."
                    }
                    value={manualText}
                    onChange={(e) => {
                      setPreparedDoc(null);
                      setSelectedSampleIdx(null);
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
                      ? hi ? "सत्यापित तथ्य व सारांश बन रहा है..." : "Extracting Facts & Summarizing..."
                      : mode === "advocate"
                        ? hi ? "एकीकृत केस सारांश तैयार करें" : "Generate Unified Case Brief"
                        : hi ? "एकीकृत सरल सारांश तैयार करें" : "Generate Unified Legal Summary"}
                </span>
              </button>
            </div>
          </form>

          {showOcrQueue && (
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
          )}
        </div>

        {/* Output Column */}
        <div className="space-y-4 lg:col-span-7">
          {!activeDoc ? (
            <div className="kanoon-card text-center py-16 space-y-2">
              <FileSearch size={40} className="mx-auto text-slate-300" />
              <h3 className="mt-3 text-base font-black text-[#081a33]">
                {hi
                  ? "अपने कानूनी दस्तावेज़ का विश्लेषण करने के लिए तैयार"
                  : "Ready for Unified Document Summarization"}
              </h3>
              <p className="mx-auto max-w-md text-xs text-slate-500 leading-relaxed">
                {hi
                  ? "1,000 पृष्ठों तक कोई भी कानूनी नोटिस, निर्णय, आदेश, अनुबंध, याचिका या अधिनियम अपलोड करें। हम सत्यापित तथ्य और AI व्याख्या स्पष्ट रूप से अलग प्रस्तुत करते हैं।"
                  : "Upload any Legal Notice, Court Judgment, Court Order, Contract, Petition, or Act. Verbatim extracted facts are always displayed separately from AI explanations."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 1. Classification, Override Without Re-Upload & Exports Header */}
              <div className="kanoon-card border-blue-200 bg-gradient-to-br from-white to-blue-50/40 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge text-[10px] font-bold">
                      {effectiveCatMeta
                        ? hi
                          ? `${effectiveCatMeta.labelHi} (${effectiveCatMeta.labelEn})`
                          : effectiveCatMeta.labelEn
                        : activeDoc.documentType || "Legal Document"}
                    </span>
                    {activeDoc.classificationConfidence && (
                      <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                        {hi ? "पहचान स्तर:" : "Confidence:"}{" "}
                        {String(activeDoc.classificationConfidence).toUpperCase()}
                      </span>
                    )}
                    {activeDoc.sourceLanguage && (
                      <span className="rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                        {hi ? "मूल:" : "Source:"} {activeDoc.sourceLanguage}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge-gold text-[10px] font-bold">{activeDoc.riskLevel}</span>
                    <button
                      type="button"
                      onClick={() => exportUnifiedTxt(activeDoc, lang)}
                      className="btn-outline py-1.5 px-3 text-[11px]"
                    >
                      <Download size={13} />
                      <span>UTF-8 (.txt)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportUnifiedDocx(activeDoc, lang)}
                      className="btn-outline py-1.5 px-3 text-[11px]"
                    >
                      <Download size={13} />
                      <span>Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportUnifiedPdf(activeDoc, lang)}
                      className="btn-primary py-1.5 px-3 text-[11px]"
                    >
                      <FileText size={13} />
                      <span>{hi ? "PDF डाउनलोड" : "Export PDF"}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <h2 className="text-lg font-black text-[#081a33]">{activeDoc.title}</h2>
                  {wasOverridden && detectedCatMeta && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-800">
                      {hi
                        ? `मूल स्वचालित पहचान संरक्षित: ${detectedCatMeta.labelHi} → उपयोगकर्ता द्वारा परिवर्तित: ${effectiveCatMeta?.labelHi}`
                        : `Original auto-detected type preserved: ${detectedCatMeta.labelEn} → User override: ${effectiveCatMeta?.labelEn}`}
                    </p>
                  )}
                  {Array.isArray(activeDoc.classificationSignals) &&
                    activeDoc.classificationSignals.length > 0 && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        {hi ? "पहचान संकेत: " : "Detected signals: "}
                        {activeDoc.classificationSignals.slice(0, 3).join(" · ")}
                      </p>
                    )}
                </div>

                {/* Inline Re-classify / Language / Depth controls WITHOUT re-upload */}
                {(activeDoc._id || activeDoc.analysisId) && (
                  <div className="rounded-2xl border border-slate-200 bg-white/95 p-3 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-[#081a33]">
                        <Tag size={13} className="text-blue-600" />
                        <span>
                          {hi
                            ? "दस्तावेज़ प्रकार गलत है? बिना अपलोड किए बदलें:"
                            : "Wrong category? Correct type & regenerate without re-uploading:"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={hi ? "दस्तावेज़ श्रेणी बदलें" : "Correct document category"}
                          className="input py-1 px-2 text-xs w-auto bg-slate-50"
                          value={pendingCategoryEdit}
                          disabled={reexplainBusy}
                          onChange={(e) =>
                            setPendingCategoryState({
                              key: activeDocCategoryKey,
                              value: e.target.value as DocumentCategory,
                            })
                          }
                        >
                          {DOCUMENT_CATEGORY_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {hi ? `${opt.labelHi} (${opt.labelEn})` : opt.labelEn}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={
                            reexplainBusy ||
                            pendingCategoryEdit === activeDoc.documentCategory
                          }
                          onClick={() =>
                            void handleReexplainOrReclassify(
                              explanationLanguage,
                              explanationLevel,
                              pendingCategoryEdit,
                            )
                          }
                          className="btn-outline py-1 px-2.5 text-[11px] disabled:opacity-50"
                        >
                          {hi ? "बदलें और पुनः सारांश बनाएं" : "Apply Category"}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                      <div className="flex items-center gap-1.5 font-bold text-[#081a33]">
                        <Languages size={14} className="text-blue-600" />
                        <span>
                          {hi ? "भाषा / सरलता स्तर बदलें:" : "Switch language / depth:"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={hi ? "व्याख्या की भाषा बदलें" : "Change explanation language"}
                          className="input py-1 px-2 text-xs w-auto bg-slate-50"
                          value={normalizeLanguageCode(explanationLanguage)}
                          disabled={reexplainBusy}
                          onChange={(e) =>
                            void handleReexplainOrReclassify(e.target.value, explanationLevel)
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
                            void handleReexplainOrReclassify(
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
                  </div>
                )}

                {reexplainBusy && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                    <RefreshCw size={13} className="animate-spin" />
                    <span>
                      {hi
                        ? "सहेजे गए मूल पाठ से नया सारांश तैयार हो रहा है..."
                        : "Regenerating structured summary from saved document text..."}
                    </span>
                  </div>
                )}
              </div>

              {/* 2. STRICTLY SEPARATE PANEL A: EXTRACTED DOCUMENT FACTS (SOURCE-GROUNDED ONLY) */}
              <section
                aria-label={hi ? "सत्यापित दस्तावेज़ तथ्य" : "Extracted Document Facts"}
                className="kanoon-card border-emerald-200/80 bg-emerald-50/20 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-900">
                      <ShieldCheck size={12} />
                      {hi
                        ? "सत्यापित दस्तावेज़ तथ्य · केवल मूल पाठ से"
                        : "Extracted Document Facts · Source-Grounded Only"}
                    </span>
                    <p className="mt-1 text-[11px] text-slate-600">
                      {hi
                        ? "नीचे दिए गए नाम, तिथियाँ, राशि, केस नंबर व धाराएं सीधे आपके दस्तावेज़ से लिए गए हैं (अनुमानित नहीं)।"
                        : "Verbatim names, dates, amounts, case numbers, courts, and statutes present in the uploaded text — never invented."}
                    </p>
                  </div>
                  {activeDoc.extractedFacts?.verbatimClauseRefs?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowFactsRefs((v) => !v)}
                      className="btn-outline py-1 px-2.5 text-[11px] bg-white"
                    >
                      {showFactsRefs
                        ? hi ? "[Para] संदर्भ छुपाएं" : "Hide [Para] Proof"
                        : hi ? "[Para] मूल संदर्भ देखें" : "View [Para] Proof"}
                    </button>
                  )}
                </div>

                {(() => {
                  const facts = activeDoc.extractedFacts;
                  const parties: string[] = facts?.parties ?? activeDoc.extractedParties ?? [];
                  const dates: string[] = facts?.datesAndDeadlines ?? activeDoc.extractedDates ?? [];
                  const amounts: string[] = facts?.monetaryAmounts ?? activeDoc.financialAmounts ?? [];
                  const caseNos: string[] = facts?.caseAndReferenceNumbers ?? [];
                  const courts: string[] = facts?.courtsAndForums ?? [];
                  const judges: string[] = facts?.judgesOrAuthorities ?? [];
                  const statutes: string[] = facts?.statutesAndSections ?? activeDoc.legalProvisions ?? [];
                  const citations: string[] = facts?.citations ?? [];
                  const noneLabel = hi ? "पाठ में स्पष्ट नहीं मिला" : "Not stated in uploaded text";

                  const buckets = [
                    { label: hi ? "पक्षकार / संस्थाएं" : "Parties & Roles", items: parties },
                    { label: hi ? "तिथियाँ / समय-सीमा" : "Dates & Windows", items: dates },
                    { label: hi ? "वित्तीय राशि" : "Financial Amounts", items: amounts },
                    { label: hi ? "केस / संदर्भ संख्या" : "Case / Ref Numbers", items: caseNos },
                    { label: hi ? "न्यायालय / प्राधिकारी" : "Courts & Bench", items: [...courts, ...judges] },
                    { label: hi ? "अधिनियम, धाराएं व निर्णय" : "Statutes & Citations", items: [...statutes, ...citations] },
                  ];

                  return (
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                      {buckets.map((bucket) => (
                        <div
                          key={bucket.label}
                          className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1"
                        >
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                            {bucket.label}
                          </p>
                          {bucket.items.length === 0 ? (
                            <p className="text-[11px] italic text-slate-400">{noneLabel}</p>
                          ) : (
                            <ul className="space-y-1 text-slate-800">
                              {bucket.items.slice(0, 6).map((val, idx) => (
                                <li key={idx} className="leading-snug font-medium">
                                  • {val}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {showFactsRefs && activeDoc.extractedFacts?.verbatimClauseRefs?.length > 0 && (
                  <div className="space-y-2 border-t border-emerald-200/70 pt-2.5 text-xs">
                    {activeDoc.extractedFacts.verbatimClauseRefs.map(
                      (ref: { label: string; paraRef: string; excerpt: string }, idx: number) => (
                        <div key={idx} className="rounded-xl border border-slate-200 bg-white p-2.5">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              {ref.paraRef}
                            </span>
                            <span className="font-bold text-[#081a33]">{ref.label}</span>
                          </div>
                          <p className="text-slate-600 leading-relaxed">{ref.excerpt}</p>
                        </div>
                      ),
                    )}
                  </div>
                )}

                {missingFlags.length > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-2.5 text-[11px] text-amber-950 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertTriangle size={13} className="text-amber-700 shrink-0" />
                      <span>
                        {hi
                          ? "अनुपलब्ध या अस्पष्ट जानकारी (अनुमान नहीं लगाया गया):"
                          : "Missing or Unclear Information (Explicitly Unverified):"}
                      </span>
                    </p>
                    {missingFlags.map((flag, i) => (
                      <p key={i}>• {flag}</p>
                    ))}
                  </div>
                )}
              </section>

              {/* Original Source Paragraphs Drawer */}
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

              {/* 3. STRICTLY SEPARATE PANEL B: AI-GENERATED EXPLANATION (INFORMATIONAL AID) */}
              <section
                aria-label={hi ? "AI-जनित व्याख्या" : "AI-Generated Explanation"}
                className="kanoon-card border-blue-200 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 border border-blue-300 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-blue-900">
                    <Sparkles size={12} />
                    {hi
                      ? "AI-जनित व्याख्या · केवल जानकारी सहायता (कानूनी सलाह नहीं)"
                      : "AI-Generated Explanation · Informational Aid (Not Verified Legal Facts)"}
                  </span>
                </div>

                {activeDoc.purpose && (
                  <p className="text-xs font-semibold text-blue-950 bg-blue-50/60 border border-blue-100 rounded-xl px-3 py-2">
                    {hi ? "उद्देश्य: " : "Purpose: "}
                    {activeDoc.purpose}
                  </p>
                )}

                {activeDoc.translationDisclaimer && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      activeDoc.translationStatus === "english_fallback_unavailable"
                        ? "border-amber-300 bg-amber-50 text-amber-950"
                        : "border-blue-200 bg-blue-50/70 text-blue-950"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <Info size={15} className="shrink-0 mt-0.5" />
                      <span>{activeDoc.translationDisclaimer}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {activeDoc.translationStatus === "english_fallback_unavailable" && (
                        <>
                          <button
                            type="button"
                            disabled={reexplainBusy}
                            onClick={() =>
                              void handleReexplainOrReclassify(explanationLanguage, explanationLevel)
                            }
                            className="btn-outline py-1 px-2.5 text-[11px] bg-white"
                          >
                            Retry
                          </button>
                          <button
                            type="button"
                            disabled={reexplainBusy}
                            onClick={() =>
                              void handleReexplainOrReclassify("en", explanationLevel)
                            }
                            className="btn-outline py-1 px-2.5 text-[11px] bg-white"
                          >
                            Switch to English
                          </button>
                        </>
                      )}
                      {activeDoc.englishReferenceSummary &&
                        activeDoc.translationStatus !== "english_fallback_unavailable" && (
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

                {showEnglishRef && activeDoc.englishReferenceSummary && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 leading-relaxed">
                    <p className="font-bold text-[#081a33] mb-1">
                      English Legal Reference (For Statutory Term Verification):
                    </p>
                    <p className="whitespace-pre-line">{activeDoc.englishReferenceSummary}</p>
                  </div>
                )}

                {/* Document-Type-Specific Structured Breakdown */}
                {activeDoc.typeSpecificSummary?.blocks?.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                    <p className="text-xs font-black text-[#081a33]">
                      {hi
                        ? activeDoc.typeSpecificSummary.headingHi
                        : activeDoc.typeSpecificSummary.headingEn}
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                      {activeDoc.typeSpecificSummary.blocks.map((blk: any) => (
                        <div
                          key={blk.key}
                          className="rounded-xl border border-slate-200 bg-white p-3 space-y-1"
                        >
                          <p className="text-[11px] font-bold text-[#081a33]">
                            {hi ? blk.labelHi : blk.labelEn}
                          </p>
                          {blk.text && (
                            <p className="text-slate-700 leading-relaxed">{blk.text}</p>
                          )}
                          {Array.isArray(blk.bullets) && blk.bullets.length > 0 && (
                            <ul className="space-y-1 text-slate-700">
                              {blk.bullets.map((b: string, i: number) => (
                                <li key={i} className="leading-relaxed">
                                  • {b}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Format Tabs */}
                <div className="flex flex-wrap gap-1.5 border-b border-slate-200/80 pb-2.5">
                  {(
                    [
                      { id: "overview", label: hi ? "त्वरित अवलोकन" : "Quick Overview" },
                      { id: "detailed", label: hi ? "विस्तृत सारांश" : "Detailed Summary" },
                      { id: "sections", label: hi ? "अनुच्छेद-वार व्याख्या" : "Section-by-Section" },
                      { id: "rights_obligations", label: hi ? "अधिकार और दायित्व" : "Rights & Obligations" },
                      { id: "dates_money", label: hi ? "समय-सीमा" : "Deadlines" },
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

                <div dir={activeLangMeta?.rtl ? "rtl" : "ltr"}>
                  {summaryFormat === "overview" && (
                    <div className="space-y-3">
                      <p className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-700">
                        {activeDoc.shortSummary || activeDoc.summary}
                      </p>
                      {activeDoc.sideBySideSummary && (
                        <div className="grid gap-3 sm:grid-cols-2 pt-1">
                          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed">
                            <p className="font-black text-[#081a33] mb-1">English Explanation</p>
                            <p className="text-slate-700 whitespace-pre-line">{activeDoc.sideBySideSummary.en}</p>
                          </div>
                          <div className="rounded-xl border border-blue-200 bg-white p-3 text-xs leading-relaxed">
                            <p className="font-black text-blue-900 mb-1">सरल हिंदी व्याख्या (Hindi)</p>
                            <p className="text-slate-700 whitespace-pre-line">{activeDoc.sideBySideSummary.hi}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {summaryFormat === "detailed" && (
                    <p className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-slate-700">
                      {activeDoc.detailedSummary || activeDoc.summary}
                    </p>
                  )}

                  {summaryFormat === "sections" && (
                    <div className="space-y-2 text-xs">
                      {(activeDoc.sectionWiseSummary ?? []).length === 0 ? (
                        <p className="text-slate-500">
                          {hi ? "कोई अनुच्छेद संदर्भ उपलब्ध नहीं है।" : "No paragraph references found."}
                        </p>
                      ) : (
                        activeDoc.sectionWiseSummary.map((sec: any, i: number) => (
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
                        {(activeDoc.rightsAndProtections ?? []).map((r: string, i: number) => (
                          <p key={i} className="text-slate-700">• {r}</p>
                        ))}
                      </div>
                      <div className="rounded-xl bg-white border border-amber-200 p-3 space-y-1.5">
                        <p className="font-bold text-amber-900">
                          {hi ? "दायित्व और जिम्मेदारियां" : "Obligations & Responsibilities"}
                        </p>
                        {(activeDoc.obligationsAndResponsibilities ?? []).map((o: string, i: number) => (
                          <p key={i} className="text-slate-700">• {o}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {summaryFormat === "dates_money" && (
                    <div className="rounded-xl bg-white border border-slate-200 p-3 text-xs space-y-1.5">
                      <p className="font-bold text-[#081a33]">
                        {hi ? "समय-सीमा व वैधानिक दायित्व" : "Deadlines & Compliance Summary"}
                      </p>
                      <p className="text-slate-700 leading-relaxed">{activeDoc.deadlinesAndObligations}</p>
                    </div>
                  )}

                  {summaryFormat === "risks_actions" && (
                    <div className="grid gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-xl bg-white border border-rose-200 p-3 space-y-1.5">
                        <p className="font-bold text-rose-900">
                          {hi ? "जोखिम व शर्तें" : "Risks & Conditions"}
                        </p>
                        {(activeDoc.risksAndConditions ?? []).map((r: string, i: number) => (
                          <p key={i} className="text-slate-700">• {r}</p>
                        ))}
                      </div>
                      <div className="rounded-xl bg-white border border-blue-200 p-3 space-y-1.5">
                        <p className="font-bold text-blue-900">
                          {hi ? "आवश्यक कदम" : "Required Actions & Next Steps"}
                        </p>
                        {(activeDoc.requiredActions ?? []).map((a: string, i: number) => (
                          <p key={i} className="text-slate-700">• {a}</p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Collapsible Important Points & Dates */}
                <div className="grid gap-4 sm:grid-cols-2 pt-1">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <button
                      type="button"
                      onClick={() => toggleSection("points")}
                      className="flex w-full items-center justify-between text-xs font-bold text-[#081a33]"
                    >
                      <span className="flex items-center gap-2">
                        <CheckCircle2 size={15} className="text-[#3157d5]" />
                        <span>{hi ? "महत्वपूर्ण बिंदु" : "Important Points"}</span>
                      </span>
                      {collapsedSections.points ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </button>
                    {!collapsedSections.points && (
                      <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                        {activeDoc.importantPoints?.map((pt: string, i: number) => (
                          <li key={i} className="flex items-start justify-between gap-2 rounded-lg bg-white p-2 border border-slate-100">
                            <span className="leading-relaxed">• {pt}</span>
                            <button
                              type="button"
                              onClick={() => copyPoint(i, pt)}
                              aria-label={hi ? "बिंदु कॉपी करें" : "Copy point"}
                              className="shrink-0 rounded p-1 text-slate-400 hover:text-blue-600"
                            >
                              {copiedPointIdx === i ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <button
                      type="button"
                      onClick={() => toggleSection("deadlines")}
                      className="flex w-full items-center justify-between text-xs font-bold text-[#081a33]"
                    >
                      <span className="flex items-center gap-2">
                        <Clock size={15} className="text-amber-600" />
                        <span>{hi ? "महत्वपूर्ण तिथियाँ व दायित्व" : "Deadlines & Obligations"}</span>
                      </span>
                      {collapsedSections.deadlines ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                    </button>
                    {!collapsedSections.deadlines && (
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
                        {activeDoc.deadlinesAndObligations}
                      </p>
                    )}
                  </div>
                </div>

                {/* Key Clauses & Legal Terms Glossary */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => toggleSection("clauses")}
                    className="flex w-full items-center justify-between text-xs font-bold text-[#081a33]"
                  >
                    <span className="flex items-center gap-2">
                      <Scale size={15} className="text-emerald-600" />
                      <span>{hi ? "मुख्य शर्तें और कानूनी शब्दावली" : "Key Clauses & Legal Terms Explained"}</span>
                    </span>
                    {collapsedSections.clauses ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                  </button>
                  {!collapsedSections.clauses && (
                    <div className="space-y-3">
                      <ul className="space-y-1.5 text-xs text-slate-600">
                        {activeDoc.keyClauses?.map((c: string, i: number) => (
                          <li key={i} className="rounded-xl bg-white p-2.5 border border-slate-100 leading-relaxed">
                            {c}
                          </li>
                        ))}
                      </ul>
                      {activeDoc.legalGlossary?.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/70">
                          <p className="text-[11px] font-black text-[#081a33] mb-2">
                            {hi ? "कठिन कानूनी शब्दों का सरल अर्थ:" : "Difficult Legal Terms Explained Simply:"}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2 text-xs">
                            {activeDoc.legalGlossary.map((g: { term: string; explanation: string }, i: number) => (
                              <div key={i} className="rounded-xl border border-blue-100 bg-white p-2.5">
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
                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                      <div className="flex items-center gap-2 font-bold text-[#081a33] mb-2">
                        <BookOpen size={15} className="text-blue-600" />
                        <span>Applicable Acts &amp; Sections</span>
                      </div>
                      <ul className="space-y-1 text-slate-700">
                        {(activeDoc.legalProvisions ?? []).map((lp: string, i: number) => (
                          <li key={i}>§ {lp}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                      <div className="flex items-center gap-2 font-bold text-[#081a33] mb-2">
                        <AlertTriangle size={15} className="text-amber-600" />
                        <span>Material Facts &amp; Arguments</span>
                      </div>
                      <ul className="space-y-1 text-slate-700">
                        {(activeDoc.factsAndArguments ?? []).map((fa: string, i: number) => (
                          <li key={i}>• {fa}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {enableAdvocateAnnotation && (activeDoc._id || activeDoc.analysisId) && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-2 text-xs">
                    <p className="font-bold text-amber-900">
                      {hi ? "अधिवक्ता रणनीति टिप्पणी (निजी)" : "Advocate Annotation / Strategy Note"}
                    </p>
                    <div className="flex gap-2">
                      <input
                        className="input text-xs flex-1 bg-white"
                        placeholder={
                          hi
                            ? "इस दस्तावेज़ के लिए निजी चैंबर नोट जोड़ें..."
                            : "Add private chamber annotation for this document..."
                        }
                        value={annotationText || activeDoc.advocateAnnotation || ""}
                        onChange={(e) => {
                          setAnnotationSaved(false);
                          setAnnotationText(e.target.value);
                        }}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const targetId = activeDoc._id || activeDoc.analysisId;
                          await saveAnnotation({
                            analysisId: targetId,
                            annotation: annotationText || activeDoc.advocateAnnotation || "",
                          });
                          setResult({ ...activeDoc, advocateAnnotation: annotationText });
                          setAnnotationSaved(true);
                        }}
                        className="btn-outline text-xs px-3 bg-white"
                      >
                        {annotationSaved ? (hi ? "सहेजा गया" : "Saved") : hi ? "नोट सहेजें" : "Save Note"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2">
                  <Info size={14} className="shrink-0 mt-0.5 text-amber-700" />
                  <span>
                    {hi
                      ? "पारदर्शिता सूचना: ऊपर 'सत्यापित तथ्य' सीधे मूल दस्तावेज़ से लिए गए हैं और 'AI व्याख्या' केवल समझने में सहायता है — यह औपचारिक कानूनी सलाह नहीं है।"
                      : "Transparency Note: Extracted Facts above come strictly from your document text. AI explanations are informational aids and not a substitute for advice from a qualified advocate."}
                  </span>
                </div>
              </section>

              {/* Document Follow-Up Q&A */}
              {(activeDoc._id || activeDoc.analysisId) && (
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
                      <span>{qaBusy ? (hi ? "खोज रहा है..." : "Asking...") : hi ? "पूछें" : "Ask"}</span>
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Saved Document History */}
          {showHistory && myAnalyses.length > 0 && (
            <div className="kanoon-card space-y-3">
              <h3 className="text-sm font-black text-[#081a33]">
                {hi
                  ? `आपके सहेजे गए दस्तावेज़ सारांश (${myAnalyses.length})`
                  : `Saved Document Summaries (${myAnalyses.length})`}
              </h3>
              <div className="divide-y divide-slate-100">
                {myAnalyses.slice(0, 8).map((item: any) => {
                  const itemCat = item.documentCategory
                    ? getDocumentCategoryMeta(item.documentCategory)
                    : null;
                  return (
                    <div key={item._id} className="flex items-center justify-between gap-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResult({ ...item, analysisId: item._id });
                          setShowOriginalPanel(false);
                          setOriginalExcerpts([]);
                          setQaList([]);
                          setAnnotationText(item.advocateAnnotation || "");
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
                            {itemCat ? `${hi ? itemCat.labelHi : itemCat.labelEn} · ` : ""}
                            {new Date(item.createdAt).toLocaleDateString("en-IN")} · {item.role}
                            {item.pageCount ? ` · ${item.pageCount} pages` : ""}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => exportUnifiedDocx(item, lang)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-blue-700"
                          title="Download Word (.docx)"
                        >
                          DOCX
                        </button>
                        <button
                          type="button"
                          onClick={() => exportUnifiedPdf(item, lang)}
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
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
