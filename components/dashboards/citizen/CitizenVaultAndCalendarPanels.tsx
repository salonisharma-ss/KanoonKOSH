"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import {
  FolderOpen,
  Search,
  Upload,
  Download,
  Trash2,
  History,
  Loader2,
  Calendar,
  Bell,
  ShieldCheck,
  HelpCircle,
  Send,
  FileDown,
  AlertTriangle,
  Activity,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { prepareDocumentForBackend } from "@/lib/uploadForSummary";

export function CitizenVaultPanel({ cases }: { cases: any[] }) {
  const [folder, setFolder] = useState("all");
  const [caseFilter, setCaseFilter] = useState("");
  const [search, setSearch] = useState("");
  const docs = useQuery(api.citizenCases.listMyVaultDocs, {
    caseId: caseFilter ? (caseFilter as any) : undefined,
    folder,
    search: search.trim() || undefined,
  });

  const genUrl = useMutation(api.citizenCases.generateVaultUploadUrl);
  const addVaultDoc = useMutation(api.citizenCases.addVaultDoc);
  const deleteVaultDoc = useMutation(api.citizenCases.deleteVaultDoc);

  const [uploadCaseId, setUploadCaseId] = useState("");
  const [uploadFolder, setUploadFolder] = useState<
    "notices" | "agreements" | "judgments" | "pleadings" | "identity" | "other"
  >("notices");
  const [uploadTitle, setUploadTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);

  async function handleFileUpload(file: File, parentDocId?: string, overrideTitle?: string) {
    setBusy(true);
    try {
      const prepared = await prepareDocumentForBackend(file, {
        generateUploadUrl: genUrl,
      });
      await addVaultDoc({
        caseId: uploadCaseId ? (uploadCaseId as any) : undefined,
        folder: uploadFolder,
        title: (overrideTitle || uploadTitle || file.name.replace(/\.[^.]+$/, "")).trim(),
        fileName: file.name,
        storageId: prepared.storageId as any,
        extractedTextStorageId: prepared.extractedTextStorageId as any,
        extractedPreview: prepared.inlineText,
        parentDocId: parentDocId as any,
      });
      setUploadTitle("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="kanoon-card space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#081a33] flex items-center gap-2">
            <FolderOpen size={18} className="text-blue-600" />
            Legal Document Vault &amp; Case Folders
          </h2>
          <p className="text-xs text-slate-500">
            Organize notices, agreements, judgments, pleadings, and identity proofs with automatic date/section extraction and version history.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            className="input text-xs"
            value={uploadCaseId}
            onChange={(e) => setUploadCaseId(e.target.value)}
          >
            <option value="">General Vault (No specific case)</option>
            {cases.map((c: any) => (
              <option key={c._id} value={c._id}>
                Folder: {c.title}
              </option>
            ))}
          </select>

          <select
            className="input text-xs"
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value as any)}
          >
            <option value="notices">Notices</option>
            <option value="agreements">Agreements / Contracts</option>
            <option value="judgments">Judgments / Court Orders</option>
            <option value="pleadings">Pleadings / Petitions</option>
            <option value="identity">Identity &amp; Receipts</option>
            <option value="other">Other Documents</option>
          </select>

          <input
            className="input text-xs"
            placeholder="Document Title (same title creates v2, v3...)"
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#081a33] px-4 py-2 text-xs font-bold text-white hover:bg-[#0f294d]">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          <span>{busy ? "Uploading & Extracting Dates…" : "Upload to Document Vault"}</span>
          <input
            type="file"
            accept=".pdf,.doc,.docx,.txt,image/*"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileUpload(f);
            }}
          />
        </label>
      </div>

      {/* Filters & In-document Search */}
      <div className="kanoon-card space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="input !pl-9 text-xs"
              placeholder="Search inside document contents, dates, sections, or titles…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input text-xs"
            value={caseFilter}
            onChange={(e) => setCaseFilter(e.target.value)}
          >
            <option value="">All Case Folders</option>
            {cases.map((c: any) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(["all", "notices", "agreements", "judgments", "pleadings", "identity", "other"] as const).map(
            (f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolder(f)}
                className={`rounded-xl px-3 py-1 text-xs font-bold capitalize transition ${
                  folder === f
                    ? "bg-[#081a33] text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {f}
              </button>
            ),
          )}
        </div>
      </div>

      <div className="space-y-3">
        {!docs || docs.length === 0 ? (
          <div className="kanoon-card text-center py-10 text-xs text-slate-500">
            No documents found in this vault view.
          </div>
        ) : (
          docs.map((d: any) => (
            <div key={d._id} className="kanoon-card space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge text-[10px] uppercase">{d.folder}</span>
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800 inline-flex items-center gap-1">
                      <History size={10} /> v{d.versionNumber}
                    </span>
                    {d.caseTitle && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {d.caseTitle}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-black text-[#081a33]">{d.title}</h3>
                  <p className="text-[11px] text-slate-400">
                    {d.fileName} · {new Date(d.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewId(previewId === d._id ? null : d._id)}
                    className="btn-outline py-1 px-2.5 text-[11px]"
                  >
                    {previewId === d._id ? "Hide Preview" : "Preview"}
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
                  <label className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700">
                    + New Version
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f, d._id, d.title);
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

              {previewId === d._id && d.extractedPreview && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 whitespace-pre-wrap max-h-44 overflow-y-auto">
                  {d.extractedPreview}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function HearingCalendarPanel({ cases }: { cases: any[] }) {
  const hearings = useQuery(api.citizenCases.listMyHearings);
  const addHearing = useMutation(api.citizenCases.addCaseHearing);
  const updateHearing = useMutation(api.citizenCases.updateHearingEntry);

  const [caseId, setCaseId] = useState("");
  const [hearingDate, setHearingDate] = useState("");
  const [courtName, setCourtName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [filter, setFilter] = useState<"all" | "upcoming" | "past">("all");

  const list = (hearings ?? []).filter((h: any) => {
    if (filter === "upcoming") return h.status === "upcoming";
    if (filter === "past") return h.status !== "upcoming";
    return true;
  });

  return (
    <div className="space-y-5">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!caseId || !hearingDate || !courtName.trim() || !purpose.trim()) return;
          await addHearing({
            caseId: caseId as any,
            hearingDate,
            courtName,
            purpose,
            reminderEnabled: true,
          });
          setHearingDate("");
          setCourtName("");
          setPurpose("");
        }}
        className="kanoon-card space-y-3"
      >
        <h2 className="text-lg font-black text-[#081a33] flex items-center gap-2">
          <Calendar size={18} className="text-amber-600" />
          Hearing Calendar &amp; Automatic Reminders
        </h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <select
            required
            className="input text-xs"
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
          >
            <option value="">-- Select Case --</option>
            {cases.map((c: any) => (
              <option key={c._id} value={c._id}>
                {c.title}
              </option>
            ))}
          </select>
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
            placeholder="Court / Tribunal"
            value={courtName}
            onChange={(e) => setCourtName(e.target.value)}
          />
          <input
            required
            className="input text-xs"
            placeholder="Purpose / Stage"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary text-xs">
          Add Hearing &amp; Enable Reminder
        </button>
      </form>

      <div className="flex gap-1.5">
        {(
          [
            { id: "all", label: `All (${hearings?.length ?? 0})` },
            {
              id: "upcoming",
              label: `Upcoming (${(hearings ?? []).filter((h: any) => h.status === "upcoming").length})`,
            },
            {
              id: "past",
              label: `Previous Records (${(hearings ?? []).filter((h: any) => h.status !== "upcoming").length})`,
            },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              filter === f.id ? "bg-[#081a33] text-white" : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {list.length === 0 ? (
          <div className="kanoon-card text-center py-10 text-xs text-slate-500">
            No hearing dates recorded yet.
          </div>
        ) : (
          list.map((h: any) => (
            <div
              key={h._id}
              className="kanoon-card flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge text-[10px] font-bold">{h.hearingDate}</span>
                  <span className="badge-gold text-[10px] uppercase">{h.status}</span>
                  <span className="text-xs font-bold text-blue-700">{h.caseTitle}</span>
                </div>
                <p className="mt-1 text-sm font-black text-[#081a33]">{h.courtName}</p>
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
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 ${
                    h.reminderEnabled
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  <Bell size={12} /> {h.reminderEnabled ? "Reminder On" : "Muted"}
                </button>
                <select
                  className="input py-1.5 text-xs w-auto"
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
  );
}

export function SupportAndPrivacyPanel({ me }: { me: any }) {
  const tickets = useQuery(api.citizenCases.listMySupportTickets);
  const activity = useQuery(api.citizenCases.listMyActivity);
  const privacyLogs = useQuery(api.citizenCases.listMyPrivacyRequests);
  const createTicket = useMutation(api.citizenCases.createSupportTicket);
  const updatePrivacy = useMutation(api.citizenCases.updatePrivacyControls);
  const exportData = useMutation(api.citizenCases.exportMyPersonalData);
  const requestDeletion = useMutation(api.citizenCases.requestAccountDeletion);

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("Case / Document Support");
  const [priority, setPriority] = useState<"low" | "normal" | "high">("normal");
  const [description, setDescription] = useState("");
  const [ticketMsg, setTicketMsg] = useState("");

  const [aiConsent, setAiConsent] = useState(me?.consentSettings?.aiProcessing ?? true);
  const [discoveryConsent, setDiscoveryConsent] = useState(
    me?.consentSettings?.lawyerDiscovery ?? true,
  );
  const [analyticsConsent, setAnalyticsConsent] = useState(
    me?.consentSettings?.analytics ?? true,
  );
  const [privacyMsg, setPrivacyMsg] = useState("");
  const [delReason, setDelReason] = useState("");

  async function handleRaiseTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    await createTicket({ subject, category, priority, description });
    setSubject("");
    setDescription("");
    setTicketMsg("Support ticket submitted cleanly.");
    setTimeout(() => setTicketMsg(""), 3000);
  }

  async function handleExportJson() {
    const bundle = await exportData({});
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kanoonkosh-personal-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setPrivacyMsg("Your complete personal data JSON archive has been exported.");
  }

  return (
    <div className="space-y-6">
      {/* Support Centre */}
      <div className="kanoon-card space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#081a33] flex items-center gap-2">
            <HelpCircle size={18} className="text-blue-600" />
            Support Centre &amp; Query Tracker
          </h2>
          <p className="text-xs text-slate-500">
            Raise technical, verification, or consultation issues and track resolution updates.
          </p>
        </div>

        <form onSubmit={handleRaiseTicket} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              required
              className="input text-xs"
              placeholder="Issue Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
            <select
              className="input text-xs"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option>Case / Document Support</option>
              <option>Lawyer Consultation Issue</option>
              <option>Account &amp; Security</option>
              <option>Feature Feedback / Bug</option>
            </select>
            <select
              className="input text-xs"
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
            >
              <option value="low">Low Priority</option>
              <option value="normal">Normal Priority</option>
              <option value="high">High Priority</option>
            </select>
          </div>
          <textarea
            required
            rows={2}
            className="input text-xs"
            placeholder="Describe your issue or complaint clearly..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {ticketMsg && (
            <p className="text-xs font-semibold text-emerald-700">{ticketMsg}</p>
          )}
          <button type="submit" className="btn-primary text-xs inline-flex items-center gap-1.5">
            <Send size={13} /> Submit Support Ticket
          </button>
        </form>

        {tickets && tickets.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            {tickets.map((tk: any) => (
              <div key={tk._id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-[#081a33]">{tk.subject}</span>
                  <span className="badge-gold text-[10px] uppercase">{tk.status.replace("_", " ")}</span>
                </div>
                <p className="text-slate-600 mt-1">{tk.description}</p>
                {tk.adminReply && (
                  <p className="mt-1.5 rounded bg-blue-50 p-2 text-blue-900">
                    <strong>Support Reply:</strong> {tk.adminReply}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Privacy & DPDP Act Controls */}
      <div className="kanoon-card space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#081a33] flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-600" />
            Privacy Controls (DPDP Act 2023)
          </h2>
          <p className="text-xs text-slate-500">
            Manage consent preferences, export all stored personal records, or request account erasure.
          </p>
        </div>

        <div className="space-y-2 text-xs text-slate-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={aiConsent}
              onChange={(e) => setAiConsent(e.target.checked)}
            />
            Allow PII-redacted AI Case Explanations &amp; Document Summarization
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={discoveryConsent}
              onChange={(e) => setDiscoveryConsent(e.target.checked)}
            />
            Allow consented intake sharing when requesting Verified Advocate consultations
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={analyticsConsent}
              onChange={(e) => setAnalyticsConsent(e.target.checked)}
            />
            Allow anonymized workspace reliability diagnostics
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              await updatePrivacy({
                aiProcessing: aiConsent,
                lawyerDiscovery: discoveryConsent,
                analytics: analyticsConsent,
              });
              setPrivacyMsg("Privacy consent preferences updated.");
            }}
            className="btn-primary text-xs"
          >
            Save Consent Preferences
          </button>
          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="btn-outline text-xs inline-flex items-center gap-1.5"
          >
            <FileDown size={13} /> Export My Data (JSON)
          </button>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 space-y-2">
          <p className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
            <AlertTriangle size={14} /> Right to Erasure / Account Deletion Request
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              className="input text-xs flex-1 bg-white"
              placeholder="Optional reason for account deletion…"
              value={delReason}
              onChange={(e) => setDelReason(e.target.value)}
            />
            <button
              type="button"
              onClick={async () => {
                await requestDeletion({ reason: delReason });
                setDelReason("");
                setPrivacyMsg("Account deletion request queued for DPDP compliance team.");
              }}
              className="rounded-xl border border-rose-300 bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700 shrink-0"
            >
              Request Account Deletion
            </button>
          </div>
          {me?.deletionRequestedAt && (
            <p className="text-[11px] font-semibold text-rose-800">
              Deletion request already logged on {new Date(me.deletionRequestedAt).toLocaleDateString("en-IN")}.
            </p>
          )}
        </div>

        {privacyMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">
            {privacyMsg}
          </div>
        )}

        {privacyLogs && privacyLogs.length > 0 && (
          <div className="text-[11px] text-slate-500 space-y-1 border-t border-slate-100 pt-2">
            <p className="font-bold text-slate-700">Recent Privacy Ledger:</p>
            {privacyLogs.slice(0, 4).map((p: any) => (
              <div key={p._id}>
                • {p.requestType.replace("_", " ").toUpperCase()} ({p.status}) —{" "}
                {new Date(p.createdAt).toLocaleDateString("en-IN")}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Citizen Activity History */}
      <div className="kanoon-card space-y-3">
        <h2 className="text-base font-black text-[#081a33] flex items-center gap-2">
          <Activity size={16} className="text-blue-600" />
          Citizen Activity History
        </h2>
        {!activity || activity.length === 0 ? (
          <p className="text-xs text-slate-500">No case activity recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {activity.slice(0, 12).map((act: any) => (
              <div key={act._id} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="font-bold text-blue-700">{act.caseTitle}</span>
                  <span>{new Date(act.createdAt).toLocaleString("en-IN")}</span>
                </div>
                <p className="font-bold text-[#081a33] mt-0.5">{act.title}</p>
                <p className="text-slate-600">{act.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
