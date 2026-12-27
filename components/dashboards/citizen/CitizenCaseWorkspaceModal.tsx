"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import {
  X,
  Sparkles,
  Clock,
  Calendar,
  FolderOpen,
  MessageSquare,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  Search,
  Bell,
  FileText,
  Scale,
  History,
  Trash2,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { prepareDocumentForBackend } from "@/lib/uploadForSummary";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";
import { useLanguage } from "@/components/LanguageProvider";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";

type ModalTab = "intelligence" | "timeline" | "hearings" | "deadlines_notes" | "documents" | "assistant";

export default function CitizenCaseWorkspaceModal({
  caseId,
  onClose,
}: {
  caseId: string;
  onClose: () => void;
}) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const workspace = useQuery(api.citizenCases.getCaseWorkspace, {
    caseId: caseId as any,
  });
  const explainCase = useAction(api.citizenCases.explainCaseWithAi);
  const askAssistant = useAction(api.citizenCases.askCaseAssistant);
  const updateStatus = useMutation(api.citizenCases.updateCaseStatus);
  const updateDetails = useMutation(api.citizenCases.updateCaseDetails);
  const addHearing = useMutation(api.citizenCases.addCaseHearing);
  const updateHearing = useMutation(api.citizenCases.updateHearingEntry);
  const addDeadline = useMutation(api.citizenCases.addCaseDeadline);
  const toggleDeadline = useMutation(api.citizenCases.toggleCaseDeadline);
  const addCaseNote = useMutation(api.citizenCases.addCaseNote);
  const closeAndArchiveCase = useMutation(api.citizenCases.closeAndArchiveCase);
  const genVaultUrl = useMutation(api.citizenCases.generateVaultUploadUrl);
  const addVaultDoc = useMutation(api.citizenCases.addVaultDoc);
  const deleteVaultDoc = useMutation(api.citizenCases.deleteVaultDoc);

  const [tab, setTab] = useState<ModalTab>("intelligence");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  // Court / Counsel edit state
  const [editingMeta, setEditingMeta] = useState(false);
  const [courtName, setCourtName] = useState("");
  const [caseNumber, setCaseNumber] = useState("");
  const [lawyerName, setLawyerName] = useState("");

  // Hearing form
  const [hearingDate, setHearingDate] = useState("");
  const [hearingCourt, setHearingCourt] = useState("");
  const [hearingPurpose, setHearingPurpose] = useState("");
  const [hearingStage, setHearingStage] = useState("");

  // Document vault upload
  const [docFolder, setDocFolder] = useState<
    "notices" | "agreements" | "judgments" | "pleadings" | "identity" | "other"
  >("notices");
  const [docTitle, setDocTitle] = useState("");
  const [docSearch, setDocSearch] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);

  // Case assistant chat
  const [question, setQuestion] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    { role: "user" | "assistant"; text: string }[]
  >([]);

  // Deadlines, Notes & Archival state
  const [deadlineTitle, setDeadlineTitle] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [noteVisibility, setNoteVisibility] = useState<"private" | "shared_counsel">("private");
  const [closureOpen, setClosureOpen] = useState(false);
  const [closureSummary, setClosureSummary] = useState("");
  const [closureBusy, setClosureBusy] = useState(false);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  if (workspace === undefined) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label={hi ? "मेरा केस कार्यक्षेत्र लोड हो रहा है" : "Loading My Case Workspace"}
      >
        <div className="card max-w-lg w-full p-8 text-center">
          <Loader2 className="mx-auto animate-spin text-blue-600" size={24} aria-hidden="true" />
          <p className="mt-2 text-xs text-slate-600">
            {hi ? "मेरा केस कार्यक्षेत्र लोड हो रहा है…" : "Loading My Case Workspace…"}
          </p>
        </div>
      </div>
    );
  }

  const { caseItem, events, hearings, vaultDocs, notes = [], linkedAnalyses = [] } = workspace;
  const intel = caseItem.aiIntelligence;
  const deadlines = caseItem.importantDeadlines ?? [];
  const progressPercent = caseItem.progressPercent ?? (caseItem.status === "closed" ? 100 : 25);

  const filteredDocs = vaultDocs.filter((d: any) => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return true;
    return [
      d.title,
      d.fileName,
      d.folder,
      d.extractedPreview || "",
      (d.importantDates || []).join(" "),
      (d.legalProvisions || []).join(" "),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  async function handleRefreshIntel() {
    setAiBusy(true);
    setAiError("");
    try {
      await explainCase({ caseId: caseItem._id });
    } catch (e: any) {
      setAiError(toUserFriendlyError(e, "Could not generate case explanation right now."));
    } finally {
      setAiBusy(false);
    }
  }

  async function handleUploadCaseDoc(file: File, parentDocId?: string, overrideTitle?: string) {
    setUploadingDoc(true);
    try {
      const prepared = await prepareDocumentForBackend(file, {
        generateUploadUrl: genVaultUrl,
      });
      await addVaultDoc({
        caseId: caseItem._id,
        folder: docFolder,
        title: (overrideTitle || docTitle || file.name.replace(/\.[^.]+$/, "")).trim(),
        fileName: file.name,
        storageId: prepared.storageId as any,
        extractedTextStorageId: prepared.extractedTextStorageId as any,
        extractedPreview: prepared.inlineText,
        parentDocId: parentDocId as any,
      });
      setDocTitle("");
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleAskCaseAi(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setChatMessages((prev) => [...prev, { role: "user", text: q }]);
    setQuestion("");
    setChatBusy(true);
    try {
      const res = await askAssistant({ caseId: caseItem._id, question: q });
      setChatMessages((prev) => [...prev, { role: "assistant", text: res.answer }]);
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", text: toUserFriendlyError(err, "Could not analyze your question right now.") },
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  function exportCaseReport(format: "docx" | "pdf") {
    const sections = [
      {
        heading: "Case Overview & Court Details",
        body:
          `Title: ${caseItem.title}\nCategory: ${caseItem.category}\nStatus: ${caseItem.status.toUpperCase()}\n` +
          `Court: ${caseItem.courtName || "Not specified"} | Case No.: ${caseItem.caseNumber || "Not specified"}\n` +
          `Assigned Advocate: ${caseItem.assignedLawyerName || "Not assigned yet"}\n` +
          `Next Hearing: ${caseItem.nextHearingDate || "Not scheduled"}\n\nFacts: ${caseItem.description}`,
      },
      ...(intel
        ? [
            {
              heading: "My Case Intelligence (Informational Summary)",
              body: `What is this case about: ${intel.about}\n\nWhat has happened so far: ${intel.happenedSoFar}\n\nNext Scheduled Hearing: ${intel.nextHearing}`,
            },
            { heading: "Important Dates", items: intel.importantDates },
            { heading: "Legal Sections / Provisions Mentioned", items: intel.legalProvisions },
            { heading: "Questions to Ask Your Advocate", items: intel.questionsForAdvocate },
          ]
        : []),
      {
        heading: "Chronological Case Timeline",
        items: events.map(
          (e: any) => `${new Date(e.createdAt).toLocaleDateString("en-IN")} — ${e.title}: ${e.detail}`,
        ),
      },
      {
        heading: "Hearing Schedule & Records",
        items: hearings.map(
          (h: any) => `${h.hearingDate} · ${h.courtName} · ${h.purpose} [${h.status.toUpperCase()}]`,
        ),
      },
      {
        heading: "Important Deadlines",
        items: deadlines.map(
          (dl: any) => `${dl.dueDate} — ${dl.title} [${dl.completed ? "Completed" : "Pending"}]`,
        ),
      },
      {
        heading: "Authorized Case Notes",
        items: notes.map(
          (n: any) => `[${n.visibility === "shared_counsel" ? "Shared with Counsel" : "Private"}] ${n.authorName}: ${n.body}`,
        ),
      },
      {
        heading: "Uploaded Case Documents",
        items: vaultDocs.map(
          (d: any) => `${d.title} (${d.folder.toUpperCase()}, v${d.versionNumber}) — ${d.fileName}`,
        ),
      },
    ];

    const payload = {
      title: `Case Report: ${caseItem.title}`,
      subtitle: `KanoonKOSH Citizen Case History · Generated ${new Date().toLocaleDateString("en-IN")}`,
      badge: caseItem.status.replace("_", " ").toUpperCase(),
      sections,
    };
    if (format === "docx") exportSummaryDocx(payload);
    else exportFormattedPdf(payload);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-5 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="citizen-case-modal-title"
    >
      <div className="relative my-auto w-full max-w-5xl rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Light Modal Header */}
        <div className="border-b border-slate-200 bg-[#faf9f6] px-5 py-4 text-[#0f2342] flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full bg-[#eff6ff] px-2.5 py-0.5 font-semibold text-[#1d4ed8] border border-blue-200">
                {caseItem.category}
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold uppercase text-[#475569] border border-slate-200">
                {caseItem.status.replace("_", " ")}
              </span>
              {caseItem.nextHearingDate && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-[#0f766e] border border-emerald-200">
                  {hi ? "अगली सुनवाई:" : "Next Hearing:"} {caseItem.nextHearingDate}
                </span>
              )}
              {caseItem.archived && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-[#475569]">
                  {hi ? "संग्रहीत" : "ARCHIVED"}
                </span>
              )}
            </div>
            <h2 id="citizen-case-modal-title" className="mt-1.5 text-lg sm:text-xl font-bold text-[#0f2342]">
              {caseItem.title}
            </h2>
            <p className="text-xs text-[#475569]">
              {caseItem.courtName ? `${caseItem.courtName}` : hi ? "न्यायालय दर्ज नहीं" : "Court not set"}
              {caseItem.caseNumber ? ` · ${hi ? "केस संख्या" : "Case No."} ${caseItem.caseNumber}` : ""}
              {caseItem.assignedLawyerName ? ` · ${hi ? "अधिवक्ता:" : "Advocate:"} ${caseItem.assignedLawyerName}` : ""}
            </p>
            <div className="mt-2.5 flex items-center gap-2 max-w-sm">
              <div className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1d4ed8] transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-[#0f2342]">
                {progressPercent}% {hi ? "प्रगति" : "Progress"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!caseItem.archived && (
              <button
                type="button"
                onClick={() => setClosureOpen((v) => !v)}
                className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-[#b45309] hover:bg-amber-100 inline-flex items-center gap-1"
              >
                <CheckCircle2 size={12} aria-hidden="true" />{" "}
                {hi ? "बंद करें व संग्रहीत करें" : "Close & Archive"}
              </button>
            )}
            <button
              type="button"
              onClick={() => exportCaseReport("docx")}
              className="btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1"
            >
              <Download size={12} aria-hidden="true" /> {hi ? "रिपोर्ट (.docx)" : "Report (.docx)"}
            </button>
            <button
              type="button"
              onClick={() => exportCaseReport("pdf")}
              className="btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1"
            >
              <Download size={12} aria-hidden="true" /> {hi ? "रिपोर्ट (.pdf)" : "Report (.pdf)"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={hi ? "केस विंडो बंद करें" : "Close case workspace"}
              title={hi ? "बंद करें" : "Close"}
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-[#475569] hover:bg-slate-100 hover:text-[#0f2342]"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Workspace Tab Bar */}
        <div
          className="border-b border-slate-200 bg-slate-50 px-5 py-2 flex flex-wrap gap-1.5"
          role="tablist"
          aria-label={hi ? "केस कार्यक्षेत्र टैब" : "Case workspace tabs"}
        >
          {(
            [
              { id: "intelligence", label: hi ? "मेरा केस विश्लेषण" : "My Case Intelligence", icon: Sparkles },
              { id: "timeline", label: `${hi ? "समय-रेखा" : "Timeline"} (${events.length})`, icon: Clock },
              { id: "hearings", label: `${hi ? "सुनवाई" : "Hearings"} (${hearings.length})`, icon: Calendar },
              { id: "deadlines_notes", label: `${hi ? "नियत तिथियां व नोट्स" : "Deadlines & Notes"} (${deadlines.length + notes.length})`, icon: FileText },
              { id: "documents", label: `${hi ? "केस वॉल्ट" : "Case Vault"} (${vaultDocs.length + linkedAnalyses.length})`, icon: FolderOpen },
              { id: "assistant", label: hi ? "AI केस सहायक" : "AI Case Assistant", icon: MessageSquare },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#081a33] text-white shadow-xs"
                    : "text-slate-600 hover:bg-white hover:text-[#081a33]"
                }`}
              >
                <Icon size={13} className={active ? "text-amber-300" : "text-slate-400"} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#f8fafc]">
          {closureOpen && !caseItem.archived && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setClosureBusy(true);
                try {
                  await closeAndArchiveCase({ caseId: caseItem._id, closureSummary });
                  setClosureOpen(false);
                  setClosureSummary("");
                } finally {
                  setClosureBusy(false);
                }
              }}
              className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2.5 text-xs"
            >
              <p className="font-black text-[#081a33]">
                {hi ? "मामला बंद करें व संग्रहीत करें" : "Close & Archive Matter"}
              </p>
              <textarea
                required
                rows={2}
                className="input text-xs bg-white"
                placeholder={
                  hi
                    ? "अंतिम परिणाम, समझौते की शर्तें या न्यायालय आदेश का संक्षिप्त विवरण लिखें..."
                    : "Summarize final outcome, settlement terms, or court order before archiving..."
                }
                aria-label={hi ? "समापन सारांश" : "Closure summary"}
                value={closureSummary}
                onChange={(e) => setClosureSummary(e.target.value)}
              />
              <div className="flex gap-2">
                <button type="submit" disabled={closureBusy} className="btn-primary py-1.5 px-3 text-xs">
                  {closureBusy
                    ? hi
                      ? "संग्रहीत हो रहा है..."
                      : "Archiving..."
                    : hi
                      ? "बंद करने व संग्रह की पुष्टि करें"
                      : "Confirm Close & Archive"}
                </button>
                <button type="button" onClick={() => setClosureOpen(false)} className="btn-ghost py-1.5 px-3 text-xs">
                  {hi ? "रद्द करें" : "Cancel"}
                </button>
              </div>
            </form>
          )}

          {caseItem.archived && caseItem.closureSummary && (
            <div className="rounded-2xl border border-slate-300 bg-slate-100 p-3.5 text-xs text-slate-700">
              <strong className="text-[#081a33]">
                {hi ? "संग्रहीत समापन परिणाम:" : "Archived Closure Outcome:"}
              </strong>{" "}
              {caseItem.closureSummary}
            </div>
          )}
          {/* TAB 1: MY CASE INTELLIGENCE */}
          {tab === "intelligence" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2 text-xs text-amber-950">
                  <AlertCircle size={16} className="text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    <strong>{hi ? "सूचनात्मक AI केस विश्लेषण:" : "Informational AI Case Explanation:"}</strong>{" "}
                    {hi
                      ? "आपके केस रिकॉर्ड, समय-रेखा और अपलोड दस्तावेज़ों से तैयार सरल-भाषा जानकारी। यह केवल सूचनात्मक है और किसी अधिवक्ता की औपचारिक सलाह का विकल्प नहीं है।"
                      : "Plain-language insights generated from your case record, timelines, and uploaded documents. This is informational only and not a substitute for formal advice from an advocate."}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void handleRefreshIntel()}
                  className="btn-primary text-xs px-4 py-2 shrink-0 inline-flex items-center gap-1.5"
                >
                  {aiBusy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
                  <span>
                    {intel
                      ? hi
                        ? "केस विश्लेषण ताज़ा करें"
                        : "Refresh Case Intelligence"
                      : hi
                        ? "मेरा केस विश्लेषण तैयार करें"
                        : "Generate My Case Intelligence"}
                  </span>
                </button>
              </div>

              {aiError && (
                <FriendlyErrorBanner
                  error={aiError}
                  lang={lang}
                  onDismiss={() => setAiError("")}
                />
              )}

              {!intel ? (
                <div className="kanoon-card text-center py-10 space-y-3">
                  <Scale size={32} className="mx-auto text-blue-600" aria-hidden="true" />
                  <h3 className="text-base font-black text-[#081a33]">
                    {hi ? "अपने मामले को सरल भाषा में समझें" : "Understand Your Case in Plain Language"}
                  </h3>
                  <p className="text-xs text-slate-600 max-w-lg mx-auto">
                    {hi
                      ? "मामला किस बारे में है, अब तक क्या हुआ है, महत्वपूर्ण तिथियां, कानूनी धाराएं और अपने वकील से पूछे जाने वाले प्रश्न देखने के लिए ऊपर दिए गए बटन पर क्लिक करें।"
                      : 'Click "Generate My Case Intelligence" above to get a clear breakdown of what your case is about, what has happened so far, important dates, statutory sections, and key questions to ask your advocate.'}
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="kanoon-card space-y-1.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      {hi ? "1. यह मामला किस बारे में है?" : "1. What is this case about?"}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-700">{intel.about}</p>
                  </div>

                  <div className="kanoon-card space-y-1.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      {hi ? "2. अब तक क्या कार्यवाही हुई है?" : "2. What has happened so far?"}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-700">{intel.happenedSoFar}</p>
                  </div>

                  <div className="kanoon-card space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      {hi ? "3. कौन-कौन से दस्तावेज़ उपलब्ध हैं?" : "3. Which documents are available?"}
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {intel.availableDocs.map((doc: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <FileText size={12} className="text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="kanoon-card space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      {hi
                        ? "4. महत्वपूर्ण तिथियां व 5. अगली सुनवाई"
                        : "4. Important dates & 5. Next scheduled hearing"}
                    </p>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-bold text-amber-900">
                      {intel.nextHearing}
                    </div>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {intel.importantDates.map((d: string, idx: number) => (
                        <li key={idx}>• {d}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="kanoon-card space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      {hi
                        ? "6. उल्लिखित कानूनी धाराएं और अधिनियम"
                        : "6. Legal sections or provisions mentioned"}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {intel.legalProvisions.map((p: string, idx: number) => (
                        <span key={idx} className="badge text-[11px]">
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="kanoon-card space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                      {hi
                        ? "7. अपने अधिवक्ता से पूछे जाने वाले मुख्य प्रश्न"
                        : "7. Questions you should ask your advocate"}
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {intel.questionsForAdvocate.map((q: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 size={13} className="text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{q}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CASE TIMELINE & ACTIVITY */}
          {tab === "timeline" && (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <div className="kanoon-card space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-[#081a33]">
                      {hi ? "केस चरण व न्यायालय विवरण" : "Case Stage & Court Details"}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setCourtName(caseItem.courtName || "");
                        setCaseNumber(caseItem.caseNumber || "");
                        setLawyerName(caseItem.assignedLawyerName || "");
                        setEditingMeta(!editingMeta);
                      }}
                      className="text-xs font-bold text-blue-600 hover:underline"
                    >
                      {editingMeta
                        ? hi
                          ? "रद्द करें"
                          : "Cancel"
                        : hi
                          ? "विवरण बदलें"
                          : "Edit Details"}
                    </button>
                  </div>

                  <div>
                    <label className="label">{hi ? "केस की स्थिति अपडेट करें" : "Update Case Status"}</label>
                    <select
                      aria-label={hi ? "केस की स्थिति" : "Case Status"}
                      className="input text-xs"
                      value={caseItem.status}
                      onChange={(e) =>
                        void updateStatus({
                          caseId: caseItem._id,
                          status: e.target.value as any,
                        })
                      }
                    >
                      <option value="open">{hi ? "सक्रिय (Open)" : "Open"}</option>
                      <option value="in_review">{hi ? "समीक्षाधीन" : "In Review"}</option>
                      <option value="counsel_assigned">{hi ? "अधिवक्ता नियुक्त" : "Counsel Assigned"}</option>
                      <option value="closed">{hi ? "बंद / पूर्ण" : "Closed / Completed"}</option>
                    </select>
                  </div>

                  {editingMeta ? (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <input
                        className="input text-xs"
                        placeholder={hi ? "न्यायालय का नाम (जैसे साकेत जिला न्यायालय)" : "Court / Forum Name (e.g. Saket District Court)"}
                        value={courtName}
                        onChange={(e) => setCourtName(e.target.value)}
                      />
                      <input
                        className="input text-xs"
                        placeholder={hi ? "केस / CNR संख्या" : "Case / CNR Number"}
                        value={caseNumber}
                        onChange={(e) => setCaseNumber(e.target.value)}
                      />
                      <input
                        className="input text-xs"
                        placeholder={hi ? "नियुक्त अधिवक्ता का नाम" : "Assigned Advocate Name"}
                        value={lawyerName}
                        onChange={(e) => setLawyerName(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await updateDetails({
                            caseId: caseItem._id,
                            courtName,
                            caseNumber,
                            assignedLawyerName: lawyerName,
                          });
                          setEditingMeta(false);
                        }}
                        className="btn-primary text-xs w-full"
                      >
                        {hi ? "न्यायालय व वकील विवरण सहेजें" : "Save Court & Counsel Info"}
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs space-y-1 text-slate-600 pt-1">
                      <p><strong>{hi ? "न्यायालय:" : "Court:"}</strong> {caseItem.courtName || (hi ? "दर्ज नहीं" : "Not set")}</p>
                      <p><strong>{hi ? "केस संख्या:" : "Case No:"}</strong> {caseItem.caseNumber || (hi ? "दर्ज नहीं" : "Not set")}</p>
                      <p><strong>{hi ? "अधिवक्ता:" : "Advocate:"}</strong> {caseItem.assignedLawyerName || (hi ? "नियुक्त नहीं" : "Unassigned")}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 kanoon-card space-y-3">
                <h3 className="text-sm font-black text-[#081a33]">
                  {hi ? "कालानुक्रमिक केस समय-रेखा" : "Chronological Case Timeline"}
                </h3>
                {events.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {hi ? "अभी तक कोई समय-रेखा घटना दर्ज नहीं हुई है।" : "No timeline events recorded yet."}
                  </p>
                ) : (
                  <div className="space-y-3 border-l-2 border-blue-200 pl-4 ml-1">
                    {events.map((ev: any) => (
                      <div key={ev._id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-blue-50" />
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                          <span className="font-bold uppercase text-blue-700">{ev.actorRole}</span>
                          <span>·</span>
                          <span>{new Date(ev.createdAt).toLocaleString("en-IN")}</span>
                        </div>
                        <p className="text-xs font-bold text-[#081a33] mt-0.5">{ev.title}</p>
                        <p className="text-xs text-slate-600">{ev.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: HEARING CALENDAR & REMINDERS */}
          {tab === "hearings" && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!hearingDate || !hearingCourt.trim() || !hearingPurpose.trim()) return;
                  await addHearing({
                    caseId: caseItem._id,
                    hearingDate,
                    courtName: hearingCourt,
                    stage: hearingStage || undefined,
                    purpose: hearingPurpose,
                    reminderEnabled: true,
                  });
                  setHearingDate("");
                  setHearingCourt("");
                  setHearingStage("");
                  setHearingPurpose("");
                }}
                className="kanoon-card space-y-3"
              >
                <h3 className="text-sm font-black text-[#081a33]">
                  {hi ? "सुनवाई / कोर्ट तिथि जोड़ें" : "Add Hearing / Court Date"}
                </h3>
                <div className="grid gap-3 sm:grid-cols-4">
                  <input
                    type="date"
                    required
                    aria-label={hi ? "सुनवाई तिथि" : "Hearing Date"}
                    className="input text-xs"
                    value={hearingDate}
                    onChange={(e) => setHearingDate(e.target.value)}
                  />
                  <input
                    required
                    className="input text-xs"
                    placeholder={hi ? "न्यायालय / मंच" : "Court / Forum"}
                    value={hearingCourt}
                    onChange={(e) => setHearingCourt(e.target.value)}
                  />
                  <input
                    className="input text-xs"
                    placeholder={hi ? "चरण (जैसे बहस)" : "Stage (e.g. Arguments)"}
                    value={hearingStage}
                    onChange={(e) => setHearingStage(e.target.value)}
                  />
                  <input
                    required
                    className="input text-xs"
                    placeholder={hi ? "उद्देश्य (जैसे साक्ष्य दाखिल करना)" : "Purpose (e.g. Evidence Filing)"}
                    value={hearingPurpose}
                    onChange={(e) => setHearingPurpose(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn-primary text-xs">
                  {hi ? "सुनवाई निर्धारित करें व रिमाइंडर चालू करें" : "Schedule Hearing & Enable Reminder"}
                </button>
              </form>

              <div className="space-y-2.5">
                {hearings.length === 0 ? (
                  <div className="kanoon-card text-center py-8 text-xs text-slate-500">
                    {hi ? "इस केस के लिए अभी कोई सुनवाई दर्ज नहीं है।" : "No hearings logged for this case yet."}
                  </div>
                ) : (
                  hearings.map((h: any) => (
                    <div
                      key={h._id}
                      className="kanoon-card flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="badge text-[10px] font-bold">{h.hearingDate}</span>
                          <span className="badge-gold text-[10px] uppercase">{h.status}</span>
                          {h.stage && <span className="text-[11px] text-slate-500">{h.stage}</span>}
                        </div>
                        <p className="mt-1 text-xs font-black text-[#081a33]">{h.courtName}</p>
                        <p className="text-xs text-slate-600">{h.purpose}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void updateHearing({
                              hearingId: h._id,
                              reminderEnabled: !h.reminderEnabled,
                            })
                          }
                          className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 ${
                            h.reminderEnabled
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-white text-slate-500"
                          }`}
                        >
                          <Bell size={11} aria-hidden="true" />{" "}
                          {h.reminderEnabled ? (hi ? "रिमाइंडर चालू" : "Reminder On") : hi ? "रिमाइंडर बंद" : "Reminder Off"}
                        </button>
                        <select
                          aria-label={hi ? "सुनवाई की स्थिति" : "Hearing status"}
                          className="input py-1 text-xs w-auto"
                          value={h.status}
                          onChange={(e) =>
                            void updateHearing({
                              hearingId: h._id,
                              status: e.target.value as any,
                            })
                          }
                        >
                          <option value="upcoming">{hi ? "आगामी" : "Upcoming"}</option>
                          <option value="completed">{hi ? "पूर्ण" : "Completed"}</option>
                          <option value="adjourned">{hi ? "स्थगित" : "Adjourned"}</option>
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: CASE-WISE DOCUMENT VAULT & VERSIONS */}
          {tab === "documents" && (
            <div className="space-y-4">
              <div className="kanoon-card space-y-3">
                <h3 className="text-sm font-black text-[#081a33]">
                  {hi
                    ? "केस फ़ोल्डर में दस्तावेज़ अपलोड करें (तिथियां व धाराएं स्वतः निकालता है)"
                    : "Upload Document to Case Folder (Auto-Extracts Dates & Provisions)"}
                </h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    aria-label={hi ? "फ़ोल्डर चुनें" : "Select Folder"}
                    className="input text-xs"
                    value={docFolder}
                    onChange={(e) => setDocFolder(e.target.value as any)}
                  >
                    <option value="notices">{hi ? "नोटिस" : "Notices"}</option>
                    <option value="agreements">{hi ? "अनुबंध / समझौते" : "Agreements / Contracts"}</option>
                    <option value="judgments">{hi ? "निर्णय / आदेश" : "Judgments / Orders"}</option>
                    <option value="pleadings">{hi ? "याचिकाएं / वाद-पत्र" : "Pleadings / Petitions"}</option>
                    <option value="identity">{hi ? "पहचान व रसीदें" : "Identity & Receipts"}</option>
                    <option value="other">{hi ? "अन्य" : "Other"}</option>
                  </select>
                  <input
                    className="input text-xs sm:col-span-2"
                    placeholder={
                      hi
                        ? "दस्तावेज़ शीर्षक (एक ही नाम से नया संस्करण v2, v3 सुरक्षित होगा)"
                        : "Document Title (using same title auto-saves a new version v2, v3...)"
                    }
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                  />
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#081a33] px-4 py-2 text-xs font-bold text-white hover:bg-[#0f294d] focus-within:ring-2 focus-within:ring-blue-500">
                  {uploadingDoc ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Upload size={14} aria-hidden="true" />}
                  <span>
                    {uploadingDoc
                      ? hi
                        ? "प्रोसेसिंग और तिथियां निकाली जा रही हैं…"
                        : "Processing & Extracting Dates…"
                      : hi
                        ? "PDF / DOCX / छवि चुनें"
                        : "Select PDF / DOCX / Image"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,image/*"
                    className="sr-only"
                    disabled={uploadingDoc}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadCaseDoc(f);
                    }}
                  />
                </label>
              </div>

              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  className="input !pl-9 text-xs"
                  placeholder={hi ? "केस दस्तावेज़ों, तिथियों या कानूनी धाराओं में खोजें…" : "Search inside case documents, dates, or legal sections…"}
                  aria-label={hi ? "केस दस्तावेज़ खोजें" : "Search case documents"}
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                />
              </div>

              <div className="space-y-2.5">
                {filteredDocs.length === 0 ? (
                  <div className="kanoon-card text-center py-8 text-xs text-slate-500">
                    {hi ? "अभी कोई मेल खाने वाला केस दस्तावेज़ नहीं है।" : "No matching case documents yet."}
                  </div>
                ) : (
                  filteredDocs.map((d: any) => (
                    <div key={d._id} className="kanoon-card space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="badge text-[10px] uppercase">{d.folder}</span>
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800 inline-flex items-center gap-1">
                              <History size={10} aria-hidden="true" /> v{d.versionNumber}
                            </span>
                            <span className="text-[11px] text-slate-400">{d.fileName}</span>
                          </div>
                          <h4 className="mt-1 text-sm font-black text-[#081a33]">{d.title}</h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(previewDoc?._id === d._id ? null : d)}
                            className="btn-outline py-1 px-2.5 text-[11px]"
                          >
                            {previewDoc?._id === d._id
                              ? hi
                                ? "छुपाएं"
                                : "Hide Info"
                              : hi
                                ? "पूर्वावलोकन"
                                : "Preview"}
                          </button>
                          {d.fileUrl && (
                            <a
                              href={d.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-outline py-1 px-2.5 text-[11px] inline-flex items-center gap-1"
                            >
                              <Download size={11} aria-hidden="true" /> {hi ? "डाउनलोड" : "Download"}
                            </a>
                          )}
                          <label className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 focus-within:ring-2 focus-within:ring-blue-500">
                            {hi ? "+ नया संस्करण" : "+ New Version"}
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.txt,image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleUploadCaseDoc(f, d._id, d.title);
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            aria-label={hi ? `${d.title} हटाएं` : `Delete ${d.title}`}
                            title={hi ? "दस्तावेज़ हटाएं" : "Delete document"}
                            onClick={() => void deleteVaultDoc({ docId: d._id })}
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      {(d.importantDates.length > 0 || d.legalProvisions.length > 0) && (
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          {d.importantDates.slice(0, 4).map((dt: string, i: number) => (
                            <span key={i} className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 font-semibold text-amber-800">
                              {hi ? "तिथि:" : "Date:"} {dt}
                            </span>
                          ))}
                          {d.legalProvisions.slice(0, 4).map((pr: string, i: number) => (
                            <span key={i} className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                              {pr}
                            </span>
                          ))}
                        </div>
                      )}

                      {previewDoc?._id === d._id && d.extractedPreview && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 whitespace-pre-wrap max-h-48 overflow-y-auto">
                          {d.extractedPreview}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: DEADLINES & AUTHORIZED CASE NOTES */}
          {tab === "deadlines_notes" && (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="kanoon-card space-y-4">
                <h3 className="text-sm font-black text-[#081a33]">
                  {hi ? "महत्वपूर्ण कानूनी समय-सीमाएं" : "Important Legal Deadlines"}
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!deadlineTitle.trim() || !deadlineDate) return;
                    await addDeadline({
                      caseId: caseItem._id,
                      title: deadlineTitle,
                      dueDate: deadlineDate,
                    });
                    setDeadlineTitle("");
                    setDeadlineDate("");
                  }}
                  className="grid gap-2 sm:grid-cols-3"
                >
                  <input
                    required
                    className="input text-xs sm:col-span-2"
                    placeholder={hi ? "समय-सीमा (जैसे नोटिस का जवाब / साक्ष्य)" : "Deadline (e.g. Reply Notice / Evidence Filing)"}
                    value={deadlineTitle}
                    onChange={(e) => setDeadlineTitle(e.target.value)}
                  />
                  <input
                    required
                    type="date"
                    aria-label={hi ? "नियत तिथि" : "Due date"}
                    className="input text-xs"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                  />
                  <button type="submit" className="btn-primary py-2 text-xs sm:col-span-3">
                    {hi ? "समय-सीमा जोड़ें" : "Add Deadline"}
                  </button>
                </form>

                <div className="space-y-2">
                  {deadlines.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {hi ? "अभी तक कोई समय-सीमा नहीं जोड़ी गई है।" : "No case deadlines added yet."}
                    </p>
                  ) : (
                    deadlines.map((dl: any) => (
                      <label
                        key={dl.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={dl.completed}
                            onChange={() =>
                              void toggleDeadline({ caseId: caseItem._id, deadlineId: dl.id })
                            }
                          />
                          <span className={dl.completed ? "line-through text-slate-400" : "font-bold text-[#081a33]"}>
                            {dl.title}
                          </span>
                        </span>
                        <span className="text-[11px] font-semibold text-amber-700">{dl.dueDate}</span>
                      </label>
                    ))
                  )}
                </div>
              </div>

              <div className="kanoon-card space-y-4">
                <h3 className="text-sm font-black text-[#081a33]">
                  {hi ? "केस नोट्स (निजी व वकील के साथ साझा)" : "Case Notes (Private & Shared with Counsel)"}
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!noteBody.trim()) return;
                    await addCaseNote({
                      caseId: caseItem._id,
                      visibility: noteVisibility,
                      body: noteBody,
                    });
                    setNoteBody("");
                  }}
                  className="space-y-2"
                >
                  <select
                    aria-label={hi ? "नोट दृश्यता" : "Note visibility"}
                    className="input text-xs"
                    value={noteVisibility}
                    onChange={(e) => setNoteVisibility(e.target.value as any)}
                  >
                    <option value="private">{hi ? "निजी नागरिक नोट (केवल मुझे दिखेगा)" : "Private Citizen Note (Only Me)"}</option>
                    <option value="shared_counsel">{hi ? "साझा नोट (नियुक्त वकील को भी दिखेगा)" : "Shared Note (Visible to Assigned Advocate)"}</option>
                  </select>
                  <textarea
                    required
                    rows={2}
                    className="input text-xs"
                    placeholder={
                      hi
                        ? "केस अवलोकन, बैठक नोट या वकील के निर्देश लिखें..."
                        : "Record case observation, meeting note, or advocate instructions..."
                    }
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                  />
                  <button type="submit" className="btn-primary py-2 text-xs w-full">
                    {hi ? "केस नोट सहेजें" : "Save Case Note"}
                  </button>
                </form>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {notes.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {hi ? "अभी तक कोई केस नोट नहीं जोड़ा गया है।" : "No case notes added yet."}
                    </p>
                  ) : (
                    notes.map((n: any) => (
                      <div key={n._id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#081a33]">{n.authorName}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              n.visibility === "shared_counsel"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {n.visibility === "shared_counsel"
                              ? hi
                                ? "वकील से साझा"
                                : "Shared Counsel"
                              : hi
                                ? "निजी"
                                : "Private"}
                          </span>
                        </div>
                        <p className="text-slate-700">{n.body}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: AI CASE ASSISTANT (GROUNDED IN CASE DOCUMENTS) */}
          {tab === "assistant" && (
            <div className="kanoon-card space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-950">
                <strong>{hi ? "केस-आधारित AI सहायक:" : "Case-Aware AI Assistant:"}</strong>{" "}
                {hi
                  ? `उत्तर आपके अपलोड किए गए दस्तावेज़ों (${vaultDocs.length} फ़ाइलें), सुनवाई शेड्यूल और केस इतिहास पर आधारित हैं। केवल सूचनात्मक — वकील की सलाह का विकल्प नहीं।`
                  : `Answers are grounded in your uploaded documents (${vaultDocs.length} files), hearing schedule, and case history. Informational only — not a substitute for an advocate.`}
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1" aria-live="polite">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    {hi
                      ? "इस मामले, अपने अपलोड किए गए नोटिस, तिथियों या अगले कदमों के बारे में प्रश्न पूछें।"
                      : "Ask a question about this case, your uploaded notices, dates, or what to expect next."}
                  </p>
                ) : (
                  chatMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl p-3 text-xs leading-relaxed whitespace-pre-wrap ${
                        m.role === "user"
                          ? "ml-8 bg-[#081a33] text-white"
                          : "mr-8 border border-slate-200 bg-slate-50 text-slate-800"
                      }`}
                    >
                      {m.text}
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAskCaseAi} className="flex gap-2">
                <input
                  className="input text-xs flex-1"
                  placeholder={
                    hi
                      ? "पूछें जैसे: मेरे नोटिस में कौन-सी समय-सीमा दी गई है? मुझे अपने वकील से क्या पूछना चाहिए?"
                      : "Ask e.g. What deadlines are mentioned in my notice? What should I ask my lawyer?"
                  }
                  aria-label={hi ? "केस सहायक से पूछें" : "Ask Case Assistant"}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={chatBusy}
                  className="btn-primary text-xs px-4 py-2 inline-flex items-center gap-1"
                >
                  {chatBusy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Send size={14} aria-hidden="true" />}
                  <span>{hi ? "पूछें" : "Ask"}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
