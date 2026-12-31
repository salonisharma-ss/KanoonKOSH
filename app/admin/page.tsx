"use client";

import { useAction, useMutation, useQuery } from "convex/react";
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
  Sparkles,
  RefreshCw,
  Landmark,
  AlertTriangle,
  Globe,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import WorkspaceShell from "@/components/WorkspaceShell";
import AdminBillingPanel from "@/components/admin/AdminBillingPanel";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdminWorkspaceNav } from "@/lib/workspaceNav";
import { toUserFriendlyError } from "@/lib/errorMessage";

type AdminTab =
  | "lawyers"
  | "rolls"
  | "monitoring"
  | "public_data"
  | "users"
  | "contacts"
  | "updates"
  | "billing"
  | "security"
  | "audit";

export default function AdminVerificationPage() {
  const { lang, setLang } = useLanguage();
  const hi = lang === "HI";
  const [adminKeyInput, setAdminKeyInput] = useState("");
  const [activeKey, setActiveKey] = useState("");
  const [emailMode, setEmailMode] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("lawyers");
  const [lawyerFilter, setLawyerFilter] = useState<
    | "all"
    | "ai_verified"
    | "needs_review"
    | "verification_failed"
    | "unable_to_verify"
    | "reverification"
    | "pending"
    | "under_review"
    | "more_info_required"
    | "approved"
    | "rejected"
    | "revoked"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [lawyerRemarks, setLawyerRemarks] = useState<Record<string, string>>({});
  const [expandedReportId, setExpandedReportId] = useState<string | null>(null);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Official Bar Roll Entry Form
  const [rollCouncil, setRollCouncil] = useState("Bar Council of Rajasthan");
  const [rollEnrol, setRollEnrol] = useState("");
  const [rollName, setRollName] = useState("");
  const [rollYear, setRollYear] = useState("2018");
  const [rollStatus, setRollStatus] = useState<"active" | "suspended" | "removed" | "inactive">("active");

  // Publish Update Form
  const [updTitle, setUpdTitle] = useState("");
  const [updSummary, setUpdSummary] = useState("");
  const [updSource, setUpdSource] = useState("Supreme Court of India");
  const [updKind, setUpdKind] = useState<"judgment" | "legislation" | "news">("judgment");
  const [updArea, setUpdArea] = useState("Constitutional & Civil");
  const [updUrl, setUpdUrl] = useState("");
  const [updSaved, setUpdSaved] = useState(false);

  // Phase 3: Public Discovery Governance Forms
  const [srcName, setSrcName] = useState("");
  const [srcState, setSrcState] = useState("Delhi");
  const [srcCourt, setSrcCourt] = useState("");
  const [srcUrl, setSrcUrl] = useState("");
  const [srcPolicy, setSrcPolicy] = useState(
    "Permitted public directory access only; clear attribution and removal workflow.",
  );
  const [srcMethod, setSrcMethod] = useState<"approved_feed" | "api_endpoint" | "manual_import">(
    "manual_import",
  );
  const [srcReliability, setSrcReliability] = useState("85");
  const [srcInterval, setSrcInterval] = useState("168");
  const [importSourceId, setImportSourceId] = useState("");
  const [importPayload, setImportPayload] = useState("");
  const [corrAdminNotes, setCorrAdminNotes] = useState<Record<string, string>>({});
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "citizen" | "advocate">("all");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminRole, setNewAdminRole] = useState<
    "super_admin" | "verification_officer" | "compliance_auditor"
  >("verification_officer");
  const [privacyNotes, setPrivacyNotes] = useState<Record<string, string>>({});

  const keyArg = activeKey ? { adminKey: activeKey } : emailMode ? {} : "skip";

  const overview = useQuery(api.admin.getAdminOverview, keyArg as any);
  const lawyers = useQuery(api.admin.listLawyersForReview, keyArg as any);
  const platformUsers = useQuery(api.admin.listPlatformUsers, keyArg as any);
  const contacts = useQuery(api.admin.listContactMessages, keyArg as any);
  const barRolls = useQuery(api.admin.listBarCouncilRolls, keyArg as any);
  const impersonationReports = useQuery(api.admin.listImpersonationReports, keyArg as any);
  const publicOverview = useQuery(api.admin.getPublicDiscoveryOverview, keyArg as any);
  const adminSecurity = useQuery(api.admin.getAdminSecurityGovernance, keyArg as any);
  const privacyRequests = useQuery(api.admin.listPrivacyRequests, keyArg as any);

  const processPrivacyRequest = useMutation(api.admin.processPrivacyRequest);
  const upsertAdminAcct = useMutation(api.admin.upsertAdminAccount);
  const toggleAdminStatus = useMutation(api.admin.toggleAdminAccountStatus);

  const reviewLawyer = useMutation(api.admin.reviewLawyerProfile);
  const bulkApprove = useMutation(api.admin.bulkApproveVerifiedLawyers);
  const triggerAiVerify = useAction(api.admin.adminTriggerVerification);
  const seedSampleRolls = useMutation(api.admin.seedSampleBarCouncilRolls);
  const addBarRoll = useMutation(api.admin.addBarCouncilRollEntry);
  const resolveImpersonation = useMutation(api.admin.resolveImpersonationReport);
  const updateContactStatus = useMutation(api.admin.updateContactMessageStatus);
  const publishLegalUpdate = useMutation(api.admin.publishLegalUpdate);
  const upsertPublicSource = useMutation(api.admin.upsertPublicDiscoverySource);
  const importPublicPayload = useMutation(api.admin.importRecordsToPublicSource);
  const triggerPublicRefresh = useAction(api.admin.triggerApprovedPublicRefresh);
  const moderatePublicListing = useMutation(api.admin.moderatePublicListing);
  const resolvePublicCorrection = useMutation(api.admin.resolvePublicCorrectionRequest);
  const seedPublicDemo = useMutation(api.publicDiscovery.seedDemoPublicSourcesAndListings);

  const unlocked = Boolean(activeKey || emailMode);

  async function handleDecision(
    lawyerProfileId: any,
    decision:
      | "approved"
      | "rejected"
      | "pending"
      | "under_review"
      | "more_info_required"
      | "revoked",
  ) {
    setActionError(null);
    setActionNotice(null);
    try {
      await reviewLawyer({
        ...(activeKey ? { adminKey: activeKey } : {}),
        lawyerProfileId,
        decision,
        remarks: lawyerRemarks[lawyerProfileId],
      });
      setActionNotice(
        hi
          ? `सत्यापन निर्णय सहेजा गया: ${decision.toUpperCase()}`
          : `Verification decision saved: ${decision.toUpperCase()}`,
      );
    } catch (err) {
      setActionError(
        toUserFriendlyError(
          err,
          hi ? "सत्यापन स्थिति अपडेट नहीं हो सकी।" : "Failed to update verification status.",
        ),
      );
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
    const aiStatus = lp.aiVerificationStatus || "pending";
    if (lawyerFilter === "ai_verified" && aiStatus !== "verified") return false;
    if (lawyerFilter === "needs_review" && aiStatus !== "needs_review") return false;
    if (lawyerFilter === "verification_failed" && aiStatus !== "verification_failed") return false;
    if (lawyerFilter === "unable_to_verify" && aiStatus !== "unable_to_verify") return false;
    if (lawyerFilter === "reverification" && !lp.reverificationRequestedAt) return false;
    if (
      ["pending", "under_review", "more_info_required", "approved", "rejected", "revoked"].includes(
        lawyerFilter,
      ) &&
      status !== lawyerFilter
    ) {
      return false;
    }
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
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f5f3ee] px-4 py-12 text-[#111111]">
        <div className="w-full max-w-md space-y-5">
          <div className="rounded-xl border border-[#252525] bg-[#111111] p-6 text-[#f5f3ee] shadow-xl text-center relative">
            <button
              type="button"
              onClick={() => setLang(lang === "EN" ? "HI" : "EN")}
              aria-label={hi ? "भाषा बदलें (English / हिन्दी)" : "Switch Language (English / Hindi)"}
              className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-md border border-[#3a3a3a] bg-[#252525] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10 transition"
            >
              <Globe size={12} className="text-[#d8d5ce]" aria-hidden="true" />
              <span>{lang}</span>
            </button>
            <div className="mx-auto inline-flex items-center gap-2 rounded-md border border-[#3a3a3a] bg-[#252525] px-3 py-1 text-xs font-semibold text-[#f5f3ee]">
              <ShieldCheck size={14} className="text-white" />
              <span>{hi ? "कानूनकोश एडमिन पोर्टल" : "KanoonKOSH Admin Portal"}</span>
            </div>
            <h1 className="font-editorial mt-3 text-2xl font-bold text-white">
              {hi ? "वकील सत्यापन और संचालन" : "Bar Council Verification & Operations"}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#d8d5ce]">
              {hi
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
              <div className="flex items-center gap-2 text-sm font-bold text-[#111111]">
                <KeyRound size={18} className="text-[#762b3c]" aria-hidden="true" />
                <span>{hi ? "एडमिन सुरक्षा कुंजी दर्ज करें" : "Enter Administrator Security Key"}</span>
              </div>
              <p className="text-xs text-slate-500">
                {hi
                  ? "अधिकृत कानूनकोश प्रशासक अपनी सुरक्षा कुंजी या स्वीकृत एडमिन ईमेल का उपयोग करके कंसोल खोल सकते हैं।"
                  : "Authorized KanoonKOSH administrators may unlock the governance console using their security key or approved administrator email."}
              </p>
              <input
                type="password"
                required
                className="input text-xs sm:text-sm"
                placeholder={hi ? "प्रशासक सुरक्षा कुंजी दर्ज करें" : "Enter administrator security key"}
                aria-label={hi ? "प्रशासक सुरक्षा कुंजी" : "Administrator security key"}
                value={adminKeyInput}
                onChange={(e) => setAdminKeyInput(e.target.value)}
              />
              <button type="submit" className="btn-primary w-full py-2.5 text-xs font-bold">
                {lang === "HI" ? "एडमिन कंसोल खोलें" : "Unlock Admin Workspace"}
              </button>
            </form>
            <div className="border-t border-slate-100 pt-3 text-center space-y-2">
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setEmailMode(true);
                }}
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
      variant="admin"
      roleLabel={hi ? "प्लेटफ़ॉर्म एडमिन" : "Platform Admin"}
      workspaceTitle={hi ? "वकील सत्यापन और सहायता प्रबंधन" : "Lawyer Verification & Governance Console"}
      workspaceSubtitle={
        hi
          ? "बार काउंसिल KYC प्रमाणपत्र जांचें, कानूनी अपडेट प्रकाशित करें और प्लेटफ़ॉर्म की निगरानी करें"
          : "Review Bar Council KYC credentials, publish legal updates, and monitor platform inquiries"
      }
      navItems={getAdminWorkspaceNav(lang, {
        lawyers: overview?.lawyersPending,
        contacts: overview?.contactsNew,
        rolls: overview?.rollsCount,
        monitoring:
          (overview?.openImpersonationReportsCount ?? 0) +
          (overview?.reverificationRequestsCount ?? 0),
        publicData: publicOverview?.stats?.openRequests,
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
            {/* Automated Verification Intelligence Overview Metrics */}
            {overview === undefined ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="kanoon-card animate-pulse space-y-2">
                    <div className="h-3 w-28 rounded bg-slate-200" />
                    <div className="h-7 w-16 rounded bg-slate-200" />
                    <div className="h-3 w-36 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "प्राप्त आवेदन" : "Applications Received"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-[#081a33]">{overview.lawyersTotal}</p>
                    <p className="text-[11px] text-slate-500">
                      {overview.lawyersPending} {hi ? "लंबित" : "pending"} · {overview.lawyersApproved}{" "}
                      {hi ? "स्वीकृत" : "approved"} · {overview.lawyersRevoked} {hi ? "रद्द" : "revoked"}
                    </p>
                  </div>
                  <div className="kanoon-card border-emerald-200 bg-emerald-50/40">
                    <p className="text-[11px] font-bold uppercase text-emerald-700">
                      {hi ? "AI सत्यापित (उच्च विश्वास)" : "AI Verified (High Confidence)"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-emerald-700">{overview.aiVerifiedCount}</p>
                    <p className="text-[11px] text-emerald-800/80">
                      {hi ? "आधिकारिक रोल व पहचान मेल खाते हैं" : "Official roll & identity aligned"}
                    </p>
                  </div>
                  <div className="kanoon-card border-amber-200 bg-amber-50/40">
                    <p className="text-[11px] font-bold uppercase text-amber-800">
                      {hi ? "मानवीय समीक्षा आवश्यक" : "Human Review Required"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-amber-700">
                      {overview.aiNeedsReviewCount + overview.aiUnableToVerifyCount}
                    </p>
                    <p className="text-[11px] text-amber-900/80">
                      {overview.aiNeedsReviewCount} {hi ? "समीक्षा" : "review"} ·{" "}
                      {overview.aiUnableToVerifyCount} {hi ? "स्रोत अनुपलब्ध" : "source unavailable"}
                    </p>
                  </div>
                  <div className="kanoon-card border-rose-200 bg-rose-50/40">
                    <p className="text-[11px] font-bold uppercase text-rose-700">
                      {hi ? "जोखिम व विफलता संकेत" : "Risk & Failure Flags"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-rose-700">{overview.aiFailedCount}</p>
                    <p className="text-[11px] text-rose-800/80">
                      {overview.duplicateEnrolments} {hi ? "डुप्लिकेट" : "duplicates"} ·{" "}
                      {overview.suspiciousDocsCount} {hi ? "संदिग्ध" : "suspicious"} ·{" "}
                      {overview.openImpersonationReportsCount} {hi ? "रिपोर्ट" : "reports"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {actionNotice && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800"
              >
                {actionNotice}
              </div>
            )}

            {actionError && (
              <FriendlyErrorBanner
                error={actionError}
                lang={lang}
                onDismiss={() => setActionError(null)}
              />
            )}

            {/* Tab 1: Automated Verification Queue & Consolidated Reports */}
            {activeTab === "lawyers" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <div className="text-xs text-emerald-950">
                    <p className="font-black">
                      {hi ? "स्वचालित फ़ास्ट-ट्रैक अनुमोदन वर्कफ़्लो" : "Automated Fast-Track Approval Workflow"}
                    </p>
                    <p className="opacity-85">
                      {hi
                        ? "जिन आवेदनों के आधिकारिक बार काउंसिल रिकॉर्ड उच्च विश्वास स्तर पर मेल खाते हैं, उन्हें अंतिम प्रशासक नियंत्रण के साथ एक साथ स्वीकृत किया जा सकता है।"
                        : "Applications whose official Bar Council records & credentials matched at High Confidence can be approved in bulk while retaining final human Administrator authority."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setActionError(null);
                      try {
                        const res = await bulkApprove({
                          ...(activeKey ? { adminKey: activeKey } : {}),
                        });
                        setActionNotice(
                          hi
                            ? `${res.approvedCount} उच्च-विश्वास सत्यापित आवेदन स्वीकृत किए गए।`
                            : `Fast-track approved ${res.approvedCount} High-Confidence verified application(s).`,
                        );
                      } catch (err) {
                        setActionError(toUserFriendlyError(err));
                      }
                    }}
                    className="btn-primary text-xs py-2 px-4 shrink-0 inline-flex items-center gap-1.5"
                  >
                    <Sparkles size={14} aria-hidden="true" />{" "}
                    {hi
                      ? `AI-सत्यापित कतार स्वीकृत करें (${overview?.aiVerifiedCount ?? 0})`
                      : `Bulk Approve AI-Verified Queue (${overview?.aiVerifiedCount ?? 0})`}
                  </button>
                </div>

                <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
                  <div className="relative flex-1 max-w-md">
                    <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <input
                      className="input !pl-9 text-xs"
                      placeholder={
                        hi
                          ? "वकील नाम, BCI संख्या, शहर या ईमेल से खोजें..."
                          : "Search by advocate name, BCI No., city, or email..."
                      }
                      aria-label={hi ? "वकील आवेदन खोजें" : "Search advocate applications"}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div
                    className="flex flex-wrap gap-1.5"
                    role="tablist"
                    aria-label={hi ? "आवेदन स्थिति फ़िल्टर" : "Application status filters"}
                  >
                    {(
                      [
                        { id: "all", label: hi ? "सभी" : "All" },
                        { id: "ai_verified", label: hi ? "AI सत्यापित" : "Verified (High Conf)" },
                        { id: "needs_review", label: hi ? "समीक्षा आवश्यक" : "Needs Review" },
                        { id: "verification_failed", label: hi ? "विफल" : "Failed" },
                        { id: "unable_to_verify", label: hi ? "स्रोत अनुपलब्ध" : "Source Unavailable" },
                        { id: "reverification", label: hi ? "पुनः सत्यापन" : "Re-verification" },
                        { id: "pending", label: hi ? "लंबित एडमिन" : "Pending Admin" },
                        { id: "under_review", label: hi ? "समीक्षाधीन" : "Under Review" },
                        { id: "more_info_required", label: hi ? "अतिरिक्त जानकारी" : "More Info Required" },
                        { id: "approved", label: hi ? "स्वीकृत" : "Approved" },
                        { id: "rejected", label: hi ? "अस्वीकृत" : "Rejected" },
                        { id: "revoked", label: hi ? "निरस्त (Revoked)" : "Revoked" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        role="tab"
                        aria-selected={lawyerFilter === f.id}
                        onClick={() => setLawyerFilter(f.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                          lawyerFilter === f.id
                            ? "bg-blue-600 text-white"
                            : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  {filteredLawyers.map((lp: any) => {
                    const rep = lp.latestReport;
                    const aiSt = lp.aiVerificationStatus || "pending";
                    const isExpanded = expandedReportId === lp._id;
                    return (
                      <div key={lp._id} className="kanoon-card space-y-3">
                        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
                          <div className="flex items-start gap-3">
                            {lp.photoUrl ? (
                              <img
                                src={lp.photoUrl}
                                alt={lp.displayName}
                                className="h-14 w-14 rounded-xl object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-black text-slate-600">
                                {(lp.displayName || "AD").slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-black text-[#081a33]">{lp.displayName}</h3>
                                {lp.verified ? (
                                  <span className="badge-success text-[10px]">
                                    <CheckCircle2 size={11} className="mr-1" aria-hidden="true" />{" "}
                                    {hi ? "एडमिन स्वीकृत" : "Admin Approved"}
                                  </span>
                                ) : lp.verificationStatus === "revoked" ? (
                                  <span className="rounded-full bg-rose-200 px-2.5 py-0.5 text-[10px] font-bold text-rose-900">
                                    {hi ? "निरस्त" : "Revoked"}
                                  </span>
                                ) : lp.verificationStatus === "rejected" ? (
                                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700 inline-flex items-center gap-1">
                                    <XCircle size={11} aria-hidden="true" /> {hi ? "अस्वीकृत" : "Rejected"}
                                  </span>
                                ) : lp.verificationStatus === "more_info_required" ? (
                                  <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[10px] font-bold text-orange-800">
                                    {hi ? "अतिरिक्त जानकारी आवश्यक" : "More Info Required"}
                                  </span>
                                ) : lp.verificationStatus === "under_review" ? (
                                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-blue-800">
                                    {hi ? "समीक्षाधीन" : "Under Review"}
                                  </span>
                                ) : (
                                  <span className="badge-gold text-[10px]">
                                    <Clock size={11} className="mr-1" aria-hidden="true" />{" "}
                                    {hi ? "अंतिम निर्णय लंबित" : "Pending Final Decision"}
                                  </span>
                                )}
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                    aiSt === "verified"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : aiSt === "verification_failed"
                                        ? "bg-rose-100 text-rose-800"
                                        : aiSt === "unable_to_verify"
                                          ? "bg-slate-200 text-slate-700"
                                          : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {hi ? "AI निर्णय:" : "AI Decision:"} {aiSt.replace("_", " ")}
                                  {lp.aiConfidenceScore !== undefined ? ` (${lp.aiConfidenceScore}%)` : ""}
                                </span>
                                {lp.impersonationFlagged && (
                                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                    {hi ? "नकल चेतावनी" : "Impersonation Alert"} ({lp.impersonationReportsCount || 1})
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600">
                                {hi ? "नामांकन:" : "Enrolment:"} <strong>{lp.bciEnrolmentNo || "—"}</strong> (
                                {lp.enrolmentYear || (hi ? "वर्ष अनुपलब्ध" : "Year N/A")}) ·{" "}
                                {lp.stateBarCouncil || (hi ? "राज्य बार अनुपलब्ध" : "State Bar N/A")} · DOB:{" "}
                                {lp.dateOfBirth || "N/A"} · {lp.city || "City N/A"}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {lp.email} {lp.phone ? `· ${lp.phone}` : ""}
                                {lp.aibeQualifyingStatus ? ` · AIBE: ${lp.aibeQualifyingStatus}${lp.aibeCertificateNumber ? ` (${lp.aibeCertificateNumber})` : ""}` : ""}
                              </p>

                              {/* Uploaded Evidence Links */}
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {lp.govIdUrl && (
                                  <a href={lp.govIdUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700">
                                    <ExternalLink size={11} aria-hidden="true" /> {hi ? "सरकारी ID" : "Govt ID"}
                                  </a>
                                )}
                                {lp.barCertificateUrl && (
                                  <a href={lp.barCertificateUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                                    <ExternalLink size={11} aria-hidden="true" /> {hi ? "नामांकन प्रमाणपत्र" : "Enrolment Cert"}
                                  </a>
                                )}
                                {lp.barIdCardUrl && (
                                  <a href={lp.barIdCardUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                                    <ExternalLink size={11} aria-hidden="true" /> {hi ? "बार ID कार्ड" : "Bar ID Card"}
                                  </a>
                                )}
                                {lp.copUrl && (
                                  <a href={lp.copUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                                    <ExternalLink size={11} aria-hidden="true" /> {hi ? "COP प्रमाणपत्र" : "COP Cert"}
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setExpandedReportId(isExpanded ? null : lp._id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-50"
                                >
                                  <Sparkles size={11} aria-hidden="true" />{" "}
                                  {isExpanded
                                    ? hi
                                      ? "सत्यापन रिपोर्ट छुपाएं"
                                      : "Hide Verification Report"
                                    : hi
                                      ? "समेकित रिपोर्ट देखें"
                                      : "View Consolidated Report"}
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={busyActionId === lp._id}
                              onClick={async () => {
                                setBusyActionId(lp._id);
                                try {
                                  await triggerAiVerify({
                                    ...(activeKey ? { adminKey: activeKey } : {}),
                                    lawyerProfileId: lp._id,
                                  });
                                } catch (err) {
                                  setActionError(toUserFriendlyError(err));
                                } finally {
                                  setBusyActionId(null);
                                }
                              }}
                              className="btn-outline text-xs py-2 px-3 inline-flex items-center gap-1"
                            >
                              <RefreshCw size={12} className={busyActionId === lp._id ? "animate-spin" : ""} aria-hidden="true" />
                              <span>{hi ? "AI जांच चलाएं" : "Run AI Check"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDecision(lp._id, "approved")}
                              className="btn-primary text-xs py-2 px-3.5"
                            >
                              {lp.verificationStatus === "revoked"
                                ? hi
                                  ? "पुनः बहाल करें"
                                  : "Reinstate"
                                : hi
                                  ? "स्वीकृत व सत्यापित करें"
                                  : "Approve & Verify"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDecision(lp._id, "under_review")}
                              className="btn-outline text-xs py-2 px-3 text-blue-700"
                            >
                              {hi ? "समीक्षाधीन करें" : "Mark Under Review"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDecision(lp._id, "more_info_required")}
                              className="btn-outline text-xs py-2 px-3 text-amber-700"
                            >
                              {hi ? "जानकारी मांगें" : "Request Info"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDecision(lp._id, "rejected")}
                              className="btn-outline text-xs py-2 px-3 text-red-600"
                            >
                              {hi ? "अस्वीकार करें" : "Reject"}
                            </button>
                            {lp.verified && (
                              <button
                                type="button"
                                onClick={() => void handleDecision(lp._id, "revoked")}
                                className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
                              >
                                {hi ? "निरस्त करें" : "Revoke"}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Consolidated Verification Intelligence Report Drawer */}
                        {isExpanded && (
                          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 space-y-3 text-xs">
                            {!rep ? (
                              <p className="text-slate-500">
                                {hi
                                  ? 'अभी तक कोई स्वचालित जांच रिपोर्ट तैयार नहीं हुई है। ऊपर "AI जांच चलाएं" पर क्लिक करें।'
                                  : 'No automated screening report generated yet. Click "Run AI Check" above.'}
                              </p>
                            ) : (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                                  <span className="font-black text-[#081a33]">
                                    {hi ? "समेकित सत्यापन रिपोर्ट" : "Consolidated Verification Report"} ({rep.runType.toUpperCase()})
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    {hi ? "सहायक विश्वास स्कोर:" : "Supporting Confidence Score:"}{" "}
                                    <strong>{rep.confidenceScore}%</strong> (
                                    {hi
                                      ? "केवल सहायक संकेतक — अंतिम निर्णय मानव प्रशासक का होगा"
                                      : "Supporting indicator only — human Administrator final authority"}
                                    )
                                  </span>
                                </div>
                                <p className="text-slate-700 font-medium">{rep.aiSummary}</p>

                                <div className="grid gap-3 md:grid-cols-3">
                                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-blue-700">
                                      {hi ? "1. AI दस्तावेज़ विश्लेषण" : "1. AI Document Intelligence"}
                                    </p>
                                    <p>{hi ? "निकाला गया नामांकन:" : "Extracted Enrolment:"} <strong>{rep.extractedFields?.enrolmentNo || "—"}</strong></p>
                                    <p>{hi ? "बार काउंसिल:" : "Bar Council:"} <strong>{rep.extractedFields?.barCouncilName || "—"}</strong></p>
                                    <p>{hi ? "प्रमाणपत्र संख्या:" : "Certificate No:"} <strong>{rep.extractedFields?.certificateNo || "—"}</strong></p>
                                    <p>
                                      {hi ? "पाए गए दस्तावेज़:" : "Detected Docs:"}{" "}
                                      {(rep.extractedFields?.documentTypesDetected || []).join(", ") ||
                                        (hi ? "कोई नहीं मिला" : "None extracted")}
                                    </p>
                                    {rep.extractedFields?.missingFields?.length > 0 && (
                                      <p className="text-amber-700 font-semibold">
                                        {hi ? "अपूर्ण:" : "Missing:"} {rep.extractedFields.missingFields.join(", ")}
                                      </p>
                                    )}
                                  </div>

                                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-emerald-700">
                                      {hi ? "2. आधिकारिक बार काउंसिल मिलान" : "2. Official Bar Council Match"}
                                    </p>
                                    <p>{hi ? "स्रोत:" : "Source:"} <strong>{rep.officialRecordMatch?.sourceName}</strong></p>
                                    <p>
                                      {hi ? "स्रोत उपलब्धता:" : "Source Available:"}{" "}
                                      <strong>
                                        {rep.officialRecordMatch?.sourceAvailable
                                          ? hi
                                            ? "हाँ"
                                            : "Yes"
                                          : hi
                                            ? "अनुपलब्ध / केवल मैन्युअल"
                                            : "Unavailable / Manual Only"}
                                      </strong>
                                    </p>
                                    {rep.officialRecordMatch?.officialName && (
                                      <p>{hi ? "आधिकारिक नाम:" : "Official Name:"} <strong>{rep.officialRecordMatch.officialName}</strong></p>
                                    )}
                                    {rep.officialRecordMatch?.officialStatus && (
                                      <p>{hi ? "आधिकारिक स्थिति:" : "Official Status:"} <strong className="uppercase">{rep.officialRecordMatch.officialStatus}</strong></p>
                                    )}
                                    <p>{hi ? "नाम मिलान स्कोर:" : "Name Match Score:"} <strong>{rep.authenticityIndicators?.nameMatchScore}%</strong></p>
                                    {rep.officialRecordMatch?.sourceUrl && (
                                      <a
                                        href={rep.officialRecordMatch.sourceUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                                      >
                                        <ExternalLink size={11} aria-hidden="true" />{" "}
                                        {hi ? "आधिकारिक बार पोर्टल खोलें" : "Open Official Bar Portal"}
                                      </a>
                                    )}
                                  </div>

                                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-rose-700">
                                      {hi ? "3. विसंगतियां व धोखाधड़ी संकेत" : "3. Discrepancies & Fraud Signals"}
                                    </p>
                                    <p className="text-[11px] text-slate-600">{rep.authenticityIndicators?.nameVariationNote}</p>
                                    <p className="text-[11px] text-slate-600">{rep.authenticityIndicators?.photoComparisonNote}</p>
                                    {rep.discrepancies?.length > 0 ? (
                                      <ul className="text-rose-700 font-semibold space-y-0.5 pt-1">
                                        {rep.discrepancies.map((d: string, i: number) => (
                                          <li key={i}>• {d}</li>
                                        ))}
                                      </ul>
                                    ) : (
                                      <p className="text-emerald-700 font-bold pt-1">
                                        {hi ? "कोई विसंगति नहीं मिली।" : "Zero discrepancies detected."}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {lp.verificationHistory?.length > 0 && (
                                  <div className="border-t border-slate-200 pt-2 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-slate-500">
                                      {hi ? "सत्यापन एवं स्थिति ऑडिट इतिहास" : "Verification & Status Audit History"}
                                    </p>
                                    {lp.verificationHistory.slice(0, 4).map((ev: any) => (
                                      <div key={ev._id} className="text-[11px] text-slate-600">
                                        • <strong>{ev.title}</strong> — {ev.detail} ({new Date(ev.createdAt).toLocaleDateString("en-IN")})
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        <input
                          className="input text-xs"
                          placeholder={
                            hi
                              ? "प्रशासक सत्यापन टिप्पणी / निरस्तीकरण कारण (अधिवक्ता को दिखाई देगा)"
                              : "Administrator verification remarks / revocation reason (visible to advocate)"
                          }
                          aria-label={hi ? "प्रशासक सत्यापन टिप्पणी" : "Administrator verification remarks"}
                          value={lawyerRemarks[lp._id] ?? lp.verificationRemarks ?? ""}
                          onChange={(e) =>
                            setLawyerRemarks({ ...lawyerRemarks, [lp._id]: e.target.value })
                          }
                        />
                      </div>
                    );
                  })}
                  {filteredLawyers.length === 0 && (
                    <div className="kanoon-card py-10 text-center text-xs text-slate-500">
                      {hi
                        ? "इस फ़िल्टर में कोई मेल खाने वाला अधिवक्ता आवेदन नहीं मिला।"
                        : "No matching advocate applications in this filter."}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 2: Official State Bar Council Rolls Manager */}
            {activeTab === "rolls" && (
              <div className="space-y-5">
                <div className="kanoon-card flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-[#081a33] flex items-center gap-2">
                      <Landmark size={17} className="text-blue-600" aria-hidden="true" />
                      {hi
                        ? "अनुमत राज्य बार काउंसिल रोल रजिस्ट्री"
                        : "Permitted State Bar Council Roll Registry"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {hi
                        ? "स्वचालित बार सत्यापन इंजन द्वारा उपयोग किए जाने वाले आधिकारिक राज्य बार काउंसिल रिकॉर्ड (प्रतिबंधित पोर्टल या CAPTCHA कभी बायपास नहीं करता)।"
                        : "Authoritative / permitted State Bar Council records used by the Automated Bar Verification Engine (never bypasses restricted portals or CAPTCHAs)."}
                    </p>
                  </div>
                  {process.env.NEXT_PUBLIC_PRODUCTION_STRICT !== "true" && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await seedSampleRolls({
                          ...(activeKey ? { adminKey: activeKey } : {}),
                        });
                        setActionNotice(
                          hi
                            ? `${res.inserted} नमूना राज्य बार काउंसिल रोल रिकॉर्ड लोड किए गए।`
                            : `Loaded ${res.inserted} sample official State Bar Council roll records.`,
                        );
                      }}
                      className="btn-primary text-xs"
                    >
                      {hi
                        ? "नमूना बार रोल्स लोड करें (राजस्थान / दिल्ली / महाराष्ट्र)"
                        : "Load Sample Bar Rolls (Rajasthan / Delhi / Maharashtra)"}
                    </button>
                  )}
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!rollEnrol.trim() || !rollName.trim()) return;
                    await addBarRoll({
                      ...(activeKey ? { adminKey: activeKey } : {}),
                      stateBarCouncil: rollCouncil,
                      enrolmentNo: rollEnrol,
                      advocateName: rollName,
                      enrolmentYear: Number(rollYear) || 2020,
                      status: rollStatus,
                    });
                    setRollEnrol("");
                    setRollName("");
                    setActionNotice(
                      hi
                        ? "आधिकारिक बार काउंसिल रोल प्रविष्टि सहेजी गई।"
                        : "Official Bar Council roll entry saved.",
                    );
                  }}
                  className="kanoon-card space-y-3"
                >
                  <h3 className="text-sm font-black text-[#081a33]">
                    {hi ? "आधिकारिक रोल रिकॉर्ड जोड़ें / सिंक करें" : "Add / Sync Authoritative Roll Record"}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-5">
                    <input className="input text-xs" value={rollCouncil} onChange={(e) => setRollCouncil(e.target.value)} placeholder={hi ? "राज्य बार काउंसिल" : "State Bar Council"} aria-label={hi ? "राज्य बार काउंसिल" : "State Bar Council"} />
                    <input required className="input text-xs uppercase" value={rollEnrol} onChange={(e) => setRollEnrol(e.target.value)} placeholder={hi ? "नामांकन (जैसे R/2045/2018)" : "Enrolment (e.g. R/2045/2018)"} aria-label={hi ? "नामांकन संख्या" : "Enrolment number"} />
                    <input required className="input text-xs" value={rollName} onChange={(e) => setRollName(e.target.value)} placeholder={hi ? "अधिवक्ता का आधिकारिक नाम" : "Official Advocate Name"} aria-label={hi ? "अधिवक्ता नाम" : "Advocate name"} />
                    <input type="number" className="input text-xs" value={rollYear} onChange={(e) => setRollYear(e.target.value)} placeholder={hi ? "वर्ष" : "Year"} aria-label={hi ? "नामांकन वर्ष" : "Enrolment year"} />
                    <select aria-label={hi ? "रोल स्थिति" : "Roll status"} className="input text-xs" value={rollStatus} onChange={(e) => setRollStatus(e.target.value as any)}>
                      <option value="active">{hi ? "सक्रिय (Active)" : "Active"}</option>
                      <option value="suspended">{hi ? "निलंबित (Suspended)" : "Suspended"}</option>
                      <option value="removed">{hi ? "हटाया गया (Removed)" : "Removed"}</option>
                      <option value="inactive">{hi ? "निष्क्रिय (Inactive)" : "Inactive"}</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-outline text-xs">
                    {hi ? "रोल प्रविष्टि सहेजें" : "Save Roll Entry"}
                  </button>
                </form>

                <div className="space-y-2">
                  {(barRolls ?? []).map((r: any) => (
                    <div key={r._id} className="kanoon-card flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-black text-[#081a33]">{r.advocateName}</span>{" "}
                        <span className="badge text-[10px] ml-1">{r.enrolmentNo}</span>
                        <p className="text-[11px] text-slate-500">
                          {r.stateBarCouncil} · {hi ? "नामांकन वर्ष:" : "Enrolment Year:"} {r.enrolmentYear}
                          {r.copNumber ? ` · COP: ${r.copNumber}` : ""}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          r.status === "active"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Continuous Monitoring & Impersonation Reports */}
            {activeTab === "monitoring" && (
              <div className="space-y-4">
                <div className="kanoon-card">
                  <h2 className="text-base font-black text-[#081a33] flex items-center gap-2">
                    <AlertTriangle size={16} className="text-amber-600" aria-hidden="true" />
                    {hi
                      ? "नकल रिपोर्ट व निरंतर स्थिति निगरानी"
                      : "Impersonation Reports & Continuous Status Monitoring"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {hi
                      ? "दैनिक पृष्ठभूमि जांच दस्तावेज़ समाप्ति, बार काउंसिल निलंबन और उपयोगकर्ता द्वारा दर्ज संदिग्ध पहचान रिपोर्ट की निगरानी करती है।"
                      : "Daily background sweeps monitor document expiry, Bar Council status suspensions, and user-reported impersonation concerns."}
                  </p>
                </div>

                {(impersonationReports ?? []).length === 0 ? (
                  <div className="kanoon-card py-10 text-center text-xs text-slate-500">
                    {hi ? "अभी कोई नकल रिपोर्ट दर्ज नहीं हुई है।" : "No impersonation reports filed."}
                  </div>
                ) : (
                  (impersonationReports ?? []).map((rep: any) => (
                    <div key={rep._id} className="kanoon-card space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-[#081a33]">
                            {hi ? "लक्षित नाम:" : "Target:"} {rep.lawyerName}
                          </span>
                          <span className="badge-gold text-[10px] uppercase ml-2">{rep.status}</span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(rep.createdAt).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <p className="font-semibold text-rose-700">{rep.reason}</p>
                      <p className="text-slate-600">{rep.details}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            void resolveImpersonation({
                              ...(activeKey ? { adminKey: activeKey } : {}),
                              reportId: rep._id,
                              status: "investigating",
                            })
                          }
                          className="btn-outline py-1 px-2.5 text-[11px]"
                        >
                          {hi ? "जांच में रखें" : "Mark Investigating"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void resolveImpersonation({
                              ...(activeKey ? { adminKey: activeKey } : {}),
                              reportId: rep._id,
                              status: "resolved",
                            })
                          }
                          className="btn-primary py-1 px-2.5 text-[11px]"
                        >
                          {hi ? "समाधान करें" : "Resolve"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void resolveImpersonation({
                              ...(activeKey ? { adminKey: activeKey } : {}),
                              reportId: rep._id,
                              status: "dismissed",
                            })
                          }
                          className="btn-outline py-1 px-2.5 text-[11px]"
                        >
                          {hi ? "खारिज करें" : "Dismiss"}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Phase 3: Public Discovery Governance, Sources, Dedup & Correction Requests */}
            {activeTab === "public_data" && (
              <div className="space-y-6">
                {/* Summary KPIs */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "स्वीकृत स्रोत" : "Approved Sources"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-[#081a33]">
                      {publicOverview?.stats?.enabledSources ?? 0} / {publicOverview?.stats?.totalSources ?? 0}
                    </p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "सक्रिय बाह्य सूचियां" : "Active External Listings"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-blue-700">
                      {publicOverview?.stats?.activeListings ?? 0}
                    </p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "पुराने (>180 दिन)" : "Outdated (>180d)"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-amber-600">
                      {publicOverview?.stats?.outdatedListings ?? 0}
                    </p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "डुप्लिकेट / हटाए गए" : "Duplicates / Removed"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-slate-700">
                      {(publicOverview?.stats?.duplicateListings ?? 0) +
                        (publicOverview?.stats?.removedListings ?? 0)}
                    </p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "सुधार / हटाने के अनुरोध" : "Correction / Removal"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-rose-700">
                      {publicOverview?.stats?.openRequests ?? 0} {hi ? "लंबित" : "open"}
                    </p>
                  </div>
                </div>

                {/* Source Registry & Collection Actions */}
                <div className="kanoon-card space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-black text-[#081a33] flex items-center gap-2">
                        <Globe size={16} className="text-blue-600" aria-hidden="true" />
                        <span>
                          {hi
                            ? "स्वीकृत सार्वजनिक स्रोत रजिस्ट्री और संग्रह नीतियां"
                            : "Approved Public Source Registry & Collection Policies"}
                        </span>
                      </h2>
                      <p className="text-xs text-slate-500">
                        {hi
                          ? "अधिकृत सार्वजनिक डायरेक्टरी, रिफ्रेश शेड्यूल, स्रोत विश्वसनीयता और त्रुटि रिपोर्ट प्रबंधित करें।"
                          : "Manage authorized public directories, refresh schedules, source reliability, and error reporting."}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {process.env.NEXT_PUBLIC_PRODUCTION_STRICT !== "true" && (
                        <button
                          type="button"
                          onClick={async () => {
                            setActionError(null);
                            setActionNotice(null);
                            try {
                              const res = await seedPublicDemo({
                                ...(activeKey ? { adminKey: activeKey } : {}),
                              });
                              setActionNotice(
                                hi
                                  ? `${res.seededSources} नमूना स्रोत और ${res.seededListings} सार्वजनिक वकील रिकॉर्ड जोड़े गए।`
                                  : `Seeded ${res.seededSources} sample sources and ${res.seededListings} public advocate records.`,
                              );
                            } catch (err) {
                              setActionError(toUserFriendlyError(err));
                            }
                          }}
                          className="btn-outline text-xs py-2 px-3"
                        >
                          {hi ? "नमूना स्रोत लोड करें" : "Load Sample Approved Sources"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          setBusyActionId("public-refresh");
                          setActionError(null);
                          setActionNotice(null);
                          try {
                            const res = await triggerPublicRefresh({
                              ...(activeKey ? { adminKey: activeKey } : {}),
                            });
                            setActionNotice(
                              hi
                                ? `संग्रह रिफ्रेश पूर्ण (${res.refreshed} बाह्य फ़ीड अपडेट हुए)।`
                                : `Scheduled collection sweep completed (${res.refreshed} external feeds refreshed, stale flags synced).`,
                            );
                          } catch (err) {
                            setActionError(toUserFriendlyError(err));
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        disabled={busyActionId === "public-refresh"}
                        className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
                      >
                        <RefreshCw size={12} aria-hidden="true" />
                        <span>
                          {busyActionId === "public-refresh"
                            ? hi
                              ? "सिंक चल रहा है..."
                              : "Running Sweep..."
                            : hi
                              ? "संग्रह रिफ्रेश चलाएं"
                              : "Run Collection Refresh"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Register New Source */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setActionError(null);
                      setActionNotice(null);
                      try {
                        await upsertPublicSource({
                          ...(activeKey ? { adminKey: activeKey } : {}),
                          sourceName: srcName,
                          jurisdictionState: srcState,
                          courtScope: srcCourt || undefined,
                          sourceUrl: srcUrl,
                          collectionPolicy: srcPolicy,
                          collectionMethod: srcMethod,
                          reliabilityScore: Number(srcReliability) || 80,
                          refreshIntervalHours: Number(srcInterval) || 168,
                          enabled: true,
                        });
                        setSrcName("");
                        setSrcCourt("");
                        setSrcUrl("");
                        setActionNotice(
                          hi ? "स्वीकृत सार्वजनिक स्रोत पंजीकृत हो गया।" : "Approved public source registered.",
                        );
                      } catch (err) {
                        setActionError(toUserFriendlyError(err));
                      }
                    }}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                  >
                    <p className="text-xs font-black text-[#081a33]">
                      {hi ? "नया स्वीकृत सार्वजनिक डायरेक्टरी स्रोत जोड़ें" : "Add Approved Public Directory Source"}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <input
                        required
                        className="input text-xs bg-white sm:col-span-2"
                        placeholder={hi ? "स्रोत का नाम (जैसे दिल्ली बार रोस्टर)" : "Source Name (e.g. Delhi Bar Association Roster)"}
                        value={srcName}
                        onChange={(e) => setSrcName(e.target.value)}
                      />
                      <input
                        required
                        className="input text-xs bg-white"
                        placeholder={hi ? "राज्य" : "Jurisdiction State"}
                        value={srcState}
                        onChange={(e) => setSrcState(e.target.value)}
                      />
                      <input
                        className="input text-xs bg-white"
                        placeholder={hi ? "न्यायालय क्षेत्र" : "Court Scope"}
                        value={srcCourt}
                        onChange={(e) => setSrcCourt(e.target.value)}
                      />
                      <input
                        required
                        type="url"
                        className="input text-xs bg-white sm:col-span-2"
                        placeholder={hi ? "स्रोत HTTPS URL" : "Source HTTPS URL"}
                        value={srcUrl}
                        onChange={(e) => setSrcUrl(e.target.value)}
                      />
                      <select
                        aria-label={hi ? "संग्रह विधि" : "Collection method"}
                        className="input text-xs bg-white"
                        value={srcMethod}
                        onChange={(e) => setSrcMethod(e.target.value as any)}
                      >
                        <option value="manual_import">{hi ? "मैन्युअल / स्वीकृत एक्सट्रैक्ट" : "Manual / Approved Extract"}</option>
                        <option value="approved_feed">{hi ? "स्वीकृत JSON / टेक्स्ट फ़ीड" : "Approved JSON / Text Feed"}</option>
                        <option value="api_endpoint">{hi ? "आधिकारिक खुला एंडपॉइंट" : "Official Open Endpoint"}</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        className="input text-xs bg-white"
                        placeholder={hi ? "विश्वसनीयता (0-100)" : "Reliability (0-100)"}
                        value={srcReliability}
                        onChange={(e) => setSrcReliability(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <input
                        required
                        className="input text-xs bg-white sm:col-span-3"
                        placeholder={hi ? "संग्रह नीति और स्रोत श्रेय शर्तें" : "Collection Policy & Attribution Terms"}
                        value={srcPolicy}
                        onChange={(e) => setSrcPolicy(e.target.value)}
                      />
                      <button type="submit" className="btn-primary text-xs py-2">
                        {hi ? "स्रोत सहेजें" : "Save Source"}
                      </button>
                    </div>
                  </form>

                  {/* Registered Sources Table */}
                  <div className="space-y-2.5">
                    {(publicOverview?.sources ?? []).map((s: any) => (
                      <div key={s._id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-black text-[#081a33]">{s.sourceName}</p>
                            <p className="text-[11px] text-slate-500">
                              {s.jurisdictionState} · {hi ? "विधि:" : "Method:"} <strong>{s.collectionMethod}</strong> ·{" "}
                              {hi ? "विश्वसनीयता:" : "Reliability:"}{" "}
                              <strong>
                                {s.reliabilityTier} ({s.reliabilityScore}%)
                              </strong>{" "}
                              · {hi ? "रिकॉर्ड:" : "Records:"} <strong>{s.recordsCount ?? 0}</strong>
                            </p>
                            <p className="text-[11px] text-slate-600 mt-0.5">{s.collectionPolicy}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {s.lastError ? (
                              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                {hi ? "त्रुटि:" : "Error:"} {s.lastError}
                              </span>
                            ) : (
                              <span className="badge-success text-[10px]">
                                {s.changeDetected
                                  ? hi
                                    ? "अंतिम रन में अपडेट"
                                    : "Updated on last run"
                                  : hi
                                    ? "स्वस्थ"
                                    : "Healthy"}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setImportSourceId(importSourceId === s._id ? "" : s._id)}
                              className="btn-outline py-1 px-2.5 text-[11px]"
                            >
                              {hi ? "नॉर्मलाइज़्ड बैच आयात करें" : "Import Normalized Batch"}
                            </button>
                          </div>
                        </div>

                        {importSourceId === s._id && (
                          <div className="rounded-xl bg-slate-50 p-3 space-y-2 border border-slate-200">
                            <p className="text-[11px] font-bold text-slate-700">
                              {hi
                                ? "JSON सारणी या पाइप-सेपरेटेड पंक्तियां पेस्ट करें:"
                                : "Paste JSON array or Pipe-delimited lines"}{" "}
                              (<code>Full Name | State | City | Enrolment | Court1;Court2 | Area1;Area2 | Address | Phone | URL</code>)
                            </p>
                            <textarea
                              rows={3}
                              className="input text-xs bg-white font-mono"
                              placeholder="Adv. Ananya Joshi | Rajasthan | Jaipur | R/999/2018 | Rajasthan High Court | Civil Law | Chamber 9 Jaipur | +91-141-2000000 | https://example.org"
                              value={importPayload}
                              onChange={(e) => setImportPayload(e.target.value)}
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  setActionError(null);
                                  setActionNotice(null);
                                  try {
                                    const res = await importPublicPayload({
                                      ...(activeKey ? { adminKey: activeKey } : {}),
                                      sourceId: s._id,
                                      payloadText: importPayload,
                                    });
                                    setImportPayload("");
                                    setImportSourceId("");
                                    setActionNotice(
                                      hi
                                        ? `आयात पूर्ण: ${res.insertedOrUpdated} जोड़े/अपडेट हुए, ${res.duplicatesSkipped} डुप्लिकेट रोके गए।`
                                        : `Imported: ${res.insertedOrUpdated} updated/added, ${res.duplicatesSkipped} duplicates suppressed, ${res.outdatedFlagged} outdated.`,
                                    );
                                  } catch (err) {
                                    setActionError(toUserFriendlyError(err));
                                  }
                                }}
                                className="btn-primary py-1.5 px-3 text-xs"
                              >
                                {hi ? "सामान्यीकरण, डुप्लिकेट जांच व सहेजें" : "Normalize, Deduplicate & Ingest"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setImportSourceId("")}
                                className="btn-ghost py-1.5 px-3 text-xs"
                              >
                                {hi ? "रद्द करें" : "Cancel"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Profile Correction & Removal Workflow Queue */}
                <div className="kanoon-card space-y-3">
                  <h2 className="text-sm font-black text-[#081a33]">
                    {hi ? "प्रोफ़ाइल सुधार व हटाने के अनुरोध" : "Profile Correction & Removal Requests"}
                  </h2>
                  {(publicOverview?.requests ?? []).length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">
                      {hi
                        ? "अभी कोई सार्वजनिक सूची सुधार या हटाने का अनुरोध नहीं आया है।"
                        : "No public listing correction or removal requests submitted yet."}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {(publicOverview?.requests ?? []).map((req: any) => (
                        <div key={req._id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-black text-[#081a33]">{req.advocateName}</span>{" "}
                              <span className="badge text-[10px] uppercase">{req.requestType}</span>
                              {req.enrolmentNo && (
                                <span className="ml-2 text-slate-500">Enrol: {req.enrolmentNo}</span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                req.status === "approved"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : req.status === "rejected"
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {req.status}
                            </span>
                          </div>
                          <p className="text-slate-600">
                            <strong>{hi ? "अनुरोधित बदलाव:" : "Requested:"}</strong> {req.requestedChanges} ·{" "}
                            <strong>{hi ? "कारण:" : "Reason:"}</strong> {req.reason}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {hi ? "अनुरोधकर्ता:" : "Requester:"} {req.requesterEmail} {req.requesterPhone ? `· ${req.requesterPhone}` : ""}
                          </p>
                          {req.status === "open" && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              <input
                                className="input text-xs flex-1"
                                placeholder={hi ? "समाधान नोट..." : "Resolution note..."}
                                value={corrAdminNotes[req._id] ?? ""}
                                onChange={(e) =>
                                  setCorrAdminNotes({ ...corrAdminNotes, [req._id]: e.target.value })
                                }
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void resolvePublicCorrection({
                                    ...(activeKey ? { adminKey: activeKey } : {}),
                                    requestId: req._id,
                                    decision: "approved",
                                    adminNotes: corrAdminNotes[req._id],
                                  })
                                }
                                className="btn-primary py-1.5 px-3 text-[11px]"
                              >
                                {hi
                                  ? req.requestType === "removal"
                                    ? "स्वीकृत करें व सूची हटाएं"
                                    : "स्वीकृत करें"
                                  : `Approve${req.requestType === "removal" ? " & Remove Listing" : ""}`}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void resolvePublicCorrection({
                                    ...(activeKey ? { adminKey: activeKey } : {}),
                                    requestId: req._id,
                                    decision: "rejected",
                                    adminNotes: corrAdminNotes[req._id],
                                  })
                                }
                                className="btn-outline py-1.5 px-3 text-[11px]"
                              >
                                {hi ? "अस्वीकार करें" : "Reject"}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Public Listings Moderation & Recent Collection Runs */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="kanoon-card space-y-3">
                    <h3 className="text-sm font-black text-[#081a33]">
                      {hi
                        ? "बाह्य डायरेक्टरी मॉडरेशन (पुराना / डुप्लिकेट / हटाएं)"
                        : "External Directory Moderation (Outdated / Duplicates / Removal)"}
                    </h3>
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {(publicOverview?.listings ?? []).slice(0, 30).map((rec: any) => (
                        <div key={rec._id} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-[#081a33]">{rec.fullName}</p>
                              <p className="text-[11px] text-slate-500">
                                {rec.city}, {rec.state} {rec.enrolmentNo ? `· ${rec.enrolmentNo}` : ""}
                              </p>
                            </div>
                            <span className="badge text-[10px] capitalize">{rec.status}</span>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {rec.status !== "active" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void moderatePublicListing({
                                    ...(activeKey ? { adminKey: activeKey } : {}),
                                    listingId: rec._id,
                                    action: "activate",
                                  })
                                }
                                className="btn-outline py-1 px-2 text-[10px]"
                              >
                                {hi ? "सक्रिय करें" : "Mark Active"}
                              </button>
                            )}
                            {rec.status !== "outdated" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void moderatePublicListing({
                                    ...(activeKey ? { adminKey: activeKey } : {}),
                                    listingId: rec._id,
                                    action: "mark_outdated",
                                  })
                                }
                                className="btn-outline py-1 px-2 text-[10px]"
                              >
                                {hi ? "पुराना चिह्नित करें" : "Flag Outdated"}
                              </button>
                            )}
                            {rec.status !== "duplicate" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void moderatePublicListing({
                                    ...(activeKey ? { adminKey: activeKey } : {}),
                                    listingId: rec._id,
                                    action: "mark_duplicate",
                                  })
                                }
                                className="btn-outline py-1 px-2 text-[10px]"
                              >
                                {hi ? "डुप्लिकेट छुपाएं" : "Suppress Duplicate"}
                              </button>
                            )}
                            {rec.status !== "removed" && (
                              <button
                                type="button"
                                onClick={() =>
                                  void moderatePublicListing({
                                    ...(activeKey ? { adminKey: activeKey } : {}),
                                    listingId: rec._id,
                                    action: "remove",
                                  })
                                }
                                className="btn-outline py-1 px-2 text-[10px] text-rose-700 border-rose-200"
                              >
                                {hi ? "सूची हटाएं" : "Remove Listing"}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="kanoon-card space-y-3">
                    <h3 className="text-sm font-black text-[#081a33]">
                      {hi ? "संग्रह रन लॉग्स व परिवर्तन पहचान" : "Collection Run Logs & Change Detection"}
                    </h3>
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {(publicOverview?.runs ?? []).map((run: any) => (
                        <div key={run._id} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#081a33]">{run.sourceName}</span>
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                run.status === "error"
                                  ? "bg-rose-50 text-rose-700"
                                  : run.status === "no_change"
                                    ? "bg-slate-200 text-slate-700"
                                    : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {run.status}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {hi ? "निकाले गए:" : "Extracted:"} {run.itemsExtracted} ·{" "}
                            {hi ? "डुप्लिकेट:" : "Duplicates skipped:"} {run.duplicatesSkipped} ·{" "}
                            {hi ? "पुराने:" : "Outdated:"} {run.outdatedFlagged} ·{" "}
                            {new Date(run.ranAt).toLocaleString("en-IN")}
                          </p>
                          {run.errorMessage && (
                            <p className="mt-1 text-[11px] text-rose-700 font-semibold">{run.errorMessage}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Platform Users & Analytics */}
            {activeTab === "users" && (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "नागरिक (Citizens)" : "Citizens"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-[#081a33]">{overview?.clientsTotal ?? 0}</p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "अधिवक्ता (Advocates)" : "Advocates"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-[#3157d5]">{overview?.advocatesTotal ?? 0}</p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "नागरिक मामले" : "Citizen Cases"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-emerald-700">{overview?.casesTotal ?? 0}</p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "परामर्श बुकिंग्स" : "Consultations"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-amber-600">{overview?.bookingsTotal ?? 0}</p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">
                      {hi ? "कानूनी अपडेट" : "Legal Updates"}
                    </p>
                    <p className="mt-1 text-2xl font-black text-[#081a33]">{overview?.updatesTotal ?? 0}</p>
                  </div>
                </div>

                <div className="kanoon-card space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-black text-[#081a33]">
                      {hi ? "पंजीकृत प्लेटफ़ॉर्म उपयोगकर्ता" : "Registered Platform Users"} ({platformUsers?.length ?? 0})
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <input
                        className="input text-xs w-56 py-1.5"
                        placeholder={hi ? "नाम, ईमेल, शहर या BCI खोजें..." : "Search name, email, city, BCI..."}
                        aria-label={hi ? "उपयोगकर्ता खोजें" : "Search users"}
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                      />
                      <select
                        aria-label={hi ? "भूमिका फ़िल्टर" : "Role filter"}
                        className="input text-xs w-36 py-1.5"
                        value={userRoleFilter}
                        onChange={(e) => setUserRoleFilter(e.target.value as any)}
                      >
                        <option value="all">{hi ? "सभी भूमिकाएं" : "All Roles"}</option>
                        <option value="citizen">{hi ? "केवल नागरिक" : "Citizens Only"}</option>
                        <option value="advocate">{hi ? "केवल अधिवक्ता" : "Advocates Only"}</option>
                      </select>
                    </div>
                  </div>

                  {platformUsers === undefined ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      {hi ? "प्लेटफ़ॉर्म खाते लोड हो रहे हैं..." : "Loading platform accounts..."}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                            <th className="py-2 pr-3">{hi ? "उपयोगकर्ता" : "User"}</th>
                            <th className="py-2 pr-3">{hi ? "भूमिका" : "Role"}</th>
                            <th className="py-2 pr-3">{hi ? "स्थान" : "Location"}</th>
                            <th className="py-2 pr-3">{hi ? "सत्यापन / स्थिति" : "Verification / Status"}</th>
                            <th className="py-2">{hi ? "शामिल तिथि" : "Joined"}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {platformUsers
                            .filter((u: any) => (userRoleFilter === "all" ? true : u.accountType === userRoleFilter))
                            .filter((u: any) => {
                              if (!userSearch.trim()) return true;
                              const q = userSearch.toLowerCase();
                              return [u.displayName, u.email, u.city, u.bciEnrolmentNo]
                                .filter(Boolean)
                                .join(" ")
                                .toLowerCase()
                                .includes(q);
                            })
                            .map((u: any) => (
                              <tr key={u._id} className="hover:bg-slate-50">
                                <td className="py-2.5 pr-3">
                                  <p className="font-bold text-[#081a33]">{u.displayName}</p>
                                  <p className="text-[11px] text-slate-500">{u.email}</p>
                                </td>
                                <td className="py-2.5 pr-3">
                                  <span className="badge text-[10px] uppercase">{u.accountType}</span>
                                  {u.firmRole && (
                                    <span className="ml-1 badge-gold text-[10px]">{u.firmRole}</span>
                                  )}
                                </td>
                                <td className="py-2.5 pr-3 text-slate-600">
                                  {[u.city, u.state].filter(Boolean).join(", ") || "—"}
                                </td>
                                <td className="py-2.5 pr-3">
                                  {u.deletionRequestedAt ? (
                                    <span className="badge-danger text-[10px]">
                                      {hi ? "खाता हटाने का अनुरोध" : "Erasure Requested"}
                                    </span>
                                  ) : u.accountType === "advocate" ? (
                                    <span
                                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                        u.verificationStatus === "approved"
                                          ? "bg-emerald-50 text-emerald-700"
                                          : u.verificationStatus === "rejected" || u.verificationStatus === "revoked"
                                            ? "bg-rose-50 text-rose-700"
                                            : "bg-amber-50 text-amber-700"
                                      }`}
                                    >
                                      {u.verificationStatus || "pending"}
                                      {u.bciEnrolmentNo ? ` · ${u.bciEnrolmentNo}` : ""}
                                    </span>
                                  ) : (
                                    <span className="badge-success text-[10px]">
                                      {u.onboardingComplete
                                        ? hi
                                          ? "सक्रिय"
                                          : "Active"
                                        : hi
                                          ? "ऑनबोर्डिंग लंबित"
                                          : "Onboarding Pending"}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2.5 text-[11px] text-slate-400">
                                  {new Date(u.createdAt).toLocaleDateString("en-IN")}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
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
                    {hi ? "अभी तक कोई संपर्क या सहायता पूछताछ प्राप्त नहीं हुई है।" : "No contact form inquiries received yet."}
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
                            placeholder={hi ? "आंतरिक एडमिन समाधान नोट..." : "Internal admin resolution note..."}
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
                            {hi ? "समीक्षित चिह्नित करें" : "Mark Reviewed"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleContactDecision(msg._id, "resolved")}
                            className="btn-primary text-xs py-2 px-3"
                          >
                            {hi ? "समाधान चिह्नित करें" : "Mark Resolved"}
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
                  {hi
                    ? "आधिकारिक कानूनी अपडेट / निर्णय / सरकारी अधिसूचना प्रकाशित करें"
                    : "Publish Official Legal Update / Judgment / Govt Notification"}
                </h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    required
                    className="input text-xs sm:col-span-2"
                    placeholder={
                      hi
                        ? "शीर्षक (जैसे धारा 138 NI अधिनियम पर सर्वोच्च न्यायालय का निर्णय...)"
                        : "Headline (e.g. Supreme Court ruling on Section 138 NI Act...)"
                    }
                    value={updTitle}
                    onChange={(e) => setUpdTitle(e.target.value)}
                  />
                  <select
                    aria-label={hi ? "अपडेट प्रकार" : "Update type"}
                    className="input text-xs"
                    value={updKind}
                    onChange={(e) => setUpdKind(e.target.value as any)}
                  >
                    <option value="judgment">{hi ? "SC / HC निर्णय" : "SC / HC Judgment"}</option>
                    <option value="legislation">{hi ? "नया कानून / संशोधन" : "New Law / Amendment"}</option>
                    <option value="news">{hi ? "कानूनी समाचार व सरकारी अधिसूचना" : "Legal News & Govt Notification"}</option>
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    className="input text-xs"
                    placeholder={hi ? "स्रोत (जैसे Supreme Court / eGazette)" : "Source (e.g. Supreme Court / eGazette)"}
                    value={updSource}
                    onChange={(e) => setUpdSource(e.target.value)}
                  />
                  <input
                    className="input text-xs"
                    placeholder={hi ? "कानूनी क्षेत्र (जैसे आपराधिक कानून)" : "Practice Area (e.g. Criminal Law)"}
                    value={updArea}
                    onChange={(e) => setUpdArea(e.target.value)}
                  />
                  <input
                    className="input text-xs"
                    placeholder={hi ? "आधिकारिक URL (वैकल्पिक)" : "Official URL (optional)"}
                    value={updUrl}
                    onChange={(e) => setUpdUrl(e.target.value)}
                  />
                </div>
                <textarea
                  required
                  rows={4}
                  className="input text-xs"
                  placeholder={
                    hi
                      ? "मुख्य रेशियो, वैधानिक संशोधन या अधिसूचना का संक्षिप्त सारांश लिखें..."
                      : "Write concise ratio, statutory amendment, or notification summary..."
                  }
                  value={updSummary}
                  onChange={(e) => setUpdSummary(e.target.value)}
                />
                {updSaved && (
                  <p className="text-xs font-semibold text-emerald-700">
                    {hi
                      ? "कानूनी अपडेट /updates पृष्ठ पर प्रकाशित हो गया!"
                      : "Legal update published to /updates!"}
                  </p>
                )}
                <button type="submit" className="btn-primary text-xs">
                  {hi ? "कानूनी अपडेट प्रकाशित करें" : "Publish Legal Update"}
                </button>
              </form>
            )}

            {/* Tab 8: Individual Admin Accounts, Roles, MFA & Suspicious Login Monitor */}
            {activeTab === "security" && (
              <div className="space-y-5">
                <div className="kanoon-card flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black text-[#081a33]">
                      {hi ? "प्रशासक पहुंच नियंत्रण व सुरक्षा मॉनिटर" : "Administrator Access Control & Security Monitor"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {hi
                        ? "भूमिका-आधारित प्रशासक खाते प्रबंधित करें और संदिग्ध लॉगिन प्रयासों की निगरानी करें।"
                        : "Assign individual administrator accounts with granular roles, MFA enforcement, and inspect suspicious login attempts."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="badge font-bold uppercase">
                      {hi ? "भूमिका:" : "Role:"} {(adminSecurity?.currentRole || "super_admin").replace("_", " ")}
                    </span>
                    <span className="badge-gold font-bold">
                      {adminSecurity?.blockedEventsCount ?? 0} {hi ? "ब्लॉक / विफल घटनाएं" : "Blocked / Failed Events"}
                    </span>
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setActionError(null);
                    setActionNotice(null);
                    try {
                      await upsertAdminAcct({
                        ...(activeKey ? { adminKey: activeKey } : {}),
                        email: newAdminEmail,
                        name: newAdminName,
                        role: newAdminRole,
                        mfaRequired: false,
                      });
                      setActionNotice(
                        hi
                          ? `प्रशासक ${newAdminEmail} सफलतापूर्वक अपडेट किया गया।`
                          : `Administrator ${newAdminEmail} updated cleanly.`,
                      );
                      setNewAdminEmail("");
                      setNewAdminName("");
                    } catch (err) {
                      setActionError(toUserFriendlyError(err));
                    }
                  }}
                  className="kanoon-card space-y-3"
                >
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    {hi
                      ? "व्यक्तिगत प्रशासक खाता जोड़ें या अपडेट करें (केवल सुपर एडमिन)"
                      : "Add or Update Individual Administrator Account (Super Admin Only)"}
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      required
                      type="email"
                      className="input text-xs"
                      placeholder="admin@kanoonkosh.in"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                    />
                    <input
                      required
                      className="input text-xs"
                      placeholder={hi ? "प्रशासक का पूरा नाम" : "Administrator Full Name"}
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                    />
                    <select
                      aria-label={hi ? "प्रशासक भूमिका" : "Administrator role"}
                      className="input text-xs"
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as any)}
                    >
                      <option value="super_admin">{hi ? "सुपर एडमिन (पूर्ण नियंत्रण)" : "Super Admin (Full Control)"}</option>
                      <option value="verification_officer">{hi ? "सत्यापन अधिकारी (KYC)" : "Verification Officer (KYC)"}</option>
                      <option value="compliance_auditor">{hi ? "अनुपालन ऑडिटर (केवल पठन)" : "Compliance Auditor (Read-Only)"}</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-primary text-xs">
                    {hi ? "प्रशासक खाता सहेजें" : "Save Administrator Account"}
                  </button>
                </form>

                <div className="kanoon-card space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    {hi ? "व्यक्तिगत प्रशासक सूची" : "Individual Administrator Roster"} ({adminSecurity?.adminAccounts?.length ?? 0})
                  </h3>
                  {(adminSecurity?.adminAccounts ?? []).length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {hi
                        ? "अभी तक कोई अलग प्रशासक खाता नहीं जोड़ा गया है। वर्तमान में प्राथमिक एडमिन कुंजी या कॉन्फ़िगर किए गए ईमेल से अधिकृत है।"
                        : "No individual delegated administrators added yet. Currently authorized via primary admin security key or configured ADMIN_EMAILS."}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {adminSecurity!.adminAccounts.map((adm: any) => (
                        <div key={adm._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                          <div>
                            <p className="font-bold text-[#081a33]">
                              {adm.name} <span className="text-slate-500 font-normal">({adm.email})</span>
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {hi ? "भूमिका:" : "Role:"} <strong>{adm.role.replace("_", " ")}</strong> ·{" "}
                              {adm.active ? (hi ? "सक्रिय" : "Active") : hi ? "निलंबित" : "Suspended"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await toggleAdminStatus({
                                  ...(activeKey ? { adminKey: activeKey } : {}),
                                  adminAccountId: adm._id,
                                  active: !adm.active,
                                });
                              } catch (err) {
                                setActionError(toUserFriendlyError(err));
                              }
                            }}
                            className={`rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                              adm.active
                                ? "border border-rose-200 text-rose-700 hover:bg-rose-50"
                                : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            }`}
                          >
                            {adm.active
                              ? hi
                                ? "पहुंच रद्द करें"
                                : "Revoke Access"
                              : hi
                                ? "पुनः सक्रिय करें"
                                : "Re-activate"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="kanoon-card space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                      {hi ? "DPDP गोपनीयता और खाता हटाने के अनुरोध" : "DPDP Privacy & Account Erasure Requests"} ({(privacyRequests ?? []).length})
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      {hi
                        ? "वैधानिक और ऑडिट रिकॉर्ड सुरक्षित रखते हुए PII हटाता है"
                        : "Safeguarded execution scrubs PII while retaining statutory legal & audit records"}
                    </span>
                  </div>
                  {(privacyRequests ?? []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">
                      {hi
                        ? "अभी तक कोई गोपनीयता या खाता हटाने का अनुरोध दर्ज नहीं हुआ है।"
                        : "No pending or historical privacy / erasure requests submitted yet."}
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                      {(privacyRequests ?? []).map((pr: any) => {
                        const isPending = pr.status !== "completed" && pr.status !== "rejected";
                        return (
                          <div key={pr._id} className="py-3 space-y-2 text-xs">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="font-bold text-[#081a33]">
                                  {pr.userName}{" "}
                                  <span className="font-normal text-slate-500">({pr.userEmail})</span>
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {hi ? "प्रकार:" : "Type:"} <strong className="uppercase">{pr.requestType.replace(/_/g, " ")}</strong> ·{" "}
                                  {hi ? "भूमिका:" : "Role:"} <span className="capitalize">{pr.accountType}</span> ·{" "}
                                  {new Date(pr.createdAt).toLocaleString("en-IN")}
                                </p>
                                {pr.notes && (
                                  <p className="text-[11px] text-slate-600 mt-0.5">{hi ? "नोट्स:" : "Notes:"} {pr.notes}</p>
                                )}
                                {pr.executionSummary && (
                                  <p className="text-[11px] text-emerald-700 mt-0.5 font-medium">
                                    {pr.executionSummary}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  pr.status === "completed"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : pr.status === "rejected"
                                      ? "bg-rose-50 text-rose-700"
                                      : "bg-amber-50 text-amber-800"
                                }`}
                              >
                                {pr.status}
                              </span>
                            </div>
                            {isPending && (
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <input
                                  type="text"
                                  placeholder={hi ? "अनुपालन निर्णय टिप्पणी (वैकल्पिक)" : "Compliance decision remark (optional)"}
                                  value={privacyNotes[pr._id] ?? ""}
                                  onChange={(e) =>
                                    setPrivacyNotes((prev) => ({ ...prev, [pr._id]: e.target.value }))
                                  }
                                  className="input text-[11px] flex-1 min-w-[200px] py-1.5"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setActionError(null);
                                    setActionNotice(null);
                                    try {
                                      const res = await processPrivacyRequest({
                                        ...(activeKey ? { adminKey: activeKey } : {}),
                                        requestId: pr._id,
                                        decision: "approved",
                                        adminNotes: privacyNotes[pr._id],
                                      });
                                      setActionNotice(res.executionSummary);
                                    } catch (err) {
                                      setActionError(toUserFriendlyError(err));
                                    }
                                  }}
                                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                                >
                                  {hi ? "स्वीकृत व निष्पादित करें" : "Approve & Execute"}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    setActionError(null);
                                    setActionNotice(null);
                                    try {
                                      const res = await processPrivacyRequest({
                                        ...(activeKey ? { adminKey: activeKey } : {}),
                                        requestId: pr._id,
                                        decision: "rejected",
                                        adminNotes: privacyNotes[pr._id],
                                      });
                                      setActionNotice(res.executionSummary);
                                    } catch (err) {
                                      setActionError(toUserFriendlyError(err));
                                    }
                                  }}
                                  className="rounded-xl border border-rose-200 px-3 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                                >
                                  {hi ? "अस्वीकार करें" : "Reject"}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="kanoon-card space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    {hi ? "प्रमाणीकरण एवं संदिग्ध गतिविधि स्ट्रीम" : "Authentication & Suspicious Activity Stream"}
                  </h3>
                  <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                    {(adminSecurity?.securityEvents ?? []).map((ev: any) => (
                      <div key={ev._id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                        <div>
                          <span className="font-bold text-[#081a33] uppercase text-[11px]">
                            {ev.eventType.replace(/_/g, " ")}
                          </span>{" "}
                          <span className="text-slate-500">{ev.email ? `(${ev.email})` : ""}</span>
                          <p className="text-[11px] text-slate-500">{ev.detail}</p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              ev.status === "success"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {ev.status}
                          </span>
                          <p className="text-[10px] text-slate-400">
                            {new Date(ev.createdAt).toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab: SaaS Billing, Webhooks & Backups */}
            {activeTab === "billing" && (
              <AdminBillingPanel activeKey={activeKey || undefined} />
            )}

            {/* Tab 4: Audit Logs */}
            {activeTab === "audit" && (
              <div className="kanoon-card space-y-3">
                <h2 className="text-sm font-black text-[#081a33]">
                  {hi ? "हालिया प्लेटफ़ॉर्म ऑडिट घटनाएं" : "Recent Platform Audit Events"}
                </h2>
                <div className="divide-y divide-slate-100">
                  {(overview?.recentAudits ?? []).map((log: any) => (
                    <div key={log._id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                      <div>
                        <span className="font-bold text-[#081a33]">{log.action}</span>{" "}
                        <span className="text-slate-500">{hi ? "संसाधन:" : "on"} {log.resource}</span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(log._creationTime).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                  {(overview?.recentAudits ?? []).length === 0 && (
                    <p className="py-6 text-center text-xs text-slate-500">
                      {hi ? "अभी कोई ऑडिट घटना दर्ज नहीं हुई है।" : "No audit events recorded yet."}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
      </div>
    </WorkspaceShell>
  );
}
