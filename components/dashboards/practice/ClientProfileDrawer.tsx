"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { X, Loader2, ArrowRight, FileText, MessageSquare, Clock, User } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";
import { toUserFriendlyError } from "@/lib/errorMessage";

export default function ClientProfileDrawer({
  clientId,
  onClose,
}: {
  clientId: string;
  onClose: () => void;
}) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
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
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (workspace === undefined) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label={hi ? "क्लाइंट 360 कार्यक्षेत्र लोड हो रहा है" : "Loading Client 360 Workspace"}
      >
        <div className="kanoon-card max-w-md w-full py-10 text-center">
          <Loader2 className="mx-auto animate-spin text-blue-600" size={24} aria-hidden="true" />
          <p className="mt-2 text-xs text-slate-500">
            {hi ? "क्लाइंट 360° प्रोफ़ाइल लोड हो रही है..." : "Loading Client 360 Workspace..."}
          </p>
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
    setSaveError(null);
    setEditing(true);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-drawer-title"
    >
      <div className="relative my-auto w-full max-w-4xl rounded-3xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="bg-[#081a33] px-6 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 font-black">
              <User size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="client-drawer-title" className="text-lg font-black truncate">
                {client.name}
              </h3>
              <p className="text-xs text-slate-300 truncate">
                {client.organization ? `${client.organization} · ` : ""}
                {client.city || (hi ? "भारत" : "India")}
                {client.phone ? ` · ${client.phone}` : ""}
                {client.email ? ` · ${client.email}` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => (editing ? setEditing(false) : beginEdit())}
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold hover:bg-white/20"
            >
              {editing
                ? hi
                  ? "संपादन रद्द करें"
                  : "Cancel Edit"
                : hi
                  ? "संपर्क प्रोफ़ाइल बदलें"
                  : "Edit Contact Profile"}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={hi ? "प्रोफ़ाइल बंद करें" : "Close client profile"}
              title={hi ? "बंद करें" : "Close"}
              className="rounded-xl bg-white/10 p-1.5 text-slate-300 hover:bg-white/20 hover:text-white"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#f8fafc] text-xs">
          {saveError && (
            <FriendlyErrorBanner
              error={saveError}
              lang={lang}
              onDismiss={() => setSaveError(null)}
            />
          )}

          {editing && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                setSaveError(null);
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
                } catch (err) {
                  setSaveError(
                    toUserFriendlyError(
                      err,
                      hi
                        ? "क्लाइंट विवरण सहेजा नहीं जा सका।"
                        : "Could not save client details.",
                    ),
                  );
                } finally {
                  setSaving(false);
                }
              }}
              className="kanoon-card space-y-3 border-blue-200"
            >
              <p className="font-black text-[#081a33]">
                {hi ? "क्लाइंट संपर्क विवरण अपडेट करें" : "Update Client Contact Information"}
              </p>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  required
                  className="input text-xs"
                  placeholder={hi ? "पूरा नाम *" : "Full Name *"}
                  aria-label={hi ? "पूरा नाम" : "Full Name"}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <input
                  className="input text-xs"
                  placeholder={hi ? "फ़ोन नंबर" : "Phone"}
                  aria-label={hi ? "फ़ोन नंबर" : "Phone"}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <input
                  className="input text-xs"
                  placeholder={hi ? "ईमेल पता" : "Email"}
                  aria-label={hi ? "ईमेल पता" : "Email"}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <input
                  className="input text-xs"
                  placeholder={hi ? "शहर" : "City"}
                  aria-label={hi ? "शहर" : "City"}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
                <input
                  className="input text-xs"
                  placeholder={hi ? "संस्था / कंपनी" : "Organization / Company"}
                  aria-label={hi ? "संस्था / कंपनी" : "Organization / Company"}
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                />
                <input
                  className="input text-xs"
                  placeholder={hi ? "पता" : "Address"}
                  aria-label={hi ? "पता" : "Address"}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <textarea
                rows={2}
                className="input text-xs"
                placeholder={hi ? "निजी क्लाइंट नोट्स..." : "Private client notes..."}
                aria-label={hi ? "निजी क्लाइंट नोट्स" : "Private client notes"}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <button type="submit" disabled={saving} className="btn-primary py-2 px-4 text-xs">
                {saving
                  ? hi
                    ? "सहेजा जा रहा है..."
                    : "Saving..."
                  : hi
                    ? "क्लाइंट विवरण सहेजें"
                    : "Save Client Details"}
              </button>
            </form>
          )}

          {/* Client Matters */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="kanoon-card space-y-2.5">
              <p className="font-black text-sm text-[#081a33]">
                {hi ? "क्लाइंट केस इतिहास" : "Client Case History"} ({matters.length})
              </p>
              {matters.length === 0 ? (
                <p className="text-slate-500">
                  {hi
                    ? "इस क्लाइंट के लिए अभी कोई मामला (Matter) नहीं बनाया गया है।"
                    : "No matters created for this client yet."}
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {matters.map((m: any) => (
                    <Link
                      key={m._id}
                      href={`/dashboard/matter/${m._id}`}
                      className="block rounded-xl border border-slate-200 bg-slate-50 p-2.5 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#081a33] break-words">{m.title}</span>
                        <ArrowRight size={12} className="text-blue-600 shrink-0" aria-hidden="true" />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {m.category} · {hi ? "स्थिति:" : "Status:"} <strong>{m.status}</strong>
                        {m.nextHearingDate
                          ? ` · ${hi ? "सुनवाई:" : "Hearing:"} ${m.nextHearingDate}`
                          : ""}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="kanoon-card space-y-2.5">
              <p className="font-black text-sm text-[#081a33] flex items-center gap-1.5">
                <FileText size={14} className="text-blue-600" aria-hidden="true" />{" "}
                {hi ? "क्लाइंट दस्तावेज़" : "Client Documents"} ({documents.length})
              </p>
              {documents.length === 0 ? (
                <p className="text-slate-500">
                  {hi
                    ? "अभी कोई क्लाइंट-संबंधित दस्तावेज़ अपलोड नहीं हुआ है।"
                    : "No client-linked documents uploaded yet."}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {documents.map((d: any) => (
                    <div key={d._id} className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <p className="font-bold text-[#081a33] break-words">
                        {d.title || d.fileName}
                      </p>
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
                <MessageSquare size={14} className="text-emerald-600" aria-hidden="true" />{" "}
                {hi ? "संवाद इतिहास" : "Communication History"} ({communications.length})
              </p>
              {communications.length === 0 ? (
                <p className="text-slate-500">
                  {hi
                    ? "अभी कोई मामला संवाद दर्ज नहीं है।"
                    : "No matter communications recorded yet."}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {communications.map((c: any) => (
                    <div key={c._id} className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                      <p className="text-[10px] font-bold text-blue-700">{c.senderName}</p>
                      <p className="text-slate-700 break-words">{c.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="kanoon-card space-y-2.5">
              <p className="font-black text-sm text-[#081a33] flex items-center gap-1.5">
                <Clock size={14} className="text-amber-600" aria-hidden="true" />{" "}
                {hi ? "गतिविधि ट्रैकिंग" : "Activity Tracking"} ({activity.length})
              </p>
              {activity.length === 0 ? (
                <p className="text-slate-500">
                  {hi ? "हाल की कोई गतिविधि दर्ज नहीं है।" : "No recent client activity events."}
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {activity.map((a: any) => (
                    <div
                      key={a._id}
                      className="flex justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2 text-[11px]"
                    >
                      <span className="font-semibold text-[#081a33] break-words">{a.action}</span>
                      <span className="text-slate-400 shrink-0">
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
