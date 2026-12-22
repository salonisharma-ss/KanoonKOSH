"use client";

import { useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { X, Send, Paperclip, FileText, Download, MessageSquare, ShieldCheck } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useLanguage } from "@/components/LanguageProvider";
import FriendlyErrorBanner from "@/components/FriendlyErrorBanner";
import { toUserFriendlyError } from "@/lib/errorMessage";

interface BookingChatModalProps {
  bookingId: Id<"bookings">;
  title: string;
  subtitle?: string;
  bookingStatus?: "pending" | "accepted" | "rejected" | "cancelled";
  currentRole: "citizen" | "advocate";
  onClose: () => void;
}

export default function BookingChatModal({
  bookingId,
  title,
  subtitle,
  bookingStatus,
  currentRole,
  onClose,
}: BookingChatModalProps) {
  const { lang, t } = useLanguage();
  const chatT = t.bookingChat;
  const messages = useQuery(api.bookingMessages.listMessages, { bookingId });
  const sendMessage = useMutation(api.bookingMessages.sendMessage);
  const generateUploadUrl = useMutation(api.bookingMessages.generateChatAttachmentUrl);

  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<{ storageId: Id<"_storage">; name: string } | null>(
    null,
  );
  const [uploading, setUploading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages?.length]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploadUrl = await generateUploadUrl({});
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!res.ok) throw new Error(chatT.uploadFailed);
      const json = await res.json();
      setAttachment({ storageId: json.storageId, name: file.name });
    } catch (err) {
      setError(toUserFriendlyError(err, chatT.uploadFailed));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() && !attachment) return;
    setBusy(true);
    setError(null);
    try {
      await sendMessage({
        bookingId,
        body: body.trim(),
        attachmentStorageId: attachment?.storageId,
        attachmentName: attachment?.name,
      });
      setBody("");
      setAttachment(null);
    } catch (err) {
      setError(toUserFriendlyError(err, chatT.sendFailed));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-chat-title"
    >
      <div className="flex h-[540px] max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-[#081a33] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 text-amber-300">
              <MessageSquare size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p id="booking-chat-title" className="truncate text-sm font-black">
                  {title}
                </p>
                {bookingStatus && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      bookingStatus === "accepted"
                        ? "bg-emerald-500/20 text-emerald-200"
                        : bookingStatus === "rejected" || bookingStatus === "cancelled"
                          ? "bg-rose-500/20 text-rose-200"
                          : "bg-amber-400/20 text-amber-200"
                    }`}
                  >
                    {chatT.statuses[bookingStatus]}
                  </span>
                )}
              </div>
              {subtitle && <p className="truncate text-[11px] text-slate-300">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white transition"
            aria-label={chatT.closeChat}
            title={chatT.closeChat}
          >
            <X size={16} />
          </button>
        </div>

        {/* Security Note */}
        <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-5 py-2 text-[11px] text-slate-500">
          <ShieldCheck size={13} className="text-emerald-600 shrink-0" aria-hidden="true" />
          <span className="leading-snug">{chatT.privateThread}</span>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f8fafc]" aria-live="polite">
          {messages === undefined ? (
            <p className="py-10 text-center text-xs text-slate-400">{chatT.loadingMessages}</p>
          ) : messages.length === 0 ? (
            <div className="py-12 text-center space-y-1.5">
              <MessageSquare size={26} className="mx-auto text-slate-300" aria-hidden="true" />
              <p className="text-xs font-bold text-slate-600">{chatT.noMessagesTitle}</p>
              <p className="text-[11px] text-slate-400">{chatT.noMessagesDesc}</p>
            </div>
          ) : (
            messages.map((msg: any) => {
              const mine = msg.senderRole === currentRole;
              return (
                <div key={msg._id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs shadow-sm ${
                      mine
                        ? "bg-[#081a33] text-white"
                        : "border border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-3 text-[10px] opacity-75">
                      <span className="font-bold">{msg.senderName}</span>
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {msg.body && <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.body}</p>}
                    {msg.attachmentUrl && (
                      <a
                        href={msg.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`mt-2 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          mine
                            ? "bg-white/15 text-amber-300 hover:bg-white/25"
                            : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                        }`}
                      >
                        <FileText size={13} aria-hidden="true" />
                        <span className="truncate max-w-[180px]">
                          {msg.attachmentName || chatT.documentFallback}
                        </span>
                        <Download size={12} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form onSubmit={handleSend} className="border-t border-slate-200 bg-white p-3.5 space-y-2">
          {error && (
            <FriendlyErrorBanner
              error={error}
              lang={lang}
              fallback={chatT.sendFailed}
              onDismiss={() => setError(null)}
            />
          )}
          {attachment && (
            <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs text-blue-900">
              <span className="flex items-center gap-1.5 truncate">
                <FileText size={13} aria-hidden="true" />
                <span className="truncate">{attachment.name}</span>
              </span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="text-red-600 hover:underline text-[11px] font-bold shrink-0"
              >
                {t.common.remove}
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <label
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 transition focus-within:ring-2 focus-within:ring-blue-500"
              title={chatT.attachTooltip}
              aria-label={chatT.attachTooltip}
            >
              <Paperclip size={15} aria-hidden="true" />
              <input
                type="file"
                accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
                onChange={handleFileSelect}
                className="sr-only"
              />
            </label>

            <input
              type="text"
              className="input flex-1 text-xs py-2"
              aria-label={chatT.placeholder}
              placeholder={uploading ? chatT.uploadingFile : chatT.placeholder}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={busy || uploading}
            />

            <button
              type="submit"
              disabled={busy || uploading || (!body.trim() && !attachment)}
              className="btn-primary px-4 py-2 text-xs font-bold shrink-0"
            >
              <Send size={13} aria-hidden="true" />
              <span>{chatT.send}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
