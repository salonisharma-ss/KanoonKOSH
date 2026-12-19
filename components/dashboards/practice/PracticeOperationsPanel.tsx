"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import {
  Briefcase,
  CheckSquare,
  Calendar,
  IndianRupee,
  Clock,
  Lock,
  MessageSquare,
  Plus,
  Trash2,
  ArrowRight,
  UserPlus,
  Phone,
  CheckCircle2,
  FileCheck2,
  Download,
  Send,
  FolderOpen,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";
import ClientProfileDrawer from "@/components/dashboards/practice/ClientProfileDrawer";
import {
  FirmDocumentManagementPanel,
  ProfessionalCalendarPanel,
} from "@/components/dashboards/practice/FirmCalendarAndDmsPanels";

type PracticeSubTab = "crm" | "tasks" | "hearings" | "documents" | "billing" | "workspace";

export default function PracticeOperationsPanel({ firmId }: { firmId: string }) {
  const [subTab, setSubTab] = useState<PracticeSubTab>("crm");

  const clients = useQuery(api.crm.listClients, { firmId: firmId as any });
  const matters = useQuery(api.crm.listMatters, { firmId: firmId as any });
  const tasks = useQuery(api.practice.listFirmTasks, { firmId: firmId as any });
  const hearings = useQuery(api.practice.listFirmHearings, { firmId: firmId as any });
  const invoices = useQuery(api.practice.listFirmInvoices, { firmId: firmId as any });
  const timeEntries = useQuery(api.practice.listTimeEntries, { firmId: firmId as any });
  const onboardings = useQuery(api.practice.listClientOnboardings, { firmId: firmId as any });
  const bookings = useQuery(api.marketplace.myBookingsAsLawyer);
  const taxonomy = useQuery(api.intake.taxonomy);

  const createClient = useMutation(api.crm.createClient);
  const createMatter = useMutation(api.crm.createMatter);
  const updateMatterStatus = useMutation(api.crm.updateMatterStatus);
  const closeMatter = useMutation(api.practice.closeMatterAndGenerateReport);
  const submitOnboarding = useMutation(api.practice.submitClientOnboarding);
  const createTask = useMutation(api.practice.createTask);
  const updateTaskStatus = useMutation(api.practice.updateTaskStatus);
  const deleteTask = useMutation(api.practice.deleteTask);
  const createHearing = useMutation(api.practice.createHearing);
  const updateHearingStatus = useMutation(api.practice.updateHearingStatus);
  const createInvoice = useMutation(api.practice.createInvoice);
  const updateInvoiceStatus = useMutation(api.practice.updateInvoiceStatus);
  const logTime = useMutation(api.practice.logTimeEntry);
  const deleteTime = useMutation(api.practice.deleteTimeEntry);

  // CRM State
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientCity, setClientCity] = useState("");
  const [addingClient, setAddingClient] = useState(false);
  const [openClientId, setOpenClientId] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(false);
  const [wizClientId, setWizClientId] = useState("");
  const [wizCat, setWizCat] = useState("");
  const [wizSub, setWizSub] = useState("");
  const [wizTitle, setWizTitle] = useState("");
  const [wizSummary, setWizSummary] = useState("");
  const [wizHearing, setWizHearing] = useState("");
  const [wizCourt, setWizCourt] = useState("");
  const [wizCaseNo, setWizCaseNo] = useState("");
  const [wizOpposingParty, setWizOpposingParty] = useState("");
  const [wizOpposingCounsel, setWizOpposingCounsel] = useState("");
  const [closingMatter, setClosingMatter] = useState<any | null>(null);
  const [closureNotes, setClosureNotes] = useState("");

  // Client Onboarding Form
  const [onbClientId, setOnbClientId] = useState("");
  const [onbMatterType, setOnbMatterType] = useState("Civil / Property");
  const [onbFacts, setOnbFacts] = useState("");
  const [onbChecks, setOnbChecks] = useState<string[]>([
    "Client Identity & Address Proof",
    "Signed Vakalatnama",
  ]);

  // Task Form
  const [taskTitle, setTaskTitle] = useState("");
  const [taskMatterId, setTaskMatterId] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [taskReminder, setTaskReminder] = useState("");
  const [taskStage, setTaskStage] = useState<
    "research" | "drafting" | "filing" | "hearing" | "client_followup"
  >("research");
  const [taskPriority, setTaskPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [taskFilter, setTaskFilter] = useState<"all" | "pending" | "completed">("all");

  // Hearing + Calendar View
  const [calMode, setCalMode] = useState<"monthly" | "weekly" | "daily">("monthly");
  const [hearMatterId, setHearMatterId] = useState("");
  const [hearDate, setHearDate] = useState("");
  const [hearCourt, setHearCourt] = useState("");
  const [hearCaseNo, setHearCaseNo] = useState("");
  const [hearPurpose, setHearPurpose] = useState("");
  const [hearNextAction, setHearNextAction] = useState("");

  // Billing + Time Tracking
  const [invMatterId, setInvMatterId] = useState("");
  const [invTitle, setInvTitle] = useState("");
  const [invAmount, setInvAmount] = useState("");
  const [invTax, setInvTax] = useState("0");
  const [invDue, setInvDue] = useState("");

  const [timeMatterId, setTimeMatterId] = useState("");
  const [timeType, setTimeType] = useState<
    "research" | "drafting" | "hearing" | "consultation" | "filing"
  >("research");
  const [timeMinutes, setTimeMinutes] = useState("60");
  const [timeDesc, setTimeDesc] = useState("");
  const [timeDate, setTimeDate] = useState(new Date().toISOString().slice(0, 10));

  // Matter Notes & Communication Workspace
  const [selectedMatterId, setSelectedMatterId] = useState("");
  const [renderNowMs] = useState(() => Date.now());
  const activeMatterId = selectedMatterId || matters?.[0]?._id || "";

  const catObj = taxonomy?.find((c: any) => c.key === wizCat);

  const todayIso = new Date(renderNowMs).toISOString().slice(0, 10);
  const weekAheadIso = new Date(renderNowMs + 7 * 86400000).toISOString().slice(0, 10);
  const monthPrefix = todayIso.slice(0, 7);

  const filteredHearingsByCalendar = (hearings ?? []).filter((h: any) => {
    if (calMode === "daily") return h.hearingDate === todayIso;
    if (calMode === "weekly") return h.hearingDate >= todayIso && h.hearingDate <= weekAheadIso;
    return h.hearingDate.startsWith(monthPrefix) || h.status === "upcoming";
  });

  return (
    <div className="space-y-5">
      {/* Sub-Navigation Pills */}
      <div className="kanoon-card p-2.5 flex flex-wrap gap-1.5">
        {(
          [
            { id: "crm", label: `Clients & Matters (${matters?.length ?? 0})`, icon: Briefcase },
            { id: "tasks", label: `Tasks & Workflow (${(tasks ?? []).filter((t: any) => t.status !== "completed").length})`, icon: CheckSquare },
            { id: "hearings", label: `Pro Calendar (${hearings?.length ?? 0})`, icon: Calendar },
            { id: "documents", label: "Legal Docs (DMS)", icon: FolderOpen },
            { id: "billing", label: `Billing & Time (${invoices?.length ?? 0})`, icon: IndianRupee },
            { id: "workspace", label: "Notes & Client Comms", icon: Lock },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#081a33] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#081a33]"
              }`}
            >
              <Icon size={14} className={active ? "text-amber-300" : "text-slate-400"} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUBTAB 1: CRM, ONBOARDING, MATTERS & CLOSURE */}
      {subTab === "crm" && (
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="xl:col-span-5 space-y-5">
            {/* Clients */}
            <section className="kanoon-card space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="section-label">CLIENT CRM</p>
                  <h3 className="text-base font-black text-[#081a33]">
                    Chambers Clients ({clients?.length ?? 0})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAddingClient(!addingClient)}
                  className="btn-outline py-1.5 px-3 text-xs"
                >
                  <UserPlus size={13} /> {addingClient ? "Close" : "Add Client"}
                </button>
              </div>

              {addingClient && (
                <form
                  className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!clientName.trim()) return;
                    await createClient({
                      firmId: firmId as any,
                      name: clientName.trim(),
                      phone: clientPhone.trim() || undefined,
                      email: clientEmail.trim() || undefined,
                      city: clientCity.trim() || undefined,
                    });
                    setClientName("");
                    setClientPhone("");
                    setClientEmail("");
                    setClientCity("");
                    setAddingClient(false);
                  }}
                >
                  <input
                    required
                    className="input text-xs"
                    placeholder="Client Full Name"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                  />
                  <div className="grid gap-2 grid-cols-2">
                    <input
                      className="input text-xs"
                      placeholder="Phone"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                    />
                    <input
                      className="input text-xs"
                      placeholder="City"
                      value={clientCity}
                      onChange={(e) => setClientCity(e.target.value)}
                    />
                  </div>
                  <input
                    type="email"
                    className="input text-xs"
                    placeholder="Email (Optional)"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                  />
                  <button type="submit" className="btn-primary text-xs w-full">
                    Save Client Record
                  </button>
                </form>
              )}

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {clients?.map((c: any) => (
                  <div
                    key={c._id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenClientId(c._id)}
                      className="text-left flex-1 hover:text-blue-700"
                    >
                      <p className="font-bold text-[#081a33]">{c.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {[c.city, c.phone, c.email].filter(Boolean).join(" · ") || "Click for 360° profile"}
                      </p>
                    </button>
                    {c.phone && (
                      <a href={`tel:${c.phone}`} className="text-blue-600 p-1">
                        <Phone size={13} />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Structured Client Onboarding */}
            <section className="kanoon-card space-y-3">
              <h3 className="text-sm font-black text-[#081a33]">Structured Client Onboarding</h3>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!onbClientId || !onbFacts.trim()) return;
                  await submitOnboarding({
                    firmId: firmId as any,
                    clientId: onbClientId as any,
                    matterType: onbMatterType,
                    factsSummary: onbFacts,
                    checklistCompleted: onbChecks,
                  });
                  setOnbFacts("");
                }}
                className="space-y-2.5"
              >
                <select
                  required
                  className="input text-xs"
                  value={onbClientId}
                  onChange={(e) => setOnbClientId(e.target.value)}
                >
                  <option value="">-- Select Client for Onboarding --</option>
                  {clients?.map((c: any) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  className="input text-xs"
                  placeholder="Matter Domain"
                  value={onbMatterType}
                  onChange={(e) => setOnbMatterType(e.target.value)}
                />
                <textarea
                  required
                  rows={2}
                  className="input text-xs"
                  placeholder="Structured intake facts & document verification notes..."
                  value={onbFacts}
                  onChange={(e) => setOnbFacts(e.target.value)}
                />
                <div className="space-y-1 text-[11px] text-slate-700">
                  {[
                    "Client Identity & Address Proof",
                    "Signed Vakalatnama",
                    "Primary Notice / Agreement Copy",
                  ].map((item) => (
                    <label key={item} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={onbChecks.includes(item)}
                        onChange={() =>
                          setOnbChecks((prev) =>
                            prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
                          )
                        }
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
                <button type="submit" className="btn-primary text-xs w-full">
                  Complete Client Onboarding
                </button>
              </form>

              {onboardings && onboardings.length > 0 && (
                <div className="border-t border-slate-100 pt-2 space-y-1.5 text-[11px]">
                  {onboardings.slice(0, 3).map((o: any) => (
                    <div key={o._id} className="flex items-center justify-between text-slate-600">
                      <span className="font-bold text-[#081a33]">{o.fullName}</span>
                      <span className="badge-success text-[10px] uppercase">{o.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Matters & Closure */}
          <div className="xl:col-span-7 kanoon-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="section-label">MATTER PIPELINE</p>
                <h3 className="text-base font-black text-[#081a33]">
                  Active &amp; Closed Matters ({matters?.length ?? 0})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWizard(!showWizard)}
                className="btn-primary py-1.5 px-3 text-xs"
              >
                <Plus size={13} /> {showWizard ? "Close Wizard" : "New Matter Intake"}
              </button>
            </div>

            {showWizard && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!wizClientId || !wizCat || !wizSub) return;
                  await createMatter({
                    firmId: firmId as any,
                    clientId: wizClientId as any,
                    title: wizTitle.trim() || `${wizCat} - ${wizSub}`,
                    category: wizCat,
                    subcategory: wizSub,
                    summaryText: wizSummary,
                    nextHearingDate: wizHearing || undefined,
                    courtName: wizCourt || undefined,
                    caseNumber: wizCaseNo || undefined,
                    opposingParty: wizOpposingParty || undefined,
                    opposingCounsel: wizOpposingCounsel || undefined,
                  });
                  setWizTitle("");
                  setWizSummary("");
                  setWizHearing("");
                  setWizCourt("");
                  setWizCaseNo("");
                  setWizOpposingParty("");
                  setWizOpposingCounsel("");
                  setShowWizard(false);
                }}
                className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 space-y-2.5"
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <select required className="input text-xs" value={wizClientId} onChange={(e) => setWizClientId(e.target.value)}>
                    <option value="">-- Choose Client --</option>
                    {clients?.map((c: any) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                  <input type="date" className="input text-xs" value={wizHearing} onChange={(e) => setWizHearing(e.target.value)} />
                  <select required className="input text-xs" value={wizCat} onChange={(e) => { setWizCat(e.target.value); setWizSub(""); }}>
                    <option value="">-- Category --</option>
                    {taxonomy?.map((c: any) => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                  <select required className="input text-xs" value={wizSub} onChange={(e) => setWizSub(e.target.value)} disabled={!wizCat}>
                    <option value="">-- Sub-category --</option>
                    {catObj?.subcategories.map((s: any) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </select>
                  <input className="input text-xs" placeholder="Court / Forum (Optional)" value={wizCourt} onChange={(e) => setWizCourt(e.target.value)} />
                  <input className="input text-xs" placeholder="Case / CNR No. (Optional)" value={wizCaseNo} onChange={(e) => setWizCaseNo(e.target.value)} />
                  <input className="input text-xs" placeholder="Opposing Party Name" value={wizOpposingParty} onChange={(e) => setWizOpposingParty(e.target.value)} />
                  <input className="input text-xs" placeholder="Opposing Counsel (Optional)" value={wizOpposingCounsel} onChange={(e) => setWizOpposingCounsel(e.target.value)} />
                </div>
                <input className="input text-xs" placeholder="Matter Title" value={wizTitle} onChange={(e) => setWizTitle(e.target.value)} />
                <textarea rows={2} className="input text-xs" placeholder="Chronological case brief..." value={wizSummary} onChange={(e) => setWizSummary(e.target.value)} />
                <button type="submit" className="btn-primary text-xs">Create Matter File</button>
              </form>
            )}

            <div className="space-y-2.5">
              {matters?.map((m: any) => (
                <div
                  key={m._id}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/dashboard/matter/${m._id}`}
                        className="text-sm font-black text-[#081a33] hover:text-blue-700 inline-flex items-center gap-1"
                      >
                        <span>{m.title}</span>
                        <ArrowRight size={13} />
                      </Link>
                      <p className="text-[11px] text-slate-500">
                        Client: <strong>{m.clientName}</strong> · {m.category}
                        {m.courtName ? ` · ${m.courtName}` : ""}
                        {m.caseNumber ? ` (${m.caseNumber})` : ""}
                        {m.opposingParty ? ` · vs. ${m.opposingParty}` : ""}
                        {m.assignedToName ? ` · Assigned: ${m.assignedToName}` : ""}
                        {m.nextHearingDate ? ` · Hearing: ${m.nextHearingDate}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        className="input py-1 text-[11px] w-auto"
                        value={m.status}
                        onChange={(e) =>
                          void updateMatterStatus({
                            matterId: m._id,
                            status: e.target.value as any,
                          })
                        }
                      >
                        <option value="intake">Intake</option>
                        <option value="research">Research</option>
                        <option value="drafting">Drafting</option>
                        <option value="active">Active</option>
                        <option value="closed">Closed</option>
                      </select>
                      {m.status !== "closed" && (
                        <button
                          type="button"
                          onClick={() => {
                            setClosingMatter(m);
                            setClosureNotes("");
                          }}
                          className="btn-outline py-1 px-2.5 text-[11px]"
                        >
                          <FileCheck2 size={12} /> Close Matter
                        </button>
                      )}
                    </div>
                  </div>

                  {m.closureReport && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-[11px] text-emerald-950 flex items-center justify-between gap-2">
                      <span className="truncate font-semibold">Matter Closed &amp; Final Report Archived</span>
                      <button
                        type="button"
                        onClick={() =>
                          exportFormattedPdf({
                            title: `Matter Closure Report: ${m.title}`,
                            badge: "CLOSED",
                            sections: [{ heading: "Closure Report", body: m.closureReport }],
                          })
                        }
                        className="text-emerald-800 font-bold hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        <Download size={11} /> Report PDF
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: TASK MANAGEMENT */}
      {subTab === "tasks" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              await createTask({
                firmId: firmId as any,
                matterId: taskMatterId ? (taskMatterId as any) : undefined,
                title: taskTitle,
                dueDate: taskDue || undefined,
                reminderAt: taskReminder || undefined,
                workflowStage: taskStage,
                priority: taskPriority,
              });
              setTaskTitle("");
              setTaskDue("");
              setTaskReminder("");
            }}
            className="kanoon-card space-y-3"
          >
            <h3 className="text-base font-black text-[#081a33]">Task &amp; Workflow Management</h3>
            <div className="grid gap-3 sm:grid-cols-5">
              <input
                required
                className="input text-xs sm:col-span-2"
                placeholder="Task title (e.g. File Written Statement u/O VIII)"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
              />
              <select
                className="input text-xs"
                value={taskMatterId}
                onChange={(e) => setTaskMatterId(e.target.value)}
              >
                <option value="">General Chambers Task</option>
                {matters?.map((m: any) => (
                  <option key={m._id} value={m._id}>{m.title}</option>
                ))}
              </select>
              <select
                className="input text-xs"
                value={taskStage}
                onChange={(e) => setTaskStage(e.target.value as any)}
              >
                <option value="research">Stage: Research</option>
                <option value="drafting">Stage: Drafting</option>
                <option value="filing">Stage: Court Filing</option>
                <option value="hearing">Stage: Hearing Prep</option>
                <option value="client_followup">Stage: Client Follow-up</option>
              </select>
              <select
                className="input text-xs"
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as any)}
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="date"
                className="input text-xs"
                title="Task Deadline"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
              />
              <input
                type="date"
                className="input text-xs"
                title="Reminder Alert Date"
                value={taskReminder}
                onChange={(e) => setTaskReminder(e.target.value)}
              />
              <button type="submit" className="btn-primary text-xs">
                <Plus size={13} /> Assign Task
              </button>
            </div>
          </form>

          <div className="flex gap-1.5">
            {(
              [
                { id: "all", label: `All (${(tasks ?? []).length})` },
                { id: "pending", label: `Pending (${(tasks ?? []).filter((t: any) => t.status !== "completed").length})` },
                { id: "completed", label: `Completed History (${(tasks ?? []).filter((t: any) => t.status === "completed").length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTaskFilter(f.id)}
                className={`rounded-xl px-3 py-1 text-xs font-bold ${
                  taskFilter === f.id ? "bg-[#081a33] text-white" : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {(tasks ?? [])
              .filter((t: any) =>
                taskFilter === "pending"
                  ? t.status !== "completed"
                  : taskFilter === "completed"
                    ? t.status === "completed"
                    : true,
              )
              .map((t: any) => (
              <div key={t._id} className="kanoon-card flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge text-[10px] uppercase">{t.priority}</span>
                    {t.workflowStage && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 capitalize">
                        {t.workflowStage.replace("_", " ")}
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-blue-700">{t.matterTitle}</span>
                    {t.dueDate && <span className="text-[11px] text-amber-700 font-semibold">Due: {t.dueDate}</span>}
                    {t.reminderAt && <span className="text-[10px] text-emerald-700 font-semibold">Reminder: {t.reminderAt}</span>}
                    {t.completedAt && (
                      <span className="text-[10px] text-slate-400">
                        Completed {new Date(t.completedAt).toLocaleDateString("en-IN")}
                      </span>
                    )}
                  </div>
                  <p className={`text-xs font-black mt-1 ${t.status === "completed" ? "line-through text-slate-400" : "text-[#081a33]"}`}>
                    {t.title}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    className="input py-1 text-xs w-auto"
                    value={t.status}
                    onChange={(e) =>
                      void updateTaskStatus({ taskId: t._id, status: e.target.value as any })
                    }
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void deleteTask({ taskId: t._id })}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: PROFESSIONAL CALENDAR */}
      {subTab === "hearings" && (
        <ProfessionalCalendarPanel
          firmId={firmId}
          matters={matters ?? []}
          hearings={hearings ?? []}
          tasks={tasks ?? []}
          bookings={bookings ?? []}
        />
      )}

      {/* SUBTAB 4: ADVANCED LEGAL DOCUMENT MANAGEMENT (DMS) */}
      {subTab === "documents" && (
        <FirmDocumentManagementPanel firmId={firmId} matters={matters ?? []} />
      )}

      {/* SUBTAB 5: BILLING & TIME TRACKING */}
      {subTab === "billing" && (
        <div className="grid gap-6 xl:grid-cols-2">
          {/* Invoices */}
          <div className="kanoon-card space-y-4">
            <h3 className="text-base font-black text-[#081a33]">Billing &amp; Invoices</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!invTitle.trim() || !invAmount || !invDue) return;
                await createInvoice({
                  firmId: firmId as any,
                  matterId: invMatterId ? (invMatterId as any) : undefined,
                  title: invTitle,
                  amountInr: Number(invAmount) || 0,
                  taxInr: Number(invTax) || 0,
                  dueDate: invDue,
                });
                setInvTitle("");
                setInvAmount("");
                setInvTax("0");
              }}
              className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3"
            >
              <select className="input text-xs" value={invMatterId} onChange={(e) => setInvMatterId(e.target.value)}>
                <option value="">General Retainer Invoice</option>
                {matters?.map((m: any) => <option key={m._id} value={m._id}>{m.title}</option>)}
              </select>
              <input required className="input text-xs" placeholder="Particulars (e.g. Appearance & Drafting Fee)" value={invTitle} onChange={(e) => setInvTitle(e.target.value)} />
              <div className="grid gap-2 grid-cols-3">
                <input required type="number" className="input text-xs" placeholder="Fee (INR)" value={invAmount} onChange={(e) => setInvAmount(e.target.value)} />
                <input type="number" className="input text-xs" placeholder="GST (INR)" value={invTax} onChange={(e) => setInvTax(e.target.value)} />
                <input required type="date" className="input text-xs" value={invDue} onChange={(e) => setInvDue(e.target.value)} />
              </div>
              <button type="submit" className="btn-primary text-xs w-full">Generate Invoice</button>
            </form>

            <div className="space-y-2">
              {(invoices ?? []).map((inv: any) => (
                <div key={inv._id} className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-black text-[#081a33]">
                      {inv.invoiceNumber} · ₹{(inv.amountInr + inv.taxInr).toLocaleString("en-IN")}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {inv.title} · Due {inv.dueDate}
                    </p>
                  </div>
                  <select
                    className="input py-1 text-[11px] w-auto"
                    value={inv.status}
                    onChange={(e) =>
                      void updateInvoiceStatus({ invoiceId: inv._id, status: e.target.value as any })
                    }
                  >
                    <option value="draft">Draft</option>
                    <option value="sent">Sent</option>
                    <option value="paid">Paid</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Time Tracking */}
          <div className="kanoon-card space-y-4">
            <h3 className="text-base font-black text-[#081a33]">Time Tracking Ledger</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!timeMatterId || !timeDesc.trim()) return;
                await logTime({
                  firmId: firmId as any,
                  matterId: timeMatterId as any,
                  workType: timeType,
                  minutes: Number(timeMinutes) || 30,
                  billable: true,
                  description: timeDesc,
                  entryDate: timeDate,
                });
                setTimeDesc("");
              }}
              className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3"
            >
              <select required className="input text-xs" value={timeMatterId} onChange={(e) => setTimeMatterId(e.target.value)}>
                <option value="">-- Select Matter --</option>
                {matters?.map((m: any) => <option key={m._id} value={m._id}>{m.title}</option>)}
              </select>
              <div className="grid gap-2 grid-cols-3">
                <select className="input text-xs" value={timeType} onChange={(e) => setTimeType(e.target.value as any)}>
                  <option value="research">Research</option>
                  <option value="drafting">Drafting</option>
                  <option value="hearing">Hearing</option>
                  <option value="consultation">Consultation</option>
                  <option value="filing">Filing</option>
                </select>
                <input type="number" min={5} className="input text-xs" placeholder="Minutes" value={timeMinutes} onChange={(e) => setTimeMinutes(e.target.value)} />
                <input type="date" className="input text-xs" value={timeDate} onChange={(e) => setTimeDate(e.target.value)} />
              </div>
              <input required className="input text-xs" placeholder="Work description..." value={timeDesc} onChange={(e) => setTimeDesc(e.target.value)} />
              <button type="submit" className="btn-primary text-xs w-full">
                <Clock size={13} /> Log Billable Time
              </button>
            </form>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(timeEntries ?? []).map((e: any) => (
                <div key={e._id} className="rounded-xl border border-slate-200 p-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#081a33]">
                      {e.matterTitle} · <span className="uppercase text-blue-700">{e.workType}</span> ({e.minutes}m)
                    </p>
                    <p className="text-[11px] text-slate-500">{e.description} · {e.entryDate}</p>
                  </div>
                  <button type="button" onClick={() => void deleteTime({ entryId: e._id })} className="p-1 text-slate-400 hover:text-rose-600">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 5: PRIVATE MATTER NOTES & CLIENT COMMUNICATION */}
      {subTab === "workspace" && (
        <MatterWorkspaceCollab
          firmId={firmId}
          matters={matters ?? []}
          activeMatterId={activeMatterId}
          onSelectMatter={setSelectedMatterId}
        />
      )}

      {/* MATTER CLOSURE MODAL */}
      {closingMatter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="kanoon-card max-w-md w-full space-y-4">
            <h3 className="text-base font-black text-[#081a33]">
              Close Matter &amp; Archive Final Report
            </h3>
            <p className="text-xs text-slate-600">
              Closing <strong>{closingMatter.title}</strong> will generate an archived final summary combining logged hours, hearings, and billed totals.
            </p>
            <textarea
              required
              rows={4}
              className="input text-xs"
              placeholder="Enter final decree/settlement outcome, compliance summary, and archival notes..."
              value={closureNotes}
              onChange={(e) => setClosureNotes(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await closeMatter({
                    matterId: closingMatter._id,
                    outcomeNotes: closureNotes || "Matter concluded successfully.",
                  });
                  setClosingMatter(null);
                }}
                className="btn-primary text-xs flex-1"
              >
                <CheckCircle2 size={13} /> Confirm Closure &amp; Generate Report
              </button>
              <button type="button" onClick={() => setClosingMatter(null)} className="btn-outline text-xs">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {openClientId && (
        <ClientProfileDrawer clientId={openClientId} onClose={() => setOpenClientId(null)} />
      )}
    </div>
  );
}

function MatterWorkspaceCollab({
  firmId,
  matters,
  activeMatterId,
  onSelectMatter,
}: {
  firmId: string;
  matters: any[];
  activeMatterId: string;
  onSelectMatter: (id: string) => void;
}) {
  const notes = useQuery(
    api.practice.listMatterNotes,
    activeMatterId ? { matterId: activeMatterId as any } : "skip",
  );
  const messages = useQuery(
    api.practice.listMatterMessages,
    activeMatterId ? { matterId: activeMatterId as any } : "skip",
  );
  const addNote = useMutation(api.practice.addMatterNote);
  const deleteNote = useMutation(api.practice.deleteMatterNote);
  const sendMessage = useMutation(api.practice.sendMatterMessage);

  const [noteText, setNoteText] = useState("");
  const [msgText, setMsgText] = useState("");

  if (matters.length === 0) {
    return (
      <div className="kanoon-card text-center py-10 text-xs text-slate-500">
        Create a Matter first to add private advocate notes and matter-specific client communication.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="kanoon-card flex flex-wrap items-center gap-3">
        <span className="text-xs font-black text-[#081a33]">Select Active Matter:</span>
        <select
          className="input text-xs flex-1 max-w-md"
          value={activeMatterId}
          onChange={(e) => onSelectMatter(e.target.value)}
        >
          {matters.map((m: any) => (
            <option key={m._id} value={m._id}>
              {m.title} ({m.clientName})
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Private Notes */}
        <div className="kanoon-card space-y-3">
          <h3 className="text-sm font-black text-[#081a33] flex items-center gap-1.5">
            <Lock size={14} className="text-amber-600" />
            Private Advocate Notes (Firm Eyes Only)
          </h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!noteText.trim() || !activeMatterId) return;
              await addNote({
                firmId: firmId as any,
                matterId: activeMatterId as any,
                content: noteText,
              });
              setNoteText("");
            }}
            className="flex gap-2"
          >
            <input
              className="input text-xs flex-1"
              placeholder="Write private strategy note, witness cue, or citation reminder..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
            <button type="submit" className="btn-primary text-xs px-3">Add</button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(notes ?? []).map((n: any) => (
              <div key={n._id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs flex justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold text-amber-800">
                    {n.authorName} · {new Date(n.createdAt).toLocaleString("en-IN")}
                  </p>
                  <p className="mt-1 text-slate-800">{n.content}</p>
                </div>
                <button type="button" onClick={() => void deleteNote({ noteId: n._id })} className="text-slate-400 hover:text-rose-600 self-start">
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Matter-specific Client Communication */}
        <div className="kanoon-card space-y-3">
          <h3 className="text-sm font-black text-[#081a33] flex items-center gap-1.5">
            <MessageSquare size={14} className="text-blue-600" />
            Matter-Specific Communication Log
          </h3>
          <div className="space-y-2 max-h-60 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-3">
            {(messages ?? []).length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                No matter communication entries logged yet.
              </p>
            ) : (
              (messages ?? []).map((m: any) => (
                <div key={m._id} className="rounded-xl bg-white border border-slate-200 p-2.5 text-xs">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span className="font-bold text-blue-700">{m.senderName} ({m.senderRole})</span>
                    <span>{new Date(m.createdAt).toLocaleString("en-IN")}</span>
                  </div>
                  <p className="mt-1 text-slate-800">{m.body}</p>
                </div>
              ))
            )}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!msgText.trim() || !activeMatterId) return;
              await sendMessage({
                firmId: firmId as any,
                matterId: activeMatterId as any,
                body: msgText,
              });
              setMsgText("");
            }}
            className="flex gap-2"
          >
            <input
              className="input text-xs flex-1"
              placeholder="Send matter update or client instruction..."
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
            />
            <button type="submit" className="btn-primary text-xs px-3 inline-flex items-center gap-1">
              <Send size={12} /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
