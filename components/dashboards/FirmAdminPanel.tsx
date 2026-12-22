"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import {
  Building2,
  Users,
  Briefcase,
  CheckSquare,
  Calendar,
  FolderOpen,
  FileBarChart,
  Shield,
  History,
  UserPlus,
  Upload,
  Download,
  Trash2,
  ArrowRight,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import BillingWorkspacePanel from "@/components/billing/BillingWorkspacePanel";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";

type FirmAdminTab =
  | "team"
  | "matters"
  | "tasks"
  | "documents"
  | "billing"
  | "reports"
  | "audit";

export default function FirmAdminPanel({ firmId }: { firmId: string }) {
  const data = useQuery(api.firmAdmin.getFirmDashboard, { firmId: firmId as any });
  const addMember = useMutation(api.firmAdmin.addFirmMemberByEmail);
  const createInvitation = useMutation(api.firmAdmin.createFirmInvitation);
  const revokeInvitation = useMutation(api.firmAdmin.revokeFirmInvitation);
  const updateMember = useMutation(api.firmAdmin.updateFirmMember);
  const removeMember = useMutation(api.firmAdmin.removeFirmMember);
  const assignMatter = useMutation(api.firmAdmin.assignMatterToAdvocate);
  const createTask = useMutation(api.practice.createTask);
  const updateTaskStatus = useMutation(api.practice.updateTaskStatus);
  const genDocUrl = useMutation(api.firmAdmin.generateFirmDocUploadUrl);
  const addFirmDoc = useMutation(api.firmAdmin.addFirmDocument);
  const deleteFirmDoc = useMutation(api.firmAdmin.deleteFirmDocument);

  const [tab, setTab] = useState<FirmAdminTab>("team");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"lawyer" | "firm_admin">("lawyer");
  const [inviteSpecialty, setInviteSpecialty] = useState("");
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  // Task assignment state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskMatterId, setTaskMatterId] = useState("");
  const [taskAssigneeId, setTaskAssigneeId] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [taskPriority, setTaskPriority] = useState<"low" | "medium" | "high" | "urgent">("high");

  // Firm doc upload state
  const [docTitle, setDocTitle] = useState("");
  const [docCat, setDocCat] = useState("Templates & SOPs");
  const [docBusy, setDocBusy] = useState(false);

  if (data === undefined) {
    return (
      <div className="kanoon-card py-12 text-center">
        <Loader2 className="mx-auto animate-spin text-blue-600" size={24} />
        <p className="mt-2 text-xs text-slate-500">Loading Law Firm Operations Console…</p>
      </div>
    );
  }

  const { firm, seatLimit = 3, team, invitations = [], clients, matters, tasks, hearings, firmDocs, auditLogs, stats } = data;

  async function handleAddAdvocate(e: React.FormEvent) {
    e.preventDefault();
    setInviteError("");
    setInviteMsg("");
    try {
      await addMember({
        firmId: firmId as any,
        email: inviteEmail,
        role: inviteRole,
        specialty: inviteSpecialty || undefined,
      });
      setInviteMsg(`Team member ${inviteEmail} added / updated in firm roster.`);
      setInviteEmail("");
      setInviteSpecialty("");
    } catch (err: any) {
      setInviteError(toUserFriendlyError(err, "Could not add advocate right now."));
    }
  }

  async function handleFirmDocUpload(file: File) {
    setDocBusy(true);
    try {
      const url = await genDocUrl({});
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      const { storageId } = await res.json();
      await addFirmDoc({
        firmId: firmId as any,
        title: docTitle.trim() || file.name.replace(/\.[^.]+$/, ""),
        category: docCat,
        fileName: file.name,
        storageId,
      });
      setDocTitle("");
    } finally {
      setDocBusy(false);
    }
  }

  function exportFirmOperationsReport(format: "docx" | "pdf") {
    const payload = {
      title: `${firm?.name || "Law Firm"} — Executive Operations Report`,
      subtitle: `Generated on ${new Date().toLocaleDateString("en-IN")} · KanoonKOSH Firm Admin`,
      badge: `PLAN: ${(firm?.plan || "basic").toUpperCase()}`,
      sections: [
        {
          heading: "Firm Key Performance Summary",
          body:
            `Active Team Seats: ${stats.teamCount}\n` +
            `Total Firm Clients: ${stats.clientsCount}\n` +
            `Active Matters: ${stats.activeMattersCount}\n` +
            `Pending Team Tasks: ${stats.pendingTasksCount}\n` +
            `Upcoming Court Hearings: ${stats.upcomingHearingsCount}\n` +
            `Collected Fee Revenue: INR ${stats.totalRevenueInr.toLocaleString("en-IN")}\n` +
            `Outstanding Receivables: INR ${stats.outstandingInr.toLocaleString("en-IN")}`,
        },
        {
          heading: "Team Workload Distribution",
          items: team.map(
            (m: any) =>
              `${m.name} (${m.role.replace("_", " ").toUpperCase()}) — ${m.assignedMatters} active matters, ${m.openTasks} open tasks, ${m.loggedHours} hrs logged`,
          ),
        },
        {
          heading: "Pending Matters & Deadlines",
          items: matters
            .filter((m: any) => m.status !== "closed")
            .map(
              (m: any) =>
                `${m.title} (${m.clientName}) · Stage: ${m.status.toUpperCase()} · Lead: ${m.assignedToName || "Unassigned"}${
                  m.nextHearingDate ? ` · Hearing: ${m.nextHearingDate}` : ""
                }`,
            ),
        },
      ],
    };
    if (format === "docx") exportSummaryDocx(payload);
    else exportFormattedPdf(payload);
  }

  return (
    <div className="space-y-6">
      {/* Firm Admin Banner */}
      <section className="rounded-3xl bg-[#081a33] p-6 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-amber-300 text-xs font-bold uppercase tracking-wider">
              <Building2 size={15} />
              <span>Law Firm / Firm Admin Command Centre</span>
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-black">{firm?.name || "Law Firm Chambers"}</h1>
            <p className="mt-1 text-xs text-slate-300">
              Manage advocates, assign matters &amp; tasks, track team workload, control permissions, govern firm documents, and inspect full audit history.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard" className="btn-outline-dark text-xs px-4 py-2">
              Advocate Workspace →
            </Link>
            <button
              type="button"
              onClick={() => exportFirmOperationsReport("pdf")}
              className="btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5"
            >
              <Download size={13} /> Firm Report (PDF)
            </button>
          </div>
        </div>
      </section>

      {/* Firm KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase text-slate-400">Firm Team</p>
          <p className="mt-1.5 text-2xl font-black text-[#081a33]">{stats.teamCount}</p>
          <p className="text-[11px] text-slate-500">{clients.length} firm clients managed</p>
        </div>
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase text-slate-400">Active Matters</p>
          <p className="mt-1.5 text-2xl font-black text-blue-700">{stats.activeMattersCount}</p>
          <p className="text-[11px] text-slate-500">{stats.upcomingHearingsCount} upcoming hearings</p>
        </div>
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase text-slate-400">Open Team Tasks</p>
          <p className="mt-1.5 text-2xl font-black text-amber-600">{stats.pendingTasksCount}</p>
          <p className="text-[11px] text-slate-500">Tracked across advocates</p>
        </div>
        <div className="kanoon-card">
          <p className="text-[11px] font-bold uppercase text-slate-400">Firm Revenue</p>
          <p className="mt-1.5 text-2xl font-black text-emerald-700">
            ₹{stats.totalRevenueInr.toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-slate-500">
            ₹{stats.outstandingInr.toLocaleString("en-IN")} outstanding
          </p>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="kanoon-card p-2.5 flex flex-wrap gap-1.5">
        {(
          [
            { id: "team", label: `Team & Workload (${team.length})`, icon: Users },
            { id: "matters", label: `Matter Assignment (${matters.length})`, icon: Briefcase },
            { id: "tasks", label: `Team Tasks (${tasks.length})`, icon: CheckSquare },
            { id: "documents", label: `Firm Documents (${firmDocs.length})`, icon: FolderOpen },
            { id: "billing", label: `Billing & Seats (${stats.teamCount}/${seatLimit})`, icon: Shield },
            { id: "reports", label: "Firm Analytics & Reports", icon: FileBarChart },
            { id: "audit", label: `Audit History (${auditLogs.length})`, icon: History },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#081a33] text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-[#081a33]"
              }`}
            >
              <Icon size={14} className={active ? "text-amber-300" : "text-slate-400"} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ADD & MANAGE ADVOCATES + ROLES + WORKLOAD */}
      {tab === "team" && (
        <div className="space-y-5">
          <form onSubmit={handleAddAdvocate} className="kanoon-card space-y-3">
            <h2 className="text-base font-black text-[#081a33] flex items-center gap-2">
              <UserPlus size={16} className="text-blue-600" />
              Add Registered Advocate to Law Firm Team
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                required
                type="email"
                className="input text-xs"
                placeholder="Advocate registered email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
              <select
                className="input text-xs"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as any)}
              >
                <option value="lawyer">Associate Advocate (lawyer)</option>
                <option value="firm_admin">Managing Partner (firm_admin)</option>
              </select>
              <input
                className="input text-xs"
                placeholder="Practice Desk (e.g. Corporate Litigation)"
                value={inviteSpecialty}
                onChange={(e) => setInviteSpecialty(e.target.value)}
              />
            </div>
            {inviteError && (
              <p className="text-xs text-rose-700 font-semibold flex items-center gap-1">
                <AlertCircle size={13} /> {inviteError}
              </p>
            )}
            {inviteMsg && <p className="text-xs text-emerald-700 font-semibold">{inviteMsg}</p>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn-primary text-xs">
                  Add Existing Advocate Now
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setInviteError("");
                    setInviteMsg("");
                    try {
                      await createInvitation({
                        firmId: firmId as any,
                        email: inviteEmail,
                        role: inviteRole,
                        specialty: inviteSpecialty || undefined,
                      });
                      setInviteMsg(`Formal chambers invitation sent to ${inviteEmail}.`);
                      setInviteEmail("");
                      setInviteSpecialty("");
                    } catch (err: any) {
                      setInviteError(toUserFriendlyError(err, "Could not send invitation right now."));
                    }
                  }}
                  className="btn-outline text-xs"
                >
                  Send Formal Invitation
                </button>
              </div>
              <span className="text-[11px] font-bold text-slate-600">
                Seats: <strong className="text-[#081a33]">{stats.teamCount} / {seatLimit}</strong> active ·{" "}
                {invitations.filter((i: any) => i.status === "pending").length} pending invites
              </span>
            </div>
          </form>

          {invitations.length > 0 && (
            <div className="kanoon-card space-y-2.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-600">
                Team Invitations ({invitations.length})
              </h3>
              <div className="divide-y divide-slate-100">
                {invitations.map((inv: any) => (
                  <div key={inv._id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <div>
                      <span className="font-bold text-[#081a33]">{inv.email}</span>
                      <span className="ml-2 badge text-[10px] uppercase">{inv.role.replace("_", " ")}</span>
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          inv.status === "accepted"
                            ? "bg-emerald-50 text-emerald-700"
                            : inv.status === "revoked"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>
                    {inv.status === "pending" && (
                      <button
                        type="button"
                        onClick={() => void revokeInvitation({ firmId: firmId as any, invitationId: inv._id })}
                        className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                      >
                        Revoke Invite
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {team.map((m: any) => (
              <div
                key={m._id}
                className="kanoon-card flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black text-[#081a33]">{m.name}</h3>
                    <span className="badge text-[10px] uppercase">{m.role.replace("_", " ")}</span>
                    {m.verified && <span className="badge-success text-[10px]">BCI Verified</span>}
                    {m.active === false && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {m.email} {m.specialty ? `· ${m.specialty}` : ""}
                    {m.bciEnrolmentNo ? ` · BCI: ${m.bciEnrolmentNo}` : ""}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-700">
                    <span>Assigned Matters: <strong>{m.assignedMatters}</strong></span>
                    <span>Open Tasks: <strong>{m.openTasks}</strong></span>
                    <span>Logged Hours: <strong>{m.loggedHours} hrs</strong></span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className="input py-1.5 text-xs w-auto"
                    value={m.role}
                    onChange={(e) =>
                      void updateMember({
                        firmId: firmId as any,
                        membershipId: m._id,
                        role: e.target.value as any,
                        active: m.active !== false,
                      })
                    }
                  >
                    <option value="lawyer">Lawyer</option>
                    <option value="firm_admin">Firm Admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      void updateMember({
                        firmId: firmId as any,
                        membershipId: m._id,
                        role: m.role === "firm_admin" ? "firm_admin" : "lawyer",
                        active: m.active === false,
                      })
                    }
                    className="btn-outline py-1.5 px-3 text-xs"
                  >
                    <Shield size={12} /> {m.active === false ? "Activate" : "Deactivate"}
                  </button>
                  {confirmRemoveId === m._id ? (
                    <div className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2 py-1 text-[11px]">
                      <span className="font-bold text-rose-800">Remove seat?</span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await removeMember({ firmId: firmId as any, membershipId: m._id });
                            setConfirmRemoveId(null);
                          } catch (err: any) {
                            setInviteError(toUserFriendlyError(err, "Could not remove member right now."));
                            setConfirmRemoveId(null);
                          }
                        }}
                        className="rounded bg-rose-600 px-2 py-0.5 font-bold text-white"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="font-bold text-slate-600 px-1"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(m._id)}
                      className="rounded-xl border border-rose-200 bg-rose-50/60 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                      title="Remove member & revoke access"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: ASSIGN MATTERS & MONITOR DEADLINES + CLIENTS */}
      {tab === "matters" && (
        <div className="space-y-4">
          <div className="kanoon-card">
            <h2 className="text-base font-black text-[#081a33] mb-3">
              Firm Matters, Client Allocation &amp; Deadlines
            </h2>
            {matters.length === 0 ? (
              <p className="text-xs text-slate-500">No matters created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {matters.map((mat: any) => (
                  <div
                    key={mat._id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <Link
                        href={`/dashboard/matter/${mat._id}`}
                        className="text-xs font-black text-[#081a33] hover:text-blue-700 inline-flex items-center gap-1"
                      >
                        {mat.title} <ArrowRight size={12} />
                      </Link>
                      <p className="text-[11px] text-slate-500">
                        Client: <strong>{mat.clientName}</strong> · Stage: {mat.status.toUpperCase()}
                        {mat.nextHearingDate ? ` · Hearing Deadline: ${mat.nextHearingDate}` : ""}
                      </p>
                    </div>
                    <select
                      className="input py-1.5 text-xs w-auto bg-white"
                      value={mat.assignedToUserId || ""}
                      onChange={(e) => {
                        if (e.target.value) {
                          void assignMatter({
                            firmId: firmId as any,
                            matterId: mat._id,
                            assignedToUserId: e.target.value as any,
                          });
                        }
                      }}
                    >
                      <option value="">-- Assign Advocate --</option>
                      {team.map((tm: any) => (
                        <option key={tm.userId} value={tm.userId}>
                          {tm.name} ({tm.role})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="kanoon-card">
            <h3 className="text-sm font-black text-[#081a33] mb-2">
              Firm Client Roster ({clients.length})
            </h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {clients.map((c: any) => (
                <div key={c._id} className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                  <p className="font-bold text-[#081a33]">{c.name}</p>
                  <p className="text-[11px] text-slate-500">{c.phone || c.email || "Active Firm Client"}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ASSIGN TASKS TO TEAM MEMBERS */}
      {tab === "tasks" && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              const assignee = team.find((t: any) => t.userId === taskAssigneeId);
              await createTask({
                firmId: firmId as any,
                matterId: taskMatterId ? (taskMatterId as any) : undefined,
                title: taskTitle,
                dueDate: taskDue || undefined,
                priority: taskPriority,
                assignedToUserId: taskAssigneeId ? (taskAssigneeId as any) : undefined,
                assignedToName: assignee?.name,
              });
              setTaskTitle("");
              setTaskDue("");
            }}
            className="kanoon-card space-y-3"
          >
            <h2 className="text-base font-black text-[#081a33]">Assign Task to Team Member</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                className="input text-xs sm:col-span-2"
                placeholder="Task description..."
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
              />
              <select
                className="input text-xs"
                value={taskAssigneeId}
                onChange={(e) => setTaskAssigneeId(e.target.value)}
              >
                <option value="">-- Assign To Team Member --</option>
                {team.map((tm: any) => (
                  <option key={tm.userId} value={tm.userId}>{tm.name}</option>
                ))}
              </select>
              <select
                className="input text-xs"
                value={taskMatterId}
                onChange={(e) => setTaskMatterId(e.target.value)}
              >
                <option value="">General Firm Task</option>
                {matters.map((m: any) => (
                  <option key={m._id} value={m._id}>{m.title}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <input type="date" className="input text-xs w-auto" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
              <select className="input text-xs w-auto" value={taskPriority} onChange={(e) => setTaskPriority(e.target.value as any)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
              <button type="submit" className="btn-primary text-xs">Assign Team Task</button>
            </div>
          </form>

          <div className="space-y-2">
            {tasks.map((t: any) => (
              <div key={t._id} className="kanoon-card flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="badge text-[10px] uppercase mr-2">{t.priority}</span>
                  <span className="font-bold text-[#081a33]">{t.title}</span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Assigned: <strong>{t.assignedToName || "Team"}</strong>
                    {t.dueDate ? ` · Due ${t.dueDate}` : ""}
                  </p>
                </div>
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
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: FIRM-WIDE DOCUMENTS */}
      {tab === "documents" && (
        <div className="space-y-4">
          <div className="kanoon-card space-y-3">
            <h2 className="text-base font-black text-[#081a33]">Firm-Wide Document Repository</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="input text-xs"
                placeholder="Document Title (e.g. Standard Firm Retainer Agreement)"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
              />
              <select className="input text-xs" value={docCat} onChange={(e) => setDocCat(e.target.value)}>
                <option>Templates & SOPs</option>
                <option>Firm Compliance & BCI</option>
                <option>Client Precedents</option>
                <option>Billing & Retainers</option>
              </select>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#081a33] px-4 py-2 text-xs font-bold text-white">
              {docBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              <span>{docBusy ? "Uploading…" : "Upload Firm Document"}</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFirmDocUpload(f);
                }}
              />
            </label>
          </div>

          <div className="space-y-2">
            {firmDocs.map((d: any) => (
              <div key={d._id} className="kanoon-card flex items-center justify-between gap-2 text-xs">
                <div>
                  <span className="badge text-[10px] mr-2">{d.category}</span>
                  <span className="font-black text-[#081a33]">{d.title}</span>
                  <p className="text-[11px] text-slate-500">
                    Uploaded by {d.uploadedByName} · {new Date(d.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {d.fileUrl && (
                    <a href={d.fileUrl} target="_blank" rel="noreferrer" className="btn-outline py-1 px-2.5 text-[11px] inline-flex items-center gap-1">
                      <Download size={11} /> Download
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteFirmDoc({ firmId: firmId as any, docId: d._id })}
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

      {/* TAB 5: FIRM REPORTS */}
      {tab === "reports" && (
        <div className="kanoon-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-[#081a33]">Firm Analytics &amp; Executive Reports</h2>
              <p className="text-xs text-slate-500">
                Download consolidated team workload, matter deadlines, and billing reports.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => exportFirmOperationsReport("docx")}
                className="btn-outline text-xs inline-flex items-center gap-1"
              >
                <Download size={12} /> Word (.docx)
              </button>
              <button
                type="button"
                onClick={() => exportFirmOperationsReport("pdf")}
                className="btn-primary text-xs inline-flex items-center gap-1"
              >
                <Download size={12} /> Print / PDF
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
              <p className="font-black text-[#081a33]">Upcoming Firm Deadlines ({hearings.filter((h: any) => h.status === "upcoming").length})</p>
              {hearings
                .filter((h: any) => h.status === "upcoming")
                .slice(0, 5)
                .map((h: any) => (
                  <div key={h._id} className="flex justify-between">
                    <span className="truncate font-semibold">{h.courtName} — {h.purpose}</span>
                    <span className="font-bold text-amber-700 shrink-0 ml-2">{h.hearingDate}</span>
                  </div>
                ))}
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
              <p className="font-black text-[#081a33]">Matter Stage Distribution</p>
              {["intake", "research", "drafting", "active", "closed"].map((st) => (
                <div key={st} className="flex justify-between">
                  <span className="uppercase font-semibold text-slate-600">{st}</span>
                  <span className="font-black text-[#081a33]">
                    {matters.filter((m: any) => m.status === st).length}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: FIRM SUBSCRIPTION BILLING & SEATS */}
      {tab === "billing" && (
        <div className="space-y-4">
          <BillingWorkspacePanel firmId={firmId as any} />
        </div>
      )}

      {/* TAB 7: AUDIT LOG HISTORY */}
      {tab === "audit" && (
        <div className="kanoon-card space-y-3">
          <h2 className="text-base font-black text-[#081a33]">Firm Security &amp; Practice Audit History</h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500">No audit entries logged yet.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {auditLogs.map((log: any) => (
                <div key={log._id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="badge text-[10px] font-bold mr-2">{log.action}</span>
                    <span className="font-mono text-slate-700">{log.resource}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(log._creationTime).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
