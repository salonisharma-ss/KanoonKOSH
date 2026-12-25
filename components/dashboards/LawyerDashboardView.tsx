"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Briefcase,
  Users,
  Scale,
  Plus,
  FileText,
  Search,
  CheckCircle2,
  Database,
  ArrowRight,
  ShieldCheck,
  Building,
  UserPlus,
  Phone,
  Sparkles,
  Calendar,
  Clock,
  FileSearch,
  BrainCircuit,
  Bell,
  Settings,
  AlertCircle,
  Download,
  Trash2,
  Send,
  LayoutDashboard,
  Paperclip,
  Copy,
  Check,
  X,
  MessageSquare,
  Loader2,
  PenTool,
  Upload,
  Save,
  FilePlus2,
  History,
  BookOpen,
  Building2,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { extractTextFromFile } from "@/lib/extractText";
import { prepareDocumentForBackend, type PreparedBackendDoc } from "@/lib/uploadForSummary";
import { prepareAndUploadKycFile } from "@/lib/kycDocumentHelper";
import TypingMessage from "@/components/TypingMessage";
import VoiceMicButton from "@/components/VoiceMicButton";
import BookingChatModal from "@/components/BookingChatModal";
import WorkspaceShell from "@/components/WorkspaceShell";
import BillingWorkspacePanel from "@/components/billing/BillingWorkspacePanel";
import PracticeOperationsPanel from "@/components/dashboards/practice/PracticeOperationsPanel";
import LegalIntelWorkspace from "@/components/dashboards/LegalIntelWorkspace";
import { useLanguage } from "@/components/LanguageProvider";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";

type LawyerTab =
  | "overview"
  | "requests"
  | "practice"
  | "drafting"
  | "assistant"
  | "summarizer"
  | "availability"
  | "profile"
  | "notifications";

const LAWYER_TABS: { id: LawyerTab; label: string; icon: any }[] = [
  { id: "overview", label: "Professional Overview", icon: LayoutDashboard },
  { id: "requests", label: "Client Requests & Appointments", icon: Calendar },
  { id: "practice", label: "Clients & Case Management", icon: Briefcase },
  { id: "drafting", label: "Legal Drafting Studio", icon: PenTool },
  { id: "assistant", label: "Legal Assistant (Lawyers)", icon: BrainCircuit },
  { id: "summarizer", label: "Case Document Summarizer", icon: FileSearch },
  { id: "availability", label: "Availability & History", icon: Clock },
  { id: "profile", label: "Profile & Verification", icon: Settings },
  { id: "notifications", label: "Notifications", icon: Bell },
];

