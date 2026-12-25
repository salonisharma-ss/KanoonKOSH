"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  MessageSquare,
  FileSearch,
  Search,
  Briefcase,
  Bookmark,
  Calendar,
  FileText,
  Bell,
  Settings,
  UserCheck,
  MapPin,
  ShieldCheck,
  Plus,
  Send,
  Download,
  Trash2,
  CheckCircle2,
  Clock,
  Sparkles,
  Award,
  X,
  RefreshCw,
  Paperclip,
  Copy,
  Check,
  Loader2,
  Star,
  FolderOpen,
  HelpCircle,
  Upload,
  BookOpen,
  GitCompare,
  ExternalLink,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { extractTextFromFile } from "@/lib/extractText";
import { prepareDocumentForBackend, type PreparedBackendDoc } from "@/lib/uploadForSummary";
import TypingMessage from "@/components/TypingMessage";
import ChatHistorySidebar from "@/components/ChatHistorySidebar";
import VoiceMicButton from "@/components/VoiceMicButton";
import BookingChatModal from "@/components/BookingChatModal";
import WorkspaceShell from "@/components/WorkspaceShell";
import BillingWorkspacePanel from "@/components/billing/BillingWorkspacePanel";
import CitizenCaseWorkspaceModal from "@/components/dashboards/citizen/CitizenCaseWorkspaceModal";
import LegalAwarenessPanel from "@/components/dashboards/citizen/LegalAwarenessPanel";
import {
  CitizenVaultPanel,
  HearingCalendarPanel,
  SupportAndPrivacyPanel,
} from "@/components/dashboards/citizen/CitizenVaultAndCalendarPanels";
import { useLanguage } from "@/components/LanguageProvider";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";

type UserTab =
  | "overview"
  | "assistant"
  | "summarizer"
  | "lawyers"
  | "cases"
  | "hearings"
  | "vault"
  | "saved"
  | "appointments"
  | "documents"
  | "notifications"
  | "awareness"
  | "support"
  | "settings";

const TABS: { id: UserTab; label: string; icon: any }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "assistant", label: "Legal Assistant & Chat", icon: MessageSquare },
  { id: "summarizer", label: "Document Summarizer", icon: FileSearch },
  { id: "lawyers", label: "Find & Nearby Lawyers", icon: Search },
  { id: "cases", label: "My Cases / Matters", icon: Briefcase },
  { id: "saved", label: "Saved Lawyers", icon: Bookmark },
  { id: "appointments", label: "Appointments", icon: Calendar },
  { id: "documents", label: "Uploaded Documents", icon: FileText },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "settings", label: "Profile & Settings", icon: Settings },
];

