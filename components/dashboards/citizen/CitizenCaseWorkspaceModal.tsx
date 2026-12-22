"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useState } from "react";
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

type ModalTab = "intelligence" | "timeline" | "hearings" | "deadlines_notes" | "documents" | "assistant";

export default function CitizenCaseWorkspaceModal({
  caseId,
  onClose,
}: {
  caseId: string;
  onClose: () => void;
}) {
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

  if (workspace === undefined) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
        <div className="card max-w-lg w-full p-8 text-center">
          <Loader2 className="mx-auto animate-spin text-blue-600" size={24} />
          <p className="mt-2 text-xs text-slate-600">Loading My Case Workspace…</p>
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-5 backdrop-blur-sm overflow-y-auto">
      <div className="relative my-auto w-full max-w-5xl rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#081a33] px-5 py-4 text-white flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[10px]">
              <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 font-bold text-amber-300 border border-amber-400/30">
                {caseItem.category}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-bold uppercase">
                {caseItem.status.replace("_", " ")}
              </span>
              {caseItem.nextHearingDate && (
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-bold text-emerald-300">
                  Next Hearing: {caseItem.nextHearingDate}
                </span>
              )}
              {caseItem.archived && (
                <span className="rounded-full bg-slate-200/20 px-2.5 py-0.5 font-bold text-slate-200">
                  ARCHIVED
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-lg sm:text-xl font-black">{caseItem.title}</h2>
            <p className="text-xs text-slate-300">
              {caseItem.courtName ? `${caseItem.courtName}` : "Court not set"}
              {caseItem.caseNumber ? ` · Case No. ${caseItem.caseNumber}` : ""}
              {caseItem.assignedLawyerName ? ` · Advocate: ${caseItem.assignedLawyerName}` : ""}
            </p>
            <div className="mt-2.5 flex items-center gap-2 max-w-sm">
              <div className="h-1.5 flex-1 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-amber-300">
                {progressPercent}% Progress
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!caseItem.archived && (
              <button
                type="button"
                onClick={() => setClosureOpen((v) => !v)}
                className="rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-400/25 inline-flex items-center gap-1"
              >
                <CheckCircle2 size={12} /> Close &amp; Archive
              </button>
            )}
            <button
              type="button"
              onClick={() => exportCaseReport("docx")}
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold hover:bg-white/20 inline-flex items-center gap-1"
            >
              <Download size={12} /> Report (.docx)
            </button>
            <button
              type="button"
              onClick={() => exportCaseReport("pdf")}
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold hover:bg-white/20 inline-flex items-center gap-1"
            >
              <Download size={12} /> Report (.pdf)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Workspace Tab Bar */}
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-2 flex flex-wrap gap-1.5">
          {(
            [
              { id: "intelligence", label: "My Case Intelligence", icon: Sparkles },
              { id: "timeline", label: `Timeline (${events.length})`, icon: Clock },
              { id: "hearings", label: `Hearings (${hearings.length})`, icon: Calendar },
              { id: "deadlines_notes", label: `Deadlines & Notes (${deadlines.length + notes.length})`, icon: FileText },
              { id: "documents", label: `Case Vault (${vaultDocs.length + linkedAnalyses.length})`, icon: FolderOpen },
              { id: "assistant", label: "AI Case Assistant", icon: MessageSquare },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[#081a33] text-white shadow-xs"
                    : "text-slate-600 hover:bg-white hover:text-[#081a33]"
                }`}
              >
                <Icon size={13} className={active ? "text-amber-300" : "text-slate-400"} />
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
              <p className="font-black text-[#081a33]">Close &amp; Archive Matter</p>
              <textarea
                required
                rows={2}
                className="input text-xs bg-white"
                placeholder="Summarize final outcome, settlement terms, or court order before archiving..."
                value={closureSummary}
                onChange={(e) => setClosureSummary(e.target.value)}
              />
              <div className="flex gap-2">
                <button type="submit" disabled={closureBusy} className="btn-primary py-1.5 px-3 text-xs">
                  {closureBusy ? "Archiving..." : "Confirm Close & Archive"}
                </button>
                <button type="button" onClick={() => setClosureOpen(false)} className="btn-ghost py-1.5 px-3 text-xs">
                  Cancel
                </button>
              </div>
            </form>
          )}

          {caseItem.archived && caseItem.closureSummary && (
            <div className="rounded-2xl border border-slate-300 bg-slate-100 p-3.5 text-xs text-slate-700">
              <strong className="text-[#081a33]">Archived Closure Outcome:</strong> {caseItem.closureSummary}
            </div>
          )}
          {/* TAB 1: MY CASE INTELLIGENCE */}
          {tab === "intelligence" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2 text-xs text-amber-950">
                  <AlertCircle size={16} className="text-amber-700 shrink-0 mt-0.5" />
                  <p>
                    <strong>Informational AI Case Explanation:</strong> Plain-language insights generated from your case record, timelines, and uploaded documents. This is informational only and <strong>not a substitute for formal advice from an advocate</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void handleRefreshIntel()}
                  className="btn-primary text-xs px-4 py-2 shrink-0 inline-flex items-center gap-1.5"
                >
                  {aiBusy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  <span>{intel ? "Refresh Case Intelligence" : "Generate My Case Intelligence"}</span>
                </button>
              </div>

              {aiError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {aiError}
                </div>
              )}

              {!intel ? (
                <div className="kanoon-card text-center py-10 space-y-3">
                  <Scale size={32} className="mx-auto text-blue-600" />
                  <h3 className="text-base font-black text-[#081a33]">
                    Understand Your Case in Plain Language
                  </h3>
                  <p className="text-xs text-slate-600 max-w-lg mx-auto">
                    Click &ldquo;Generate My Case Intelligence&rdquo; above to get a clear breakdown of what your case is about, what has happened so far, important dates, statutory sections, and key questions to ask your advocate.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="kanoon-card space-y-1.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      1. What is this case about?
                    </p>
                    <p className="text-xs leading-relaxed text-slate-700">{intel.about}</p>
                  </div>

                  <div className="kanoon-card space-y-1.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      2. What has happened so far?
                    </p>
                    <p className="text-xs leading-relaxed text-slate-700">{intel.happenedSoFar}</p>
                  </div>

                  <div className="kanoon-card space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      3. Which documents are available?
                    </p>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {intel.availableDocs.map((doc: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <FileText size={12} className="text-blue-600 shrink-0 mt-0.5" />
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="kanoon-card space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                      4. Important dates &amp; 5. Next scheduled hearing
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
                      6. Legal sections or provisions mentioned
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
                      7. Questions you should ask your advocate
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {intel.questionsForAdvocate.map((q: string, idx: number) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 size={13} className="text-emerald-600 shrink-0 mt-0.5" />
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
                    <h3 className="text-sm font-black text-[#081a33]">Case Stage &amp; Court Details</h3>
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
                      {editingMeta ? "Cancel" : "Edit Details"}
                    </button>
                  </div>

                  <div>
                    <label className="label">Update Case Status</label>
                    <select
                      className="input text-xs"
                      value={caseItem.status}
                      onChange={(e) =>
                        void updateStatus({
                          caseId: caseItem._id,
                          status: e.target.value as any,
                        })
                      }
                    >
                      <option value="open">Open</option>
                      <option value="in_review">In Review</option>
                      <option value="counsel_assigned">Counsel Assigned</option>
                      <option value="closed">Closed / Completed</option>
                    </select>
                  </div>

                  {editingMeta ? (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <input
                        className="input text-xs"
                        placeholder="Court / Forum Name (e.g. Saket District Court)"
                        value={courtName}
                        onChange={(e) => setCourtName(e.target.value)}
                      />
                      <input
                        className="input text-xs"
                        placeholder="Case / CNR Number"
                        value={caseNumber}
                        onChange={(e) => setCaseNumber(e.target.value)}
                      />
                      <input
                        className="input text-xs"
                        placeholder="Assigned Advocate Name"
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
                        Save Court &amp; Counsel Info
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs space-y-1 text-slate-600 pt-1">
                      <p><strong>Court:</strong> {caseItem.courtName || "Not set"}</p>
                      <p><strong>Case No:</strong> {caseItem.caseNumber || "Not set"}</p>
                      <p><strong>Advocate:</strong> {caseItem.assignedLawyerName || "Unassigned"}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 kanoon-card space-y-3">
                <h3 className="text-sm font-black text-[#081a33]">Chronological Case Timeline</h3>
                {events.length === 0 ? (
                  <p className="text-xs text-slate-500">No timeline events recorded yet.</p>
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
                <h3 className="text-sm font-black text-[#081a33]">Add Hearing / Court Date</h3>
                <div className="grid gap-3 sm:grid-cols-4">
                  <input
                    type="date"
                    required
                    className="input text-xs"
                    value={hearingDate}
                    onChange={(e) => setHearingDate(e.target.value)}
                  />
                  <input
                    required
                    className="input text-xs"
                    placeholder="Court / Forum"
                    value={hearingCourt}
                    onChange={(e) => setHearingCourt(e.target.value)}
                  />
                  <input
                    className="input text-xs"
                    placeholder="Stage (e.g. Arguments)"
                    value={hearingStage}
                    onChange={(e) => setHearingStage(e.target.value)}
                  />
                  <input
                    required
                    className="input text-xs"
                    placeholder="Purpose (e.g. Evidence Filing)"
                    value={hearingPurpose}
                    onChange={(e) => setHearingPurpose(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn-primary text-xs">
                  Schedule Hearing &amp; Enable Reminder
                </button>
              </form>

              <div className="space-y-2.5">
                {hearings.length === 0 ? (
                  <div className="kanoon-card text-center py-8 text-xs text-slate-500">
                    No hearings logged for this case yet.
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
                          <Bell size={11} /> {h.reminderEnabled ? "Reminder On" : "Reminder Off"}
                        </button>
                        <select
                          className="input py-1 text-xs w-auto"
                          value={h.status}
                          onChange={(e) =>
                            void updateHearing({
                              hearingId: h._id,
                              status: e.target.value as any,
                            })
                          }
                        >
                          <option value="upcoming">Upcoming</option>
                          <option value="completed">Completed</option>
                          <option value="adjourned">Adjourned</option>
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
                  Upload Document to Case Folder (Auto-Extracts Dates &amp; Provisions)
                </h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    className="input text-xs"
                    value={docFolder}
                    onChange={(e) => setDocFolder(e.target.value as any)}
                  >
                    <option value="notices">Notices</option>
                    <option value="agreements">Agreements / Contracts</option>
                    <option value="judgments">Judgments / Orders</option>
                    <option value="pleadings">Pleadings / Petitions</option>
                    <option value="identity">Identity &amp; Receipts</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    className="input text-xs sm:col-span-2"
                    placeholder="Document Title (using same title auto-saves a new version v2, v3...)"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                  />
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#081a33] px-4 py-2 text-xs font-bold text-white hover:bg-[#0f294d]">
                  {uploadingDoc ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  <span>{uploadingDoc ? "Processing & Extracting Dates…" : "Select PDF / DOCX / Image"}</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,image/*"
                    className="hidden"
                    disabled={uploadingDoc}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadCaseDoc(f);
                    }}
                  />
                </label>
              </div>

              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="input !pl-9 text-xs"
                  placeholder="Search inside case documents, dates, or legal sections…"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                />
              </div>

              <div className="space-y-2.5">
                {filteredDocs.length === 0 ? (
                  <div className="kanoon-card text-center py-8 text-xs text-slate-500">
                    No matching case documents yet.
                  </div>
                ) : (
                  filteredDocs.map((d: any) => (
                    <div key={d._id} className="kanoon-card space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="badge text-[10px] uppercase">{d.folder}</span>
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800 inline-flex items-center gap-1">
                              <History size={10} /> v{d.versionNumber}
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
                            {previewDoc?._id === d._id ? "Hide Info" : "Preview"}
                          </button>
                          {d.fileUrl && (
                            <a
                              href={d.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-outline py-1 px-2.5 text-[11px] inline-flex items-center gap-1"
                            >
                              <Download size={11} /> Download
                            </a>
                          )}
                          <label className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100">
                            + New Version
                            <input
                              type="file"
                              accept=".pdf,.doc,.docx,.txt,image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void handleUploadCaseDoc(f, d._id, d.title);
                              }}
                            />
                          </label>
                          <button
                            type="button"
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
                              Date: {dt}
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
                <h3 className="text-sm font-black text-[#081a33]">Important Legal Deadlines</h3>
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
                    placeholder="Deadline (e.g. Reply Notice / Evidence Filing)"
                    value={deadlineTitle}
                    onChange={(e) => setDeadlineTitle(e.target.value)}
                  />
                  <input
                    required
                    type="date"
                    className="input text-xs"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                  />
                  <button type="submit" className="btn-primary py-2 text-xs sm:col-span-3">
                    Add Deadline
                  </button>
                </form>

                <div className="space-y-2">
                  {deadlines.length === 0 ? (
                    <p className="text-xs text-slate-500">No case deadlines added yet.</p>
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
                  Case Notes (Private &amp; Shared with Counsel)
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
                    className="input text-xs"
                    value={noteVisibility}
                    onChange={(e) => setNoteVisibility(e.target.value as any)}
                  >
                    <option value="private">Private Citizen Note (Only Me)</option>
                    <option value="shared_counsel">Shared Note (Visible to Assigned Advocate)</option>
                  </select>
                  <textarea
                    required
                    rows={2}
                    className="input text-xs"
                    placeholder="Record case observation, meeting note, or advocate instructions..."
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                  />
                  <button type="submit" className="btn-primary py-2 text-xs w-full">
                    Save Case Note
                  </button>
                </form>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {notes.length === 0 ? (
                    <p className="text-xs text-slate-500">No case notes added yet.</p>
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
                            {n.visibility === "shared_counsel" ? "Shared Counsel" : "Private"}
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
                <strong>Case-Aware AI Assistant:</strong> Answers are grounded in your uploaded documents ({vaultDocs.length} files), hearing schedule, and case history. Informational only — not a substitute for an advocate.
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {chatMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    Ask a question about this case, your uploaded notices, dates, or what to expect next.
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
                  placeholder="Ask e.g. What deadlines are mentioned in my notice? What should I ask my lawyer?"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={chatBusy}
                  className="btn-primary text-xs px-4 py-2 inline-flex items-center gap-1"
                >
                  {chatBusy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  <span>Ask</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