export default function LawyerDashboardView() {
  const { lang, t } = useLanguage();
  const hi = lang === "HI";
  const searchParams = useSearchParams();
  const me = useQuery(api.firms.me);
  const bookings = useQuery(api.marketplace.myBookingsAsLawyer);
  const notifications = useQuery(api.notifications.listMine);
  const analyses = useQuery(api.summarizer.listMyAnalyses);

  const [activeTab, setActiveTab] = useState<LawyerTab>("overview");

  useEffect(() => {
    const tabParam = searchParams.get("tab") as LawyerTab | null;
    if (
      tabParam &&
      [
        "overview",
        "requests",
        "practice",
        "drafting",
        "assistant",
        "summarizer",
        "availability",
        "profile",
        "notifications",
      ].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const g = t.nav.groups;
  const lawyerTabs: { id: LawyerTab; group: string; label: string; icon: any }[] = [
    { id: "overview", group: g.chambers, label: t.dashboards.lawyerTabs.overview, icon: LayoutDashboard },
    { id: "requests", group: g.clientsMatters, label: t.dashboards.lawyerTabs.requests, icon: Calendar },
    { id: "practice", group: g.clientsMatters, label: t.dashboards.lawyerTabs.practice, icon: Briefcase },
    { id: "drafting", group: g.researchDrafting, label: t.dashboards.lawyerTabs.drafting, icon: PenTool },
    { id: "assistant", group: g.researchDrafting, label: t.dashboards.lawyerTabs.assistant, icon: BrainCircuit },
    { id: "summarizer", group: g.researchDrafting, label: t.dashboards.lawyerTabs.summarizer, icon: FileSearch },
    { id: "availability", group: g.scheduleProfile, label: t.dashboards.lawyerTabs.availability, icon: Clock },
    { id: "profile", group: g.scheduleProfile, label: t.dashboards.lawyerTabs.profile, icon: Settings },
    { id: "notifications", group: g.scheduleProfile, label: t.dashboards.lawyerTabs.notifications, icon: Bell },
  ];

  if (me === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] p-6">
        <div className="card max-w-md w-full p-8 animate-pulse text-center">
          <div className="h-6 w-48 rounded bg-slate-200 mx-auto" />
          <div className="mt-2 h-4 w-64 rounded bg-slate-100 mx-auto" />
        </div>
      </div>
    );
  }

  if (!me?.firmId) return <CreateFirm />;

  const lawyerProfile = me.lawyerProfile;
  const isVerified = Boolean(lawyerProfile?.verified);
  const pendingRequests = bookings?.filter((b: any) => b.status === "requested") ?? [];
  const acceptedBookings = bookings?.filter((b: any) => b.status === "accepted") ?? [];
  const unreadNotifs = notifications?.filter((n: any) => !n.read).length ?? 0;

  const shellNavItems = lawyerTabs.map((tab) => ({
    ...tab,
    badge:
      tab.id === "requests"
        ? pendingRequests.length
        : tab.id === "notifications"
          ? unreadNotifs
          : undefined,
  }));
  const activeMeta = lawyerTabs.find((x) => x.id === activeTab);

  return (
    <WorkspaceShell
      roleLabel={
        me.role === "firm_admin"
          ? hi
            ? "चैंबर्स · फर्म एडमिन"
            : "Chambers · Firm Admin"
          : hi
            ? "अधिवक्ता चैंबर्स"
            : "Advocate Chambers"
      }
      workspaceTitle={activeMeta?.label || me.firmName || (hi ? "अधिवक्ता चैंबर्स" : "Advocate Chambers")}
      workspaceSubtitle={`${me.firmName} · ${me.name || me.email}${lawyerProfile?.bciEnrolmentNo ? ` · BCI: ${lawyerProfile.bciEnrolmentNo}` : ""}`}
      navItems={shellNavItems}
      activeId={activeTab}
      onSelect={(id) => setActiveTab(id as LawyerTab)}
      quickActions={
        <div className="hidden md:flex items-center gap-2">
          {me.role === "firm_admin" && (
            <Link
              href="/firm-admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 transition"
            >
              <Building2 size={13} aria-hidden="true" />
              <span>{hi ? "लॉ फर्म एडमिन" : "Law Firm Admin"}</span>
            </Link>
          )}
          <Link
            href="/dashboard/leads"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#081a33] hover:bg-slate-50 transition"
          >
            <Users size={13} className="text-[#3157d5]" />
            <span>{t.dashboards.consentedLeads}</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Practice Chambers Overview Banner */}
        {activeTab === "overview" && (
          <section className="relative overflow-hidden rounded-3xl bg-[#081a33] p-6 text-white shadow-xl sm:p-7">
            <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />

            <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                    <Briefcase size={15} />
                  </span>
                  <p className="section-label text-amber-300">{t.dashboards.lawyerSuiteLabel}</p>
                </div>

                <h2 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
                  {me.firmName}
                </h2>

                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span>{me.name || me.email}</span>
                  <span className="text-slate-500">•</span>
                  {isVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300 font-semibold border border-emerald-400/30">
                      <ShieldCheck size={13} /> {t.dashboards.verifiedBadge}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-amber-300 font-semibold border border-amber-400/30">
                      <AlertCircle size={13} /> {t.dashboards.pendingBadge}
                    </span>
                  )}
                  {lawyerProfile?.bciEnrolmentNo && (
                    <>
                      <span className="text-slate-500">•</span>
                      <span>BCI: {lawyerProfile.bciEnrolmentNo}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="relative flex flex-wrap items-center gap-2.5">
                <DemoCorpusButton />
              </div>
            </div>
          </section>
        )}

        {/* Verification Status Notice when pending or rejected */}
        {!isVerified && (
          <div
            className={`rounded-2xl border p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              lawyerProfile?.verificationStatus === "rejected"
                ? "border-rose-200 bg-rose-50/90 text-rose-950"
                : "border-amber-200 bg-amber-50/80 text-amber-950"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                size={18}
                className={`shrink-0 mt-0.5 ${
                  lawyerProfile?.verificationStatus === "rejected"
                    ? "text-rose-600"
                    : "text-amber-600"
                }`}
              />
              <div>
                <p className="font-bold">
                  {lawyerProfile?.verificationStatus === "rejected"
                    ? "Verification Rejected — Action Required"
                    : "Profile Verification Pending"}
                </p>
                <p className="mt-0.5 opacity-90">
                  {lawyerProfile?.verificationStatus === "rejected"
                    ? lawyerProfile?.verificationRemarks ||
                      "Your KYC or Bar Council documents require correction before approval."
                    : `Your Bar Council credentials (${lawyerProfile?.bciEnrolmentNo || "not provided yet"}), photo, and KYC documents are awaiting admin review. Your chambers will automatically appear in the public Lawyer Chamber once verified.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className="btn-outline text-xs py-1.5 px-3 shrink-0"
            >
              {lawyerProfile?.verificationStatus === "rejected"
                ? "Fix & Resubmit KYC"
                : "Manage Profile & KYC"}
            </button>
          </div>
        )}

        {/* Full-Width Workspace Content */}
        <div className="space-y-6">
          {activeTab === "overview" && (
            <LawyerOverview
              firmId={me.firmId}
              bookings={bookings ?? []}
              pendingCount={pendingRequests.length}
              acceptedCount={acceptedBookings.length}
              docsCount={analyses?.length ?? 0}
              isVerified={isVerified}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === "requests" && (
            <ClientRequestsPanel bookings={bookings ?? []} />
          )}

          {activeTab === "practice" && <PracticeOperationsPanel firmId={me.firmId} />}

          {activeTab === "drafting" && <LawyerDraftingPanel firmId={me.firmId} />}

          {activeTab === "assistant" && <LawyerAssistantPanel />}

          {activeTab === "summarizer" && <LawyerSummarizerPanel analyses={analyses ?? []} />}

          {activeTab === "availability" && (
            <AvailabilityAndHistoryPanel
              lawyerProfile={lawyerProfile}
              bookings={bookings ?? []}
            />
          )}

          {activeTab === "profile" && <LawyerProfileSettingsPanel me={me} />}

          {activeTab === "notifications" && (
            <LawyerNotificationsPanel notifications={notifications ?? []} />
          )}
        </div>
      </div>
    </WorkspaceShell>
  );
}

function LawyerOverview({
  firmId,
  bookings,
  pendingCount,
  acceptedCount,
  docsCount,
  isVerified,
  onNavigate,
}: {
  firmId: string;
  bookings: any[];
  pendingCount: number;
  acceptedCount: number;
  docsCount: number;
  isVerified: boolean;
  onNavigate: (tab: LawyerTab) => void;
}) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const practiceStats = useQuery(api.practice.getPracticeOverview, { firmId: firmId as any });
  const clients = useQuery(api.crm.listClients, { firmId: firmId as any });
  const matters = useQuery(api.crm.listMatters, { firmId: firmId as any });
  const scheduledMatters = (matters ?? [])
    .filter((m: any) => m.nextHearingDate && m.status !== "closed")
    .sort((a: any, b: any) => (a.nextHearingDate || "").localeCompare(b.nextHearingDate || ""));
  const upcomingSlots = bookings.filter((b: any) => b.status === "accepted");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {hi ? "प्राप्त शुल्क राजस्व" : "Collected Revenue"}
          </p>
          <p className="mt-2 text-2xl font-black text-emerald-700">
            ₹{(practiceStats?.collectedRevenueInr ?? 0).toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            ₹{(practiceStats?.pendingRevenueInr ?? 0).toLocaleString("en-IN")}{" "}
            {hi ? "लंबित बिलिंग" : "pending billing"}
          </p>
        </div>

        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {hi ? "लंबित मामले व क्लाइंट" : "Pending Matters & Clients"}
          </p>
          <p className="mt-2 text-2xl font-black text-[#3157d5]">
            {practiceStats?.pendingMatters ?? matters?.length ?? 0}
          </p>
          <button type="button" onClick={() => onNavigate("practice")} className="mt-1 text-xs font-bold text-blue-600 hover:underline">
            {clients?.length ?? 0} {hi ? "क्लाइंट · CRM खोलें →" : "clients · Manage CRM →"}
          </button>
        </div>

        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {hi ? "कार्यभार व समयसीमा" : "Workload & Deadlines"}
          </p>
          <p className="mt-2 text-2xl font-black text-amber-600">
            {practiceStats?.openTasksCount ?? 0} {hi ? "कार्य" : "Tasks"}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {practiceStats?.urgentTasksCount ?? 0} {hi ? "अति आवश्यक" : "urgent"} ·{" "}
            {practiceStats?.totalBillableHours ?? 0}h {hi ? "दर्ज" : "logged"}
          </p>
        </div>

        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {hi ? "अपॉइंटमेंट्स व ब्रीफ्स" : "Appointments & Docs"}
          </p>
          <p className="mt-2 text-2xl font-black text-[#081a33]">
            {pendingCount} {hi ? "लंबित" : "Pending"}
          </p>
          <button type="button" onClick={() => onNavigate("requests")} className="mt-1 text-xs font-bold text-blue-600 hover:underline">
            {acceptedCount} {hi ? "तय" : "scheduled"} · {docsCount} {hi ? "सारांश →" : "briefs →"}
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="kanoon-card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-[#081a33]">
              {hi ? "प्रैक्टिस पाइपलाइन और रिपोर्ट" : "Practice Pipeline & Reports"}
            </h3>
            <span className="text-[11px] font-bold text-slate-400">
              {matters?.length ?? 0} {hi ? "कुल मामले" : "total matters"}
            </span>
          </div>
          <div className="space-y-2 text-xs">
            {(["intake", "research", "drafting", "active", "closed"] as const).map((stage) => {
              const count = (matters ?? []).filter((m: any) => m.status === stage).length;
              const pct =
                matters && matters.length > 0 ? Math.round((count / matters.length) * 100) : 0;
              return (
                <div key={stage} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-bold uppercase text-slate-600">{stage}</span>
                    <span className="font-bold text-[#081a33]">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#3157d5] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => onNavigate("practice")} className="btn-primary text-xs">
              {hi ? "क्लाइंट / मामला जोड़ें" : "Add Client / Matter"}
            </button>
            <button type="button" onClick={() => onNavigate("drafting")} className="btn-outline text-xs">
              {hi ? "ड्राफ्टिंग स्टूडियो" : "Drafting Studio"}
            </button>
            <button
              type="button"
              onClick={() =>
                exportFormattedPdf({
                  title: "Monthly Chambers Productivity & Activity Report",
                  badge: new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
                  sections: [
                    {
                      heading: "Matter & Revenue Summary",
                      body:
                        `Total Matters: ${practiceStats?.totalMatters ?? 0} | Active/Pending: ${practiceStats?.pendingMatters ?? 0} | Completed/Closed: ${practiceStats?.closedMatters ?? 0}\n` +
                        `Collected Revenue: INR ${(practiceStats?.collectedRevenueInr ?? 0).toLocaleString("en-IN")} | Pending Billing: INR ${(practiceStats?.pendingRevenueInr ?? 0).toLocaleString("en-IN")}\n` +
                        `Billable Hours Logged: ${practiceStats?.totalBillableHours ?? 0}h | Pending Tasks: ${practiceStats?.openTasksCount ?? 0} | Completed Tasks: ${practiceStats?.completedTasksCount ?? 0}`,
                    },
                    {
                      heading: "Consultation Statistics",
                      body: `Pending Requests: ${pendingCount} | Accepted Consultations: ${acceptedCount} | Completed: ${bookings.filter((b: any) => b.status === "completed").length}`,
                    },
                    {
                      heading: "Matter Performance Breakdown",
                      items: (practiceStats?.matterPerformance ?? []).map(
                        (mp: any) => `${mp.title} [${mp.status.toUpperCase()}] — ${mp.hoursLogged}h logged · ${mp.tasksDone}/${mp.tasksTotal} tasks done`,
                      ),
                    },
                  ],
                })
              }
              className="btn-outline text-xs inline-flex items-center gap-1"
            >
              <Download size={12} /> {hi ? "मासिक रिपोर्ट (.pdf)" : "Monthly Activity Report (.pdf)"}
            </button>
          </div>
        </div>

        <div className="kanoon-card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-[#081a33]">
              {hi ? "आगामी सुनवाई व कार्यभार विश्लेषण" : "Upcoming Hearings & Workload Analytics"}
            </h3>
            <span className="text-[11px] font-bold text-slate-400">
              {practiceStats?.completedTasksCount ?? 0} {hi ? "पूर्ण कार्य" : "tasks done"}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center text-[11px]">
            <div>
              <p className="font-black text-[#081a33]">{practiceStats?.closedMatters ?? 0}</p>
              <p className="text-slate-500">{hi ? "पूर्ण मामले" : "Completed Matters"}</p>
            </div>
            <div>
              <p className="font-black text-blue-700">{acceptedCount}</p>
              <p className="text-slate-500">{hi ? "सक्रिय परामर्श" : "Active Consults"}</p>
            </div>
            <div>
              <p className="font-black text-emerald-700">{practiceStats?.totalBillableHours ?? 0}h</p>
              <p className="text-slate-500">{hi ? "दर्ज समय" : "Logged Time"}</p>
            </div>
          </div>

          {practiceStats?.workloadByType && (
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {Object.entries(practiceStats.workloadByType).map(([kind, mins]) => (
                <span key={kind} className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-700 capitalize">
                  {kind}: {Math.round(((mins as number) / 60) * 10) / 10}h
                </span>
              ))}
            </div>
          )}

          {scheduledMatters.length === 0 && upcomingSlots.length === 0 ? (
            <p className="text-xs text-slate-500">
              {isVerified
                ? hi
                  ? "बार काउंसिल सत्यापित।"
                  : "Verified & Listed Publicly."
                : hi
                  ? "सत्यापन समीक्षा लंबित।"
                  : "Pending Bar Council Review."}{" "}
              {hi
                ? "अभी कोई आगामी सुनवाई तिथि या तय स्लॉट नहीं है।"
                : "No upcoming hearing dates or confirmed slots yet."}
            </p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {scheduledMatters.slice(0, 3).map((m: any) => (
                <div key={m._id} className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5">
                  <span className="font-bold text-[#081a33] truncate">{m.title}</span>
                  <span className="shrink-0 font-bold text-amber-800">{m.nextHearingDate}</span>
                </div>
              ))}
              {upcomingSlots.slice(0, 2).map((b: any) => (
                <div key={b._id} className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-1.5">
                  <span className="font-semibold text-[#081a33] truncate">{b.citizenName}</span>
                  <span className="shrink-0 font-bold text-blue-800">{b.slot}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <BillingWorkspacePanel firmId={firmId as any} compact={true} />
    </div>
  );
}

function ClientRequestsPanel({ bookings }: { bookings: any[] }) {
  const respondToBooking = useMutation(api.marketplace.respondToBooking);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<any | null>(null);
  const [renderNowMs] = useState(() => Date.now());

  async function handleAction(
    bookingId: any,
    status: "accepted" | "declined" | "completed",
  ) {
    setBusyId(bookingId);
    try {
      await respondToBooking({
        bookingId,
        status,
        lawyerNotes: notes[bookingId] || undefined,
      });
    } finally {
      setBusyId(null);
    }
  }

  const respondedCount = bookings.filter((b: any) => b.status !== "requested").length;
  const responseRate =
    bookings.length > 0 ? Math.round((respondedCount / bookings.length) * 100) : 100;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-black text-[#081a33]">Client Requests &amp; Appointments</h2>
          <p className="text-xs text-slate-500">
            Response Rate: <strong>{responseRate}%</strong> ({respondedCount}/{bookings.length} responded) · 48h request expiry tracking enabled.
          </p>
        </div>
        <Link href="/dashboard/leads" className="btn-outline text-xs py-1.5 px-3">
          View Consented Citizen Leads →
        </Link>
      </div>

      {bookings.length === 0 ? (
        <div className="kanoon-card text-center py-12 text-xs text-slate-500">
          No client consultation or hiring requests received yet.
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.map((b: any) => {
            const ageHours = b.createdAt
              ? Math.floor((renderNowMs - b.createdAt) / 3600000)
              : 0;
            const remainingHours = Math.max(0, 48 - ageHours);
            return (
              <div key={b._id} className="kanoon-card space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-black text-[#081a33]">{b.citizenName}</h3>
                      <span className="badge text-[10px] uppercase">{b.requestType || "consultation"}</span>
                      {b.status === "requested" && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            remainingHours === 0
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {remainingHours === 0 ? "SLA Expired" : `Expires in ${remainingHours}h`}
                        </span>
                      )}
                    </div>
                  <p className="text-xs text-slate-500">
                    {b.subject || "Legal Consultation"} · Preferred Slot: <strong>{b.slot}</strong>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {b.citizenEmail} {b.citizenPhone ? `· ${b.citizenPhone}` : ""}{" "}
                    {b.citizenCity ? `· ${b.citizenCity}` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-bold uppercase ${
                      b.status === "accepted" || b.status === "completed"
                        ? "badge-success"
                        : b.status === "declined"
                          ? "rounded-full bg-red-100 px-2.5 py-1 text-red-700"
                          : "badge-gold"
                    }`}
                  >
                    {b.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveChat(b)}
                    className="btn-outline py-1 px-2.5 text-[11px]"
                  >
                    <MessageSquare size={12} />
                    <span>Message Client</span>
                  </button>
                </div>
              </div>

              {b.message && (
                <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 border border-slate-100">
                  {b.message}
                </p>
              )}

              {(b.status === "requested" || b.status === "accepted") && (
                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                  <input
                    className="input text-xs flex-1"
                    placeholder="Optional chamber note / meeting link / instructions..."
                    value={notes[b._id] ?? b.lawyerNotes ?? ""}
                    onChange={(e) => setNotes({ ...notes, [b._id]: e.target.value })}
                  />
                  {b.status === "requested" && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === b._id}
                        onClick={() => void handleAction(b._id, "accepted")}
                        className="btn-primary text-xs py-2 px-4"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={busyId === b._id}
                        onClick={() => void handleAction(b._id, "declined")}
                        className="btn-outline text-xs py-2 px-4 text-red-600"
                      >
                        Decline
                      </button>
                    </>
                  )}
                  {b.status === "accepted" && (
                    <button
                      type="button"
                      disabled={busyId === b._id}
                      onClick={() => void handleAction(b._id, "completed")}
                      className="btn-primary text-xs py-2 px-4"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              )}
              </div>
            );
          })}
        </div>
      )}

      {activeChat && (
        <BookingChatModal
          bookingId={activeChat._id}
          title={`Case Chat: ${activeChat.citizenName}`}
          subtitle={activeChat.subject || `Slot: ${activeChat.slot}`}
          currentRole="advocate"
          onClose={() => setActiveChat(null)}
        />
      )}
    </div>
  );
}

function LawyerAssistantPanel() {
  const { lang } = useLanguage();
  const ask = useAction(api.lawyerAssistant.ask);
  const [mode, setMode] = useState<"research" | "provisions" | "drafting" | "case_prep">("research");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [animateIdx, setAnimateIdx] = useState<number | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<{ name: string; text: string } | null>(null);
  const [extractingDoc, setExtractingDoc] = useState(false);
  const [docStatus, setDocStatus] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const savedMemosData = useQuery(api.lawyerAssistant.listResearchMemos);
  const saveResearchMemoMut = useMutation(api.lawyerAssistant.saveResearchMemo);
  const toggleShareMemoMut = useMutation(api.lawyerAssistant.toggleShareResearchMemo);
  const deleteMemoMut = useMutation(api.lawyerAssistant.deleteResearchMemo);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [messages, setMessages] = useState<
    { role: string; content: string; authorities?: any[] }[]
  >([
    {
      role: "assistant",
      content:
        "Welcome to the Advocate Legal Assistant. Select a mode (Legal Research, Statutory Provisions, Drafting Assistance, or Case Prep), attach any case filing if needed, and enter your query.",
    },
  ]);

  async function handleAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractingDoc(true);
    setDocError(null);
    setDocStatus(`Reading ${file.name}...`);
    try {
      const extracted = await extractTextFromFile(file, {
        ocrLang: lang === "HI" ? "eng+hin" : "eng",
        onStatus: (msg) => setDocStatus(msg),
      });
      if (!extracted) {
        setDocError(`Could not extract readable text from ${file.name}. Try a clearer PDF, DOCX, TXT, or image.`);
        return;
      }
      setAttachedDoc({ name: file.name, text: extracted });
    } catch (err) {
      setDocError(
        toUserFriendlyError(
          err,
          `Could not read ${file.name}. Try a clearer PDF, DOCX, TXT, or image.`,
          lang,
        ),
      );
    } finally {
      setExtractingDoc(false);
      setDocStatus(null);
      e.target.value = "";
    }
  }

  function copyReply(idx: number, content: string) {
    void navigator.clipboard.writeText(content);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  }

  async function submitQuery(queryText?: string) {
    const rawQ = (queryText ?? prompt).trim();
    const docSnapshot = attachedDoc;
    if ((!rawQ && !docSnapshot) || busy || extractingDoc) return;
    const q =
      rawQ ||
      (lang === "HI"
        ? "कृपया संलग्न केस दस्तावेज़ का विश्लेषण करें, प्रमुख कानूनी मुद्दे, धाराएं और रणनीति बताएं।"
        : "Analyze the attached case filing and identify the key legal issues, statutory provisions, and strategy.");
    setPrompt("");
    setFollowUps([]);
    setDocError(null);
    setAttachedDoc(null);

    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    const displayText = docSnapshot ? `${q}\n\n[Attached: ${docSnapshot.name}]` : q;
    setMessages((prev) => [...prev, { role: "user", content: displayText }]);
    setBusy(true);
    try {
      const res = await ask({
        mode,
        prompt: q,
        history,
        language: lang,
        documentContext: docSnapshot?.text,
      });
      setFollowUps(res.followUps ?? []);
      setMessages((prev) => {
        const nextIdx = prev.length;
        setAnimateIdx(nextIdx);
        return [
          ...prev,
          { role: "assistant", content: res.answer, authorities: res.authorities },
        ];
      });
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: toUserFriendlyError(err, "Could not complete assistant request right now.", lang),
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    await submitQuery();
  }

  return (
    <div className="kanoon-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-lg font-black text-[#081a33]">Legal Assistant for Lawyers</h2>
          <p className="text-xs text-slate-500">
            Grounded research, statutory provisions, case analysis, saved research history, and document context.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSavedDrawer((v) => !v)}
            className="btn-outline py-1.5 px-3 text-xs"
          >
            Saved Research ({savedMemosData?.length ?? 0})
          </button>
          <select
            className="input w-auto text-xs font-bold"
            value={mode}
            onChange={(e) => setMode(e.target.value as any)}
          >
            <option value="research">Legal Research Assistance</option>
            <option value="provisions">Relevant Legal Provisions</option>
            <option value="drafting">Legal Drafting Assistance</option>
            <option value="case_prep">Case Work & Argument Organization</option>
          </select>
        </div>
      </div>

      {showSavedDrawer && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-black text-[#081a33]">
              Saved Research Memos ({savedMemosData?.length ?? 0})
            </p>
            {savedToast && <span className="text-[11px] font-semibold text-emerald-700">{savedToast}</span>}
          </div>
          {savedMemosData === undefined ? (
            <p className="text-slate-500">Loading saved chambers research memos...</p>
          ) : savedMemosData.length === 0 ? (
            <p className="text-slate-500">Click &ldquo;Save Memo&rdquo; below any assistant reply to persist it in your workspace.</p>
          ) : (
            savedMemosData.map((item: any) => (
              <div key={item._id} className="rounded-xl bg-white border border-slate-200 p-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-[#081a33] truncate">{item.title}</p>
                  <p className="text-[10px] text-slate-500">
                    {item.mode} · {item.citationsCount} authorities ·{" "}
                    <span className={item.sharedWithFirm ? "text-emerald-700 font-semibold" : ""}>
                      {item.sharedWithFirm ? "Shared with Firm" : "Private"}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setMessages((prev) => [
                        ...prev,
                        { role: "assistant", content: item.content, authorities: item.authorities },
                      ])
                    }
                    className="text-blue-700 font-bold hover:underline"
                  >
                    Open
                  </button>
                  {item.isMine && item.firmId && (
                    <button
                      type="button"
                      onClick={() =>
                        void toggleShareMemoMut({
                          memoId: item._id,
                          sharedWithFirm: !item.sharedWithFirm,
                        }).catch(() => undefined)
                      }
                      className="rounded border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      {item.sharedWithFirm ? "Make Private" : "Share with Firm"}
                    </button>
                  )}
                  {item.isMine && (
                    <button
                      type="button"
                      onClick={() =>
                        void deleteMemoMut({ memoId: item._id }).catch(() => undefined)
                      }
                      className="rounded border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <div className="space-y-3 max-h-[420px] min-h-[260px] overflow-y-auto pr-1">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[88%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-[#081a33] text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-800"
              }`}
            >
              <TypingMessage
                content={m.content}
                animate={m.role === "assistant" && animateIdx === i}
              />
              {m.authorities && m.authorities.length > 0 && (
                <div className="mt-3 border-t border-slate-200 pt-2 space-y-1">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                    Verified Judicial Authorities:
                  </p>
                  {m.authorities.map((a: any, idx: number) => (
                    <div key={idx} className="text-[11px] text-blue-800 font-semibold">
                      • {a.caseName}
                    </div>
                  ))}
                </div>
              )}
            </div>
            {m.role === "assistant" && (
              <div className="mt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyReply(i, m.content)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100"
                >
                  {copiedIdx === i ? (
                    <>
                      <Check size={10} className="text-emerald-600" />
                      <span className="text-emerald-600">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={10} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={savingIdx === i}
                  onClick={async () => {
                    setSavingIdx(i);
                    setSavedToast(null);
                    try {
                      await saveResearchMemoMut({
                        title:
                          m.content
                            .split("\n")[0]
                            .replace(/[#*]/g, "")
                            .trim()
                            .slice(0, 70) || "Research Memo",
                        mode,
                        content: m.content,
                        authorities: (m.authorities ?? []).map((a: any) => ({
                          caseName: String(a.caseName || "Authority"),
                          excerpt: a.excerpt ? String(a.excerpt) : undefined,
                          sourceUrl: a.sourceUrl ? String(a.sourceUrl) : undefined,
                        })),
                        sharedWithFirm: false,
                      });
                      setSavedToast("Memo saved to Chambers workspace.");
                      setShowSavedDrawer(true);
                    } finally {
                      setSavingIdx(null);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-60"
                >
                  <Save size={10} />
                  <span>{savingIdx === i ? "Saving..." : "Save Memo"}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportFormattedPdf({
                      title: "KanoonKOSH Advocate Research Brief",
                      badge: mode.replace("_", " ").toUpperCase(),
                      sections: [{ heading: "Legal Research & Strategy Brief", body: m.content }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100"
                >
                  <Download size={10} />
                  <span>Export PDF</span>
                </button>
              </div>
            )}
          </div>
        ))}
        {!busy && followUps.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {followUps.map((fq, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => void submitQuery(fq)}
                className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-[#3157d5] hover:bg-blue-100"
              >
                {fq} →
              </button>
            ))}
          </div>
        )}
        {busy && <p className="text-xs text-slate-500 italic">Researching Indian statutes &amp; verified court precedents...</p>}
      </div>

      <form onSubmit={handleAsk} className="space-y-2 border-t border-slate-100 pt-3">
        {docStatus && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
            <span>{docStatus}</span>
          </div>
        )}
        {docError && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700">
            <span>{docError}</span>
            <button type="button" onClick={() => setDocError(null)}>
              <X size={12} />
            </button>
          </div>
        )}
        {attachedDoc && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
            <Paperclip size={12} />
            <span>Attached: {attachedDoc.name}</span>
            <button type="button" onClick={() => setAttachedDoc(null)}>
              <X size={12} />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <label
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            title="Attach PDF, DOCX, TXT, or scanned image"
          >
            {extractingDoc ? (
              <Loader2 size={15} className="animate-spin text-blue-600" />
            ) : (
              <Paperclip size={15} />
            )}
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
              className="hidden"
              disabled={extractingDoc}
              onChange={(e) => void handleAttach(e)}
            />
          </label>
          <input
            className="input text-xs sm:text-sm"
            placeholder="Ask about BNS/BNSS sections, MACT precedents, Order VII Rule 11 CPC, or attach a filing..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <VoiceMicButton
            lang={lang}
            disabled={busy}
            onTranscript={(spoken) => setPrompt((p) => (p ? `${p} ${spoken}` : spoken))}
          />
          <button
            type="submit"
            disabled={busy || extractingDoc || (!prompt.trim() && !attachedDoc)}
            className="btn-primary h-10 px-4"
          >
            <Send size={15} />
          </button>
        </div>
      </form>
    </div>
  );
}

function LawyerSummarizerPanel({ analyses }: { analyses: any[] }) {
  const { lang } = useLanguage();
  const generateUploadUrl = useMutation(api.summarizer.generateUploadUrl);
  const analyzeDocument = useAction(api.summarizer.analyzeDocument);
  const deleteAnalysis = useMutation(api.summarizer.deleteAnalysis);
  const saveAnnotation = useMutation(api.practice.saveSummaryAnnotation);

  const [title, setTitle] = useState("");
  const [preparedDoc, setPreparedDoc] = useState<PreparedBackendDoc | null>(null);
  const [showManualPaste, setShowManualPaste] = useState(false);
  const [manualText, setManualText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [annotationText, setAnnotationText] = useState("");
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const [showCompare, setShowCompare] = useState(false);

  async function onFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setExtracting(true);
    setPreparedDoc(null);
    setExtractNotice(`Reading ${file.name}...`);
    if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));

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
        `${prepared.fileName} (${pagesLabel}encrypted in private vault) — ready for statutory analysis.`,
      );
    } catch (err) {
      setPreparedDoc(null);
      setExtractNotice(null);
      setError(
        toUserFriendlyError(
          err,
          `Could not read ${file.name}. Try a clearer PDF (up to 1,000 pages) or paste text manually.`,
          lang,
        ),
      );
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  }

  async function runAnalyze(e: React.FormEvent) {
    e.preventDefault();
    if (!preparedDoc && !manualText.trim()) {
      setError("Please upload a case filing (up to 1,000 pages) or paste text manually first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const resolvedTitle = title.trim() || preparedDoc?.title || "Case Document";
      const res = await analyzeDocument({
        title: resolvedTitle,
        fileName: preparedDoc?.fileName,
        storageId: preparedDoc?.storageId,
        extractedTextStorageId: preparedDoc?.extractedTextStorageId,
        pageCount: preparedDoc?.pageCount,
        text: preparedDoc ? preparedDoc.inlineText : manualText.trim(),
        mode: "advocate",
        language: lang,
      });
      setResult({ ...res, _id: res.analysisId, title: resolvedTitle });
    } catch (err) {
      setError(toUserFriendlyError(err, "Could not summarize case document right now.", lang));
    } finally {
      setBusy(false);
    }
  }

  function buildAdvocateSections(item: any) {
    return [
      { heading: "Case & Statutory Brief", body: item.summary },
      { heading: "Applicable Acts & Statutory Provisions", items: item.legalProvisions },
      { heading: "Material Facts & Legal Arguments", items: item.factsAndArguments },
      { heading: "Key Clauses & Prayers", items: item.keyClauses },
      { heading: "Limitation, Deadlines & Exposure", body: item.deadlinesAndObligations },
    ];
  }

  return (
    <div className="space-y-6">
      <form onSubmit={runAnalyze} className="kanoon-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-[#081a33]">
              Advocate Statutory &amp; Case Summarizer (Up to 1,000 Pages)
            </h2>
            <p className="text-xs text-slate-500">
              Extracts Indian Acts, Sections, BNS/BNSS/BSA provisions, facts, and limitation exposure. Raw text remains confidential in your private vault.
            </p>
          </div>
          <Link href="/summarizer" className="text-xs font-bold text-blue-600 hover:underline">
            Full Studio →
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            className="input text-xs"
            placeholder="Case Document Title (e.g. Writ Petition WP(C) 1024)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="file"
            accept=".pdf,.docx,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/*"
            className="input text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-blue-50 file:px-2.5 file:py-1 file:text-xs file:font-bold file:text-blue-700"
            disabled={extracting}
            onChange={(e) => void onFileSelect(e)}
          />
        </div>

        {preparedDoc && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
            <span className="truncate font-semibold">
              {preparedDoc.fileName}
              {preparedDoc.pageCount ? ` (${preparedDoc.pageCount} pages)` : ""} · Encrypted in Private Vault
            </span>
            <button
              type="button"
              onClick={() => {
                setPreparedDoc(null);
                setExtractNotice(null);
              }}
              className="text-emerald-700 hover:text-red-600 shrink-0"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {extractNotice && !preparedDoc && (
          <p className="text-[11px] font-medium text-blue-700">{extractNotice}</p>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={() => setShowManualPaste((v) => !v)}
            className="text-[11px] font-bold text-blue-600 hover:underline"
          >
            {showManualPaste ? "Hide manual text box" : "Or paste case text manually"}
          </button>
          {showManualPaste && (
            <textarea
              rows={5}
              className="input mt-2 text-xs"
              placeholder="Paste judgment, plaint, written statement, or legal notice text..."
              value={manualText}
              onChange={(e) => {
                setPreparedDoc(null);
                setManualText(e.target.value);
              }}
            />
          )}
        </div>

        <button type="submit" disabled={busy || extracting} className="btn-primary text-xs">
          <Sparkles size={14} />
          <span>
            {extracting
              ? "Processing Case Document..."
              : busy
                ? "Generating Statutory Brief..."
                : "Analyze Case Document"}
          </span>
        </button>
      </form>

      {result && (
        <div className="kanoon-card space-y-3 border-blue-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-black text-[#081a33]">{result.title}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge-gold text-[10px]">{result.riskLevel}</span>
              <button
                type="button"
                onClick={() =>
                  exportSummaryDocx({
                    title: result.title || "Case Document Analysis",
                    badge: result.riskLevel,
                    subtitle: "Advocate Statutory & Case Intelligence Brief",
                    sections: buildAdvocateSections(result),
                  })
                }
                className="btn-outline py-1 px-2.5 text-[11px]"
              >
                <Download size={12} />
                <span>Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportFormattedPdf({
                    title: result.title || "Case Document Analysis",
                    badge: result.riskLevel,
                    subtitle: "Advocate Statutory & Case Intelligence Brief",
                    sections: buildAdvocateSections(result),
                  })
                }
                className="btn-primary py-1 px-2.5 text-[11px]"
              >
                <Download size={12} />
                <span>Export PDF</span>
              </button>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-700">{result.summary}</p>
          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="font-bold text-[#081a33] mb-1">Important Legal Provisions</p>
              <ul className="space-y-1 text-slate-600">
                {result.legalProvisions?.map((p: string, i: number) => (
                  <li key={i}>§ {p}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="font-bold text-[#081a33] mb-1">Key Facts & Arguments</p>
              <ul className="space-y-1 text-slate-600">
                {result.factsAndArguments?.map((f: string, i: number) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
            </div>
          </div>

          {result._id && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 space-y-2 text-xs">
              <p className="font-bold text-amber-900">Advocate Annotation / Strategy Note</p>
              <div className="flex gap-2">
                <input
                  className="input text-xs flex-1 bg-white"
                  placeholder="Add private chamber annotation for this document..."
                  value={annotationText || result.advocateAnnotation || ""}
                  onChange={(e) => setAnnotationText(e.target.value)}
                />
                <button
                  type="button"
                  onClick={async () => {
                    await saveAnnotation({
                      analysisId: result._id,
                      annotation: annotationText || result.advocateAnnotation || "",
                    });
                    setResult({ ...result, advocateAnnotation: annotationText });
                  }}
                  className="btn-outline text-xs px-3"
                >
                  Save Note
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {analyses.length > 0 && (
        <div className="kanoon-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#081a33]">Saved Case Document Analyses ({analyses.length})</h3>
            {analyses.length >= 2 && (
              <button
                type="button"
                onClick={() => setShowCompare((v) => !v)}
                className="btn-outline py-1 px-2.5 text-xs"
              >
                {showCompare ? "Hide Side-by-Side Compare" : "Compare Two Documents"}
              </button>
            )}
          </div>

          {showCompare && analyses.length >= 2 && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-3 space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <select className="input text-xs" value={compareA} onChange={(e) => setCompareA(e.target.value)}>
                  <option value="">-- Select Document A --</option>
                  {analyses.map((a: any) => (
                    <option key={a._id} value={a._id}>{a.title}</option>
                  ))}
                </select>
                <select className="input text-xs" value={compareB} onChange={(e) => setCompareB(e.target.value)}>
                  <option value="">-- Select Document B --</option>
                  {analyses.map((a: any) => (
                    <option key={a._id} value={a._id}>{a.title}</option>
                  ))}
                </select>
              </div>
              {compareA && compareB && (
                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  {[compareA, compareB].map((cid, idx) => {
                    const item = analyses.find((x: any) => x._id === cid);
                    if (!item) return null;
                    return (
                      <div key={idx} className="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                        <p className="font-black text-[#081a33]">{item.title}</p>
                        <p className="badge-gold text-[10px]">{item.riskLevel}</p>
                        <p className="text-slate-600">{item.summary}</p>
                        <p className="text-[11px] font-bold text-blue-700">
                          Deadlines: {item.deadlinesAndObligations}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {analyses.map((a: any) => (
              <div key={a._id} className="flex items-center justify-between py-2.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setResult(a);
                    setAnnotationText(a.advocateAnnotation || "");
                  }}
                  className="text-left font-bold text-slate-800 hover:text-blue-600"
                >
                  {a.title} <span className="text-[10px] font-normal text-slate-400">({new Date(a.createdAt).toLocaleDateString("en-IN")})</span>
                </button>
                <button type="button" onClick={() => void deleteAnalysis({ analysisId: a._id })} className="text-slate-400 hover:text-red-600">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Phase 6: Judgment Analysis, Contract Clause Risk, NER, Timeline & Multi-Document Studio */}
      <LegalIntelWorkspace analyses={analyses} activeDoc={result} />
    </div>
  );
}

function AvailabilityAndHistoryPanel({
  lawyerProfile,
  bookings,
}: {
  lawyerProfile: any;
  bookings: any[];
}) {
  const saveAvail = useMutation(api.practice.saveAvailabilitySettings);
  const defaultWeek = [
    { day: "Mon", enabled: true, startTime: "10:00", endTime: "18:30", slotMinutes: 30 },
    { day: "Tue", enabled: true, startTime: "10:00", endTime: "18:30", slotMinutes: 30 },
    { day: "Wed", enabled: true, startTime: "10:00", endTime: "18:30", slotMinutes: 30 },
    { day: "Thu", enabled: true, startTime: "10:00", endTime: "18:30", slotMinutes: 30 },
    { day: "Fri", enabled: true, startTime: "10:00", endTime: "18:30", slotMinutes: 30 },
    { day: "Sat", enabled: true, startTime: "10:30", endTime: "15:00", slotMinutes: 30 },
    { day: "Sun", enabled: false, startTime: "10:00", endTime: "14:00", slotMinutes: 30 },
  ];
  const [availability, setAvailability] = useState(
    lawyerProfile?.availability || "Mon–Sat, 10:00 AM – 6:30 PM",
  );
  const [weeklySchedule, setWeeklySchedule] = useState<any[]>(
    lawyerProfile?.weeklySchedule?.length ? lawyerProfile.weeklySchedule : defaultWeek,
  );
  const [blockedDates, setBlockedDates] = useState<string[]>(
    lawyerProfile?.blockedDates || [],
  );
  const [newBlockedDate, setNewBlockedDate] = useState("");
  const [saved, setSaved] = useState(false);

  const history = bookings.filter(
    (b: any) => b.status === "completed" || b.status === "declined",
  );

  async function saveAvailability(e: React.FormEvent) {
    e.preventDefault();
    if (!lawyerProfile) return;
    await saveAvail({
      availability,
      weeklySchedule,
      blockedDates,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  function exportIcsCalendar() {
    const accepted = bookings.filter((b: any) => b.status === "accepted");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//KanoonKOSH//Chambers Schedule//EN",
      ...accepted.flatMap((b: any, i: number) => [
        "BEGIN:VEVENT",
        `UID:kanoonkosh-${b._id || i}@kanoonkosh.in`,
        `SUMMARY:Consultation — ${b.citizenName}`,
        `DESCRIPTION:${(b.subject || "Legal Consultation").replace(/\n/g, " ")} (${b.slot})`,
        "END:VEVENT",
      ]),
      "END:VCALENDAR",
    ];
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kanoonkosh-chamber-calendar.ics";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveAvailability} className="kanoon-card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-[#081a33]">
              Weekly Availability, Slots &amp; Calendar Sync
            </h2>
            <p className="text-xs text-slate-500">
              Configure daily consultation windows, slot duration, blocked court-leave dates, and export `.ics` calendar.
            </p>
          </div>
          <button
            type="button"
            onClick={exportIcsCalendar}
            className="btn-outline text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
          >
            <Download size={13} /> Export .ICS Calendar
          </button>
        </div>

        <div>
          <label className="label">Public Chamber Summary Label</label>
          <input
            className="input text-xs sm:text-sm"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <p className="label">Weekly Slot Matrix</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {weeklySchedule.map((row, idx) => (
              <div
                key={row.day}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs"
              >
                <label className="flex items-center gap-2 font-bold text-[#081a33] w-14">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={(e) =>
                      setWeeklySchedule((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, enabled: e.target.checked } : item,
                        ),
                      )
                    }
                  />
                  {row.day}
                </label>
                <input
                  type="time"
                  disabled={!row.enabled}
                  className="input py-1 px-2 text-[11px] w-24"
                  value={row.startTime}
                  onChange={(e) =>
                    setWeeklySchedule((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, startTime: e.target.value } : item,
                      ),
                    )
                  }
                />
                <span className="text-slate-400">to</span>
                <input
                  type="time"
                  disabled={!row.enabled}
                  className="input py-1 px-2 text-[11px] w-24"
                  value={row.endTime}
                  onChange={(e) =>
                    setWeeklySchedule((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, endTime: e.target.value } : item,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="label">Blocked Dates (Holidays / Outstation Court)</p>
          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              className="input text-xs w-auto"
              value={newBlockedDate}
              onChange={(e) => setNewBlockedDate(e.target.value)}
            />
            <button
              type="button"
              onClick={() => {
                if (newBlockedDate && !blockedDates.includes(newBlockedDate)) {
                  setBlockedDates([...blockedDates, newBlockedDate]);
                  setNewBlockedDate("");
                }
              }}
              className="btn-outline text-xs"
            >
              Block Date
            </button>
          </div>
          {blockedDates.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {blockedDates.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-700"
                >
                  {d}
                  <button
                    type="button"
                    onClick={() => setBlockedDates(blockedDates.filter((x) => x !== d))}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {saved && (
          <p className="text-xs font-semibold text-emerald-700">
            Weekly schedule &amp; blocked dates saved!
          </p>
        )}
        <button type="submit" className="btn-primary text-xs">
          Save Availability &amp; Slots
        </button>
      </form>

      <div className="kanoon-card space-y-3">
        <h3 className="text-base font-black text-[#081a33]">Consultation History</h3>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500">No completed or declined consultations yet.</p>
        ) : (
          <div className="space-y-2">
            {history.map((b: any) => (
              <div key={b._id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                <div>
                  <p className="font-bold text-slate-800">{b.citizenName}</p>
                  <p className="text-[11px] text-slate-500">{b.subject} · {b.slot}</p>
                </div>
                <span className="badge text-[10px] uppercase">{b.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function LawyerDraftingPanel({ firmId }: { firmId: string }) {
  const { lang } = useLanguage();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const drafts = useQuery(api.drafting.listMyDrafts);
  const matters = useQuery(api.crm.listMatters, { firmId: firmId as any });
  const createOrGenerate = useAction(api.drafting.createOrGenerateChamberDraft);
  const updateDraft = useMutation(api.drafting.updateChamberDraft);
  const deleteDraft = useMutation(api.drafting.deleteChamberDraft);
  const versions = useQuery(
    api.practice.listDraftVersions,
    selectedId ? { draftId: selectedId as any } : "skip",
  );
  const clauses = useQuery(api.practice.listClauses, { firmId: firmId as any });
  const saveVersion = useMutation(api.practice.saveDraftVersion);
  const restoreVersion = useMutation(api.practice.restoreDraftVersion);

  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState("Legal Notice (Sec 138 NI Act / Civil)");
  const [matterId, setMatterId] = useState("");
  const [facts, setFacts] = useState("");
  const [editorTitle, setEditorTitle] = useState("");
  const [editorContent, setEditorContent] = useState("");
  const [editorStatus, setEditorStatus] = useState<"draft" | "review" | "final">("draft");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showClauses, setShowClauses] = useState(false);
  const [msg, setMsg] = useState("");

  const activeDraft = drafts?.find((d: any) => d._id === selectedId) ?? null;

  useEffect(() => {
    if (activeDraft) {
      setEditorTitle(activeDraft.title || "");
      setEditorContent(activeDraft.content || "");
      setEditorStatus(
        activeDraft.status === "final" || activeDraft.status === "review"
          ? activeDraft.status
          : "draft",
      );
    }
  }, [selectedId, activeDraft?._id]);

  async function handleCreateDraft(mode: "ai" | "blank") {
    if (!title.trim()) {
      setMsg("Please enter a draft title first.");
      return;
    }
    setBusy(true);
    setMsg("");
    try {
      const cleanTitle = title.trim();
      const created = await createOrGenerate({
        title: cleanTitle,
        docType,
        facts: facts.trim(),
        matterId: matterId ? (matterId as any) : undefined,
        mode,
        language: lang,
      });
      setSelectedId(created.draftId);
      setEditorTitle(cleanTitle);
      setEditorContent(created.content);
      setEditorStatus("draft");
      setTitle("");
      setFacts("");
      setMsg(mode === "ai" ? "AI draft prepared in your Drafting Studio." : "Blank template created.");
    } catch (e: any) {
      setMsg(toUserFriendlyError(e, "Could not generate draft right now.", lang));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDraft() {
    if (!selectedId) return;
    setSaving(true);
    setMsg("");
    try {
      await updateDraft({
        draftId: selectedId as any,
        title: editorTitle.trim(),
        content: editorContent,
        status: editorStatus,
      });
      setMsg("Draft changes saved.");
    } catch (e: any) {
      setMsg(toUserFriendlyError(e, "Could not save draft right now.", lang));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteDraft(id: string) {
    await deleteDraft({ draftId: id as any });
    if (selectedId === id) {
      setSelectedId(null);
      setEditorTitle("");
      setEditorContent("");
    }
  }

  return (
    <div className="space-y-6">
      <div className="kanoon-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-[#081a33] flex items-center gap-2">
              <PenTool size={18} className="text-amber-600" />
              Legal Drafting Studio (Advocates)
            </h2>
            <p className="text-xs text-slate-500">
              Prepare, AI-draft, edit, link to active case matters, and export court-ready Word (.docx) or PDF pleadings.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Draft Title *</label>
            <input
              className="input text-xs"
              placeholder="e.g. Legal Notice u/s 138 NI Act — Sharma vs Verma"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Document Type / Template</label>
            <select
              className="input text-xs"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
            >
              <option>Legal Notice (Sec 138 NI Act / Civil)</option>
              <option>Reply to Legal Notice</option>
              <option>Anticipatory / Regular Bail Application (BNSS)</option>
              <option>Civil Plaint / Suit Petition</option>
              <option>Written Statement</option>
              <option>Consumer Complaint (CPA 2019)</option>
              <option>Commercial / Leave & License Agreement</option>
              <option>Affidavit / Vakalatnama</option>
              <option>Writ Petition (Art. 226)</option>
            </select>
          </div>
          <div>
            <label className="label">Link to Case / Matter (Optional)</label>
            <select
              className="input text-xs"
              value={matterId}
              onChange={(e) => setMatterId(e.target.value)}
            >
              <option value="">No linked matter</option>
              {matters?.map((m: any) => (
                <option key={m._id} value={m._id}>
                  {m.title} ({m.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label">Facts, Parties, Reliefs & Statutory Context</label>
          <textarea
            rows={3}
            className="input text-xs"
            placeholder="Describe client name, opposite party, dates, cheque/agreement details, court jurisdiction, and specific reliefs sought..."
            value={facts}
            onChange={(e) => setFacts(e.target.value)}
          />
        </div>

        {msg && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800">
            {msg}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCreateDraft("ai")}
            className="btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            Generate AI Legal Draft
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCreateDraft("blank")}
            className="btn-outline text-xs px-4 py-2 inline-flex items-center gap-1.5"
          >
            <FilePlus2 size={14} /> Create Structured Template
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-4 space-y-2.5">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
            Saved Chamber Drafts ({drafts?.length ?? 0})
          </h3>
          {!drafts || drafts.length === 0 ? (
            <div className="kanoon-card text-center py-8 text-xs text-slate-500">
              No saved drafts yet. Generate or create one above.
            </div>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {drafts.map((d: any) => (
                <div
                  key={d._id}
                  onClick={() => setSelectedId(d._id)}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                    selectedId === d._id
                      ? "border-[#081a33] bg-[#081a33]/5 shadow-sm"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-[#081a33] truncate">{d.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{d.docType}</p>
                      {d.matterTitle && (
                        <p className="text-[10px] font-semibold text-blue-700 mt-0.5 truncate">
                          Matter: {d.matterTitle}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteDraft(d._id);
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1"
                      title="Delete draft"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px]">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold uppercase ${
                        d.status === "final"
                          ? "bg-emerald-100 text-emerald-800"
                          : d.status === "review"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {d.status}
                    </span>
                    <span className="text-slate-400">
                      {new Date(d.updatedAt).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-8">
          {!selectedId ? (
            <div className="kanoon-card text-center py-16 space-y-2.5">
              <PenTool size={30} className="mx-auto text-slate-300" />
              <p className="text-sm font-black text-[#081a33]">Document Editor Ready</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Select a saved draft on the left or generate a structured petition/notice above to start editing and exporting to Word or PDF.
              </p>
            </div>
          ) : (
            <div className="kanoon-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <input
                  className="input text-sm font-bold flex-1 min-w-[200px]"
                  value={editorTitle}
                  onChange={(e) => setEditorTitle(e.target.value)}
                />
                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                  {editorContent.trim() ? editorContent.trim().split(/\s+/).length : 0} words
                </span>
                <select
                  className="input text-xs w-auto"
                  value={editorStatus}
                  onChange={(e) => setEditorStatus(e.target.value as any)}
                >
                  <option value="draft">Draft</option>
                  <option value="review">Under Review</option>
                  <option value="final">Finalized</option>
                </select>
              </div>

              <textarea
                rows={16}
                className="input font-mono text-xs leading-relaxed"
                value={editorContent}
                onChange={(e) => setEditorContent(e.target.value)}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveDraft()}
                    className="btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5"
                  >
                    <Save size={14} /> {saving ? "Saving…" : "Save Changes"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveVersion({ draftId: selectedId as any });
                      setMsg("Version snapshot saved.");
                    }}
                    className="btn-outline text-xs px-3 py-2 inline-flex items-center gap-1"
                  >
                    <History size={13} /> Snapshot Version
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClauses((v) => !v)}
                    className="btn-outline text-xs px-3 py-2 inline-flex items-center gap-1"
                  >
                    <BookOpen size={13} /> Clause Library
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(editorContent);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="btn-outline text-xs px-3 py-2 inline-flex items-center gap-1"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      exportSummaryDocx({
                        title: editorTitle || "Legal Draft",
                        subtitle: `Status: ${editorStatus.toUpperCase()} · KanoonKOSH Drafting Studio`,
                        badge: "CHAMBER DRAFT",
                        sections: [
                          {
                            heading: activeDraft?.docType || docType || "Draft Pleading",
                            body: editorContent,
                          },
                        ],
                      })
                    }
                    className="btn-outline text-xs px-3 py-2 inline-flex items-center gap-1 text-blue-700 border-blue-200"
                  >
                    <Download size={13} /> Word (.docx)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportFormattedPdf({
                        title: editorTitle || "Legal Draft",
                        subtitle: `Status: ${editorStatus.toUpperCase()} · KanoonKOSH Drafting Studio`,
                        badge: "CHAMBER DRAFT",
                        sections: [
                          {
                            heading: activeDraft?.docType || docType || "Draft Pleading",
                            body: editorContent,
                          },
                        ],
                      })
                    }
                    className="btn-outline text-xs px-3 py-2 inline-flex items-center gap-1 text-rose-700 border-rose-200"
                  >
                    <Download size={13} /> PDF
                  </button>
                </div>
              </div>

              {showClauses && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-3 space-y-2 text-xs">
                  <p className="font-black text-[#081a33]">Indian Legal Clause Library (Click to Insert)</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(clauses ?? []).map((cl: any) => (
                      <button
                        key={cl._id}
                        type="button"
                        onClick={() =>
                          setEditorContent((prev) => `${prev.trimEnd()}\n\n${cl.body}`)
                        }
                        className="text-left rounded-xl border border-slate-200 bg-white p-2.5 hover:border-blue-400"
                      >
                        <p className="font-bold text-[#081a33]">{cl.title}</p>
                        <p className="text-[10px] text-blue-700">{cl.category}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {versions && versions.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
                  <p className="font-black text-[#081a33]">Draft Version History ({versions.length})</p>
                  {versions.map((ver: any) => (
                    <div key={ver._id} className="flex items-center justify-between">
                      <span>
                        <strong>v{ver.versionNumber}</strong> · {ver.changeNote} ({new Date(ver.createdAt).toLocaleString("en-IN")})
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const restored = await restoreVersion({ versionId: ver._id });
                          setEditorTitle(restored.title);
                          setEditorContent(restored.content);
                        }}
                        className="text-blue-700 font-bold hover:underline"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <BillingWorkspacePanel firmId={firmId as any} compact={true} />
    </div>
  );
}

function LawyerProfileSettingsPanel({ me }: { me: any }) {
  const myProfile = useQuery(api.marketplace.myLawyerProfile);
  const verificationInfo = useQuery(api.barVerification.getMyVerificationReport);
  const upsert = useMutation(api.marketplace.upsertLawyerProfile);
  const generateKycUploadUrl = useMutation(api.accounts.generateKycUploadUrl);
  const runVerification = useAction(api.barVerification.runAdvocateVerificationPipeline);
  const requestReverify = useMutation(api.barVerification.requestMyReverification);
  const lp = myProfile || me.lawyerProfile;

  const [displayName, setDisplayName] = useState(lp?.displayName || me.name || "");
  const [professionalTitle, setProfessionalTitle] = useState(lp?.professionalTitle || "Advocate");
  const [bciEnrolmentNo, setBciEnrolmentNo] = useState(lp?.bciEnrolmentNo || "");
  const [stateBarCouncil, setStateBarCouncil] = useState(lp?.stateBarCouncil || "");
  const [enrolmentYear, setEnrolmentYear] = useState(String(lp?.enrolmentYear ?? ""));
  const [dateOfBirth, setDateOfBirth] = useState(lp?.dateOfBirth || "");
  const [practiceLocation, setPracticeLocation] = useState(lp?.practiceLocation || lp?.city || "");
  const [yearsOfExperience, setYearsOfExperience] = useState(String(lp?.yearsOfExperience ?? 0));
  const [casesHandledCount, setCasesHandledCount] = useState(String(lp?.casesHandledCount ?? 0));
  const [city, setCity] = useState(lp?.city || "");
  const [phone, setPhone] = useState(lp?.phone || me.phone || "");
  const [officeAddress, setOfficeAddress] = useState(lp?.officeAddress || "");
  const [qualifications, setQualifications] = useState(
    Array.isArray(lp?.qualifications) ? lp.qualifications.join(", ") : lp?.qualifications || "",
  );
  const [courtAdmissions, setCourtAdmissions] = useState(
    (lp?.courtAdmissions || []).join(", "),
  );
  const [practiceAreas, setPracticeAreas] = useState(
    (lp?.practiceAreas || ["Civil Law", "Criminal Defense"]).join(", "),
  );
  const [languages, setLanguages] = useState((lp?.languages || ["English", "Hindi"]).join(", "));
  const [feeRange, setFeeRange] = useState(lp?.feeRange || "");
  const [availability, setAvailability] = useState(
    lp?.availability || "Mon–Sat · 10:00 AM – 6:30 PM",
  );
  const [bio, setBio] = useState(lp?.bio || "");
  const [notableCaseHistory, setNotableCaseHistory] = useState(
    Array.isArray(lp?.notableCaseHistory)
      ? lp.notableCaseHistory.join("\n")
      : lp?.notableCaseHistory || "",
  );
  const [aibeStatus, setAibeStatus] = useState<"passed" | "exempted_pre_2010" | "pending">(
    lp?.aibeQualifyingStatus || "passed",
  );
  const [aibeCertNo, setAibeCertNo] = useState(lp?.aibeCertificateNumber || "");
  const [govIdExpiry, setGovIdExpiry] = useState(lp?.govIdExpiry || "");
  const [barCertExpiry, setBarCertExpiry] = useState(lp?.barCertExpiry || "");
  const [barIdExpiryDate, setBarIdExpiryDate] = useState(lp?.barIdExpiryDate || "");
  const [copExpiryDate, setCopExpiryDate] = useState(lp?.copExpiryDate || "");

  const [govIdType, setGovIdType] = useState(lp?.govIdType || "Aadhaar Card");
  const [govIdLast4, setGovIdLast4] = useState(lp?.govIdLast4 || "");
  const [photoStorageId, setPhotoStorageId] = useState<string | undefined>(lp?.photoStorageId);
  const [govIdStorageId, setGovIdStorageId] = useState<string | undefined>(lp?.govIdStorageId);
  const [barCertificateStorageId, setBarCertificateStorageId] = useState<string | undefined>(
    lp?.barCertificateStorageId,
  );
  const [barIdCardStorageId, setBarIdCardStorageId] = useState<string | undefined>(
    lp?.barIdCardStorageId,
  );
  const [copStorageId, setCopStorageId] = useState<string | undefined>(lp?.copStorageId);
  const [hashes, setHashes] = useState<{
    govIdFileHash?: string;
    barCertFileHash?: string;
    barIdCardFileHash?: string;
    copFileHash?: string;
    govIdExtractedText?: string;
    barCertExtractedText?: string;
    barIdCardExtractedText?: string;
    copExtractedText?: string;
  }>({});
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [verifyingBusy, setVerifyingBusy] = useState(false);
  const [listed, setListed] = useState(lp?.listed ?? true);
  const [saved, setSaved] = useState(false);

  async function uploadPrivateFile(
    file: File,
    field: "photo" | "govId" | "barCert" | "barIdCard" | "cop",
  ) {
    setUploadingField(field);
    try {
      const res = await prepareAndUploadKycFile(
        file,
        (a) => generateKycUploadUrl(a),
        field !== "photo",
      );
      if (field === "photo") setPhotoStorageId(res.storageId);
      if (field === "govId") {
        setGovIdStorageId(res.storageId);
        setHashes((h) => ({ ...h, govIdFileHash: res.fileHash, govIdExtractedText: res.extractedText }));
      }
      if (field === "barCert") {
        setBarCertificateStorageId(res.storageId);
        setHashes((h) => ({ ...h, barCertFileHash: res.fileHash, barCertExtractedText: res.extractedText }));
      }
      if (field === "barIdCard") {
        setBarIdCardStorageId(res.storageId);
        setHashes((h) => ({ ...h, barIdCardFileHash: res.fileHash, barIdCardExtractedText: res.extractedText }));
      }
      if (field === "cop") {
        setCopStorageId(res.storageId);
        setHashes((h) => ({ ...h, copFileHash: res.fileHash, copExtractedText: res.extractedText }));
      }
    } finally {
      setUploadingField(null);
    }
  }

  async function saveProfile(e: React.FormEvent, resubmitForReview = false) {
    e.preventDefault();
    await upsert({
      displayName,
      professionalTitle,
      bciEnrolmentNo,
      stateBarCouncil,
      enrolmentYear: enrolmentYear ? Number(enrolmentYear) : undefined,
      dateOfBirth: dateOfBirth || undefined,
      practiceLocation: practiceLocation.trim() || city.trim() || undefined,
      yearsOfExperience: Number(yearsOfExperience) || 0,
      casesHandledCount: Number(casesHandledCount) || 0,
      city,
      phone: phone.trim() || undefined,
      officeAddress: officeAddress.trim() || undefined,
      qualifications: String(qualifications || "")
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean),
      courtAdmissions: courtAdmissions
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean),
      practiceAreas: practiceAreas
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean),
      languages: languages
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean),
      feeRange: feeRange.trim() || undefined,
      availability: availability.trim() || undefined,
      bio,
      notableCaseHistory: notableCaseHistory
        .split("\n")
        .map((s: string) => s.trim())
        .filter(Boolean),
      aibeQualifyingStatus: aibeStatus,
      aibeCertificateNumber: aibeCertNo.trim() || undefined,
      govIdExpiry: govIdExpiry || undefined,
      barCertExpiry: barCertExpiry || undefined,
      barIdExpiryDate: barIdExpiryDate || undefined,
      copExpiryDate: copExpiryDate || undefined,
      govIdType,
      govIdLast4: govIdLast4.trim() || undefined,
      photoStorageId: photoStorageId as any,
      govIdStorageId: govIdStorageId as any,
      barCertificateStorageId: barCertificateStorageId as any,
      barIdCardStorageId: barIdCardStorageId as any,
      copStorageId: copStorageId as any,
      ...hashes,
      listed,
      resubmitForReview,
    });
    if (resubmitForReview) {
      await runVerification({ runType: "reverification" }).catch(() => undefined);
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  const latestReport = verificationInfo?.latestReport;

  return (
    <form onSubmit={(e) => void saveProfile(e, false)} className="kanoon-card space-y-5">
      {(() => {
        const checks = [
          Boolean(displayName.trim()),
          Boolean(bciEnrolmentNo.trim()),
          Boolean(stateBarCouncil.trim()),
          Boolean(enrolmentYear.trim()),
          Boolean(dateOfBirth),
          Boolean(city.trim()),
          Boolean(phone.trim()),
          Boolean(String(qualifications || "").trim()),
          Boolean(photoStorageId || myProfile?.photoUrl),
          Boolean(govIdStorageId || myProfile?.govIdUploaded),
          Boolean(barCertificateStorageId || myProfile?.barCertificateUploaded),
        ];
        const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
        return (
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-black text-[#081a33]">
                Profile Completeness: {pct}%
              </span>
              <span className="font-bold uppercase text-blue-700">
                Platform Status: {lp?.verificationStatus || (lp?.verified ? "approved" : "pending")}
              </span>
            </div>
            <div className="h-2 rounded-full bg-blue-100 overflow-hidden">
              <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
            </div>
            {(!govIdStorageId && !myProfile?.govIdUploaded) || (!barCertificateStorageId && !myProfile?.barCertificateUploaded) ? (
              <p className="text-[11px] font-semibold text-amber-800">
                Alert: Upload both Govt ID and Bar Enrolment Certificate below for automated Bar verification screening.
              </p>
            ) : null}
          </div>
        );
      })()}

      {/* AI + Bar Council Automated Verification Report Card */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-[#081a33]">
              Automated AI &amp; Bar Council Screening Report
            </p>
            <p className="text-[11px] text-slate-500">
              AI score is a supporting screening indicator only. Final approval rests with the Administrator.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={verifyingBusy}
              onClick={async () => {
                setVerifyingBusy(true);
                try {
                  await runVerification({ runType: "reverification" });
                } finally {
                  setVerifyingBusy(false);
                }
              }}
              className="btn-outline text-xs py-1.5 px-3"
            >
              {verifyingBusy ? "Screening..." : "Run AI Verification Check"}
            </button>
            {lp?._id && (
              <button
                type="button"
                onClick={() => void requestReverify({ reason: "Advocate requested credential re-verification" })}
                className="btn-outline text-xs py-1.5 px-3"
              >
                Request Re-verification
              </button>
            )}
          </div>
        </div>

        {latestReport ? (
          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold uppercase text-[10px] ${
                  latestReport.decision === "verified"
                    ? "bg-emerald-100 text-emerald-800"
                    : latestReport.decision === "verification_failed"
                      ? "bg-rose-100 text-rose-800"
                      : latestReport.decision === "unable_to_verify"
                        ? "bg-slate-200 text-slate-700"
                        : "bg-amber-100 text-amber-800"
                }`}
              >
                {latestReport.decision.replace("_", " ")}
              </span>
              <span className="font-bold text-[#081a33]">
                Supporting Confidence: {latestReport.confidenceScore}%
              </span>
              <span className="text-slate-500">
                Source: {latestReport.officialRecordMatch?.sourceName}
              </span>
            </div>
            <p className="text-slate-700">{latestReport.aiSummary}</p>
            {latestReport.discrepancies?.length > 0 && (
              <ul className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-950 space-y-1">
                {latestReport.discrepancies.map((d: string, i: number) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Click &ldquo;Run AI Verification Check&rdquo; above after saving credentials to inspect automated Bar Council screening.
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-lg font-black text-[#081a33]">
            Complete Advocate Profile & Bar Verification
          </h2>
          <p className="text-xs text-slate-500">
            Maintain your public Lawyer Chamber credentials and private KYC verification documents.
          </p>
        </div>
        <Link href="/profile" className="text-xs font-bold text-blue-600 hover:underline">
          Account & Role Profile →
        </Link>
      </div>

      {/* Photo & Basic Details */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="h-16 w-16 rounded-2xl bg-[#081a33] text-white flex items-center justify-center overflow-hidden shrink-0 font-black text-lg">
          {myProfile?.photoUrl ? (
            <img
              src={myProfile.photoUrl}
              alt={displayName}
              className="h-full w-full object-cover"
            />
          ) : (
            (displayName || "A").slice(0, 2).toUpperCase()
          )}
        </div>
        <div className="flex-1">
          <p className="text-xs font-black text-[#081a33]">Professional Chamber Photograph</p>
          <p className="text-[11px] text-slate-500">
            Shown on your public Lawyer Chamber profile card once verified.
          </p>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <Upload size={13} />
            {uploadingField === "photo" ? "Uploading..." : photoStorageId ? "Photo Ready / Replace" : "Upload Photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadPrivateFile(f, "photo");
              }}
            />
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Full Name *</label>
          <input required className="input text-xs sm:text-sm" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div>
          <label className="label">Professional Title</label>
          <input className="input text-xs sm:text-sm" value={professionalTitle} onChange={(e) => setProfessionalTitle(e.target.value)} />
        </div>
        <div>
          <label className="label">Contact Phone</label>
          <input className="input text-xs sm:text-sm" placeholder="+91 98XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className="label">Chamber City</label>
          <input className="input text-xs sm:text-sm" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Office / Chamber Address</label>
          <input className="input text-xs sm:text-sm" placeholder="Chamber No., Court Complex / Office Address" value={officeAddress} onChange={(e) => setOfficeAddress(e.target.value)} />
        </div>
        <div>
          <label className="label">Bar Council Enrollment No. *</label>
          <input className="input text-xs sm:text-sm uppercase" value={bciEnrolmentNo} onChange={(e) => setBciEnrolmentNo(e.target.value)} />
        </div>
        <div>
          <label className="label">State Bar Council</label>
          <input className="input text-xs sm:text-sm" value={stateBarCouncil} onChange={(e) => setStateBarCouncil(e.target.value)} />
        </div>
        <div>
          <label className="label">Years of Experience</label>
          <input type="number" min={0} className="input text-xs sm:text-sm" value={yearsOfExperience} onChange={(e) => setYearsOfExperience(e.target.value)} />
        </div>
        <div>
          <label className="label">Cases Handled (Approx. Count)</label>
          <input type="number" min={0} className="input text-xs sm:text-sm" value={casesHandledCount} onChange={(e) => setCasesHandledCount(e.target.value)} />
        </div>
        <div>
          <label className="label">Professional Qualifications</label>
          <input className="input text-xs sm:text-sm" placeholder="B.A. LL.B. (Hons.), LL.M." value={qualifications} onChange={(e) => setQualifications(e.target.value)} />
        </div>
        <div>
          <label className="label">Courts & Jurisdictions (comma-separated)</label>
          <input className="input text-xs sm:text-sm" placeholder="Supreme Court of India, Delhi High Court" value={courtAdmissions} onChange={(e) => setCourtAdmissions(e.target.value)} />
        </div>
        <div>
          <label className="label">Specializations / Practice Areas (comma-separated)</label>
          <input className="input text-xs sm:text-sm" value={practiceAreas} onChange={(e) => setPracticeAreas(e.target.value)} />
        </div>
        <div>
          <label className="label">Languages Known (comma-separated)</label>
          <input className="input text-xs sm:text-sm" value={languages} onChange={(e) => setLanguages(e.target.value)} />
        </div>
        <div>
          <label className="label">Consultation Charges</label>
          <input className="input text-xs sm:text-sm" placeholder="₹1,500 – ₹3,500 / consultation" value={feeRange} onChange={(e) => setFeeRange(e.target.value)} />
        </div>
        <div>
          <label className="label">Consultation Availability</label>
          <input className="input text-xs sm:text-sm" placeholder="Mon–Sat · 10:00 AM – 6:30 PM" value={availability} onChange={(e) => setAvailability(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="label">Professional Biography</label>
        <textarea rows={3} className="input text-xs sm:text-sm" value={bio} onChange={(e) => setBio(e.target.value)} />
      </div>

      <div>
        <label className="label">Notable Case History & Practice Highlights</label>
        <textarea rows={3} className="input text-xs sm:text-sm" placeholder="Summarize representative judgments, arbitration matters, or advisory highlights..." value={notableCaseHistory} onChange={(e) => setNotableCaseHistory(e.target.value)} />
      </div>

      {/* Private KYC Documents Section */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div>
          <h3 className="text-xs font-black uppercase tracking-wider text-[#081a33]">
            Private KYC & Bar Verification Documents (Admin Eyes Only)
          </h3>
          <p className="text-[11px] text-slate-500">
            Stored inside KanoonKOSH&apos;s encrypted private verification vault. Never shown publicly to clients.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Government ID Type</label>
            <select className="input text-xs" value={govIdType} onChange={(e) => setGovIdType(e.target.value)}>
              <option>Aadhaar Card</option>
              <option>PAN Card</option>
              <option>Passport</option>
              <option>Voter ID</option>
              <option>Driving Licence</option>
            </select>
          </div>
          <div>
            <label className="label">Govt ID Last 4 Digits</label>
            <input maxLength={4} className="input text-xs" placeholder="1234" value={govIdLast4} onChange={(e) => setGovIdLast4(e.target.value)} />
          </div>
          <div>
            <label className="label">Enrolment Year *</label>
            <input type="number" min={1950} max={new Date().getFullYear()} className="input text-xs sm:text-sm" value={enrolmentYear} onChange={(e) => setEnrolmentYear(e.target.value)} />
          </div>
          <div>
            <label className="label">Date of Birth *</label>
            <input type="date" className="input text-xs sm:text-sm" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} />
          </div>
          <div>
            <label className="label">Practice Location</label>
            <input className="input text-xs sm:text-sm" placeholder="e.g. Jaipur High Court / Saket" value={practiceLocation} onChange={(e) => setPracticeLocation(e.target.value)} />
          </div>
          <div>
            <label className="label">AIBE Status</label>
            <select className="input text-xs" value={aibeStatus} onChange={(e) => setAibeStatus(e.target.value as any)}>
              <option value="passed">AIBE Passed</option>
              <option value="exempted_pre_2010">Pre-2010 Exempted</option>
              <option value="pending">Pending</option>
            </select>
          </div>
          <div>
            <label className="label">AIBE / COP Certificate No.</label>
            <input className="input text-xs sm:text-sm uppercase" placeholder="COP/RAJ/2019/..." value={aibeCertNo} onChange={(e) => setAibeCertNo(e.target.value)} />
          </div>
          <div>
            <label className="label">Government ID Expiry Date</label>
            <input type="date" className="input text-xs" value={govIdExpiry} onChange={(e) => setGovIdExpiry(e.target.value)} />
          </div>
          <div>
            <label className="label">Bar ID Card Expiry Date</label>
            <input type="date" className="input text-xs" value={barIdExpiryDate} onChange={(e) => setBarIdExpiryDate(e.target.value)} />
          </div>
          <div>
            <label className="label">COP Renewal / Expiry Date</label>
            <input type="date" className="input text-xs" value={copExpiryDate} onChange={(e) => setCopExpiryDate(e.target.value)} />
          </div>
          <div>
            <label className="label">Government ID Document (PDF/Image)</label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span>{uploadingField === "govId" ? "Uploading..." : govIdStorageId || myProfile?.govIdUploaded ? "Govt ID Uploaded (Replace)" : "Upload Govt ID"}</span>
              <Upload size={13} />
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadPrivateFile(f, "govId");
                }}
              />
            </label>
          </div>
          <div>
            <label className="label">Bar Enrolment Certificate / Sanad (PDF/Image)</label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span>{uploadingField === "barCert" ? "Uploading..." : barCertificateStorageId || myProfile?.barCertificateUploaded ? "Certificate Uploaded (Replace)" : "Upload Enrolment Cert"}</span>
              <Upload size={13} />
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadPrivateFile(f, "barCert");
                }}
              />
            </label>
          </div>
          <div>
            <label className="label">Bar Council Identity Card (PDF/Image)</label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span>{uploadingField === "barIdCard" ? "Uploading..." : barIdCardStorageId || myProfile?.barIdCardUploaded ? "Bar ID Uploaded (Replace)" : "Upload Bar ID Card"}</span>
              <Upload size={13} />
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadPrivateFile(f, "barIdCard");
                }}
              />
            </label>
          </div>
          <div>
            <label className="label">Certificate of Practice — COP (PDF/Image)</label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <span>{uploadingField === "cop" ? "Uploading..." : copStorageId || myProfile?.copUploaded ? "COP Uploaded (Replace)" : "Upload COP"}</span>
              <Upload size={13} />
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void uploadPrivateFile(f, "cop");
                }}
              />
            </label>
          </div>
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-700">
        <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} />
        Make profile eligible for public Lawyer Chamber listing once verified by Admin
      </label>

      {saved && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          Lawyer profile & verification documents saved!
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary text-xs px-6 py-2.5">
          Save Complete Profile
        </button>
        {lp?.verificationStatus !== "approved" && (
          <button
            type="button"
            onClick={(e) => void saveProfile(e, true)}
            className="btn-outline text-xs px-5 py-2.5"
          >
            Save & Submit for Verification
          </button>
        )}
      </div>
    </form>
  );
}

function LawyerNotificationsPanel({ notifications }: { notifications: any[] }) {
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);
  const [cat, setCat] = useState<"all" | "booking" | "case" | "verification" | "system">("all");

  const filtered = notifications.filter((n: any) => (cat === "all" ? true : n.type === cat));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black text-[#081a33]">Chambers Notifications</h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "booking", "case", "verification", "system"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`rounded-xl px-2.5 py-1 text-xs font-bold capitalize ${
                cat === c ? "bg-[#081a33] text-white" : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              {c}
            </button>
          ))}
          {notifications.some((n) => !n.read) && (
            <button type="button" onClick={() => void markAllRead({})} className="btn-outline text-xs py-1 px-3">
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="kanoon-card text-center py-12 text-xs text-slate-500">
          No notifications in this category yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n: any) => (
            <div
              key={n._id}
              className={`kanoon-card flex items-start justify-between gap-3 ${
                n.read ? "opacity-75" : "border-blue-300 bg-blue-50/30"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="badge text-[10px] uppercase">{n.type}</span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(n.createdAt).toLocaleString("en-IN")}
                  </span>
                </div>
                <h4 className="mt-1 text-sm font-bold text-[#081a33]">{n.title}</h4>
                <p className="text-xs text-slate-600">{n.message}</p>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => void markRead({ notificationId: n._id })}
                  className="text-xs font-bold text-blue-600 hover:underline shrink-0"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Preserved Chambers CRM & Matters Sub-components ─────────────────────────
function CreateFirm() {
  const bootstrap = useMutation(api.firms.bootstrap);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="mx-auto max-w-md py-10">
      <form
        className="card space-y-4 p-8 shadow-xl"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          await bootstrap({ firmName: name.trim() || "Legal Practice Chamber" });
          setBusy(false);
        }}
      >
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5] shadow-inner">
            <Building size={26} />
          </div>
          <p className="section-label mt-4">SETUP CHAMBERS</p>
          <h2 className="mt-1 text-2xl font-black text-[#081a33]">Name Your Law Chamber</h2>
        </div>
        <div>
          <label className="label text-xs">Chamber / Firm Name</label>
          <input
            className="input text-xs sm:text-sm"
            placeholder="e.g. Verma & Associates"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <button className="btn w-full text-xs sm:text-sm py-3" disabled={busy}>
          {busy ? "Setting up..." : "Create Legal Workspace"}
        </button>
      </form>
    </div>
  );
}

function DemoCorpusButton() {
  const load = useAction(api.seed.loadDemoCorpus);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <div>
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-50"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await load({});
            setMsg(`Loaded ${r.ingested} sample precedents.`);
          } catch {
            setMsg("Could not load sample precedents.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Database size={13} />
        <span>{busy ? "Loading..." : "Load Sample Precedents"}</span>
      </button>
      {msg && <p className="mt-1 text-[10px] font-semibold text-emerald-300">{msg}</p>}
    </div>
  );
}

function ClientsPanel({ firmId }: { firmId: string }) {
  const clients = useQuery(api.crm.listClients, { firmId: firmId as any });
  const create = useMutation(api.crm.createClient);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [addingClient, setAddingClient] = useState(false);

  const filteredClients = clients?.filter(
    (c: any) =>
      c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
      (c.phone && c.phone.includes(clientSearch)),
  );

  return (
    <section className="card space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-label">CLIENT CRM</p>
          <h2 className="mt-1 text-lg font-black text-[#081a33]">My Clients</h2>
          <p className="text-xs text-slate-500">
            {clients ? `${clients.length} active client${clients.length === 1 ? "" : "s"}` : "Loading..."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddingClient(!addingClient)}
          className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#3157d5] transition hover:bg-blue-100"
        >
          <UserPlus size={13} />
          <span>{addingClient ? "Close" : "+ Add Client"}</span>
        </button>
      </div>

      {addingClient && (
        <form
          className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-2.5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            await create({
              firmId: firmId as any,
              name: name.trim(),
              phone: phone.trim() || undefined,
            });
            setName("");
            setPhone("");
            setAddingClient(false);
          }}
        >
          <input
            className="input text-xs"
            placeholder="Client Name (e.g. Ramesh Chandra)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            className="input text-xs"
            placeholder="Phone / Email"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="submit" className="btn text-xs py-2">Save Client</button>
            <button type="button" onClick={() => setAddingClient(false)} className="btn-ghost text-xs py-2">
              Cancel
            </button>
          </div>
        </form>
      )}

      {clients && clients.length > 3 && (
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-8 text-xs py-2"
            placeholder="Search clients..."
            value={clientSearch}
            onChange={(e) => setClientSearch(e.target.value)}
          />
        </div>
      )}

      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-slate-50/50 overflow-hidden">
        {filteredClients?.map((c: any) => (
          <div key={c._id} className="flex items-center justify-between p-3 transition hover:bg-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-xs font-bold text-[#3157d5]">
                {c.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800">{c.name}</p>
                {c.phone && <p className="text-[11px] text-slate-500">{c.phone}</p>}
              </div>
            </div>
            {c.phone && (
              <a
                href={`tel:${c.phone}`}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-blue-50 hover:text-[#3157d5]"
              >
                <Phone size={12} />
              </a>
            )}
          </div>
        ))}
        {clients?.length === 0 && (
          <div className="py-6 text-center text-xs text-slate-500">
            No clients added yet. Click &ldquo;+ Add Client&rdquo; above.
          </div>
        )}
      </div>
    </section>
  );
}

function MattersPanel({ firmId }: { firmId: string }) {
  const matters = useQuery(api.crm.listMatters, { firmId: firmId as any });

  return (
    <section className="card space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-label">CASE MANAGEMENT</p>
          <h2 className="mt-1 text-lg font-black text-[#081a33]">Active Matters</h2>
          <p className="text-xs text-slate-500">Case files, evidence checklists, research & drafting</p>
        </div>
        <span className="badge-gold text-xs font-bold">
          {matters ? `${matters.length} matter${matters.length === 1 ? "" : "s"}` : "Loading..."}
        </span>
      </div>

      <IntakeWizard firmId={firmId} />

      <div className="space-y-2.5">
        {matters?.map((m: any) => (
          <Link
            key={m._id}
            href={`/dashboard/matter/${m._id}`}
            className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs transition hover:border-blue-400 hover:shadow-md"
          >
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#3157d5] transition group-hover:bg-[#081a33] group-hover:text-white">
                <FileText size={16} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-[#081a33] transition group-hover:text-[#3157d5]">
                  {m.title}
                </h3>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">{m.clientName}</span>
                  <span>·</span>
                  <span className="capitalize">{m.category}</span>
                  {m.subcategory && <span>/ {m.subcategory}</span>}
                  {m.nextHearingDate && (
                    <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      Hearing: {m.nextHearingDate}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center">
              <span className="badge text-[10px] font-bold uppercase">{m.status}</span>
              <ArrowRight size={14} className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-[#3157d5]" />
            </div>
          </Link>
        ))}
        {matters?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 py-8 text-center">
            <Scale size={28} className="mx-auto mb-1.5 text-slate-300" />
            <p className="text-xs font-bold text-slate-700">No active matters yet</p>
          </div>
        )}
      </div>
    </section>
  );
}

function IntakeWizard({ firmId }: { firmId: string }) {
  const taxonomy = useQuery(api.intake.taxonomy);
  const clients = useQuery(api.crm.listClients, { firmId: firmId as any });
  const createMatter = useMutation(api.crm.createMatter);

  const [clientId, setClientId] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [nextHearingDate, setNextHearingDate] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const checklist = useQuery(
    api.intake.checklist,
    category && subcategory ? { category, subcategory } : "skip",
  );
  const cat = taxonomy?.find((c: any) => c.key === category);

  return (
    <div className="rounded-2xl border border-blue-200/90 bg-gradient-to-br from-blue-50/60 to-white p-3.5">
      <div onClick={() => setIsOpen(!isOpen)} className="flex cursor-pointer items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#3157d5] text-white">
            <Plus size={14} />
          </div>
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-[#081a33]">+ New Matter Intake Wizard</h4>
            <p className="text-[10px] text-slate-500">Step-by-step case classification with checklists</p>
          </div>
        </div>
        <button type="button" className="text-xs font-bold text-[#3157d5] hover:underline">
          {isOpen ? "Close" : "Open"}
        </button>
      </div>

      {isOpen && (
        <form
          className="mt-4 space-y-3.5 border-t border-blue-100 pt-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!clientId || !category || !subcategory) return;
            setSubmitting(true);
            await createMatter({
              firmId: firmId as any,
              clientId: clientId as any,
              title: title.trim() || `${category} - ${subcategory} Matter`,
              category,
              subcategory,
              summaryText: summary,
              nextHearingDate: nextHearingDate || undefined,
            });
            setTitle("");
            setSummary("");
            setNextHearingDate("");
            setSubmitting(false);
            setIsOpen(false);
          }}
        >
          <select className="input text-xs" value={clientId} onChange={(e) => setClientId(e.target.value)} required>
            <option value="">-- Choose Client --</option>
            {clients?.map((c: any) => (
              <option key={c._id} value={c._id}>
                {c.name} {c.phone ? `(${c.phone})` : ""}
              </option>
            ))}
          </select>

          <div className="grid gap-2 sm:grid-cols-2">
            <select
              className="input text-xs"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setSubcategory("");
              }}
              required
            >
              <option value="">-- Category --</option>
              {taxonomy?.map((c: any) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>

            <select
              className="input text-xs"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              disabled={!category}
              required
            >
              <option value="">-- Sub-category --</option>
              {cat?.subcategories.map((s: any) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              className="input text-xs"
              placeholder="Matter Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              type="date"
              className="input text-xs"
              title="Next Hearing / Filing Deadline Date"
              value={nextHearingDate}
              onChange={(e) => setNextHearingDate(e.target.value)}
            />
          </div>

          {checklist && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
              <p className="flex items-center gap-1 font-bold text-amber-900">
                <CheckCircle2 size={14} className="text-amber-700" />
                Required Case Documents Checklist:
              </p>
              <ul className="mt-1.5 space-y-1 text-amber-950">
                {checklist.checklist.map((docItem: any, idx: number) => (
                  <li key={idx} className="flex items-center gap-1.5 text-[11px]">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                    <span>{docItem}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <textarea
            className="input text-xs leading-relaxed"
            rows={3}
            placeholder="Enter brief chronological facts..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />

          <div className="flex gap-2">
            <button type="submit" className="btn flex-1 text-xs py-2.5" disabled={submitting || !clientId || !category || !subcategory}>
              {submitting ? "Creating File..." : "Create Matter File"}
            </button>
            <button type="button" onClick={() => setIsOpen(false)} className="btn-ghost text-xs py-2.5">
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
