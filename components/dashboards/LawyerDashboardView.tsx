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
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { extractTextFromFile } from "@/lib/extractText";
import { prepareDocumentForBackend, type PreparedBackendDoc } from "@/lib/uploadForSummary";
import TypingMessage from "@/components/TypingMessage";
import VoiceMicButton from "@/components/VoiceMicButton";
import BookingChatModal from "@/components/BookingChatModal";
import { useLanguage } from "@/components/LanguageProvider";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";

type LawyerTab =
  | "overview"
  | "requests"
  | "practice"
  | "assistant"
  | "summarizer"
  | "availability"
  | "profile"
  | "notifications";

const LAWYER_TABS: { id: LawyerTab; label: string; icon: any }[] = [
  { id: "overview", label: "Professional Overview", icon: LayoutDashboard },
  { id: "requests", label: "Client Requests & Appointments", icon: Calendar },
  { id: "practice", label: "Clients & Case Management", icon: Briefcase },
  { id: "assistant", label: "Legal Assistant (Lawyers)", icon: BrainCircuit },
  { id: "summarizer", label: "Case Document Summarizer", icon: FileSearch },
  { id: "availability", label: "Availability & History", icon: Clock },
  { id: "profile", label: "Lawyer Profile & Settings", icon: Settings },
  { id: "notifications", label: "Notifications", icon: Bell },
];

