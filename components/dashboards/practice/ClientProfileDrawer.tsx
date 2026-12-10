"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
import { X, Loader2, ArrowRight, FileText, MessageSquare, Clock, User } from "lucide-react";
import { api } from "@/convex/_generated/api";

export default function ClientProfileDrawer({
  clientId,
  onClose,
}: {
  clientId: string;
  onClose: () => void;
}) {
  const workspace = useQuery(api.crm.getClientWorkspace, { clientId: clientId as any });
  const updateClient = useMutation(api.crm.updateClient);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [organization, setOrganization] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  if (workspace === undefined) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
        <div className="kanoon-card max-w-md w-full py-10 text-center">
          <Loader2 className="mx-auto animate-spin text-blue-600" size={24} />
          <p className="mt-2 text-xs text-slate-500">Loading Client 360 Workspace...</p>
        </div>
      </div>
    );
  }

  const { client, matters, documents, communications, activity } = workspace;

  function beginEdit() {
    setName(client.name || "");
    setPhone(client.phone || "");
    setEmail(client.email || "");
    setCity(client.city || "");
    setAddress(client.address || "");
    setOrganization(client.organization || "");
    setNotes(client.notes || "");
    setEditing(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative my-auto w-full max-w-4xl rounded-3xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-[#081a33] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 font-black">
              <User size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black">{client.name}</h3>
              <p className="text-xs text-slate-300">
                {client.organization ? `${client.organization} · ` : ""}
                {client.city || "India"}
                {client.phone ? ` · ${client.phone}` : ""}
                {client.email ? ` · ${client.email}` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (editing ? setEditing(false) : beginEdit())}
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20"
            >
              {editing ? "Cancel Edit" : "Edit Contact Profile"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#f8fafc] text-xs">
          {editing && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                try {
                  await updateClient({
                    clientId: client._id,
                    name,
                    phone,
                    email,
                    city,
                    address,
                    organization,
                    notes,
                  });
                  setEditing(false);
                } finally {
                  setSaving(false);
                }
              }}
              className="kanoon-card space-y-3 border-blue-200"
            >
              <p className="font-black text-[#081a33]">Update Client Contact Information</p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input required className="input text-xs" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
                <input className="input text-xs" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                <input className="input text-xs" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <input className="input text-xs" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
                <input className="input text-xs" placeholder="Organization / Company" value={organization} onChange={(e) => setOrganization(e.target.value)} />
                <input className="input text-xs" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>
              <textarea rows={2} className="input text-xs" placeholder="Private client notes..." value={notes} onChange={(e) => setNotes(e.target.value)} />
              <button type="submit" disabled={saving} className="btn-primary py-2 px-4 text-xs">
                {saving ? "Saving..." : "Save Client Details"}
              </button>
            </form>
          )}

          {/* Client Matters */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="kanoon-card space-y-2.5">
              <p className="font-black text-sm text-[#081a33]">
                Client Case History ({matters.length})
              </p>
              {matters.length === 0 ? (
                <p className="text-slate-500">No matters created for this client yet.</p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {matters.map((m: any) => (
                    <Link
                      key={m._id}
                      href={`/dashboard/matter/${m._id}`}
                      className="block rounded-xl border border-slate-200 bg-slate-50 p-2.5 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#081a33]">{m.title}</span>
                        <ArrowRight size={12} className="text-blue-600" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {m.category} · Status: <strong>{m.status}</strong>
                        {m.nextHearingDate ? ` · Hearing: ${m.nextHearingDate}` : ""}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="kanoon-card space-y-2.5">
              <p className="font-black text-sm text-[#081a33] flex items-center gap-1.5">
                <FileText size={14} className="text-blue-600" /> Client Documents ({documents.length})
              </p>
              {documents.length === 0 ? (
                <p className="text-slate-500">No client-linked documents uploaded yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {documents.map((d: any) => (
                    <div key={d._id} className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <p className="font-bold text-[#081a33]">{d.title || d.fileName}</p>
                      <p className="text-[10px] text-slate-500">
                        {d.type} · v{d.versionNumber ?? 1}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="kanoon-card space-y-2.5">
              <p className="font-black text-sm text-[#081a33] flex items-center gap-1.5">
                <MessageSquare size={14} className="text-emerald-600" /> Communication History ({communications.length})
              </p>
              {communications.length === 0 ? (
                <p className="text-slate-500">No matter communications recorded yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {communications.map((c: any) => (
                    <div key={c._id} className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <p className="text-[10px] font-bold text-blue-700">{c.senderName}</p>
                      <p className="text-slate-700">{c.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="kanoon-card space-y-2.5">
              <p className="font-black text-sm text-[#081a33] flex items-center gap-1.5">
                <Clock size={14} className="text-amber-600" /> Activity Tracking ({activity.length})
              </p>
              {activity.length === 0 ? (
                <p className="text-slate-500">No recent client activity events.</p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {activity.map((a: any) => (
                    <div key={a._id} className="flex justify-between rounded-xl border border-slate-100 bg-slate-50 p-2 text-[11px]">
                      <span className="font-semibold text-[#081a33]">{a.action}</span>
                      <span className="text-slate-400">
                        {new Date(a._creationTime).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
