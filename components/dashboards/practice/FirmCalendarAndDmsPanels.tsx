"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { useState } from "react";
import {
  Calendar,
  Download,
  Plus,
  Trash2,
  FolderOpen,
  Search,
  Upload,
  Eye,
  Lock,
  Share2,
  Archive,
  Sparkles,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { prepareDocumentForBackend } from "@/lib/uploadForSummary";
import { useLanguage } from "@/components/LanguageProvider";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";

interface UnifiedEvent {
  id: string;
  date: string;
  time?: string;
  title: string;
  kind: "hearing" | "appointment" | "meeting" | "deadline";
  subtitle: string;
  reminderEnabled?: boolean;
  deletableEventId?: string;
}

function downloadIcsCalendar(events: UnifiedEvent[]) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//KanoonKOSH//Advocate Practice Calendar//EN",
  ];
  for (const ev of events) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(ev.date)) continue;
    const stamp = ev.date.replace(/-/g, "").slice(0, 8);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.id}@kanoonkosh.in`,
      `DTSTART;VALUE=DATE:${stamp}`,
      `SUMMARY:[${ev.kind.toUpperCase()}] ${ev.title.replace(/\r?\n/g, " ")}`,
      `DESCRIPTION:${ev.subtitle.replace(/\r?\n/g, " ")}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kanoonkosh-practice-calendar-${new Date().toISOString().slice(0, 10)}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function ProfessionalCalendarPanel({
  firmId,
  matters,
  hearings,
  tasks,
  bookings,
}: {
  firmId: string;
  matters: any[];
  hearings: any[];
  tasks: any[];
  bookings: any[];
}) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const calendarEvents = useQuery(api.practice.listFirmCalendarEvents, { firmId: firmId as any });
  const createCalEvent = useMutation(api.practice.createCalendarEvent);
  const deleteCalEvent = useMutation(api.practice.deleteCalendarEvent);
  const createHearing = useMutation(api.practice.createHearing);
  const updateHearingStatus = useMutation(api.practice.updateHearingStatus);

  const [calMode, setCalMode] = useState<"monthly" | "weekly" | "daily">("monthly");
  const [calError, setCalError] = useState<string | null>(null);
  const [renderNowMs] = useState(() => Date.now());
  const [selectedDay, setSelectedDay] = useState(new Date().toISOString().slice(0, 10));
  const [formType, setFormType] = useState<"hearing" | "event">("event");

  // New Internal Meeting / Court Date / Reminder form
  const [evMatterId, setEvMatterId] = useState("");
  const [evTitle, setEvTitle] = useState("");
  const [evKind, setEvKind] = useState<"meeting" | "court_date" | "deadline" | "reminder">("meeting");
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evTime, setEvTime] = useState("10:30");
  const [evLocation, setEvLocation] = useState("");
  const [evReminder, setEvReminder] = useState(true);

  // Court hearing quick form
  const [hearMatterId, setHearMatterId] = useState("");
  const [hearDate, setHearDate] = useState("");
  const [hearCourt, setHearCourt] = useState("");
  const [hearCaseNo, setHearCaseNo] = useState("");
  const [hearPurpose, setHearPurpose] = useState("");

  const unified: UnifiedEvent[] = [
    ...hearings.map((h: any) => ({
      id: `h-${h._id}`,
      date: h.hearingDate,
      title: `${h.matterTitle || "Matter"} — Hearing`,
      kind: "hearing" as const,
      subtitle: `${h.courtName}${h.caseNumber ? ` (${h.caseNumber})` : ""} · ${h.purpose} [${h.status}]`,
      reminderEnabled: true,
    })),
    ...bookings
      .filter((b: any) => b.status === "accepted" && /^\d{4}-\d{2}-\d{2}/.test(b.slot || ""))
      .map((b: any) => ({
        id: `b-${b._id}`,
        date: b.slot.slice(0, 10),
        title: `Client Consultation: ${b.citizenName}`,
        kind: "appointment" as const,
        subtitle: `${b.subject || "Legal Consultation"} · Slot: ${b.slot}`,
        reminderEnabled: true,
      })),
    ...tasks
      .filter((t: any) => t.dueDate && t.status !== "completed")
      .map((t: any) => ({
        id: `t-${t._id}`,
        date: t.dueDate,
        title: `Task Deadline: ${t.title}`,
        kind: "deadline" as const,
        subtitle: `${t.matterTitle || "Firm Task"} · Priority: ${t.priority.toUpperCase()}`,
        reminderEnabled: Boolean(t.reminderAt),
      })),
    ...(calendarEvents ?? []).map((ce: any) => ({
      id: `c-${ce._id}`,
      date: ce.eventDate,
      time: ce.startTime,
      title: ce.title,
      kind: ce.eventType === "deadline" ? ("deadline" as const) : ("meeting" as const),
      subtitle: `${ce.matterTitle}${ce.location ? ` · ${ce.location}` : ""}`,
      reminderEnabled: ce.reminderEnabled,
      deletableEventId: ce._id,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const todayIso = new Date(renderNowMs).toISOString().slice(0, 10);
  const weekAheadIso = new Date(renderNowMs + 7 * 86400000).toISOString().slice(0, 10);
  const monthPrefix = selectedDay.slice(0, 7);

  // Build simple current-month day grid cells
  const [yr, mo] = monthPrefix.split("-").map(Number);
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => {
    const dayStr = String(i + 1).padStart(2, "0");
    return `${monthPrefix}-${dayStr}`;
  });

  const visibleEvents = unified.filter((ev) => {
    if (calMode === "daily") return ev.date === selectedDay;
    if (calMode === "weekly") return ev.date >= todayIso && ev.date <= weekAheadIso;
    return ev.date.startsWith(monthPrefix);
  });

  return (
    <div className="space-y-5">
      {calError && (
        <FriendlyErrorBanner
          error={calError}
          lang={lang}
          onDismiss={() => setCalError(null)}
        />
      )}

      {/* Add Event / Hearing Card */}
      <div className="kanoon-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
              <Calendar size={17} className="text-blue-600 shrink-0" aria-hidden="true" />
              <span>
                {hi
                  ? "एकीकृत प्रैक्टिस कैलेंडर (सुनवाई, परामर्श, बैठक और अंतिम तिथियां)"
                  : "Unified Practice Calendar (Hearings, Client Slots, Meetings & Deadlines)"}
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              {hi
                ? "न्यायालय की तारीखें, क्लाइंट अपॉइंटमेंट्स, आंतरिक बैठकें और समय-सीमाएं एक साथ समन्वयित करें।"
                : "Synchronize court dates, client appointments, internal meetings, and deadlines across your chambers."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadIcsCalendar(unified)}
              className="btn-outline py-1.5 px-3 text-xs inline-flex items-center gap-1"
            >
              <Download size={13} aria-hidden="true" />{" "}
              {hi ? "कैलेंडर सिंक (.ics)" : "Sync Calendar (.ics)"}
            </button>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setFormType("event")}
                className={`rounded-lg px-2.5 py-1 ${formType === "event" ? "bg-[#081a33] text-white" : "text-slate-600"}`}
              >
                {hi ? "+ बैठक / कोर्ट तिथि" : "+ Meeting / Court Date"}
              </button>
              <button
                type="button"
                onClick={() => setFormType("hearing")}
                className={`rounded-lg px-2.5 py-1 ${formType === "hearing" ? "bg-[#081a33] text-white" : "text-slate-600"}`}
              >
                {hi ? "+ सुनवाई दर्ज करें" : "+ Record Hearing"}
              </button>
            </div>
          </div>
        </div>

        {formType === "event" ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!evTitle.trim() || !evDate) return;
              setCalError(null);
              try {
                await createCalEvent({
                  firmId: firmId as any,
                  matterId: evMatterId ? (evMatterId as any) : undefined,
                  title: evTitle,
                  eventType: evKind,
                  eventDate: evDate,
                  startTime: evTime || undefined,
                  location: evLocation || undefined,
                  reminderEnabled: evReminder,
                });
                setEvTitle("");
                setEvLocation("");
              } catch (err) {
                setCalError(toUserFriendlyError(err));
              }
            }}
            className="grid gap-2.5 sm:grid-cols-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
          >
            <input
              required
              className="input text-xs bg-white sm:col-span-2"
              placeholder={
                hi
                  ? "इवेंट शीर्षक (जैसे क्लाइंट रणनीति बैठक / फाइलिंग)"
                  : "Event title (e.g. Client Strategy Briefing / Filing Mentioning)"
              }
              aria-label={hi ? "इवेंट शीर्षक" : "Event title"}
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
            />
            <select
              aria-label={hi ? "इवेंट प्रकार" : "Event type"}
              className="input text-xs bg-white"
              value={evKind}
              onChange={(e) => setEvKind(e.target.value as any)}
            >
              <option value="meeting">{hi ? "आंतरिक / क्लाइंट बैठक" : "Internal / Client Meeting"}</option>
              <option value="court_date">{hi ? "कोर्ट मेंशनिंग / तिथि" : "Court Mentioning / Date"}</option>
              <option value="deadline">{hi ? "वैधानिक अंतिम तिथि" : "Statutory Deadline"}</option>
              <option value="reminder">{hi ? "स्वचालित अनुस्मारक" : "Automated Reminder"}</option>
            </select>
            <select
              aria-label={hi ? "संबंधित मामला" : "Related matter"}
              className="input text-xs bg-white"
              value={evMatterId}
              onChange={(e) => setEvMatterId(e.target.value)}
            >
              <option value="">{hi ? "सामान्य चैंबर इवेंट" : "General Chambers Event"}</option>
              {matters.map((m: any) => (
                <option key={m._id} value={m._id}>{m.title}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <input type="date" required aria-label={hi ? "इवेंट तिथि" : "Event date"} className="input text-xs bg-white flex-1" value={evDate} onChange={(e) => setEvDate(e.target.value)} />
              <input type="time" aria-label={hi ? "समय" : "Event time"} className="input text-xs bg-white w-28" value={evTime} onChange={(e) => setEvTime(e.target.value)} />
            </div>
            <input
              className="input text-xs bg-white"
              placeholder={hi ? "कोर्ट रूम / कार्यालय / वीडियो लिंक" : "Court Room / Office / Video Link"}
              aria-label={hi ? "स्थान या लिंक" : "Location or link"}
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
            />
            <label className="flex items-center gap-2 font-semibold text-slate-700 sm:col-span-2 cursor-pointer">
              <input type="checkbox" checked={evReminder} onChange={(e) => setEvReminder(e.target.checked)} />
              <span>{hi ? "स्वचालित शेड्यूल अनुस्मारक सक्रिय करें" : "Enable automated schedule reminder"}</span>
            </label>
            <button type="submit" className="btn-primary py-2 text-xs">
              <Plus size={13} aria-hidden="true" /> {hi ? "कैलेंडर में जोड़ें" : "Add to Calendar"}
            </button>
          </form>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!hearMatterId || !hearDate || !hearCourt.trim() || !hearPurpose.trim()) return;
              setCalError(null);
              try {
                await createHearing({
                  firmId: firmId as any,
                  matterId: hearMatterId as any,
                  hearingDate: hearDate,
                  courtName: hearCourt,
                  caseNumber: hearCaseNo || undefined,
                  purpose: hearPurpose,
                });
                setHearDate("");
                setHearCourt("");
                setHearCaseNo("");
                setHearPurpose("");
              } catch (err) {
                setCalError(toUserFriendlyError(err));
              }
            }}
            className="grid gap-2.5 sm:grid-cols-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
          >
            <select required aria-label={hi ? "मामला चुनें" : "Select Matter"} className="input text-xs bg-white" value={hearMatterId} onChange={(e) => setHearMatterId(e.target.value)}>
              <option value="">{hi ? "-- मामला चुनें --" : "-- Select Matter --"}</option>
              {matters.map((m: any) => <option key={m._id} value={m._id}>{m.title}</option>)}
            </select>
            <input type="date" required aria-label={hi ? "सुनवाई तिथि" : "Hearing date"} className="input text-xs bg-white" value={hearDate} onChange={(e) => setHearDate(e.target.value)} />
            <input required aria-label={hi ? "न्यायालय का नाम" : "Court Name"} className="input text-xs bg-white" placeholder={hi ? "न्यायालय का नाम" : "Court Name"} value={hearCourt} onChange={(e) => setHearCourt(e.target.value)} />
            <input aria-label={hi ? "केस / CNR संख्या" : "Case / CNR Number"} className="input text-xs bg-white" placeholder={hi ? "केस / CNR संख्या" : "Case / CNR Number"} value={hearCaseNo} onChange={(e) => setHearCaseNo(e.target.value)} />
            <input required aria-label={hi ? "सुनवाई का चरण / उद्देश्य" : "Hearing Stage / Purpose"} className="input text-xs bg-white sm:col-span-2" placeholder={hi ? "सुनवाई का चरण / उद्देश्य" : "Hearing Stage / Purpose"} value={hearPurpose} onChange={(e) => setHearPurpose(e.target.value)} />
            <button type="submit" className="btn-primary py-2 text-xs sm:col-span-3">
              {hi ? "कोर्ट सुनवाई दर्ज करें" : "Record Court Hearing"}
            </button>
          </form>
        )}
      </div>

      {/* Calendar View Switcher + Interactive Grid */}
      <div className="kanoon-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label={hi ? "कैलेंडर दिनांक चुनें" : "Select calendar date"}
              className="input text-xs w-40 py-1.5"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
            />
            <span className="text-xs text-slate-500 font-semibold">
              {visibleEvents.length}{" "}
              {hi
                ? "निर्धारित प्रविष्टियां"
                : `scheduled item${visibleEvents.length === 1 ? "" : "s"}`}
            </span>
          </div>
          <div className="flex gap-1.5" role="tablist" aria-label={hi ? "कैलेंडर दृश्य" : "Calendar view"}>
            {(["monthly", "weekly", "daily"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={calMode === mode}
                onClick={() => setCalMode(mode)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize ${
                  calMode === mode ? "bg-[#081a33] text-white" : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {hi
                  ? mode === "monthly"
                    ? "मासिक"
                    : mode === "weekly"
                      ? "साप्ताहिक"
                      : "दैनिक"
                  : `${mode} View`}
              </button>
            ))}
          </div>
        </div>

        {calMode === "monthly" && (
          <div className="grid grid-cols-7 gap-1.5 text-xs">
            {monthDays.map((day) => {
              const dayEvents = unified.filter((u) => u.date === day);
              const isSelected = day === selectedDay;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    setSelectedDay(day);
                    setCalMode("daily");
                  }}
                  className={`min-h-[64px] rounded-xl border p-1.5 text-left transition ${
                    isSelected
                      ? "border-blue-500 bg-blue-50/70"
                      : "border-slate-100 bg-slate-50 hover:bg-white"
                  }`}
                >
                  <span className="text-[11px] font-black text-[#081a33]">{day.slice(-2)}</span>
                  <div className="mt-1 space-y-0.5">
                    {dayEvents.slice(0, 2).map((de) => (
                      <div
                        key={de.id}
                        className={`truncate rounded px-1 text-[9px] font-bold ${
                          de.kind === "hearing"
                            ? "bg-amber-100 text-amber-900"
                            : de.kind === "appointment"
                              ? "bg-emerald-100 text-emerald-900"
                              : de.kind === "deadline"
                                ? "bg-rose-100 text-rose-900"
                                : "bg-blue-100 text-blue-900"
                        }`}
                      >
                        {de.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <span className="text-[9px] font-bold text-slate-500">+{dayEvents.length - 2} more</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-2">
          {visibleEvents.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              {hi
                ? "इस दृश्य में कोई सुनवाई, अपॉइंटमेंट, बैठक या अंतिम तिथि निर्धारित नहीं है।"
                : `No hearings, appointments, meetings, or deadlines in this ${calMode} view.`}
            </p>
          ) : (
            visibleEvents.map((ev) => (
              <div key={ev.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge text-[10px] font-bold">{ev.date}{ev.time ? ` ${ev.time}` : ""}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        ev.kind === "hearing"
                          ? "bg-amber-100 text-amber-800"
                          : ev.kind === "appointment"
                            ? "bg-emerald-100 text-emerald-800"
                            : ev.kind === "deadline"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {hi
                        ? ev.kind === "hearing"
                          ? "सुनवाई"
                          : ev.kind === "appointment"
                            ? "परामर्श"
                            : ev.kind === "deadline"
                              ? "अंतिम तिथि"
                              : "बैठक"
                        : ev.kind}
                    </span>
                    {ev.reminderEnabled && (
                      <span className="text-[10px] font-semibold text-emerald-700">
                        {hi ? "रिमाइंडर सक्रिय" : "Reminder Active"}
                      </span>
                    )}
                  </div>
                  <p className="font-black text-[#081a33] mt-1">{ev.title}</p>
                  <p className="text-slate-600">{ev.subtitle}</p>
                </div>
                {ev.deletableEventId && (
                  <button
                    type="button"
                    aria-label={hi ? "कैलेंडर प्रविष्टि हटाएं" : "Delete calendar event"}
                    title={hi ? "हटाएं" : "Delete"}
                    onClick={() => void deleteCalEvent({ eventId: ev.deletableEventId as any })}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {/* Hearing Status Quick Table */}
        {hearings.length > 0 && (
          <div className="border-t border-slate-200 pt-3 space-y-2">
            <p className="text-[11px] font-black uppercase text-slate-500">
              {hi ? "न्यायालय सुनवाई स्थिति ट्रैकर" : "Court Hearing Status Tracker"}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {hearings.slice(0, 6).map((h: any) => (
                <div key={h._id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[#081a33] truncate">{h.matterTitle} · {h.hearingDate}</p>
                    <p className="text-[11px] text-slate-500 truncate">{h.courtName} — {h.purpose}</p>
                  </div>
                  <select
                    aria-label={hi ? `${h.matterTitle} सुनवाई स्थिति` : `Hearing status for ${h.matterTitle}`}
                    className="input py-1 text-[11px] w-auto"
                    value={h.status}
                    onChange={(e) =>
                      void updateHearingStatus({ hearingId: h._id, status: e.target.value as any })
                    }
                  >
                    <option value="upcoming">{hi ? "आगामी" : "Upcoming"}</option>
                    <option value="completed">{hi ? "पूर्ण" : "Completed"}</option>
                    <option value="adjourned">{hi ? "स्थगित" : "Adjourned"}</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function FirmDocumentManagementPanel({
  firmId,
  matters,
}: {
  firmId: string;
  matters: any[];
}) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const [matterFilter, setMatterFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const docs = useQuery(api.practice.listFirmDocuments, {
    firmId: firmId as any,
    matterId: matterFilter ? (matterFilter as any) : undefined,
    includeArchived: showArchived,
    search: search.trim() || undefined,
  });

  const genUrl = useMutation(api.practice.generateDocUploadUrl);
  const addDoc = useMutation(api.practice.addFirmDocument);
  const updateDocMeta = useMutation(api.practice.updateFirmDocumentMeta);
  const deleteDoc = useMutation(api.practice.deleteFirmDocument);
  const analyzeDocument = useAction(api.summarizer.analyzeDocument);

  const [uploadMatterId, setUploadMatterId] = useState("");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadType, setUploadType] = useState("pleading");
  const [sharingPerm, setSharingPerm] = useState<"firm_only" | "shared_client">("firm_only");
  const [busy, setBusy] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [aiResult, setAiResult] = useState<{ docId: string; summary: string; riskLevel: string } | null>(null);
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);

  async function handleFileUpload(file: File, parentDocId?: string, overrideMatterId?: string, overrideTitle?: string) {
    const targetMatter = overrideMatterId || uploadMatterId || matters[0]?._id;
    setDocError(null);
    if (!targetMatter) {
      setDocError(
        hi
          ? "केस दस्तावेज़ सहेजने के लिए पहले एक मामला चुनें या बनाएं।"
          : "Create or select a Matter first to store case documents.",
      );
      return;
    }
    setBusy(true);
    try {
      const prepared = await prepareDocumentForBackend(file, {
        generateUploadUrl: genUrl,
      });
      await addDoc({
        firmId: firmId as any,
        matterId: targetMatter as any,
        title: (overrideTitle || uploadTitle || file.name.replace(/\.[^.]+$/, "")).trim(),
        fileName: file.name,
        type: uploadType,
        storageId: prepared.storageId as any,
        extractedTextStorageId: prepared.extractedTextStorageId as any,
        ocrText: prepared.inlineText,
        sharingPermission: sharingPerm,
        parentDocId: parentDocId as any,
      });
      setUploadTitle("");
    } catch (err) {
      setDocError(
        toUserFriendlyError(
          err,
          hi
            ? "दस्तावेज़ अपलोड नहीं हो सका। कृपया पुनः प्रयास करें।"
            : "Could not upload document. Please try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="kanoon-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-[#081a33] flex items-center gap-2">
              <FolderOpen size={17} className="text-blue-600 shrink-0" aria-hidden="true" />
              <span>
                {hi
                  ? "उन्नत कानूनी दस्तावेज़ प्रबंधन प्रणाली (DMS)"
                  : "Advanced Legal Document Management System (DMS)"}
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              {hi
                ? "मामले के अनुसार दस्तावेज़ संग्रह, संस्करण इतिहास, साझाकरण अनुमतियां, टिप्पणियां और AI संक्षिप्त विश्लेषण।"
                : "Matter-wise document storage, versioning, sharing permissions, annotations, AI statutory brief analysis, and archiving."}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            <span>{hi ? "संग्रहीत दस्तावेज़ दिखाएं" : "Include Archived Documents"}</span>
          </label>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-4">
          <select aria-label={hi ? "मामला चुनें" : "Select Matter"} className="input text-xs" value={uploadMatterId} onChange={(e) => setUploadMatterId(e.target.value)}>
            <option value="">{hi ? "मामला चुनें..." : "Select Matter..."}</option>
            {matters.map((m: any) => (
              <option key={m._id} value={m._id}>{m.title}</option>
            ))}
          </select>
          <select aria-label={hi ? "दस्तावेज़ प्रकार" : "Document type"} className="input text-xs" value={uploadType} onChange={(e) => setUploadType(e.target.value)}>
            <option value="pleading">{hi ? "याचिका / वाद-पत्र" : "Pleading / Petition"}</option>
            <option value="notice">{hi ? "कानूनी नोटिस" : "Legal Notice"}</option>
            <option value="evidence">{hi ? "दस्तावेज़ी साक्ष्य" : "Documentary Evidence"}</option>
            <option value="contract">{hi ? "अनुबंध / समझौता" : "Contract / Agreement"}</option>
            <option value="judgment">{hi ? "न्यायालय आदेश / निर्णय" : "Court Order / Judgment"}</option>
            <option value="client_id">{hi ? "क्लाइंट KYC / वकालतनामा" : "Client KYC / Vakalatnama"}</option>
          </select>
          <select
            aria-label={hi ? "साझाकरण अनुमति" : "Sharing permission"}
            className="input text-xs"
            value={sharingPerm}
            onChange={(e) => setSharingPerm(e.target.value as any)}
          >
            <option value="firm_only">{hi ? "अनुमति: केवल फर्म व वकील" : "Permission: Firm & Counsel Only"}</option>
            <option value="shared_client">{hi ? "अनुमति: क्लाइंट के साथ साझा" : "Permission: Shared with Client"}</option>
          </select>
          <input
            className="input text-xs"
            placeholder={hi ? "दस्तावेज़ शीर्षक (वैकल्पिक)" : "Document Title (Optional)"}
            aria-label={hi ? "दस्तावेज़ शीर्षक" : "Document Title"}
            value={uploadTitle}
            onChange={(e) => setUploadTitle(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="btn-primary py-2 px-4 text-xs cursor-pointer inline-flex items-center gap-1.5">
            {busy ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : <Upload size={13} aria-hidden="true" />}
            <span>
              {busy
                ? hi
                  ? "अपलोड और इंडेक्स हो रहा है..."
                  : "Uploading & Indexing..."
                : hi
                  ? "दस्तावेज़ अपलोड करें"
                  : "Upload Document"}
            </span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt,image/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
                e.target.value = "";
              }}
            />
          </label>

          <div className="flex flex-wrap gap-2 flex-1 max-w-xl">
            <select
              aria-label={hi ? "मामले के अनुसार फ़िल्टर करें" : "Filter by matter"}
              className="input text-xs w-44"
              value={matterFilter}
              onChange={(e) => setMatterFilter(e.target.value)}
            >
              <option value="">{hi ? "सभी मामले" : "All Matters"}</option>
              {matters.map((m: any) => (
                <option key={m._id} value={m._id}>{m.title}</option>
              ))}
            </select>
            <div className="relative flex-1 min-w-[180px]">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                className="input !pl-8 text-xs"
                placeholder={hi ? "शीर्षक, श्रेणी, टिप्पणी या पाठ खोजें..." : "Search title, category, annotation, text..."}
                aria-label={hi ? "दस्तावेज़ खोजें" : "Search documents"}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
        {docError && (
          <FriendlyErrorBanner
            error={docError}
            lang={lang}
            onDismiss={() => setDocError(null)}
          />
        )}
      </div>

      {/* Document List */}
      <div className="space-y-3">
        {!docs || docs.length === 0 ? (
          <div className="kanoon-card text-center py-10 text-xs text-slate-500">
            {hi
              ? "इस फ़िल्टर में कोई दस्तावेज़ नहीं मिला। ऊपर याचिका, साक्ष्य, नोटिस या अनुबंध अपलोड करें।"
              : "No documents match your filter. Upload pleadings, evidence, notices, or contracts above."}
          </div>
        ) : (
          docs.map((d: any) => (
            <div key={d._id} className="kanoon-card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge text-[10px] uppercase">{d.type}</span>
                    <span className="badge-gold text-[10px]">v{d.versionNumber ?? 1}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold inline-flex items-center gap-1 ${
                        d.sharingPermission === "shared_client"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {d.sharingPermission === "shared_client" ? <Share2 size={10} /> : <Lock size={10} />}
                      {d.sharingPermission === "shared_client"
                        ? hi
                          ? "क्लाइंट के साथ साझा"
                          : "Shared with Client"
                        : hi
                          ? "केवल फर्म"
                          : "Firm Only"}
                    </span>
                    {d.archived && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        {hi ? "संग्रहीत" : "Archived"}
                      </span>
                    )}
                  </div>
                  <h4 className="mt-1.5 text-sm font-black text-[#081a33]">
                    {d.title || d.fileName || (hi ? "कानूनी दस्तावेज़" : "Legal Document")}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {hi ? "मामला:" : "Matter:"} <strong>{d.matterTitle}</strong>
                    {d.clientName ? ` · ${hi ? "क्लाइंट:" : "Client:"} ${d.clientName}` : ""}
                    {d.fileName ? ` · ${d.fileName}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {d.ocrText && (
                    <button
                      type="button"
                      onClick={() => setPreviewDocId(previewDocId === d._id ? null : d._id)}
                      className="btn-outline py-1 px-2.5 text-[11px] inline-flex items-center gap-1"
                    >
                      <Eye size={12} aria-hidden="true" />{" "}
                      {previewDocId === d._id
                        ? hi
                          ? "बंद करें"
                          : "Hide"
                        : hi
                          ? "पूर्वावलोकन"
                          : "Preview"}
                    </button>
                  )}
                  {(d.ocrText || d.extractedTextStorageId) && (
                    <button
                      type="button"
                      disabled={aiBusyId === d._id}
                      onClick={async () => {
                        setAiBusyId(d._id);
                        setDocError(null);
                        try {
                          const res = await analyzeDocument({
                            title: d.title || d.fileName || "Matter Document",
                            fileName: d.fileName,
                            extractedTextStorageId: d.extractedTextStorageId,
                            text: d.ocrText,
                            mode: "advocate",
                            explanationLanguage: hi ? "HI" : "EN",
                          });
                          setAiResult({
                            docId: d._id,
                            summary: res.summary,
                            riskLevel: res.riskLevel,
                          });
                        } catch (err) {
                          setDocError(toUserFriendlyError(err));
                        } finally {
                          setAiBusyId(null);
                        }
                      }}
                      className="btn-outline py-1 px-2.5 text-[11px] inline-flex items-center gap-1"
                    >
                      <Sparkles size={12} aria-hidden="true" />{" "}
                      {aiBusyId === d._id
                        ? hi
                          ? "विश्लेषण हो रहा है..."
                          : "Analyzing..."
                        : hi
                          ? "AI विश्लेषण"
                          : "AI Analyze"}
                    </button>
                  )}
                  {d.fileUrl && (
                    <a
                      href={d.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline py-1 px-2.5 text-[11px] inline-flex items-center gap-1"
                    >
                      <Download size={12} aria-hidden="true" /> {hi ? "डाउनलोड" : "Download"}
                    </a>
                  )}
                  <label className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700">
                    {hi ? "+ नया संस्करण" : "+ New Version"}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f, d._id, d.matterId, d.title || f.name);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      void updateDocMeta({
                        docId: d._id,
                        sharingPermission:
                          d.sharingPermission === "shared_client" ? "firm_only" : "shared_client",
                      })
                    }
                    className="btn-ghost py-1 px-2 text-[11px]"
                    title={hi ? "साझाकरण अनुमति बदलें" : "Toggle Sharing Permission"}
                    aria-label={hi ? "साझाकरण अनुमति बदलें" : "Toggle Sharing Permission"}
                  >
                    <Share2 size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void updateDocMeta({ docId: d._id, archived: !d.archived })}
                    className="btn-ghost py-1 px-2 text-[11px]"
                    title={
                      d.archived
                        ? hi
                          ? "दस्तावेज़ पुनर्स्थापित करें"
                          : "Restore Document"
                        : hi
                          ? "दस्तावेज़ संग्रहीत करें"
                          : "Archive Document"
                    }
                    aria-label={
                      d.archived
                        ? hi
                          ? "दस्तावेज़ पुनर्स्थापित करें"
                          : "Restore Document"
                        : hi
                          ? "दस्तावेज़ संग्रहीत करें"
                          : "Archive Document"
                    }
                  >
                    <Archive size={12} />
                  </button>
                  <button
                    type="button"
                    aria-label={hi ? "दस्तावेज़ हटाएं" : "Delete Document"}
                    title={hi ? "दस्तावेज़ हटाएं" : "Delete Document"}
                    onClick={() => void deleteDoc({ docId: d._id })}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {previewDocId === d._id && d.ocrText && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 whitespace-pre-wrap max-h-44 overflow-y-auto">
                  {d.ocrText}
                </div>
              )}

              {aiResult && aiResult.docId === d._id && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs space-y-1">
                  <p className="font-black text-[#081a33]">
                    {hi ? "AI दस्तावेज़ विश्लेषण" : "AI Document Analysis"} ({aiResult.riskLevel})
                  </p>
                  <p className="text-slate-700">{aiResult.summary}</p>
                </div>
              )}

              <div className="flex gap-2">
                <input
                  className="input text-xs flex-1 py-1.5"
                  placeholder={
                    hi
                      ? "अधिवक्ता दस्तावेज़ टिप्पणी / प्रदर्श चिह्न..."
                      : "Advocate document annotation / exhibit marking..."
                  }
                  aria-label={hi ? "दस्तावेज़ टिप्पणी" : "Document annotation"}
                  value={noteDrafts[d._id] ?? d.annotations ?? ""}
                  onChange={(e) => setNoteDrafts({ ...noteDrafts, [d._id]: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() =>
                    void updateDocMeta({
                      docId: d._id,
                      annotations: noteDrafts[d._id] ?? d.annotations ?? "",
                    })
                  }
                  className="btn-outline py-1 px-3 text-[11px] inline-flex items-center gap-1"
                >
                  <MessageSquare size={11} aria-hidden="true" />{" "}
                  {hi ? "टिप्पणी सहेजें" : "Save Annotation"}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