export default function LawyerDashboardView() {
  const { t } = useLanguage();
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

  const lawyerTabs: { id: LawyerTab; label: string; icon: any }[] = [
    { id: "overview", label: t.dashboards.lawyerTabs.overview, icon: LayoutDashboard },
    { id: "requests", label: t.dashboards.lawyerTabs.requests, icon: Calendar },
    { id: "practice", label: t.dashboards.lawyerTabs.practice, icon: Briefcase },
    { id: "assistant", label: t.dashboards.lawyerTabs.assistant, icon: BrainCircuit },
    { id: "summarizer", label: t.dashboards.lawyerTabs.summarizer, icon: FileSearch },
    { id: "availability", label: t.dashboards.lawyerTabs.availability, icon: Clock },
    { id: "profile", label: t.dashboards.lawyerTabs.profile, icon: Settings },
    { id: "notifications", label: t.dashboards.lawyerTabs.notifications, icon: Bell },
  ];

  if (me === undefined) {
    return (
      <div className="card max-w-lg mx-auto p-8 animate-pulse">
        <div className="h-6 w-48 rounded bg-slate-200" />
        <div className="mt-2 h-4 w-64 rounded bg-slate-100" />
      </div>
    );
  }

  if (!me?.firmId) return <CreateFirm />;

  const lawyerProfile = me.lawyerProfile;
  const isVerified = Boolean(lawyerProfile?.verified);
  const pendingRequests = bookings?.filter((b: any) => b.status === "requested") ?? [];
  const acceptedBookings = bookings?.filter((b: any) => b.status === "accepted") ?? [];
  const unreadNotifs = notifications?.filter((n: any) => !n.read).length ?? 0;

  return (
    <div className="space-y-6">
      {/* Practice Chambers Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[#081a33] p-6 text-white shadow-2xl sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                <Briefcase size={15} />
              </span>
              <p className="section-label text-amber-300">{t.dashboards.lawyerSuiteLabel}</p>
            </div>

            <h1 className="mt-2.5 text-2xl sm:text-3xl font-black tracking-tight">
              {me.firmName}
            </h1>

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
            <Link
              href="/dashboard/leads"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <Users size={14} className="text-cyan-200" />
              <span>{t.dashboards.consentedLeads}</span>
            </Link>
            <DemoCorpusButton />
          </div>
        </div>
      </section>

      {/* Verification Status Notice when pending */}
      {!isVerified && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Profile Verification Pending</p>
              <p className="text-amber-900/80">
                Your Bar Council credentials ({lawyerProfile?.bciEnrolmentNo || "not provided yet"}) are awaiting review. Your profile will not be displayed as a verified lawyer in the public directory until approved.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className="btn-outline text-xs py-1.5 px-3 shrink-0"
          >
            Update Credentials
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <div className="kanoon-card p-3 space-y-1">
            {lawyerTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#081a33] text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-[#081a33]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-left">
                    <Icon size={15} className={active ? "text-amber-300" : "text-slate-400"} />
                    <span>{tab.label}</span>
                  </span>
                  {tab.id === "requests" && pendingRequests.length > 0 && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] text-white">
                      {pendingRequests.length}
                    </span>
                  )}
                  {tab.id === "notifications" && unreadNotifs > 0 && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] text-white">
                      {unreadNotifs}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-6">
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

          {activeTab === "practice" && (
            <div className="grid gap-6 xl:grid-cols-12">
              <div className="xl:col-span-5">
                <ClientsPanel firmId={me.firmId} />
              </div>
              <div className="xl:col-span-7">
                <MattersPanel firmId={me.firmId} />
              </div>
            </div>
          )}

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
    </div>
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
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">My Clients</p>
          <p className="mt-2 text-3xl font-black text-[#081a33]">{clients?.length ?? 0}</p>
          <button type="button" onClick={() => onNavigate("practice")} className="mt-2 text-xs font-bold text-blue-600 hover:underline">
            Open Client CRM →
          </button>
        </div>

        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Active Matters</p>
          <p className="mt-2 text-3xl font-black text-[#3157d5]">{matters?.length ?? 0}</p>
          <button type="button" onClick={() => onNavigate("practice")} className="mt-2 text-xs font-bold text-blue-600 hover:underline">
            Manage Cases →
          </button>
        </div>

        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Client Requests</p>
          <p className="mt-2 text-3xl font-black text-amber-600">{pendingCount}</p>
          <button type="button" onClick={() => onNavigate("requests")} className="mt-2 text-xs font-bold text-blue-600 hover:underline">
            {acceptedCount} scheduled · Review →
          </button>
        </div>

        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Case Summaries</p>
          <p className="mt-2 text-3xl font-black text-emerald-700">{docsCount}</p>
          <button type="button" onClick={() => onNavigate("summarizer")} className="mt-2 text-xs font-bold text-blue-600 hover:underline">
            Document Intelligence →
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="kanoon-card space-y-3">
          <h3 className="text-base font-black text-[#081a33]">Chambers Quick Workflows</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigate("practice")} className="btn-primary text-xs">
              Add Client / Matter
            </button>
            <button type="button" onClick={() => onNavigate("assistant")} className="btn-outline text-xs">
              Advocate Research AI
            </button>
            <button type="button" onClick={() => onNavigate("summarizer")} className="btn-outline text-xs">
              Summarize Case Filing
            </button>
          </div>
        </div>

        <div className="kanoon-card space-y-2">
          <h3 className="text-base font-black text-[#081a33]">Upcoming Chamber Hearings &amp; Slots</h3>
          {scheduledMatters.length === 0 && upcomingSlots.length === 0 ? (
            <p className="text-xs text-slate-500">
              {isVerified ? "Verified & Listed Publicly." : "Pending Bar Council Review."} No upcoming hearing dates or confirmed slots yet.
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
    </div>
  );
}

function ClientRequestsPanel({ bookings }: { bookings: any[] }) {
  const respondToBooking = useMutation(api.marketplace.respondToBooking);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<any | null>(null);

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-[#081a33]">Client Requests & Appointments</h2>
          <p className="text-xs text-slate-500">
            Accept, decline, or mark consultations completed. Clients receive instant notifications.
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
          {bookings.map((b: any) => (
            <div key={b._id} className="kanoon-card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-[#081a33]">{b.citizenName}</h3>
                    <span className="badge text-[10px] uppercase">{b.requestType || "consultation"}</span>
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
          ))}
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
        err instanceof Error
          ? err.message
          : `Failed to read ${file.name}. Please try another file.`,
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
          content: err instanceof Error ? err.message : "Assistant request failed.",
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
            Grounded research, statutory provisions, case analysis, and legal drafting assistance.
          </p>
        </div>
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
                    Grounded Corpus Authorities:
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
                  onClick={() =>
                    exportFormattedPdf({
                      title: "NyayaSetu Advocate Research Brief",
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
        {busy && <p className="text-xs text-slate-500 italic">Searching legal corpus and statutes...</p>}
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

  const [title, setTitle] = useState("");
  const [preparedDoc, setPreparedDoc] = useState<PreparedBackendDoc | null>(null);
  const [showManualPaste, setShowManualPaste] = useState(false);
  const [manualText, setManualText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractNotice, setExtractNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any | null>(null);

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
        `${prepared.fileName} (${pagesLabel}stored securely in backend) — ready for statutory analysis.`,
      );
    } catch (err) {
      setPreparedDoc(null);
      setExtractNotice(null);
      setError(
        err instanceof Error
          ? err.message
          : `Could not read ${file.name}. Try a clearer PDF (up to 1,000 pages) or paste text manually.`,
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
      setResult({ ...res, title: resolvedTitle });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to summarize case document.");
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
              Extracts Indian Acts, Sections, BNS/BNSS/BSA provisions, facts, and limitation exposure. Raw text stays hidden in Convex backend.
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
              {preparedDoc.pageCount ? ` (${preparedDoc.pageCount} pages)` : ""} · Stored securely in backend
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
        </div>
      )}

      {analyses.length > 0 && (
        <div className="kanoon-card space-y-2">
          <h3 className="text-sm font-black text-[#081a33]">Saved Case Document Analyses ({analyses.length})</h3>
          <div className="divide-y divide-slate-100">
            {analyses.map((a: any) => (
              <div key={a._id} className="flex items-center justify-between py-2.5 text-xs">
                <button type="button" onClick={() => setResult(a)} className="text-left font-bold text-slate-800 hover:text-blue-600">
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
  const upsert = useMutation(api.marketplace.upsertLawyerProfile);
  const [availability, setAvailability] = useState(
    lawyerProfile?.availability || "Mon–Sat, 10:00 AM – 6:00 PM",
  );
  const [feeRange, setFeeRange] = useState(lawyerProfile?.feeRange || "");
  const [saved, setSaved] = useState(false);

  const history = bookings.filter(
    (b: any) => b.status === "completed" || b.status === "declined",
  );

  async function saveAvailability(e: React.FormEvent) {
    e.preventDefault();
    if (!lawyerProfile) return;
    await upsert({
      displayName: lawyerProfile.displayName,
      practiceAreas: lawyerProfile.practiceAreas,
      languages: lawyerProfile.languages,
      listed: lawyerProfile.listed,
      city: lawyerProfile.city,
      availability,
      feeRange,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="space-y-6">
      <form onSubmit={saveAvailability} className="kanoon-card space-y-4">
        <h2 className="text-lg font-black text-[#081a33]">Availability Management</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Chamber Consultation Hours / Days</label>
            <input
              className="input text-xs sm:text-sm"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Consultation Fee Range</label>
            <input
              className="input text-xs sm:text-sm"
              value={feeRange}
              onChange={(e) => setFeeRange(e.target.value)}
              placeholder="e.g. ₹2,000 – ₹5,000"
            />
          </div>
        </div>
        {saved && (
          <p className="text-xs font-semibold text-emerald-700">Availability updated!</p>
        )}
        <button type="submit" className="btn-primary text-xs">
          Save Availability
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

function LawyerProfileSettingsPanel({ me }: { me: any }) {
  const upsert = useMutation(api.marketplace.upsertLawyerProfile);
  const lp = me.lawyerProfile;

  const [displayName, setDisplayName] = useState(lp?.displayName || me.name || "");
  const [professionalTitle, setProfessionalTitle] = useState(lp?.professionalTitle || "Advocate");
  const [bciEnrolmentNo, setBciEnrolmentNo] = useState(lp?.bciEnrolmentNo || "");
  const [stateBarCouncil, setStateBarCouncil] = useState(lp?.stateBarCouncil || "");
  const [yearsOfExperience, setYearsOfExperience] = useState(String(lp?.yearsOfExperience ?? 0));
  const [city, setCity] = useState(lp?.city || "");
  const [bio, setBio] = useState(lp?.bio || "");
  const [listed, setListed] = useState(lp?.listed ?? true);
  const [saved, setSaved] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    await upsert({
      displayName,
      professionalTitle,
      bciEnrolmentNo,
      stateBarCouncil,
      yearsOfExperience: Number(yearsOfExperience) || 0,
      city,
      bio,
      practiceAreas: lp?.practiceAreas || ["General Legal Practice"],
      languages: lp?.languages || ["English", "Hindi"],
      feeRange: lp?.feeRange,
      availability: lp?.availability,
      listed,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <form onSubmit={saveProfile} className="kanoon-card space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-black text-[#081a33]">Lawyer Profile & Professional Settings</h2>
          <p className="text-xs text-slate-500">
            Update your chambers credentials. Verification is reviewed separately before public Verified listing.
          </p>
        </div>
        <Link href="/advocate" className="text-xs font-bold text-blue-600 hover:underline">
          Full Profile Editor →
        </Link>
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
          <label className="label">Bar Council Enrollment No.</label>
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
          <label className="label">Chamber City</label>
          <input className="input text-xs sm:text-sm" value={city} onChange={(e) => setCity(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="label">Professional Biography</label>
        <textarea rows={3} className="input text-xs sm:text-sm" value={bio} onChange={(e) => setBio(e.target.value)} />
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-700">
        <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} />
        Make profile eligible for public directory listing once verified
      </label>

      {saved && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          Lawyer profile updated!
        </div>
      )}

      <button type="submit" className="btn-primary text-xs px-6 py-2.5">
        Save Professional Profile
      </button>
    </form>
  );
}

function LawyerNotificationsPanel({ notifications }: { notifications: any[] }) {
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black text-[#081a33]">Chambers Notifications</h2>
        {notifications.some((n) => !n.read) && (
          <button type="button" onClick={() => void markAllRead({})} className="btn-outline text-xs py-1.5 px-3">
            Mark All Read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="kanoon-card text-center py-12 text-xs text-slate-500">
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n: any) => (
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
            setMsg(`Seeded ${r.ingested} precedents.`);
          } catch {
            setMsg("Error seeding precedents.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Database size={13} />
        <span>{busy ? "Seeding..." : "Seed Demo Precedents"}</span>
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
