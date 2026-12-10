"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import {
  ShieldCheck,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Clock,
  XCircle,
  Inbox,
  Activity,
  Users,
  Search,
  ExternalLink,
  Newspaper,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import WorkspaceShell from "@/components/WorkspaceShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdminWorkspaceNav } from "@/lib/workspaceNav";
import { toUserFriendlyError } from "@/lib/errorMessage";

type AdminTab = "lawyers" | "contacts" | "updates" | "audit";

export default function AdminVerificationPage() {
  const { lang } = useLanguage();
  const [adminKeyInput, setAdminKeyInput] = useState("");
  const [activeKey, setActiveKey] = useState("");
  const [emailMode, setEmailMode] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("lawyers");
  const [lawyerFilter, setLawyerFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [lawyerRemarks, setLawyerRemarks] = useState<Record<string, string>>({});

  // Publish Update Form
  const [updTitle, setUpdTitle] = useState("");
  const [updSummary, setUpdSummary] = useState("");
  const [updSource, setUpdSource] = useState("Supreme Court of India");
  const [updKind, setUpdKind] = useState<"judgment" | "legislation" | "news">("judgment");
  const [updArea, setUpdArea] = useState("Constitutional & Civil");
  const [updUrl, setUpdUrl] = useState("");
  const [updSaved, setUpdSaved] = useState(false);

  const keyArg = activeKey ? { adminKey: activeKey } : emailMode ? {} : "skip";

  const overview = useQuery(api.admin.getAdminOverview, keyArg as any);
  const lawyers = useQuery(api.admin.listLawyersForReview, keyArg as any);
  const contacts = useQuery(api.admin.listContactMessages, keyArg as any);

  const reviewLawyer = useMutation(api.admin.reviewLawyerProfile);
  const updateContactStatus = useMutation(api.admin.updateContactMessageStatus);
  const publishLegalUpdate = useMutation(api.admin.publishLegalUpdate);

  const unlocked = Boolean(activeKey || emailMode);

  async function handleDecision(
    lawyerProfileId: any,
    decision: "approved" | "rejected" | "pending",
  ) {
    setActionError(null);
    try {
      await reviewLawyer({
        ...(activeKey ? { adminKey: activeKey } : {}),
        lawyerProfileId,
        decision,
        remarks: lawyerRemarks[lawyerProfileId],
      });
    } catch (err) {
      setActionError(toUserFriendlyError(err, "Failed to update verification status."));
    }
  }

  async function handlePublishUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!updTitle.trim() || !updSummary.trim()) return;
    setActionError(null);
    setUpdSaved(false);
    try {
      await publishLegalUpdate({
        ...(activeKey ? { adminKey: activeKey } : {}),
        title: updTitle,
        summary: updSummary,
        source: updSource,
        kind: updKind,
        practiceAreas: [updArea.trim() || "General Law"],
        url: updUrl.trim() || undefined,
      });
      setUpdTitle("");
      setUpdSummary("");
      setUpdUrl("");
      setUpdSaved(true);
    } catch (err) {
      setActionError(toUserFriendlyError(err, "Failed to publish legal update."));
    }
  }

  async function handleContactDecision(
    messageId: any,
    status: "new" | "reviewed" | "resolved",
  ) {
    setActionError(null);
    try {
      await updateContactStatus({
        ...(activeKey ? { adminKey: activeKey } : {}),
        messageId,
        status,
        adminNotes: noteInputs[messageId],
      });
    } catch (err) {
      setActionError(toUserFriendlyError(err, "Failed to update inquiry."));
    }
  }

  const filteredLawyers = (lawyers ?? []).filter((lp: any) => {
    const status = lp.verificationStatus ?? (lp.verified ? "approved" : "pending");
    if (lawyerFilter !== "all" && status !== lawyerFilter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (lp.displayName || "").toLowerCase().includes(q) ||
      (lp.bciEnrolmentNo || "").toLowerCase().includes(q) ||
      (lp.city || "").toLowerCase().includes(q) ||
      (lp.email || "").toLowerCase().includes(q)
    );
  });

  if (!unlocked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f6fb] px-4 py-12 text-[#081a33]">
        <div className="w-full max-w-md space-y-5">
          <div className="rounded-3xl bg-[#081a33] p-6 text-white shadow-xl text-center">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
              <ShieldCheck size={14} />
              <span>{lang === "HI" ? "NyayaSetu एडमिन पोर्टल" : "NyayaSetu Admin Portal"}</span>
            </div>
            <h1 className="mt-3 text-2xl font-black">
              {lang === "HI" ? "वकील सत्यापन और संचालन" : "Bar Council Verification & Operations"}
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              {lang === "HI"
                ? "अधिकृत प्लेटफ़ॉर्म प्रशासक के रूप में प्रवेश करें।"
                : "Sign in as an authorized platform administrator to review advocate KYC and manage updates."}
            </p>
          </div>

          <div className="kanoon-card space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setActiveKey(adminKeyInput.trim());
              }}
              className="space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-black text-[#081a33]">
                <KeyRound size={18} className="text-blue-600" />
                <span>{lang === "HI" ? "एडमिन सुरक्षा कुंजी दर्ज करें" : "Enter Administrator Security Key"}</span>
              </div>
              <p className="text-xs text-slate-500">
                Authorized NyayaSetu administrators may unlock the governance console using their security key or approved administrator email.
              </p>
              <input
                type="password"
                required
                className="input text-xs sm:text-sm"
                placeholder="Enter administrator security key"
                value={adminKeyInput}
                onChange={(e) => setAdminKeyInput(e.target.value)}
              />
              <button type="submit" className="btn-primary w-full py-2.5 text-xs font-bold">
                {lang === "HI" ? "एडमिन कंसोल खोलें" : "Unlock Admin Workspace"}
              </button>
            </form>
            <div className="border-t border-slate-100 pt-3 text-center">
              <button
                type="button"
                onClick={() => setEmailMode(true)}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                {lang === "HI"
                  ? "या अधिकृत एडमिन खाते से जारी रखें →"
                  : "Continue with Authorized Admin Account →"}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <WorkspaceShell
      roleLabel="Platform Admin"
      workspaceTitle={lang === "HI" ? "वकील सत्यापन और सहायता प्रबंधन" : "Lawyer Verification & Governance Console"}
      workspaceSubtitle="Review Bar Council KYC credentials, publish legal updates, and monitor platform inquiries"
      navItems={getAdminWorkspaceNav(lang, {
        lawyers: overview?.lawyersPending,
        contacts: overview?.contactsNew,
      })}
      activeId={activeTab}
      onSelect={(id) => setActiveTab(id as AdminTab)}
      quickActions={
        <button
          type="button"
          onClick={() => {
            setActiveKey("");
            setEmailMode(false);
            setAdminKeyInput("");
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          {lang === "HI" ? "कंसोल लॉक करें" : "Lock Console"}
        </button>
      }
    >
      <div className="space-y-6">
          <div className="space-y-6">
            {/* Overview Metrics */}
            {overview && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="kanoon-card">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    {lang === "HI" ? "सत्यापन लंबित" : "Pending Lawyers"}
                  </p>
                  <p className="mt-1 text-2xl font-black text-amber-600">{overview.lawyersPending}</p>
                  <p className="text-[11px] text-slate-500">
                    {overview.lawyersApproved} approved · {overview.lawyersRejected} rejected
                  </p>
                </div>
                <div className="kanoon-card">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    {lang === "HI" ? "कुल क्लाइंट" : "Registered Clients"}
                  </p>
                  <p className="mt-1 text-2xl font-black text-[#081a33]">{overview.clientsTotal}</p>
                  <p className="text-[11px] text-slate-500">{overview.lawyersTotal} advocates total</p>
                </div>
                <div className="kanoon-card">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    {lang === "HI" ? "नए संपर्क संदेश" : "New Inquiries"}
                  </p>
                  <p className="mt-1 text-2xl font-black text-blue-600">{overview.contactsNew}</p>
                  <p className="text-[11px] text-slate-500">{overview.contactsTotal} total messages</p>
                </div>
                <div className="kanoon-card">
                  <p className="text-[11px] font-bold uppercase text-slate-400">
                    {lang === "HI" ? "कुल परामर्श बुकिंग" : "Consultations"}
                  </p>
                  <p className="mt-1 text-2xl font-black text-emerald-700">{overview.bookingsTotal}</p>
                  <p className="text-[11px] text-slate-500">Role-scoped bookings</p>
                </div>
              </div>
            )}

            {/* Tabs + Lock */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("lawyers")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    activeTab === "lawyers"
                      ? "bg-[#081a33] text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Users size={14} />
                  <span>{lang === "HI" ? "वकील सत्यापन" : "Verification Queue"} ({lawyers?.length ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("contacts")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    activeTab === "contacts"
                      ? "bg-[#081a33] text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Inbox size={14} />
                  <span>{lang === "HI" ? "संपर्क इनबॉक्स" : "Contact Inbox"} ({contacts?.length ?? 0})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("updates")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    activeTab === "updates"
                      ? "bg-[#081a33] text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Newspaper size={14} />
                  <span>{lang === "HI" ? "कानूनी अपडेट प्रकाशित करें" : "Publish Legal Update"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("audit")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    activeTab === "audit"
                      ? "bg-[#081a33] text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Activity size={14} />
                  <span>{lang === "HI" ? "ऑडिट लॉग्स" : "Audit Logs"}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveKey("");
                  setEmailMode(false);
                  setAdminKeyInput("");
                }}
                className="btn-outline text-xs py-1.5 px-3"
              >
                {lang === "HI" ? "कंसोल लॉक करें" : "Lock Console"}
              </button>
            </div>

            {actionError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{actionError}</span>
              </div>
            )}

            {/* Tab 1: Lawyer Verification Queue */}
            {activeTab === "lawyers" && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                  <div className="relative flex-1 max-w-md">
                    <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      className="input !pl-9 text-xs"
                      placeholder="Search by advocate name, BCI No., city, or email..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(["all", "pending", "approved", "rejected"] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setLawyerFilter(status)}
                        className={`rounded-lg px-3 py-1.5 text-[11px] font-bold capitalize transition ${
                          lawyerFilter === status
                            ? "bg-blue-600 text-white"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  {filteredLawyers.map((lp: any) => (
                    <div key={lp._id} className="kanoon-card space-y-3">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                          {lp.photoUrl ? (
                            <img
                              src={lp.photoUrl}
                              alt={lp.displayName}
                              className="h-12 w-12 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-black text-slate-600">
                              {(lp.displayName || "AD").slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-black text-[#081a33]">{lp.displayName}</h3>
                              {lp.verified ? (
                                <span className="badge-success text-[10px]">
                                  <CheckCircle2 size={11} className="mr-1" /> Approved / Verified
                                </span>
                              ) : lp.verificationStatus === "rejected" ? (
                                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700 inline-flex items-center gap-1">
                                  <XCircle size={11} /> Rejected
                                </span>
                              ) : (
                                <span className="badge-gold text-[10px]">
                                  <Clock size={11} className="mr-1" /> Pending Review
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600">
                              BCI: <strong>{lp.bciEnrolmentNo || "—"}</strong> ·{" "}
                              {lp.stateBarCouncil || "State Bar N/A"} · {lp.yearsOfExperience ?? 0} yrs exp ·{" "}
                              {lp.city || "City N/A"}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {lp.email} {lp.phone ? `· ${lp.phone}` : ""}
                              {lp.qualifications?.length ? ` · ${lp.qualifications.join(", ")}` : ""}
                              {lp.govIdType ? ` · ID: ${lp.govIdType}${lp.govIdLast4 ? ` (****${lp.govIdLast4})` : ""}` : ""}
                            </p>
                            <div className="flex flex-wrap gap-2 pt-1">
                              {lp.govIdUrl && (
                                <a
                                  href={lp.govIdUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                                >
                                  <ExternalLink size={11} /> View Govt ID
                                </a>
                              )}
                              {lp.barCertificateUrl && (
                                <a
                                  href={lp.barCertificateUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                                >
                                  <ExternalLink size={11} /> View Bar Certificate
                                </a>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleDecision(lp._id, "approved")}
                            className="btn-primary text-xs py-2 px-3.5"
                          >
                            Approve & Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDecision(lp._id, "pending")}
                            className="btn-outline text-xs py-2 px-3"
                          >
                            Pending
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDecision(lp._id, "rejected")}
                            className="btn-outline text-xs py-2 px-3.5 text-red-600"
                          >
                            Reject
                          </button>
                        </div>
                      </div>

                      <input
                        className="input text-xs"
                        placeholder="Verification remarks (optional — shown to advocate if rejected or reviewed)"
                        value={lawyerRemarks[lp._id] ?? lp.verificationRemarks ?? ""}
                        onChange={(e) =>
                          setLawyerRemarks({ ...lawyerRemarks, [lp._id]: e.target.value })
                        }
                      />
                    </div>
                  ))}
                  {filteredLawyers.length === 0 && (
                    <div className="kanoon-card py-10 text-center text-xs text-slate-500">
                      No matching lawyer profiles found.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 2: Contact Inquiries Inbox */}
            {activeTab === "contacts" && (
              <div className="space-y-3">
                {(contacts ?? []).length === 0 ? (
                  <div className="kanoon-card py-10 text-center text-xs text-slate-500">
                    No contact form inquiries received yet.
                  </div>
                ) : (
                  (contacts ?? []).map((msg: any) => {
                    const st = msg.status ?? "new";
                    return (
                      <div key={msg._id} className="kanoon-card space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-black text-[#081a33]">{msg.subject}</h3>
                              <span className="badge text-[10px] uppercase">{msg.userType}</span>
                              <span
                                className={`text-[10px] font-bold uppercase ${
                                  st === "resolved"
                                    ? "badge-success"
                                    : st === "reviewed"
                                      ? "badge"
                                      : "badge-gold"
                                }`}
                              >
                                {st}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {msg.name} · {msg.email} {msg.phone ? `· ${msg.phone}` : ""} ·{" "}
                              {new Date(msg.createdAt).toLocaleString("en-IN")}
                            </p>
                          </div>
                        </div>
                        <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 border border-slate-100">
                          {msg.message}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            className="input text-xs flex-1"
                            placeholder="Internal admin resolution note..."
                            value={noteInputs[msg._id] ?? msg.adminNotes ?? ""}
                            onChange={(e) =>
                              setNoteInputs({ ...noteInputs, [msg._id]: e.target.value })
                            }
                          />
                          <button
                            type="button"
                            onClick={() => void handleContactDecision(msg._id, "reviewed")}
                            className="btn-outline text-xs py-2 px-3"
                          >
                            Mark Reviewed
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleContactDecision(msg._id, "resolved")}
                            className="btn-primary text-xs py-2 px-3"
                          >
                            Mark Resolved
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Tab 3: Publish Legal Update */}
            {activeTab === "updates" && (
              <form onSubmit={handlePublishUpdate} className="kanoon-card space-y-4">
                <h2 className="text-sm font-black text-[#081a33]">
                  Publish Official Legal Update / Judgment / Govt Notification
                </h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    required
                    className="input text-xs sm:col-span-2"
                    placeholder="Headline (e.g. Supreme Court ruling on Section 138 NI Act...)"
                    value={updTitle}
                    onChange={(e) => setUpdTitle(e.target.value)}
                  />
                  <select
                    className="input text-xs"
                    value={updKind}
                    onChange={(e) => setUpdKind(e.target.value as any)}
                  >
                    <option value="judgment">SC / HC Judgment</option>
                    <option value="legislation">New Law / Amendment</option>
                    <option value="news">Legal News &amp; Govt Notification</option>
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    className="input text-xs"
                    placeholder="Source (e.g. Supreme Court / eGazette)"
                    value={updSource}
                    onChange={(e) => setUpdSource(e.target.value)}
                  />
                  <input
                    className="input text-xs"
                    placeholder="Practice Area (e.g. Criminal Law)"
                    value={updArea}
                    onChange={(e) => setUpdArea(e.target.value)}
                  />
                  <input
                    className="input text-xs"
                    placeholder="Official URL (optional)"
                    value={updUrl}
                    onChange={(e) => setUpdUrl(e.target.value)}
                  />
                </div>
                <textarea
                  required
                  rows={4}
                  className="input text-xs"
                  placeholder="Write concise ratio, statutory amendment, or notification summary..."
                  value={updSummary}
                  onChange={(e) => setUpdSummary(e.target.value)}
                />
                {updSaved && (
                  <p className="text-xs font-semibold text-emerald-700">
                    Legal update published to /updates!
                  </p>
                )}
                <button type="submit" className="btn-primary text-xs">
                  Publish Legal Update
                </button>
              </form>
            )}

            {/* Tab 4: Audit Logs */}
            {activeTab === "audit" && (
              <div className="kanoon-card space-y-3">
                <h2 className="text-sm font-black text-[#081a33]">Recent Platform Audit Events</h2>
                <div className="divide-y divide-slate-100">
                  {(overview?.recentAudits ?? []).map((log: any) => (
                    <div key={log._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                      <div>
                        <span className="font-bold text-[#081a33]">{log.action}</span>{" "}
                        <span className="text-slate-500">on {log.resource}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(log._creationTime).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                  {(overview?.recentAudits ?? []).length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-500">No audit events recorded yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
      </div>
    </WorkspaceShell>
  );
}
