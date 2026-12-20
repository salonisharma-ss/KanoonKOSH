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
  const { lang } = useLanguage();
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
  const [newAdminMfa, setNewAdminMfa] = useState(true);
  const [adminMfaOtpInput, setAdminMfaOtpInput] = useState("");
  const [adminMfaChallenge, setAdminMfaChallenge] = useState<{
    maskedTarget: string;
    previewCode?: string;
  } | null>(null);
  const [privacyNotes, setPrivacyNotes] = useState<Record<string, string>>({});

  const myAdminStatus = useQuery(api.admin.getMyAdminStatus);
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

  const requestVerificationOtp = useAction(api.security.requestVerificationOtp);
  const verifyOtpChallenge = useAction(api.security.verifyOtpChallenge);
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

  const emailNeedsMfaChallenge =
    Boolean(
      emailMode &&
        !activeKey &&
        myAdminStatus?.isAdmin &&
        myAdminStatus?.mfaRequired &&
        !myAdminStatus?.mfaVerified,
    );

  const unlocked = Boolean(activeKey || (emailMode && !emailNeedsMfaChallenge));

  async function handleDecision(
    lawyerProfileId: any,
    decision: "approved" | "rejected" | "pending" | "revoked",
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
      setActionNotice(`Verification decision saved: ${decision.toUpperCase()}`);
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
    const aiStatus = lp.aiVerificationStatus || "pending";
    if (lawyerFilter === "ai_verified" && aiStatus !== "verified") return false;
    if (lawyerFilter === "needs_review" && aiStatus !== "needs_review") return false;
    if (lawyerFilter === "verification_failed" && aiStatus !== "verification_failed") return false;
    if (lawyerFilter === "unable_to_verify" && aiStatus !== "unable_to_verify") return false;
    if (lawyerFilter === "reverification" && !lp.reverificationRequestedAt) return false;
    if (
      ["pending", "approved", "rejected", "revoked"].includes(lawyerFilter) &&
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
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f4f6fb] px-4 py-12 text-[#081a33]">
        <div className="w-full max-w-md space-y-5">
          <div className="rounded-3xl bg-[#081a33] p-6 text-white shadow-xl text-center">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
              <ShieldCheck size={14} />
              <span>{lang === "HI" ? "कानूनकोश एडमिन पोर्टल" : "KanoonKOSH Admin Portal"}</span>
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
                Authorized KanoonKOSH administrators may unlock the governance console using their security key or approved administrator email.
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
            <div className="border-t border-slate-100 pt-3 text-center space-y-2">
              <button
                type="button"
                onClick={async () => {
                  setActionError(null);
                  setEmailMode(true);
                  if (myAdminStatus?.isAdmin && myAdminStatus?.mfaRequired && !myAdminStatus?.mfaVerified) {
                    try {
                      const otpRes = await requestVerificationOtp({
                        purpose: "admin_mfa",
                        channel: "email",
                      });
                      setAdminMfaChallenge({
                        maskedTarget: otpRes.maskedTarget,
                        previewCode: otpRes.previewCode,
                      });
                    } catch (err) {
                      setActionError(toUserFriendlyError(err));
                    }
                  }
                }}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                {lang === "HI"
                  ? "या अधिकृत एडमिन खाते से जारी रखें →"
                  : "Continue with Authorized Admin Account →"}
              </button>

              {emailNeedsMfaChallenge && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setActionError(null);
                    try {
                      await verifyOtpChallenge({
                        purpose: "admin_mfa",
                        code: adminMfaOtpInput,
                      });
                      setAdminMfaOtpInput("");
                      setAdminMfaChallenge(null);
                    } catch (err) {
                      setActionError(toUserFriendlyError(err));
                    }
                  }}
                  className="mt-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-left space-y-3"
                >
                  <p className="text-xs font-bold text-[#081a33]">
                    Admin Two-Factor Verification Required
                  </p>
                  {adminMfaChallenge ? (
                    <p className="text-[11px] text-slate-600">
                      Enter the 6-digit Admin MFA code sent to{" "}
                      <span className="font-mono font-semibold">{adminMfaChallenge.maskedTarget}</span>.
                      {adminMfaChallenge.previewCode && (
                        <span className="block mt-1 font-mono text-blue-900">
                          Sandbox Code: <strong>{adminMfaChallenge.previewCode}</strong>
                        </span>
                      )}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        setActionError(null);
                        try {
                          const res = await requestVerificationOtp({
                            purpose: "admin_mfa",
                            channel: "email",
                          });
                          setAdminMfaChallenge({
                            maskedTarget: res.maskedTarget,
                            previewCode: res.previewCode,
                          });
                        } catch (err) {
                          setActionError(toUserFriendlyError(err));
                        }
                      }}
                      className="btn-outline text-xs py-1.5"
                    >
                      Send Admin 2FA OTP
                    </button>
                  )}
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={adminMfaOtpInput}
                    onChange={(e) => setAdminMfaOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Enter 6-digit Admin OTP"
                    className="input text-xs text-center font-mono tracking-[0.3em]"
                    required
                  />
                  {actionError && (
                    <p className="text-[11px] text-red-700 font-semibold">{actionError}</p>
                  )}
                  <div className="flex gap-2">
                    <button type="submit" className="btn-primary text-xs flex-1 py-2">
                      Verify &amp; Unlock Console
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMode(false);
                        setAdminMfaChallenge(null);
                      }}
                      className="btn-outline text-xs py-2"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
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
                    <p className="text-[11px] font-bold uppercase text-slate-400">Applications Received</p>
                    <p className="mt-1 text-2xl font-black text-[#081a33]">{overview.lawyersTotal}</p>
                    <p className="text-[11px] text-slate-500">
                      {overview.lawyersPending} pending · {overview.lawyersApproved} approved · {overview.lawyersRevoked} revoked
                    </p>
                  </div>
                  <div className="kanoon-card border-emerald-200 bg-emerald-50/40">
                    <p className="text-[11px] font-bold uppercase text-emerald-700">AI Verified (High Confidence)</p>
                    <p className="mt-1 text-2xl font-black text-emerald-700">{overview.aiVerifiedCount}</p>
                    <p className="text-[11px] text-emerald-800/80">Official roll &amp; identity aligned</p>
                  </div>
                  <div className="kanoon-card border-amber-200 bg-amber-50/40">
                    <p className="text-[11px] font-bold uppercase text-amber-800">Human Review Required</p>
                    <p className="mt-1 text-2xl font-black text-amber-700">
                      {overview.aiNeedsReviewCount + overview.aiUnableToVerifyCount}
                    </p>
                    <p className="text-[11px] text-amber-900/80">
                      {overview.aiNeedsReviewCount} review · {overview.aiUnableToVerifyCount} source unavailable
                    </p>
                  </div>
                  <div className="kanoon-card border-rose-200 bg-rose-50/40">
                    <p className="text-[11px] font-bold uppercase text-rose-700">Risk &amp; Failure Flags</p>
                    <p className="mt-1 text-2xl font-black text-rose-700">{overview.aiFailedCount}</p>
                    <p className="text-[11px] text-rose-800/80">
                      {overview.duplicateEnrolments} duplicates · {overview.suspiciousDocsCount} suspicious · {overview.openImpersonationReportsCount} reports
                    </p>
                  </div>
                </div>
              </div>
            )}

            {actionNotice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                {actionNotice}
              </div>
            )}

            {actionError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{actionError}</span>
              </div>
            )}

            {/* Tab 1: Automated Verification Queue & Consolidated Reports */}
            {activeTab === "lawyers" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <div className="text-xs text-emerald-950">
                    <p className="font-black">Automated Fast-Track Approval Workflow</p>
                    <p className="opacity-85">
                      Applications whose official Bar Council records &amp; credentials matched at High Confidence can be approved in bulk while retaining final human Administrator authority.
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
                          `Fast-track approved ${res.approvedCount} High-Confidence verified application(s).`,
                        );
                      } catch (err) {
                        setActionError(toUserFriendlyError(err));
                      }
                    }}
                    className="btn-primary text-xs py-2 px-4 shrink-0 inline-flex items-center gap-1.5"
                  >
                    <Sparkles size={14} /> Bulk Approve AI-Verified Queue ({overview?.aiVerifiedCount ?? 0})
                  </button>
                </div>

                <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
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
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "ai_verified", label: "Verified (High Conf)" },
                        { id: "needs_review", label: "Needs Review" },
                        { id: "verification_failed", label: "Failed" },
                        { id: "unable_to_verify", label: "Source Unavailable" },
                        { id: "reverification", label: "Re-verification" },
                        { id: "pending", label: "Pending Admin" },
                        { id: "approved", label: "Approved" },
                        { id: "rejected", label: "Rejected" },
                        { id: "revoked", label: "Revoked" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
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
                                    <CheckCircle2 size={11} className="mr-1" /> Admin Approved
                                  </span>
                                ) : lp.verificationStatus === "revoked" ? (
                                  <span className="rounded-full bg-rose-200 px-2.5 py-0.5 text-[10px] font-bold text-rose-900">
                                    Revoked
                                  </span>
                                ) : lp.verificationStatus === "rejected" ? (
                                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold text-red-700 inline-flex items-center gap-1">
                                    <XCircle size={11} /> Rejected
                                  </span>
                                ) : (
                                  <span className="badge-gold text-[10px]">
                                    <Clock size={11} className="mr-1" /> Pending Final Decision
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
                                  AI Decision: {aiSt.replace("_", " ")}
                                  {lp.aiConfidenceScore !== undefined ? ` (${lp.aiConfidenceScore}%)` : ""}
                                </span>
                                {lp.impersonationFlagged && (
                                  <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                    Impersonation Alert ({lp.impersonationReportsCount || 1})
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600">
                                Enrolment: <strong>{lp.bciEnrolmentNo || "—"}</strong> ({lp.enrolmentYear || "Year N/A"}) ·{" "}
                                {lp.stateBarCouncil || "State Bar N/A"} · DOB: {lp.dateOfBirth || "N/A"} · {lp.city || "City N/A"}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {lp.email} {lp.phone ? `· ${lp.phone}` : ""}
                                {lp.aibeQualifyingStatus ? ` · AIBE: ${lp.aibeQualifyingStatus}${lp.aibeCertificateNumber ? ` (${lp.aibeCertificateNumber})` : ""}` : ""}
                              </p>

                              {/* Uploaded Evidence Links */}
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {lp.govIdUrl && (
                                  <a href={lp.govIdUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700">
                                    <ExternalLink size={11} /> Govt ID
                                  </a>
                                )}
                                {lp.barCertificateUrl && (
                                  <a href={lp.barCertificateUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                                    <ExternalLink size={11} /> Enrolment Cert
                                  </a>
                                )}
                                {lp.barIdCardUrl && (
                                  <a href={lp.barIdCardUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                                    <ExternalLink size={11} /> Bar ID Card
                                  </a>
                                )}
                                {lp.copUrl && (
                                  <a href={lp.copUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                                    <ExternalLink size={11} /> COP Cert
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setExpandedReportId(isExpanded ? null : lp._id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-50"
                                >
                                  <Sparkles size={11} /> {isExpanded ? "Hide Verification Report" : "View Consolidated Report"}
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
                              <RefreshCw size={12} className={busyActionId === lp._id ? "animate-spin" : ""} />
                              <span>Run AI Check</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDecision(lp._id, "approved")}
                              className="btn-primary text-xs py-2 px-3.5"
                            >
                              {lp.verificationStatus === "revoked" ? "Reinstate" : "Approve & Verify"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDecision(lp._id, "rejected")}
                              className="btn-outline text-xs py-2 px-3 text-red-600"
                            >
                              Reject
                            </button>
                            {lp.verified && (
                              <button
                                type="button"
                                onClick={() => void handleDecision(lp._id, "revoked")}
                                className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
                              >
                                Revoke
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Consolidated Verification Intelligence Report Drawer */}
                        {isExpanded && (
                          <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 space-y-3 text-xs">
                            {!rep ? (
                              <p className="text-slate-500">
                                No automated screening report generated yet. Click &ldquo;Run AI Check&rdquo; above.
                              </p>
                            ) : (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                                  <span className="font-black text-[#081a33]">
                                    Consolidated Verification Report ({rep.runType.toUpperCase()})
                                  </span>
                                  <span className="text-[11px] text-slate-500">
                                    Supporting Confidence Score: <strong>{rep.confidenceScore}%</strong> (Supporting indicator only — human Administrator final authority)
                                  </span>
                                </div>
                                <p className="text-slate-700 font-medium">{rep.aiSummary}</p>

                                <div className="grid gap-3 md:grid-cols-3">
                                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-blue-700">
                                      1. AI Document Intelligence
                                    </p>
                                    <p>Extracted Enrolment: <strong>{rep.extractedFields?.enrolmentNo || "—"}</strong></p>
                                    <p>Bar Council: <strong>{rep.extractedFields?.barCouncilName || "—"}</strong></p>
                                    <p>Certificate No: <strong>{rep.extractedFields?.certificateNo || "—"}</strong></p>
                                    <p>Detected Docs: {(rep.extractedFields?.documentTypesDetected || []).join(", ") || "None extracted"}</p>
                                    {rep.extractedFields?.missingFields?.length > 0 && (
                                      <p className="text-amber-700 font-semibold">
                                        Missing: {rep.extractedFields.missingFields.join(", ")}
                                      </p>
                                    )}
                                  </div>

                                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-emerald-700">
                                      2. Official Bar Council Match
                                    </p>
                                    <p>Source: <strong>{rep.officialRecordMatch?.sourceName}</strong></p>
                                    <p>
                                      Source Available:{" "}
                                      <strong>{rep.officialRecordMatch?.sourceAvailable ? "Yes" : "Unavailable / Manual Only"}</strong>
                                    </p>
                                    {rep.officialRecordMatch?.officialName && (
                                      <p>Official Name: <strong>{rep.officialRecordMatch.officialName}</strong></p>
                                    )}
                                    {rep.officialRecordMatch?.officialStatus && (
                                      <p>Official Status: <strong className="uppercase">{rep.officialRecordMatch.officialStatus}</strong></p>
                                    )}
                                    <p>Name Match Score: <strong>{rep.authenticityIndicators?.nameMatchScore}%</strong></p>
                                    {rep.officialRecordMatch?.sourceUrl && (
                                      <a
                                        href={rep.officialRecordMatch.sourceUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 text-blue-600 font-bold hover:underline"
                                      >
                                        <ExternalLink size={11} /> Open Official Bar Portal
                                      </a>
                                    )}
                                  </div>

                                  <div className="rounded-xl bg-white border border-slate-200 p-3 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-rose-700">
                                      3. Discrepancies &amp; Fraud Signals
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
                                      <p className="text-emerald-700 font-bold pt-1">Zero discrepancies detected.</p>
                                    )}
                                  </div>
                                </div>

                                {lp.verificationHistory?.length > 0 && (
                                  <div className="border-t border-slate-200 pt-2 space-y-1">
                                    <p className="text-[10px] font-black uppercase text-slate-500">
                                      Verification &amp; Status Audit History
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
                          placeholder="Administrator verification remarks / revocation reason (visible to advocate)"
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
                      No matching advocate applications in this filter.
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
                      <Landmark size={17} className="text-blue-600" />
                      Permitted State Bar Council Roll Registry
                    </h2>
                    <p className="text-xs text-slate-500">
                      Authoritative / permitted State Bar Council records used by the Automated Bar Verification Engine (never bypasses restricted portals or CAPTCHAs).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await seedSampleRolls({
                        ...(activeKey ? { adminKey: activeKey } : {}),
                      });
                      setActionNotice(`Loaded ${res.inserted} sample official State Bar Council roll records.`);
                    }}
                    className="btn-primary text-xs"
                  >
                    Load Sample Bar Rolls (Rajasthan / Delhi / Maharashtra)
                  </button>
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
                    setActionNotice("Official Bar Council roll entry saved.");
                  }}
                  className="kanoon-card space-y-3"
                >
                  <h3 className="text-sm font-black text-[#081a33]">Add / Sync Authoritative Roll Record</h3>
                  <div className="grid gap-3 sm:grid-cols-5">
                    <input className="input text-xs" value={rollCouncil} onChange={(e) => setRollCouncil(e.target.value)} placeholder="State Bar Council" />
                    <input required className="input text-xs uppercase" value={rollEnrol} onChange={(e) => setRollEnrol(e.target.value)} placeholder="Enrolment (e.g. R/2045/2018)" />
                    <input required className="input text-xs" value={rollName} onChange={(e) => setRollName(e.target.value)} placeholder="Official Advocate Name" />
                    <input type="number" className="input text-xs" value={rollYear} onChange={(e) => setRollYear(e.target.value)} placeholder="Year" />
                    <select className="input text-xs" value={rollStatus} onChange={(e) => setRollStatus(e.target.value as any)}>
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="removed">Removed</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-outline text-xs">Save Roll Entry</button>
                </form>

                <div className="space-y-2">
                  {(barRolls ?? []).map((r: any) => (
                    <div key={r._id} className="kanoon-card flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-black text-[#081a33]">{r.advocateName}</span>{" "}
                        <span className="badge text-[10px] ml-1">{r.enrolmentNo}</span>
                        <p className="text-[11px] text-slate-500">
                          {r.stateBarCouncil} · Enrolment Year: {r.enrolmentYear}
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
                    <AlertTriangle size={16} className="text-amber-600" />
                    Impersonation Reports &amp; Continuous Status Monitoring
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Daily background sweeps monitor document expiry, Bar Council status suspensions, and user-reported impersonation concerns.
                  </p>
                </div>

                {(impersonationReports ?? []).length === 0 ? (
                  <div className="kanoon-card py-10 text-center text-xs text-slate-500">
                    No impersonation reports filed.
                  </div>
                ) : (
                  (impersonationReports ?? []).map((rep: any) => (
                    <div key={rep._id} className="kanoon-card space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-[#081a33]">Target: {rep.lawyerName}</span>
                          <span className="badge-gold text-[10px] uppercase ml-2">{rep.status}</span>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(rep.createdAt).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <p className="font-semibold text-rose-700">{rep.reason}</p>
                      <p className="text-slate-600">{rep.details}</p>
                      <div className="flex gap-2 pt-1">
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
                          Mark Investigating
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
                          Resolve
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
                          Dismiss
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
                    <p className="text-[11px] font-bold uppercase text-slate-400">Approved Sources</p>
                    <p className="mt-1 text-2xl font-black text-[#081a33]">
                      {publicOverview?.stats?.enabledSources ?? 0} / {publicOverview?.stats?.totalSources ?? 0}
                    </p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Active External Listings</p>
                    <p className="mt-1 text-2xl font-black text-blue-700">
                      {publicOverview?.stats?.activeListings ?? 0}
                    </p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Outdated (&gt;180d)</p>
                    <p className="mt-1 text-2xl font-black text-amber-600">
                      {publicOverview?.stats?.outdatedListings ?? 0}
                    </p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Duplicates / Removed</p>
                    <p className="mt-1 text-2xl font-black text-slate-700">
                      {(publicOverview?.stats?.duplicateListings ?? 0) +
                        (publicOverview?.stats?.removedListings ?? 0)}
                    </p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Correction / Removal</p>
                    <p className="mt-1 text-2xl font-black text-rose-700">
                      {publicOverview?.stats?.openRequests ?? 0} open
                    </p>
                  </div>
                </div>

                {/* Source Registry & Collection Actions */}
                <div className="kanoon-card space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-black text-[#081a33] flex items-center gap-2">
                        <Globe size={16} className="text-blue-600" />
                        <span>Approved Public Source Registry &amp; Collection Policies</span>
                      </h2>
                      <p className="text-xs text-slate-500">
                        Manage authorized public directories, refresh schedules, source reliability, and error reporting.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          setActionError(null);
                          setActionNotice(null);
                          try {
                            const res = await seedPublicDemo({});
                            setActionNotice(
                              `Seeded ${res.seededSources} sample sources and ${res.seededListings} public advocate records.`,
                            );
                          } catch (err) {
                            setActionError(toUserFriendlyError(err, "Failed to seed sample public directory."));
                          }
                        }}
                        className="btn-outline text-xs py-2 px-3"
                      >
                        Load Sample Approved Sources
                      </button>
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
                              `Scheduled collection sweep completed (${res.refreshed} external feeds refreshed, stale flags synced).`,
                            );
                          } catch (err) {
                            setActionError(toUserFriendlyError(err, "Collection run failed."));
                          } finally {
                            setBusyActionId(null);
                          }
                        }}
                        disabled={busyActionId === "public-refresh"}
                        className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
                      >
                        <RefreshCw size={12} />
                        <span>
                          {busyActionId === "public-refresh" ? "Running Sweep..." : "Run Collection Refresh"}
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
                        setActionNotice("Approved public source registered.");
                      } catch (err) {
                        setActionError(toUserFriendlyError(err, "Could not save public discovery source."));
                      }
                    }}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                  >
                    <p className="text-xs font-black text-[#081a33]">Add Approved Public Directory Source</p>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <input
                        required
                        className="input text-xs bg-white sm:col-span-2"
                        placeholder="Source Name (e.g. Delhi Bar Association Roster)"
                        value={srcName}
                        onChange={(e) => setSrcName(e.target.value)}
                      />
                      <input
                        required
                        className="input text-xs bg-white"
                        placeholder="Jurisdiction State"
                        value={srcState}
                        onChange={(e) => setSrcState(e.target.value)}
                      />
                      <input
                        className="input text-xs bg-white"
                        placeholder="Court Scope"
                        value={srcCourt}
                        onChange={(e) => setSrcCourt(e.target.value)}
                      />
                      <input
                        required
                        type="url"
                        className="input text-xs bg-white sm:col-span-2"
                        placeholder="Source HTTPS URL"
                        value={srcUrl}
                        onChange={(e) => setSrcUrl(e.target.value)}
                      />
                      <select
                        className="input text-xs bg-white"
                        value={srcMethod}
                        onChange={(e) => setSrcMethod(e.target.value as any)}
                      >
                        <option value="manual_import">Manual / Approved Extract</option>
                        <option value="approved_feed">Approved JSON / Text Feed</option>
                        <option value="api_endpoint">Official Open Endpoint</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        className="input text-xs bg-white"
                        placeholder="Reliability (0-100)"
                        value={srcReliability}
                        onChange={(e) => setSrcReliability(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-4">
                      <input
                        required
                        className="input text-xs bg-white sm:col-span-3"
                        placeholder="Collection Policy & Attribution Terms"
                        value={srcPolicy}
                        onChange={(e) => setSrcPolicy(e.target.value)}
                      />
                      <button type="submit" className="btn-primary text-xs py-2">
                        Save Source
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
                              {s.jurisdictionState} · Method: <strong>{s.collectionMethod}</strong> · Reliability:{" "}
                              <strong>
                                {s.reliabilityTier} ({s.reliabilityScore}%)
                              </strong>{" "}
                              · Records: <strong>{s.recordsCount ?? 0}</strong>
                            </p>
                            <p className="text-[11px] text-slate-600 mt-0.5">{s.collectionPolicy}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {s.lastError ? (
                              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                Error: {s.lastError}
                              </span>
                            ) : (
                              <span className="badge-success text-[10px]">
                                {s.changeDetected ? "Updated on last run" : "Healthy"}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setImportSourceId(importSourceId === s._id ? "" : s._id)}
                              className="btn-outline py-1 px-2.5 text-[11px]"
                            >
                              Import Normalized Batch
                            </button>
                          </div>
                        </div>

                        {importSourceId === s._id && (
                          <div className="rounded-xl bg-slate-50 p-3 space-y-2 border border-slate-200">
                            <p className="text-[11px] font-bold text-slate-700">
                              Paste JSON array or Pipe-delimited lines (<code>Full Name | State | City | Enrolment | Court1;Court2 | Area1;Area2 | Address | Phone | URL</code>)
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
                                      `Imported: ${res.insertedOrUpdated} updated/added, ${res.duplicatesSkipped} duplicates suppressed, ${res.outdatedFlagged} outdated.`,
                                    );
                                  } catch (err) {
                                    setActionError(toUserFriendlyError(err, "Batch import failed."));
                                  }
                                }}
                                className="btn-primary py-1.5 px-3 text-xs"
                              >
                                Normalize, Deduplicate &amp; Ingest
                              </button>
                              <button
                                type="button"
                                onClick={() => setImportSourceId("")}
                                className="btn-ghost py-1.5 px-3 text-xs"
                              >
                                Cancel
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
                    Profile Correction &amp; Removal Requests
                  </h2>
                  {(publicOverview?.requests ?? []).length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">
                      No public listing correction or removal requests submitted yet.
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
                            <strong>Requested:</strong> {req.requestedChanges} · <strong>Reason:</strong> {req.reason}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Requester: {req.requesterEmail} {req.requesterPhone ? `· ${req.requesterPhone}` : ""}
                          </p>
                          {req.status === "open" && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              <input
                                className="input text-xs flex-1"
                                placeholder="Resolution note..."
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
                                Approve{req.requestType === "removal" ? " & Remove Listing" : ""}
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
                                Reject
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
                      External Directory Moderation (Outdated / Duplicates / Removal)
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
                                Mark Active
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
                                Flag Outdated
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
                                Suppress Duplicate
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
                                Remove Listing
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="kanoon-card space-y-3">
                    <h3 className="text-sm font-black text-[#081a33]">
                      Collection Run Logs &amp; Change Detection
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
                            Extracted: {run.itemsExtracted} · Duplicates skipped: {run.duplicatesSkipped} · Outdated: {run.outdatedFlagged} · {new Date(run.ranAt).toLocaleString("en-IN")}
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
                    <p className="text-[11px] font-bold uppercase text-slate-400">Citizens</p>
                    <p className="mt-1 text-2xl font-black text-[#081a33]">{overview?.clientsTotal ?? 0}</p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Advocates</p>
                    <p className="mt-1 text-2xl font-black text-[#3157d5]">{overview?.advocatesTotal ?? 0}</p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Citizen Cases</p>
                    <p className="mt-1 text-2xl font-black text-emerald-700">{overview?.casesTotal ?? 0}</p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Consultations</p>
                    <p className="mt-1 text-2xl font-black text-amber-600">{overview?.bookingsTotal ?? 0}</p>
                  </div>
                  <div className="kanoon-card">
                    <p className="text-[11px] font-bold uppercase text-slate-400">Legal Updates</p>
                    <p className="mt-1 text-2xl font-black text-[#081a33]">{overview?.updatesTotal ?? 0}</p>
                  </div>
                </div>

                <div className="kanoon-card space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-black text-[#081a33]">
                      Registered Platform Users ({platformUsers?.length ?? 0})
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <input
                        className="input text-xs w-56 py-1.5"
                        placeholder="Search name, email, city, BCI..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                      />
                      <select
                        className="input text-xs w-36 py-1.5"
                        value={userRoleFilter}
                        onChange={(e) => setUserRoleFilter(e.target.value as any)}
                      >
                        <option value="all">All Roles</option>
                        <option value="citizen">Citizens Only</option>
                        <option value="advocate">Advocates Only</option>
                      </select>
                    </div>
                  </div>

                  {platformUsers === undefined ? (
                    <div className="py-8 text-center text-xs text-slate-400">Loading platform accounts...</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-400">
                            <th className="py-2 pr-3">User</th>
                            <th className="py-2 pr-3">Role</th>
                            <th className="py-2 pr-3">Location</th>
                            <th className="py-2 pr-3">Verification / Status</th>
                            <th className="py-2">Joined</th>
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
                                    <span className="badge-danger text-[10px]">Erasure Requested</span>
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
                                      {u.onboardingComplete ? "Active" : "Onboarding Pending"}
                                    </span>
                                  )}
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {u.emailVerified && (
                                      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-700">
                                        Email OTP ✓
                                      </span>
                                    )}
                                    {u.mobileVerified && (
                                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                                        SMS OTP ✓
                                      </span>
                                    )}
                                    {u.mfaEnabled && (
                                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                                        2FA
                                      </span>
                                    )}
                                  </div>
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

            {/* Tab 8: Individual Admin Accounts, Roles, MFA & Suspicious Login Monitor */}
            {activeTab === "security" && (
              <div className="space-y-5">
                <div className="kanoon-card flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-black text-[#081a33]">
                      Administrator Access Control &amp; Security Monitor
                    </h2>
                    <p className="text-xs text-slate-500">
                      Assign individual administrator accounts with granular roles, MFA enforcement, and inspect suspicious login attempts.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="badge font-bold uppercase">
                      Role: {(adminSecurity?.currentRole || "super_admin").replace("_", " ")}
                    </span>
                    <span className="badge-gold font-bold">
                      {adminSecurity?.blockedEventsCount ?? 0} Blocked / Failed Events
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
                        mfaRequired: newAdminMfa,
                      });
                      setActionNotice(`Administrator ${newAdminEmail} updated cleanly.`);
                      setNewAdminEmail("");
                      setNewAdminName("");
                    } catch (err) {
                      setActionError(toUserFriendlyError(err));
                    }
                  }}
                  className="kanoon-card space-y-3"
                >
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Add or Update Individual Administrator Account (Super Admin Only)
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-4">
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
                      placeholder="Administrator Full Name"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                    />
                    <select
                      className="input text-xs"
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as any)}
                    >
                      <option value="super_admin">Super Admin (Full Control)</option>
                      <option value="verification_officer">Verification Officer (KYC)</option>
                      <option value="compliance_auditor">Compliance Auditor (Read-Only)</option>
                    </select>
                    <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={newAdminMfa}
                        onChange={(e) => setNewAdminMfa(e.target.checked)}
                      />
                      <span>Require MFA</span>
                    </label>
                  </div>
                  <button type="submit" className="btn-primary text-xs">
                    Save Administrator Account
                  </button>
                </form>

                <div className="kanoon-card space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Individual Administrator Roster ({adminSecurity?.adminAccounts?.length ?? 0})
                  </h3>
                  {(adminSecurity?.adminAccounts ?? []).length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No individual delegated administrators added yet. Currently authorized via primary admin security key or configured ADMIN_EMAILS.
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
                              Role: <strong>{adm.role.replace("_", " ")}</strong> ·{" "}
                              {adm.mfaRequired ? "MFA Required" : "Standard"}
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
                            {adm.active ? "Revoke Access" : "Re-activate"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="kanoon-card space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                      DPDP Privacy &amp; Account Erasure Requests ({(privacyRequests ?? []).length})
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Safeguarded execution scrubs PII while retaining statutory legal &amp; audit records
                    </span>
                  </div>
                  {(privacyRequests ?? []).length === 0 ? (
                    <p className="text-xs text-slate-500 py-3">
                      No pending or historical privacy / erasure requests submitted yet.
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
                                  Type: <strong className="uppercase">{pr.requestType.replace(/_/g, " ")}</strong> ·{" "}
                                  Role: <span className="capitalize">{pr.accountType}</span> ·{" "}
                                  {new Date(pr.createdAt).toLocaleString("en-IN")}
                                </p>
                                {pr.notes && (
                                  <p className="text-[11px] text-slate-600 mt-0.5">Notes: {pr.notes}</p>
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
                                  placeholder="Compliance decision remark (optional)"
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
                                  Approve &amp; Execute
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
                                  Reject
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
                    Authentication &amp; Suspicious Activity Stream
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