export default function UserDashboardView() {
  const { lang, t } = useLanguage();
  const hi = lang === "HI";
  const searchParams = useSearchParams();
  const me = useQuery(api.accounts.me);
  const myCases = useQuery(api.citizenCases.listMyCases);
  const myBookings = useQuery(api.marketplace.myBookingsAsCitizen);
  const savedLawyers = useQuery(api.marketplace.listSavedLawyers);
  const myAnalyses = useQuery(api.summarizer.listMyAnalyses);
  const notifications = useQuery(api.notifications.listMine);
  const chatSessions = useQuery(api.chat.mySessions);

  const [activeTab, setActiveTab] = useState<UserTab>("overview");
  const unreadCount = notifications?.filter((n: any) => !n.read).length ?? 0;

  useEffect(() => {
    const tabParam = searchParams.get("tab") as UserTab | null;
    if (
      tabParam &&
      [
        "overview",
        "cases",
        "hearings",
        "vault",
        "assistant",
        "summarizer",
        "lawyers",
        "saved",
        "appointments",
        "documents",
        "notifications",
        "awareness",
        "support",
        "settings",
      ].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const g = t.nav.groups;
  const userTabs: { id: UserTab; group: string; label: string; icon: any; badge?: number }[] = [
    { id: "overview", group: g.overview, label: t.dashboards.userTabs.overview, icon: LayoutDashboard },
    { id: "assistant", group: g.aiTools, label: t.dashboards.userTabs.assistant, icon: MessageSquare },
    { id: "summarizer", group: g.aiTools, label: t.dashboards.userTabs.summarizer, icon: FileSearch },
    { id: "awareness", group: g.aiTools, label: t.dashboards.userTabs.awareness, icon: BookOpen },
    { id: "cases", group: g.casesRecords, label: t.dashboards.userTabs.cases, icon: Briefcase, badge: myCases?.filter((c: any) => c.status !== "closed").length },
    { id: "hearings", group: g.casesRecords, label: t.dashboards.userTabs.hearings, icon: Calendar },
    { id: "vault", group: g.casesRecords, label: t.dashboards.userTabs.vault, icon: FolderOpen },
    { id: "documents", group: g.casesRecords, label: t.dashboards.userTabs.documents, icon: FileText },
    { id: "lawyers", group: g.advocates, label: t.dashboards.userTabs.lawyers, icon: Search },
    { id: "saved", group: g.advocates, label: t.dashboards.userTabs.saved, icon: Bookmark },
    { id: "appointments", group: g.advocates, label: t.dashboards.userTabs.appointments, icon: Clock },
    { id: "notifications", group: g.account, label: t.dashboards.userTabs.notifications, icon: Bell, badge: unreadCount },
    { id: "support", group: g.account, label: t.dashboards.userTabs.support, icon: HelpCircle },
    { id: "settings", group: g.account, label: t.dashboards.userTabs.settings, icon: Settings },
  ];

  const activeTabMeta = userTabs.find((x) => x.id === activeTab);

  if (me === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb] p-6">
        <div className="kanoon-card max-w-md w-full p-8 animate-pulse text-center space-y-3">
          <div className="h-10 w-10 rounded-2xl bg-slate-200 mx-auto" />
          <div className="h-5 w-48 rounded bg-slate-200 mx-auto" />
          <div className="h-4 w-64 rounded bg-slate-100 mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <WorkspaceShell
      roleLabel={t.dashboards.clientPortalLabel}
      workspaceTitle={activeTabMeta?.label || "Client Legal Workspace"}
      workspaceSubtitle={`${me?.name || "Client"}${me?.city ? ` · ${me.city}` : ""} · ${t.dashboards.clientActiveBadge}`}
      navItems={userTabs}
      activeId={activeTab}
      onSelect={(id) => setActiveTab(id as UserTab)}
      quickActions={
        <div className="hidden md:flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("assistant")}
            className="btn-primary text-xs px-3 py-1.5"
          >
            <MessageSquare size={13} />
            <span>{t.dashboards.askLegalAi}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("lawyers")}
            className="btn-outline text-xs px-3 py-1.5"
          >
            <Search size={13} />
            <span>{t.dashboards.findLawyer}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Personalized Client Header Strip */}
        {activeTab === "overview" && (
          <section className="relative overflow-hidden rounded-3xl bg-[#081a33] p-6 text-white shadow-xl sm:p-7">
            <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl" />
            <div className="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div className="flex items-start gap-4">
                <div className="h-14 w-14 rounded-2xl border border-white/20 bg-white/10 flex items-center justify-center overflow-hidden shrink-0 font-black text-base text-amber-300">
                  {me?.photoUrl ? (
                    <img
                      src={me.photoUrl}
                      alt={me?.name || "Client"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserCheck size={22} />
                  )}
                </div>
                <div>
                  <p className="section-label text-amber-300">{t.dashboards.clientPortalLabel}</p>
                  <h2 className="mt-1 text-2xl sm:text-3xl font-black">
                    {t.dashboards.clientWelcomePrefix}, {me?.name || "KanoonKOSH Client"}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span>{me?.email}</span>
                    {me?.city && (
                      <>
                        <span className="text-slate-500">•</span>
                        <span className="flex items-center gap-1">
                          <MapPin size={12} className="text-amber-300" /> {me.city}
                        </span>
                      </>
                    )}
                    <span className="text-slate-500">•</span>
                    <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300 font-semibold border border-emerald-400/20">
                      {t.dashboards.clientActiveBadge}
                    </span>
                  </div>
                </div>
              </div>

              <p className="max-w-xs text-xs text-slate-300 leading-relaxed lg:text-right">
                {hi
                  ? "बाईं ओर वर्गीकृत मेनू से अपने मामले, दस्तावेज़ वॉल्ट और कानूनी सहायक चुनें।"
                  : "Use the organized sidebar categories on the left to access your cases, vault, hearings, and AI guidance."}
              </p>
            </div>
          </section>
        )}

        {/* Full-Width Workspace Content */}
        <div className="space-y-6">
          {activeTab === "overview" && (
            <OverviewPanel
              me={me}
              cases={myCases ?? []}
              casesCount={myCases?.length ?? 0}
              bookings={myBookings ?? []}
              savedCount={savedLawyers?.length ?? 0}
              docsCount={myAnalyses?.length ?? 0}
              queriesCount={chatSessions?.length ?? 0}
              unreadCount={unreadCount}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === "assistant" && (
            <ClientAssistantPanel sessions={chatSessions ?? []} userCity={me?.city || ""} />
          )}

          {activeTab === "summarizer" && (
            <ClientSummarizerPanel analyses={myAnalyses ?? []} cases={myCases ?? []} />
          )}

          {activeTab === "lawyers" && (
            <FindLawyerPanel
              defaultCity={me?.city || ""}
              savedLawyers={savedLawyers ?? []}
              userName={me?.name || ""}
              userPhone={me?.phone || ""}
            />
          )}

          {activeTab === "cases" && (
            <MyCasesPanel cases={myCases ?? []} bookings={myBookings ?? []} />
          )}

          {activeTab === "hearings" && <HearingCalendarPanel cases={myCases ?? []} />}

          {activeTab === "vault" && <CitizenVaultPanel cases={myCases ?? []} />}

          {activeTab === "saved" && (
            <SavedLawyersPanel savedLawyers={savedLawyers ?? []} onExplore={() => setActiveTab("lawyers")} />
          )}

          {activeTab === "appointments" && <AppointmentsPanel bookings={myBookings ?? []} />}

          {activeTab === "documents" && (
            <UploadedDocumentsPanel
              analyses={myAnalyses ?? []}
              onGoSummarize={() => setActiveTab("summarizer")}
            />
          )}

          {activeTab === "notifications" && (
            <NotificationsPanel notifications={notifications ?? []} />
          )}

          {activeTab === "awareness" && <LegalAwarenessPanel />}

          {activeTab === "support" && <SupportAndPrivacyPanel me={me} />}

          {activeTab === "settings" && <ClientSettingsPanel me={me} />}
        </div>
      </div>
    </WorkspaceShell>
  );
}

function OverviewPanel({
  cases,
  casesCount,
  bookings,
  savedCount,
  docsCount,
  queriesCount,
  unreadCount,
  onNavigate,
}: {
  me: any;
  cases: any[];
  casesCount: number;
  bookings: any[];
  savedCount: number;
  docsCount: number;
  queriesCount: number;
  unreadCount: number;
  onNavigate: (tab: UserTab) => void;
}) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const activeCasesCount = cases.filter((c) => c.status !== "closed").length;
  const completedCasesCount = cases.filter((c) => c.status === "closed").length;
  const upcomingCases = cases
    .filter((c) => c.nextHearingDate && c.status !== "closed")
    .sort((a, b) => (a.nextHearingDate || "").localeCompare(b.nextHearingDate || ""));
  const upcomingBookings = bookings.filter((b) => b.status === "accepted" || b.status === "requested");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="kanoon-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {hi ? "मेरे मामले" : "My Cases"}
            </p>
            <Briefcase size={15} className="text-[#081a33]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-black text-[#081a33]">{casesCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {activeCasesCount} {hi ? "सक्रिय" : "active"} · {completedCasesCount} {hi ? "पूर्ण" : "closed"}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("cases")}
            className="mt-2 text-xs font-bold text-blue-600 hover:underline"
          >
            {hi ? "मामले व केस इंटेलिजेंस देखें →" : "Open Case Intelligence →"}
          </button>
        </div>

        <div className="kanoon-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {hi ? "परामर्श और बुकिंग" : "Consultations"}
            </p>
            <Calendar size={15} className="text-[#3157d5]" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-black text-[#3157d5]">{bookings.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {upcomingBookings.length} {hi ? "सक्रिय अनुरोध" : `active request${upcomingBookings.length === 1 ? "" : "s"}`}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("appointments")}
            className="mt-2 text-xs font-bold text-blue-600 hover:underline"
          >
            {hi ? "परामर्श इतिहास देखें →" : "View appointments & chat →"}
          </button>
        </div>

        <div className="kanoon-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {hi ? "AI प्रश्न व वकील" : "AI Queries & Counsel"}
            </p>
            <MessageSquare size={15} className="text-amber-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-black text-amber-600">{queriesCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {savedCount} {hi ? "सेव किए गए वकील" : `saved advocate${savedCount === 1 ? "" : "s"}`}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("assistant")}
            className="mt-2 text-xs font-bold text-blue-600 hover:underline"
          >
            {hi ? "AI प्रश्न इतिहास खोलें →" : "Open query history →"}
          </button>
        </div>

        <div className="kanoon-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {hi ? "दस्तावेज़ और सारांश" : "Document Vault & AI"}
            </p>
            <FileText size={15} className="text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-black text-emerald-700">{docsCount}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {hi ? "वॉल्ट और सारांश में सुरक्षित" : "Saved summaries & case files"}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("vault")}
            className="mt-2 text-xs font-bold text-blue-600 hover:underline"
          >
            {hi ? "दस्तावेज़ वॉल्ट खोलें →" : "Open Document Vault →"}
          </button>
        </div>
      </div>

      {/* Focused Starter Workflow + Appointments */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="kanoon-card space-y-3">
          <div>
            <h3 className="text-base font-black text-[#081a33]">
              {hi ? "यहाँ से शुरू करें — प्रमुख नागरिक सेवाएं" : "Start Here — Guided Citizen Tools"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {hi
                ? "बिना किसी उलझन के अपने कानूनी प्रश्न या दस्तावेज़ के अनुसार सही सेवा चुनें:"
                : "Choose one of the two primary starting tools below, or use the grouped sidebar for records and lawyers:"}
            </p>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigate("assistant")}
              className="card-interactive flex flex-col justify-between rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-left transition hover:border-blue-400"
            >
              <div>
                <p className="text-xs font-black text-[#081a33] flex items-center gap-1.5">
                  <MessageSquare size={14} className="text-blue-600" aria-hidden="true" />
                  <span>{hi ? "सरल भाषा में सवाल पूछें" : "Ask a Legal Question"}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                  {hi
                    ? "अधिकारों, शिकायत व प्रक्रिया की आसान जानकारी पाएं।"
                    : "Get plain-language guidance with Indian legal citations."}
                </p>
              </div>
              <span className="mt-2 text-[11px] font-bold text-blue-700">
                {hi ? "चैट शुरू करें →" : "Open AI Assistant →"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate("summarizer")}
              className="card-interactive flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left transition hover:border-blue-400"
            >
              <div>
                <p className="text-xs font-black text-[#081a33] flex items-center gap-1.5">
                  <FileSearch size={14} className="text-amber-600" aria-hidden="true" />
                  <span>{hi ? "नोटिस या PDF समझें" : "Analyze Notice / PDF"}</span>
                </p>
                <p className="mt-1 text-[11px] text-slate-600 leading-snug">
                  {hi
                    ? "महत्वपूर्ण तिथियां, अधिकार और जरूरी कदम तुरंत निकालें।"
                    : "Extract obligations, deadlines, clauses & bilingual summaries."}
                </p>
              </div>
              <span className="mt-2 text-[11px] font-bold text-[#081a33]">
                {hi ? "सारांशक खोलें →" : "Open Summarizer →"}
              </span>
            </button>
          </div>
        </div>

        <div className="kanoon-card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-[#081a33]">
              {hi ? "हाल के परामर्श और सूचनाएं" : "Recent Appointments & Alerts"}
            </h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("notifications")}
                className="badge text-[10px]"
              >
                {unreadCount} {hi ? "नई सूचनाएं" : `new notification${unreadCount === 1 ? "" : "s"}`}
              </button>
            )}
          </div>
          {bookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500">
              {hi
                ? "अभी कोई परामर्श या अपॉइंटमेंट अनुरोध नहीं है। सत्यापित वकीलों को देखने के लिए 'सत्यापित वकील खोजें' टैब खोलें।"
                : "No consultation requests yet. Open 'Find & Nearby Lawyers' in the sidebar when you are ready to consult verified counsel."}
            </div>
          ) : (
            <div className="space-y-2">
              {bookings.slice(0, 3).map((b: any) => (
                <div
                  key={b._id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-800">{b.lawyerName}</p>
                    <p className="text-[11px] text-slate-500">{b.slot}</p>
                  </div>
                  <span className="badge text-[10px] uppercase">{b.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Hearings & Deadlines Card */}
      <div className="kanoon-card space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
            <Calendar size={16} className="text-blue-600" aria-hidden="true" />
            <span>{hi ? "आगामी सुनवाई और समयसीमाएं" : "Upcoming Hearings & Deadlines"}</span>
          </h3>
          <button type="button" onClick={() => onNavigate("hearings")} className="text-[11px] font-bold text-blue-600 hover:underline">
            {hi ? "सुनवाई कैलेंडर →" : "Open Hearing Calendar →"}
          </button>
        </div>
        {upcomingCases.length === 0 && upcomingBookings.length === 0 ? (
          <p className="text-xs text-slate-500">
            {hi
              ? "अभी कोई आगामी सुनवाई तिथि या परामर्श तय नहीं है। 'मेरे मामले' या 'सुनवाई कैलेंडर' में तिथि जोड़ें।"
              : "No upcoming hearing dates or consultations scheduled. Add a hearing date under Hearing Calendar or book an advocate."}
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 text-xs">
            {upcomingCases.slice(0, 4).map((c) => (
              <div key={c._id} className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2">
                <span className="font-bold text-[#081a33] truncate">{c.title}</span>
                <span className="shrink-0 font-bold text-amber-800">{c.nextHearingDate}</span>
              </div>
            ))}
            {upcomingBookings.slice(0, 4).map((b) => (
              <div key={b._id} className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2">
                <span className="font-semibold text-[#081a33] truncate">Adv. {b.lawyerName}</span>
                <span className="shrink-0 font-bold text-blue-800">{b.slot}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ClientAssistantPanel({
  sessions,
  userCity,
}: {
  sessions: any[];
  userCity: string;
}) {
  const { lang } = useLanguage();
  const respond = useAction(api.chat.respond);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([
    {
      role: "assistant",
      content:
        "Namaste! Ask me any question about Indian laws, legal procedures, consumer complaints, tenancy notices, or your legal rights.",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [animateIdx, setAnimateIdx] = useState<number | null>(null);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [attachedDoc, setAttachedDoc] = useState<{ name: string; text: string } | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [assistantMode, setAssistantMode] = useState<"chat" | "guided">("chat");
  const [gCategory, setGCategory] = useState("Consumer Dispute");
  const [gCity, setGCity] = useState(userCity || "");
  const [gCounterparty, setGCounterparty] = useState("");
  const [gRelief, setGRelief] = useState("");
  const [gDeadline, setGDeadline] = useState("");
  const [gFacts, setGFacts] = useState("");
  const [latestGuidance, setLatestGuidance] = useState<{
    category?: string;
    subcategory?: string;
    urgency?: string;
    provisions?: string[];
    documentChecklist?: string[];
    remedies?: string[];
    officialResources?: string[];
  } | null>(null);

  function startNewChat() {
    setSessionId(null);
    setAnimateIdx(null);
    setFollowUps([]);
    setAttachedDoc(null);
    setLatestGuidance(null);
    setMessages([
      {
        role: "assistant",
        content:
          lang === "HI"
            ? "नई बातचीत शुरू हो गई है। अपनी कानूनी समस्या या प्रश्न लिखें या बोलें।"
            : "Started a new legal consultation thread. Describe your legal question or attach a PDF/notice.",
      },
    ]);
  }

  function loadSession(s: any) {
    setSessionId(s._id);
    setAnimateIdx(null);
    setFollowUps([]);
    setMessages(s.messages || []);
    setLatestGuidance({
      category: s.category,
      subcategory: s.subcategory,
      urgency: s.urgency,
      provisions: s.provisions,
      documentChecklist: s.documentChecklist,
      remedies: s.remedies,
      officialResources: s.officialResources,
    });
  }

  async function handleAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError(null);
    const extracted = await extractTextFromFile(file);
    if (!extracted) {
      setAttachError(`Could not extract readable text from ${file.name}. Try a clearer PDF, DOCX, or TXT file.`);
      e.target.value = "";
      return;
    }
    setAttachedDoc({ name: file.name, text: extracted });
    e.target.value = "";
  }

  function copyMsg(idx: number, content: string) {
    void navigator.clipboard.writeText(content);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  }

  async function sendText(
    queryText?: string,
    guidedQuery?: {
      issueCategory?: string;
      cityOrState?: string;
      counterparty?: string;
      reliefSought?: string;
      urgentDate?: string;
    },
  ) {
    const text = (queryText ?? input).trim();
    if (!text || busy) return;
    setInput("");
    setFollowUps([]);

    const docSnapshot = attachedDoc;
    setAttachedDoc(null);

    const nextHistory = [...messages];
    const displayText = docSnapshot ? `${text}\n\n[Attached: ${docSnapshot.name}]` : text;
    setMessages([...nextHistory, { role: "user", content: displayText }]);
    setBusy(true);
    try {
      const res = await respond({
        sessionId: (sessionId as any) ?? undefined,
        history: nextHistory,
        message: userCity && !text.toLowerCase().includes(userCity.toLowerCase()) ? text : text,
        language: lang,
        documentContext: docSnapshot?.text,
        guidedQuery,
      });
      setSessionId(res.sessionId);
      setFollowUps(res.followUps ?? []);
      setLatestGuidance({
        category: res.category,
        subcategory: res.subcategory,
        urgency: res.urgency,
        provisions: res.provisions,
        documentChecklist: res.documentChecklist,
        remedies: res.remedies,
        officialResources: res.officialResources,
      });
      setMessages((prev) => {
        const nextIdx = prev.length;
        setAnimateIdx(nextIdx);
        return [...prev, { role: "assistant", content: res.answer }];
      });
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Could not reach the assistant service. Please try again." },
      ]);
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    await sendText();
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <ChatHistorySidebar
        sessions={sessions}
        activeSessionId={sessionId}
        onSelectSession={loadSession}
        onNewChat={startNewChat}
        onDeletedActive={startNewChat}
        title="Chat History"
        className="lg:col-span-4 h-fit"
      />

      {/* Chat Window & Guided Query Form */}
      <div className="kanoon-card lg:col-span-8 flex flex-col p-0 overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-blue-600" />
            <span className="text-xs font-bold text-[#081a33]">
              {lang === "HI" ? "कानूनकोश एआई कानूनी सहायक" : "KanoonKOSH Legal Assistant (EN / HI)"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setAssistantMode("chat")}
                className={`rounded-lg px-2.5 py-1 ${
                  assistantMode === "chat" ? "bg-[#081a33] text-white" : "text-slate-600"
                }`}
              >
                Quick Chat
              </button>
              <button
                type="button"
                onClick={() => setAssistantMode("guided")}
                className={`rounded-lg px-2.5 py-1 ${
                  assistantMode === "guided" ? "bg-[#081a33] text-white" : "text-slate-600"
                }`}
              >
                Guided Legal Query Form
              </button>
            </div>
            <Link href="/citizen" className="text-[11px] font-bold text-blue-600 hover:underline">
              Full Screen →
            </Link>
          </div>
        </div>

        {assistantMode === "guided" && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!gFacts.trim()) return;
              const constructed = `Guided Legal Inquiry (${gCategory}): ${gFacts.trim()}${
                gCounterparty ? ` | Opposite party: ${gCounterparty}` : ""
              }${gRelief ? ` | Desired outcome: ${gRelief}` : ""}${
                gDeadline ? ` | Urgent date: ${gDeadline}` : ""
              }`;
              setAssistantMode("chat");
              await sendText(constructed, {
                issueCategory: gCategory,
                cityOrState: gCity,
                counterparty: gCounterparty,
                reliefSought: gRelief,
                urgentDate: gDeadline,
              });
              setGFacts("");
            }}
            className="border-b border-slate-200 bg-blue-50/40 p-4 space-y-3 text-xs"
          >
            <p className="font-black text-[#081a33]">
              Structured Legal Query Form (Auto-Classifies Laws, Remedies &amp; Checklist)
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <select
                className="input text-xs bg-white"
                value={gCategory}
                onChange={(e) => setGCategory(e.target.value)}
              >
                <option>Consumer Dispute</option>
                <option>Property &amp; Tenancy</option>
                <option>Cyber Fraud / IT Act</option>
                <option>Police / FIR / BNSS</option>
                <option>Cheque Bounce (Sec 138)</option>
                <option>Family &amp; Maintenance</option>
                <option>Employment / Unpaid Salary</option>
              </select>
              <input
                className="input text-xs bg-white"
                placeholder="City / State (e.g. Jaipur, Rajasthan)"
                value={gCity}
                onChange={(e) => setGCity(e.target.value)}
              />
              <input
                className="input text-xs bg-white"
                placeholder="Opposite Party (Builder, Landlord, Bank...)"
                value={gCounterparty}
                onChange={(e) => setGCounterparty(e.target.value)}
              />
              <input
                className="input text-xs bg-white sm:col-span-2"
                placeholder="Relief / Outcome Sought (e.g. Deposit refund, FIR, stay)"
                value={gRelief}
                onChange={(e) => setGRelief(e.target.value)}
              />
              <input
                type="date"
                className="input text-xs bg-white"
                title="Notice or Incident Deadline"
                value={gDeadline}
                onChange={(e) => setGDeadline(e.target.value)}
              />
            </div>
            <textarea
              required
              rows={2}
              className="input text-xs bg-white"
              placeholder="Briefly describe dates, amounts, and what happened..."
              value={gFacts}
              onChange={(e) => setGFacts(e.target.value)}
            />
            <button type="submit" disabled={busy} className="btn-primary py-2 px-4 text-xs">
              Generate Classified Legal Guidance ({lang})
            </button>
          </form>
        )}

        <div className="flex-1 space-y-3 p-4 max-h-[420px] min-h-[300px] overflow-y-auto">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#3157d5] text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                <TypingMessage
                  content={m.content}
                  animate={m.role === "assistant" && animateIdx === idx}
                />
              </div>
              {m.role === "assistant" && (
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyMsg(idx, m.content)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100"
                  >
                    {copiedIdx === idx ? (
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
                        title: "KanoonKOSH Legal Guidance",
                        badge: lang === "HI" ? "हिन्दी" : "Indian Law AI",
                        sections: [{ heading: "Legal Guidance & Next Steps", body: m.content }],
                      })
                    }
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:bg-slate-100"
                  >
                    <Download size={10} />
                    <span>PDF</span>
                  </button>
                </div>
              )}
            </div>
          ))}
          {!busy && followUps.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {followUps.map((fq, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => void sendText(fq)}
                  className="rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-[#3157d5] hover:bg-blue-100"
                >
                  {fq} →
                </button>
              ))}
            </div>
          )}
          {busy && (
            <div className="text-xs text-slate-500 italic">Analyzing Indian statutes...</div>
          )}
        </div>

        <form onSubmit={sendMessage} className="border-t border-slate-200 p-3 space-y-2">
          {attachError && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
              <span>{attachError}</span>
              <button type="button" onClick={() => setAttachError(null)}>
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
              title="Attach PDF, DOCX, or TXT document"
            >
              <Paperclip size={15} />
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                className="hidden"
                onChange={(e) => void handleAttach(e)}
              />
            </label>
            <input
              className="input text-xs sm:text-sm"
              placeholder={
                lang === "HI"
                  ? "भारतीय कानून से जुड़ा कोई भी प्रश्न पूछें..."
                  : "Ask about BNS, consumer rights, tenancy, MACT, or attach a notice..."
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <VoiceMicButton
              lang={lang}
              disabled={busy}
              onTranscript={(spoken) => setInput((p) => (p ? `${p} ${spoken}` : spoken))}
            />
            <button type="submit" disabled={busy || !input.trim()} className="btn-primary h-10 px-4">
              <Send size={15} />
            </button>
          </div>
        </form>

        {/* Structured Classification, Provisions, Document Checklist, Remedies & Official Resources */}
        {latestGuidance && (
          <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="badge text-[10px] uppercase">
                  Issue: {latestGuidance.category?.replace("_", " ") || "Legal"}
                </span>
                {latestGuidance.subcategory && (
                  <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                    {latestGuidance.subcategory}
                  </span>
                )}
              </div>
              {latestGuidance.urgency && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    latestGuidance.urgency === "urgent"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  Priority: {latestGuidance.urgency}
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {latestGuidance.provisions && latestGuidance.provisions.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="font-black text-[#081a33] mb-1">Relevant Legal Provisions</p>
                  <div className="flex flex-wrap gap-1">
                    {latestGuidance.provisions.map((p, i) => (
                      <span key={i} className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {latestGuidance.documentChecklist && latestGuidance.documentChecklist.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="font-black text-[#081a33] mb-1">Document Checklist</p>
                  <ul className="space-y-0.5 text-[11px] text-slate-600">
                    {latestGuidance.documentChecklist.map((d, i) => (
                      <li key={i}>✓ {d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {latestGuidance.remedies && latestGuidance.remedies.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="font-black text-[#081a33] mb-1">Possible Remedies &amp; Procedures</p>
                <ul className="space-y-0.5 text-[11px] text-slate-600">
                  {latestGuidance.remedies.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
            )}

            {latestGuidance.officialResources && latestGuidance.officialResources.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold text-slate-500">Official Portals:</span>
                {latestGuidance.officialResources.map((url, i) => {
                  const cleanHref = url.split(" ")[0];
                  return (
                    <a
                      key={i}
                      href={cleanHref.startsWith("http") ? cleanHref : "https://www.indiacode.nic.in"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2 py-0.5 font-semibold text-[#3157d5] hover:bg-blue-50"
                    >
                      <span>{url}</span>
                      <ExternalLink size={10} />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ClientSummarizerPanel({ analyses, cases }: { analyses: any[]; cases: any[] }) {
  const { lang } = useLanguage();
  const generateUploadUrl = useMutation(api.summarizer.generateUploadUrl);
  const analyzeDocument = useAction(api.summarizer.analyzeDocument);
  const compareDocsAction = useAction(api.summarizer.compareDocuments);

  const [title, setTitle] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState("");
  const [preparedDoc, setPreparedDoc] = useState<PreparedBackendDoc | null>(null);
  const [showManualPaste, setShowManualPaste] = useState(false);
  const [manualText, setManualText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Side-by-side comparison state
  const [leftDocId, setLeftDocId] = useState("");
  const [rightDocId, setRightDocId] = useState("");
  const [compareBusy, setCompareBusy] = useState(false);
  const [compareResult, setCompareResult] = useState<any | null>(null);

  async function onFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setExtracting(true);
    setPreparedDoc(null);
    setStatusMsg(`Reading ${file.name}...`);
    if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ""));
    try {
      const prepared = await prepareDocumentForBackend(file, {
        ocrLang: "eng",
        onStatus: setStatusMsg,
        generateUploadUrl,
      });
      setPreparedDoc(prepared);
      setShowManualPaste(false);
      setManualText("");
      const pagesLabel = prepared.pageCount ? `${prepared.pageCount} pages · ` : "";
      setStatusMsg(
        `${prepared.fileName} (${pagesLabel}encrypted in private vault) — ready to summarize.`,
      );
    } catch (err) {
      setPreparedDoc(null);
      setStatusMsg(null);
      setErrorMsg(toUserFriendlyError(err, "Could not read uploaded file.", lang));
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  }

  async function runSummary(e: React.FormEvent) {
    e.preventDefault();
    if (!preparedDoc && !manualText.trim()) {
      setErrorMsg("Please upload a document (up to 1,000 pages) or paste text manually first.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const resolvedTitle = title.trim() || preparedDoc?.title || "Legal Document";
      const res = await analyzeDocument({
        title: resolvedTitle,
        fileName: preparedDoc?.fileName,
        caseId: selectedCaseId ? (selectedCaseId as any) : undefined,
        storageId: preparedDoc?.storageId,
        extractedTextStorageId: preparedDoc?.extractedTextStorageId,
        pageCount: preparedDoc?.pageCount,
        text: preparedDoc ? preparedDoc.inlineText : manualText.trim(),
        mode: "citizen",
        language: lang,
      });
      setResult({ ...res, title: resolvedTitle });
    } catch (err) {
      setErrorMsg(toUserFriendlyError(err, "Could not summarize document right now.", lang));
    } finally {
      setBusy(false);
    }
  }

  function downloadWord(item: any) {
    exportSummaryDocx({
      title: item.title || "Legal Document Summary",
      badge: item.riskLevel,
      subtitle: "Client Plain-Language Summary",
      sections: [
        { heading: "Summary", body: item.summary },
        { heading: "Important Points", items: item.importantPoints },
        { heading: "Key Clauses", items: item.keyClauses },
        { heading: "Deadlines & Obligations", body: item.deadlinesAndObligations },
      ],
    });
  }

  return (
    <div className="space-y-6">
      <div className="kanoon-card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-[#081a33]">
              Legal Document Summarizer (Up to 1,000 Pages)
            </h2>
            <p className="text-xs text-slate-500">
              Upload any PDF, DOCX, or photo. Original document text stays confidential; download summary as Word (.docx) or PDF.
            </p>
          </div>
          <Link href="/summarizer" className="text-xs font-bold text-blue-600 hover:underline">
            Open Full Summarizer →
          </Link>
        </div>

        <form onSubmit={runSummary} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              className="input text-xs"
              placeholder="Document Title (e.g. Tenancy Notice)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <select
              className="input text-xs"
              value={selectedCaseId}
              onChange={(e) => setSelectedCaseId(e.target.value)}
            >
              <option value="">Organize under Case (Optional)</option>
              {cases.map((c: any) => (
                <option key={c._id} value={c._id}>
                  Case: {c.title}
                </option>
              ))}
            </select>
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
                  setStatusMsg(null);
                }}
                className="text-emerald-700 hover:text-red-600 shrink-0"
              >
                <X size={13} />
              </button>
            </div>
          )}
          {statusMsg && !preparedDoc && <p className="text-[11px] font-medium text-blue-700">{statusMsg}</p>}
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
              {errorMsg}
            </div>
          )}
          <div>
            <button
              type="button"
              onClick={() => setShowManualPaste((v) => !v)}
              className="text-[11px] font-bold text-blue-600 hover:underline"
            >
              {showManualPaste ? "Hide manual text box" : "Or paste text manually"}
            </button>
            {showManualPaste && (
              <textarea
                rows={4}
                className="input mt-2 text-xs"
                placeholder="Paste legal document text manually..."
                value={manualText}
                onChange={(e) => {
                  setPreparedDoc(null);
                  setManualText(e.target.value);
                }}
              />
            )}
          </div>
          <button type="submit" disabled={busy || extracting} className="btn-primary text-xs">
            {extracting ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            <span>
              {extracting
                ? "Processing Document..."
                : busy
                  ? "Summarizing..."
                  : "Summarize Document"}
            </span>
          </button>
        </form>
      </div>

      {(result || analyses[0]) && (
        <div className="kanoon-card space-y-3 border-blue-200">
          {(() => {
            const active = result || analyses[0];
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-black text-[#081a33]">{active.title}</h3>
                    {active.documentType && (
                      <span className="badge text-[10px]">{active.documentType}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge-gold text-[10px]">{active.riskLevel}</span>
                    <button
                      type="button"
                      onClick={() => downloadWord(active)}
                      className="btn-outline py-1 px-2.5 text-[11px]"
                    >
                      <Download size={12} />
                      <span>Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportFormattedPdf({
                          title: active.title || "Legal Document Summary",
                          badge: active.riskLevel,
                          sections: [
                            { heading: "Summary", body: active.summary },
                            { heading: "Important Points", items: active.importantPoints },
                            { heading: "Key Clauses", items: active.keyClauses },
                            { heading: "Deadlines & Obligations", body: active.deadlinesAndObligations },
                          ],
                        })
                      }
                      className="btn-primary py-1 px-2.5 text-[11px]"
                    >
                      <FileText size={12} />
                      <span>Export PDF</span>
                    </button>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{active.summary}</p>
                {(active.extractedParties?.length > 0 ||
                  active.extractedDates?.length > 0 ||
                  active.legalProvisions?.length > 0) && (
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                    {active.extractedParties?.slice(0, 4).map((p: string, i: number) => (
                      <span key={`p-${i}`} className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-0.5 font-semibold text-blue-800">
                        Party: {p}
                      </span>
                    ))}
                    {active.extractedDates?.slice(0, 4).map((d: string, i: number) => (
                      <span key={`d-${i}`} className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                        Date: {d}
                      </span>
                    ))}
                    {active.legalProvisions?.slice(0, 4).map((s: string, i: number) => (
                      <span key={`l-${i}`} className="rounded-lg border border-slate-200 bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-3 pt-2">
                  <div className="rounded-xl bg-slate-50 p-3 text-xs">
                    <p className="font-bold text-[#081a33] mb-1">Important Points</p>
                    <ul className="space-y-1 text-slate-600">
                      {active.importantPoints?.map((pt: string, i: number) => (
                        <li key={i}>• {pt}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 text-xs">
                    <p className="font-bold text-[#081a33] mb-1">Important Clauses</p>
                    <ul className="space-y-1 text-slate-600">
                      {active.keyClauses?.map((cl: string, i: number) => (
                        <li key={i}>• {cl}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3 text-xs">
                    <p className="font-bold text-[#081a33] mb-1">Deadlines &amp; Obligations</p>
                    <p className="text-slate-600">{active.deadlinesAndObligations}</p>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Side-by-Side Document Comparison */}
      {analyses.length >= 2 && (
        <div className="kanoon-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
                <GitCompare size={17} className="text-blue-600" />
                <span>Compare Two Uploaded Documents (Clause &amp; Risk Diff)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Select two saved notices, agreements, or judgments to compare clauses, deadlines, and statutory provisions.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              className="input text-xs"
              value={leftDocId}
              onChange={(e) => setLeftDocId(e.target.value)}
            >
              <option value="">Select Document A...</option>
              {analyses.map((a: any) => (
                <option key={a._id} value={a._id}>
                  {a.title} ({a.documentType || "Doc"})
                </option>
              ))}
            </select>
            <select
              className="input text-xs"
              value={rightDocId}
              onChange={(e) => setRightDocId(e.target.value)}
            >
              <option value="">Select Document B...</option>
              {analyses.map((a: any) => (
                <option key={a._id} value={a._id}>
                  {a.title} ({a.documentType || "Doc"})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!leftDocId || !rightDocId || leftDocId === rightDocId || compareBusy}
              onClick={async () => {
                setCompareBusy(true);
                setErrorMsg(null);
                try {
                  const cmp = await compareDocsAction({
                    leftAnalysisId: leftDocId as any,
                    rightAnalysisId: rightDocId as any,
                    language: lang,
                  });
                  setCompareResult(cmp);
                } catch (err) {
                  setErrorMsg(toUserFriendlyError(err, "Could not compare documents right now.", lang));
                } finally {
                  setCompareBusy(false);
                }
              }}
              className="btn-primary text-xs py-2"
            >
              {compareBusy ? "Comparing..." : "Compare Documents"}
            </button>
          </div>

          {compareResult && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-3 text-xs">
              <p className="font-black text-[#081a33]">
                Comparison: {compareResult.leftTitle} vs {compareResult.rightTitle}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-3 border border-slate-200">
                  <p className="font-bold text-[#081a33] mb-1">Key Differences</p>
                  <ul className="space-y-1 text-slate-600">
                    {compareResult.keyDifferences?.map((k: string, i: number) => (
                      <li key={i}>• {k}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-white p-3 border border-slate-200">
                  <p className="font-bold text-[#081a33] mb-1">Clause Comparison</p>
                  <ul className="space-y-1 text-slate-600">
                    {compareResult.clauseComparison?.map((c: string, i: number) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <p className="text-slate-700">
                <strong>Deadlines Diff:</strong> {compareResult.dateAndDeadlineDiffs}
              </p>
              <p className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-amber-900 font-semibold">
                Recommendation: {compareResult.recommendation}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FindLawyerPanel({
  defaultCity,
  savedLawyers,
  userName,
  userPhone,
}: {
  defaultCity: string;
  savedLawyers: any[];
  userName: string;
  userPhone: string;
}) {
  const [city, setCity] = useState(defaultCity);
  const [practiceArea, setPracticeArea] = useState("");
  const [minExp, setMinExp] = useState<number>(0);
  const [selectedLawyer, setSelectedLawyer] = useState<any | null>(null);
  const [requestType, setRequestType] = useState<"consultation" | "hiring">("consultation");
  const [slot, setSlot] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const lawyers = useQuery(api.marketplace.searchDirectory, {
    city: city.trim() || undefined,
    practiceArea: practiceArea.trim() || undefined,
    minExperience: minExp > 0 ? minExp : undefined,
  });
  const toggleSaved = useMutation(api.marketplace.toggleSavedLawyer);
  const requestBooking = useMutation(api.marketplace.requestBooking);

  const savedIds = new Set(savedLawyers.map((s: any) => s._id));

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLawyer) return;
    setBusy(true);
    try {
      await requestBooking({
        lawyerUserId: selectedLawyer.userId,
        slot,
        requestType,
        subject: subject.trim() || `${requestType === "hiring" ? "Hiring" : "Consultation"} Request`,
        message: message.trim(),
        intakePayload: { name: userName, contact: userPhone, city },
      });
      setFeedback(`Your ${requestType} request was sent to ${selectedLawyer.displayName}.`);
      setSelectedLawyer(null);
      setSlot("");
      setSubject("");
      setMessage("");
    } catch (err) {
      setFeedback(toUserFriendlyError(err, "Could not submit consultation request right now."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="kanoon-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-[#081a33]">Find &amp; Nearby Verified Lawyers</h2>
            <p className="text-xs text-slate-500">
              Registered Bar Council verified profiles can be booked directly below. External public directories are available in read-only discovery mode.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/marketplace?scope=public"
              className="btn-outline py-1.5 px-3 text-xs"
            >
              Browse Public Advocate Directory →
            </a>
            {defaultCity && (
              <button
                type="button"
                onClick={() => setCity(defaultCity)}
                className="btn-outline py-1.5 px-3 text-xs"
              >
                <MapPin size={13} />
                <span>Nearby ({defaultCity})</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            className="input text-xs"
            placeholder="Location / City (e.g. Delhi, Mumbai)"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <input
            className="input text-xs"
            placeholder="Specialization (e.g. Property, Criminal)"
            value={practiceArea}
            onChange={(e) => setPracticeArea(e.target.value)}
          />
          <select
            className="input text-xs"
            value={minExp}
            onChange={(e) => setMinExp(Number(e.target.value))}
          >
            <option value={0}>Any Experience</option>
            <option value={3}>3+ Years Experience</option>
            <option value={5}>5+ Years Experience</option>
            <option value={10}>10+ Years Experience</option>
          </select>
        </div>

        {feedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            {feedback}
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {lawyers?.map((law: any) => {
          const isSaved = savedIds.has(law._id);
          return (
            <div key={law._id} className="kanoon-card flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-black text-[#081a33]">{law.displayName}</h3>
                    <p className="text-xs text-slate-500">
                      {law.professionalTitle} · {law.yearsOfExperience || 0} yrs exp · {law.city || "India"}
                    </p>
                  </div>
                  <span className="badge-success text-[10px]">
                    <ShieldCheck size={11} className="mr-1" /> Verified
                  </span>
                </div>

                {law.bciEnrolmentNo && (
                  <p className="mt-2 text-[11px] text-slate-500">
                    BCI: <strong>{law.bciEnrolmentNo}</strong>
                    {law.stateBarCouncil ? ` · ${law.stateBarCouncil}` : ""}
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap gap-1">
                  {law.practiceAreas?.slice(0, 3).map((a: string) => (
                    <span key={a} className="badge text-[10px]">{a}</span>
                  ))}
                </div>

                <p className="mt-2 text-[11px] text-slate-500">
                  Availability: {law.availability || "By Appointment"} · Fee: {law.feeRange || "On Request"}
                </p>
              </div>

              <div className="flex gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setSelectedLawyer(law)}
                  className="btn-primary flex-1 text-xs py-2"
                >
                  Hire / Consult
                </button>
                <button
                  type="button"
                  onClick={() => void toggleSaved({ lawyerProfileId: law._id })}
                  className={`btn-outline text-xs py-2 px-3 ${isSaved ? "border-amber-400 text-amber-700 bg-amber-50" : ""}`}
                >
                  <Bookmark size={13} />
                  <span>{isSaved ? "Saved" : "Save"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {selectedLawyer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelectedLawyer(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X size={20} />
            </button>
            <h3 className="text-lg font-black text-[#081a33]">
              Request {selectedLawyer.displayName}
            </h3>
            <p className="text-xs text-slate-500">
              {selectedLawyer.city} · {selectedLawyer.availability}
            </p>
            <form onSubmit={submitBooking} className="mt-4 space-y-3">
              <div>
                <label className="label">Request Type</label>
                <select
                  className="input text-xs"
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as any)}
                >
                  <option value="consultation">Consultation Request</option>
                  <option value="hiring">Legal Representation / Hiring Request</option>
                </select>
              </div>
              <div>
                <label className="label">Preferred Date / Slot *</label>
                <input
                  type="date"
                  required
                  className="input text-xs"
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Matter Subject *</label>
                <input
                  required
                  className="input text-xs"
                  placeholder="e.g. Landlord Security Deposit Recovery"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Brief Case Notes</label>
                <textarea
                  rows={3}
                  className="input text-xs"
                  placeholder="Summarize your matter for the advocate..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full py-2.5 text-xs">
                {busy ? "Sending Request..." : "Send Request"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function MyCasesPanel({ cases, bookings }: { cases: any[]; bookings: any[] }) {
  const createCase = useMutation(api.citizenCases.createCase);
  const updateStatus = useMutation(api.citizenCases.updateCaseStatus);
  const updateHearingDate = useMutation(api.citizenCases.updateCaseHearingDate);
  const deleteCase = useMutation(api.citizenCases.deleteCase);

  const acceptedAdvocates = Array.from(
    new Map(
      bookings
        .filter((b: any) => b.status === "accepted" || b.status === "completed")
        .map((b: any) => [b.lawyerUserId, b.lawyerName || "Verified Advocate"]),
    ).entries(),
  );

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Property & Tenancy");
  const [description, setDescription] = useState("");
  const [nextHearingDate, setNextHearingDate] = useState("");
  const [courtName, setCourtName] = useState("");
  const [caseNumber, setCaseNumber] = useState("");
  const [assignedLawyerName, setAssignedLawyerName] = useState("");
  const [caseFilter, setCaseFilter] = useState<"all" | "ongoing" | "completed">("all");
  const [openCaseId, setOpenCaseId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredCases = cases.filter((c: any) => {
    if (caseFilter === "ongoing") return c.status !== "closed";
    if (caseFilter === "completed") return c.status === "closed";
    return true;
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setBusy(true);
    try {
      await createCase({
        title,
        category,
        description,
        nextHearingDate: nextHearingDate || undefined,
        courtName: courtName || undefined,
        caseNumber: caseNumber || undefined,
        assignedLawyerName: assignedLawyerName || undefined,
      });
      setTitle("");
      setDescription("");
      setNextHearingDate("");
      setCourtName("");
      setCaseNumber("");
      setAssignedLawyerName("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="kanoon-card space-y-3">
        <h2 className="text-lg font-black text-[#081a33]">My Cases / Legal Matters</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            required
            className="input text-xs sm:col-span-1"
            placeholder="Case / Matter Title (e.g. Consumer Refund Claim)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <select
            className="input text-xs"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option>Property & Tenancy</option>
            <option>Consumer Protection</option>
            <option>Motor Vehicle / MACT</option>
            <option>Criminal / BNSS</option>
            <option>Family & Matrimonial</option>
            <option>Cheque Bounce / Commercial</option>
            <option>Cyber Fraud</option>
          </select>
          <input
            type="date"
            className="input text-xs"
            title="Next Hearing / Notice Deadline Date"
            value={nextHearingDate}
            onChange={(e) => setNextHearingDate(e.target.value)}
          />
          <input
            className="input text-xs"
            placeholder="Court / Forum (Optional)"
            value={courtName}
            onChange={(e) => setCourtName(e.target.value)}
          />
          <input
            className="input text-xs"
            placeholder="Case / CNR Number (Optional)"
            value={caseNumber}
            onChange={(e) => setCaseNumber(e.target.value)}
          />
          <input
            className="input text-xs"
            placeholder="Assigned Advocate Name (Optional)"
            list="citizen-booked-advocates"
            value={assignedLawyerName}
            onChange={(e) => setAssignedLawyerName(e.target.value)}
          />
          <datalist id="citizen-booked-advocates">
            {acceptedAdvocates.map(([id, name]) => (
              <option key={id} value={name} />
            ))}
          </datalist>
        </div>
        <textarea
          required
          rows={3}
          className="input text-xs"
          placeholder="Describe facts, dates, and current status..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <button type="submit" disabled={busy} className="btn-primary text-xs">
          <Plus size={14} />
          <span>{busy ? "Adding Matter..." : "Add Legal Matter"}</span>
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(
            [
              { id: "all", label: `All (${cases.length})` },
              { id: "ongoing", label: `Ongoing (${cases.filter((c) => c.status !== "closed").length})` },
              { id: "completed", label: `Completed (${cases.filter((c) => c.status === "closed").length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCaseFilter(f.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                caseFilter === f.id
                  ? "bg-[#081a33] text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {filteredCases.length === 0 ? (
          <div className="kanoon-card text-center py-10 text-xs text-slate-500">
            No matching legal matters in this view.
          </div>
        ) : (
          filteredCases.map((c: any) => (
            <div key={c._id} className="kanoon-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge text-[10px]">{c.category}</span>
                  <span className="badge-gold text-[10px] uppercase">{c.status.replace("_", " ")}</span>
                  {c.archived && (
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                      ARCHIVED
                    </span>
                  )}
                  {c.nextHearingDate && (
                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                      Hearing: {c.nextHearingDate}
                    </span>
                  )}
                  {c.assignedLawyerName && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      Adv. {c.assignedLawyerName}
                    </span>
                  )}
                </div>
                <h3 className="mt-2 text-sm font-black text-[#081a33]">{c.title}</h3>
                <p className="mt-1 text-xs text-slate-600">{c.description}</p>
                <p className="mt-1 text-[10px] text-slate-400">
                  {c.courtName ? `${c.courtName} · ` : ""}
                  {c.caseNumber ? `Case No. ${c.caseNumber} · ` : ""}
                  Registered: {new Date(c.createdAt).toLocaleDateString("en-IN")}
                  {c.lastActivitySummary ? ` · ${c.lastActivitySummary}` : ""}
                </p>
                <div className="mt-2 flex items-center gap-2 max-w-xs">
                  <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#3157d5]"
                      style={{
                        width: `${
                          c.progressPercent ??
                          (c.status === "closed" ? 100 : c.status === "counsel_assigned" ? 65 : c.status === "in_review" ? 40 : 20)
                        }%`,
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">
                    {c.progressPercent ??
                      (c.status === "closed" ? 100 : c.status === "counsel_assigned" ? 65 : c.status === "in_review" ? 40 : 20)}%
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenCaseId(c._id)}
                  className="btn-primary py-1.5 px-3 text-xs inline-flex items-center gap-1"
                >
                  <Sparkles size={13} />
                  <span>Case Intelligence &amp; Timeline</span>
                </button>
                <input
                  type="date"
                  className="input py-1.5 text-xs w-36"
                  title="Hearing / Deadline Date"
                  value={c.nextHearingDate || ""}
                  onChange={(e) =>
                    void updateHearingDate({ caseId: c._id, nextHearingDate: e.target.value })
                  }
                />
                <select
                  className="input py-1.5 text-xs"
                  value={c.status}
                  onChange={(e) =>
                    void updateStatus({ caseId: c._id, status: e.target.value as any })
                  }
                >
                  <option value="open">Open</option>
                  <option value="in_review">In Review</option>
                  <option value="counsel_assigned">Counsel Assigned</option>
                  <option value="closed">Closed / Completed</option>
                </select>
                <button
                  type="button"
                  onClick={() => void deleteCase({ caseId: c._id })}
                  className="p-2 text-slate-400 hover:text-red-600"
                  title="Delete case"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {openCaseId && (
        <CitizenCaseWorkspaceModal
          caseId={openCaseId}
          onClose={() => setOpenCaseId(null)}
        />
      )}
    </div>
  );
}

function SavedLawyersPanel({
  savedLawyers,
  onExplore,
}: {
  savedLawyers: any[];
  onExplore: () => void;
}) {
  const toggleSaved = useMutation(api.marketplace.toggleSavedLawyer);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black text-[#081a33]">Saved Lawyers</h2>
        <button type="button" onClick={onExplore} className="btn-outline text-xs">
          Browse More Lawyers
        </button>
      </div>

      {savedLawyers.length === 0 ? (
        <div className="kanoon-card text-center py-12 space-y-3">
          <Bookmark size={28} className="mx-auto text-slate-300" />
          <p className="text-sm font-black text-[#081a33]">No Saved Advocates Yet</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Bookmark verified advocates from the Lawyer Chamber to compare fees, experience, and courts before sending a request.
          </p>
          <button type="button" onClick={onExplore} className="btn-primary text-xs py-2 px-4">
            Browse Verified Advocates
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {savedLawyers.map((law: any) => (
            <div key={law._id} className="kanoon-card space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-black text-[#081a33]">{law.displayName}</h3>
                  <p className="text-xs text-slate-500">
                    {law.city || "India"} · {law.yearsOfExperience || 0} yrs exp
                  </p>
                </div>
                <span className="badge-success text-[10px]">Verified</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {law.practiceAreas?.map((a: string) => (
                  <span key={a} className="badge text-[10px]">{a}</span>
                ))}
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={onExplore} className="btn-primary flex-1 text-xs py-2">
                  Request Consultation
                </button>
                <button
                  type="button"
                  onClick={() => void toggleSaved({ lawyerProfileId: law._id })}
                  className="btn-outline text-xs py-2 px-3 text-red-600"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AppointmentsPanel({ bookings }: { bookings: any[] }) {
  const submitReview = useMutation(api.marketplace.submitLawyerReview);
  const [activeChat, setActiveChat] = useState<any | null>(null);
  const [reviewTarget, setReviewTarget] = useState<any | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewDoneMsg, setReviewDoneMsg] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<
    "all" | "upcoming" | "completed" | "cancelled"
  >("all");

  const filteredBookings = bookings.filter((b: any) => {
    if (historyFilter === "upcoming") return b.status === "requested" || b.status === "accepted";
    if (historyFilter === "completed") return b.status === "completed";
    if (historyFilter === "cancelled") return b.status === "declined";
    return true;
  });

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget || !comment.trim()) return;
    setReviewBusy(true);
    try {
      await submitReview({
        lawyerUserId: reviewTarget.lawyerUserId,
        rating,
        comment,
      });
      setReviewDoneMsg(`Review submitted for ${reviewTarget.lawyerName}!`);
      setReviewTarget(null);
      setComment("");
      setTimeout(() => setReviewDoneMsg(null), 4000);
    } finally {
      setReviewBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black text-[#081a33]">
          Appointment Requests &amp; Consultation History
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `All (${bookings.length})` },
              {
                id: "upcoming",
                label: `Upcoming (${bookings.filter((b: any) => b.status === "requested" || b.status === "accepted").length})`,
              },
              {
                id: "completed",
                label: `Completed (${bookings.filter((b: any) => b.status === "completed").length})`,
              },
              {
                id: "cancelled",
                label: `Cancelled (${bookings.filter((b: any) => b.status === "declined").length})`,
              },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setHistoryFilter(f.id)}
              className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                historyFilter === f.id
                  ? "bg-[#081a33] text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {reviewDoneMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          {reviewDoneMsg}
        </div>
      )}

      {filteredBookings.length === 0 ? (
        <div className="kanoon-card text-center py-12 text-xs text-slate-500">
          No consultations in this status filter yet.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((b: any) => (
            <div key={b._id} className="kanoon-card space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-[#081a33]">
                    {b.lawyerName}
                    {b.lawyerBci ? (
                      <span className="ml-2 text-[10px] font-semibold text-slate-500">
                        (BCI: {b.lawyerBci})
                      </span>
                    ) : null}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {b.subject || "Legal Consultation"} · Slot: <strong>{b.slot}</strong>
                    {b.lawyerCity ? ` · ${b.lawyerCity}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge text-[10px] uppercase">{b.requestType || "consultation"}</span>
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
                  {b.status !== "declined" && (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget(b);
                        setRating(5);
                      }}
                      className="btn-outline py-1.5 px-3 text-[11px]"
                    >
                      <Star size={12} className="text-amber-500" />
                      <span>Rate</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveChat(b)}
                    className="btn-primary py-1.5 px-3 text-[11px]"
                  >
                    <MessageSquare size={12} />
                    <span>Case Chat</span>
                  </button>
                </div>
              </div>
              {b.message && <p className="text-xs text-slate-600">{b.message}</p>}
              {b.lawyerNotes && (
                <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-900">
                  <strong>Advocate Note:</strong> {b.lawyerNotes}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="kanoon-card relative w-full max-w-md space-y-4">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X size={18} />
            </button>
            <h3 className="text-base font-black text-[#081a33]">
              Rate &amp; Review {reviewTarget.lawyerName}
            </h3>
            <form onSubmit={handleReviewSubmit} className="space-y-3">
              <div>
                <label className="label">Rating</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                        rating >= n
                          ? "border-amber-400 bg-amber-50 text-amber-700"
                          : "border-slate-200 text-slate-400"
                      }`}
                    >
                      {n} ★
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Your Consultation Feedback *</label>
                <textarea
                  required
                  rows={3}
                  className="input text-xs"
                  placeholder="Share how clear and helpful the consultation was..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </div>
              <button type="submit" disabled={reviewBusy} className="btn-primary w-full text-xs">
                {reviewBusy ? "Submitting..." : "Submit Verified Review"}
              </button>
            </form>
          </div>
        </div>
      )}

      {activeChat && (
        <BookingChatModal
          bookingId={activeChat._id}
          title={`Consultation with ${activeChat.lawyerName}`}
          subtitle={activeChat.subject || `Slot: ${activeChat.slot}`}
          currentRole="citizen"
          onClose={() => setActiveChat(null)}
        />
      )}
    </div>
  );
}

function UploadedDocumentsPanel({
  analyses,
  onGoSummarize,
}: {
  analyses: any[];
  onGoSummarize: () => void;
}) {
  const deleteAnalysis = useMutation(api.summarizer.deleteAnalysis);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black text-[#081a33]">Uploaded Documents & Summaries</h2>
        <button type="button" onClick={onGoSummarize} className="btn-primary text-xs">
          <Plus size={14} />
          <span>Upload / Summarize New</span>
        </button>
      </div>

      {analyses.length === 0 ? (
        <div className="kanoon-card text-center py-12 text-xs text-slate-500">
          No uploaded or summarized documents yet.
        </div>
      ) : (
        <div className="space-y-3">
          {analyses.map((doc: any) => (
            <div key={doc._id} className="kanoon-card flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <FileText size={15} className="text-blue-600" />
                  <h3 className="text-sm font-black text-[#081a33]">{doc.title}</h3>
                  <span className="badge-gold text-[10px]">{doc.riskLevel}</span>
                </div>
                {doc.fileName && (
                  <p className="text-[11px] text-slate-400">File: {doc.fileName}</p>
                )}
                <p className="text-xs text-slate-600 line-clamp-2">{doc.summary}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    exportSummaryDocx({
                      title: doc.title || "Legal Document Summary",
                      badge: doc.riskLevel,
                      sections: [
                        { heading: "Summary", body: doc.summary },
                        { heading: "Important Points", items: doc.importantPoints },
                        { heading: "Key Clauses", items: doc.keyClauses },
                        { heading: "Deadlines & Obligations", body: doc.deadlinesAndObligations },
                      ],
                    })
                  }
                  className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-blue-700"
                >
                  DOCX
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportFormattedPdf({
                      title: doc.title || "Legal Document Summary",
                      badge: doc.riskLevel,
                      sections: [
                        { heading: "Summary", body: doc.summary },
                        { heading: "Important Points", items: doc.importantPoints },
                        { heading: "Key Clauses", items: doc.keyClauses },
                        { heading: "Deadlines & Obligations", body: doc.deadlinesAndObligations },
                      ],
                    })
                  }
                  className="rounded-lg border border-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-blue-700"
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => void deleteAnalysis({ analysisId: doc._id })}
                  className="p-2 text-slate-400 hover:text-red-600"
                  title="Delete Document"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NotificationsPanel({ notifications }: { notifications: any[] }) {
  const markRead = useMutation(api.notifications.markRead);
  const markAllRead = useMutation(api.notifications.markAllRead);
  const [category, setCategory] = useState<"all" | "booking" | "case" | "system">("all");

  const filtered = notifications.filter((n: any) =>
    category === "all" ? true : n.type === category,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-black text-[#081a33]">Notification Centre</h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "booking", "case", "system"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-xl px-2.5 py-1 text-xs font-bold capitalize ${
                category === cat
                  ? "bg-[#081a33] text-white"
                  : "border border-slate-200 bg-white text-slate-600"
              }`}
            >
              {cat}
            </button>
          ))}
          {notifications.some((n) => !n.read) && (
            <button
              type="button"
              onClick={() => void markAllRead({})}
              className="btn-outline text-xs py-1 px-3"
            >
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="kanoon-card text-center py-12 space-y-2">
          <Bell size={28} className="mx-auto text-slate-300" />
          <p className="text-sm font-black text-[#081a33]">All Caught Up</p>
          <p className="text-xs text-slate-500">
            No notifications in this category yet. Booking replies, hearing alerts, and case activity will appear here.
          </p>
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

function ClientSettingsPanel({ me }: { me: any }) {
  const updateProfile = useMutation(api.accounts.updateProfile);
  const updatePrefs = useMutation(api.accounts.updateNotificationPrefs);
  const genPhotoUrl = useMutation(api.accounts.generateProfilePhotoUploadUrl);

  const [displayName, setDisplayName] = useState(me?.name || "");
  const [phone, setPhone] = useState(me?.phone || "");
  const [city, setCity] = useState(me?.city || "");
  const [stateName, setStateName] = useState(me?.state || "");
  const [preferredLanguage, setPreferredLanguage] = useState(me?.preferredLanguage || "English");
  const [photoStorageId, setPhotoStorageId] = useState<string | undefined>(undefined);
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(me?.photoUrl);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(me?.notificationPrefs?.emailAlerts ?? true);
  const [appointmentAlerts, setAppointmentAlerts] = useState(
    me?.notificationPrefs?.appointmentAlerts ?? true,
  );
  const [caseUpdates, setCaseUpdates] = useState(me?.notificationPrefs?.caseUpdates ?? true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (me) {
      setDisplayName(me.name || "");
      setPhone(me.phone || "");
      setCity(me.city || "");
      setStateName(me.state || "");
      setPreferredLanguage(me.preferredLanguage || "English");
      if (me.photoUrl) setPhotoPreview(me.photoUrl);
    }
  }, [me]);

  async function handlePhotoUpload(file: File) {
    setUploadingPhoto(true);
    try {
      const url = await genPhotoUrl({});
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": file.type || "image/jpeg" },
        body: file,
      });
      if (!res.ok) throw new Error("Upload failed");
      const { storageId } = await res.json();
      setPhotoStorageId(storageId);
      setPhotoPreview(URL.createObjectURL(file));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function saveAll(e: React.FormEvent) {
    e.preventDefault();
    await updateProfile({
      displayName,
      phone,
      city,
      state: stateName,
      preferredLanguage,
      ...(photoStorageId ? { photoStorageId: photoStorageId as any } : {}),
    });
    await updatePrefs({ emailAlerts, appointmentAlerts, caseUpdates });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="space-y-6">
    <form onSubmit={saveAll} className="kanoon-card space-y-5">
      <h2 className="text-lg font-black text-[#081a33]">User Profile &amp; Account Settings</h2>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="h-16 w-16 rounded-2xl bg-[#081a33] text-white flex items-center justify-center overflow-hidden shrink-0 font-black text-lg">
          {photoPreview ? (
            <img src={photoPreview} alt={displayName || "Profile"} className="h-full w-full object-cover" />
          ) : (
            (displayName || "U").slice(0, 2).toUpperCase()
          )}
        </div>
        <div>
          <p className="text-xs font-black text-[#081a33]">Your Profile Photo</p>
          <p className="text-[11px] text-slate-500">
            Displayed in your Navigation header, Client Dashboard, and Advocate consultation chats.
          </p>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <Upload size={13} />
            <span>{uploadingPhoto ? "Uploading…" : photoPreview ? "Change Profile Photo" : "Upload Profile Photo"}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handlePhotoUpload(f);
              }}
            />
          </label>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Full Name *</label>
          <input
            required
            className="input text-xs sm:text-sm"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Mobile Number</label>
          <input
            className="input text-xs sm:text-sm"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div>
          <label className="label">City</label>
          <input
            className="input text-xs sm:text-sm"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
        <div>
          <label className="label">State</label>
          <input
            className="input text-xs sm:text-sm"
            value={stateName}
            onChange={(e) => setStateName(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Preferred Language</label>
          <select
            className="input text-xs sm:text-sm"
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
          >
            <option>English</option>
            <option>Hindi</option>
            <option>Marathi</option>
            <option>Tamil</option>
            <option>Bengali</option>
            <option>Kannada</option>
          </select>
        </div>
      </div>

      <div className="border-t border-slate-100 pt-4 space-y-2">
        <p className="label">Notification Preferences</p>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={emailAlerts}
            onChange={(e) => setEmailAlerts(e.target.checked)}
          />
          Email alerts for legal updates and account security
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={appointmentAlerts}
            onChange={(e) => setAppointmentAlerts(e.target.checked)}
          />
          Appointment request & advocate response alerts
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={caseUpdates}
            onChange={(e) => setCaseUpdates(e.target.checked)}
          />
          My Cases status updates
        </label>
      </div>

      {saved && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
          Settings saved successfully!
        </div>
      )}

      <button type="submit" className="btn-primary text-xs px-6 py-2.5">
        Save Account Settings
      </button>
    </form>

    <BillingWorkspacePanel />
    </div>
  );
}
