"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useLanguage } from "@/components/LanguageProvider";
import {
  Plus,
  Search,
  Pin,
  PinOff,
  Pencil,
  Trash2,
  Check,
  X,
  MessageSquare,
} from "lucide-react";

export interface ChatSessionItem {
  _id: string;
  summary?: string;
  customTitle?: string;
  pinned?: boolean;
  category?: string;
  createdAt: number;
  updatedAt?: number;
  messages?: { role: string; content: string }[];
}

interface ChatHistorySidebarProps {
  sessions: ChatSessionItem[];
  activeSessionId: string | null;
  onSelectSession: (session: ChatSessionItem) => void;
  onNewChat: () => void;
  onDeletedActive?: () => void;
  categoryLabels?: Record<string, string>;
  title?: string;
  emptyText?: string;
  className?: string;
}

/**
 * Shared conversation sidebar supporting search, pinning, inline renaming,
 * and safe inline deletion across NyayaSetu AI assistants.
 */
export default function ChatHistorySidebar({
  sessions,
  activeSessionId,
  onSelectSession,
  onNewChat,
  onDeletedActive,
  categoryLabels,
  title,
  emptyText,
  className = "",
}: ChatHistorySidebarProps) {
  const { t } = useLanguage();
  const cs = t.chatSidebar;
  const resolvedTitle = title ?? cs.conversations;
  const resolvedEmpty = emptyText ?? cs.empty;
  const togglePin = useMutation(api.chat.togglePinSession);
  const renameSession = useMutation(api.chat.renameSession);
  const deleteSession = useMutation(api.chat.deleteSession);

  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredSessions = normalizedQuery
    ? sessions.filter((s) => {
        const label = (s.customTitle || s.summary || "").toLowerCase();
        const cat = (s.category || "").toLowerCase();
        return label.includes(normalizedQuery) || cat.includes(normalizedQuery);
      })
    : sessions;

  async function handlePin(s: ChatSessionItem) {
    setBusyId(s._id);
    try {
      await togglePin({ sessionId: s._id as Id<"chatSessions"> });
    } finally {
      setBusyId(null);
    }
  }

  async function handleRenameSubmit(id: string) {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }
    setBusyId(id);
    try {
      await renameSession({ sessionId: id as Id<"chatSessions">, title: trimmed });
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteConfirm(id: string) {
    setBusyId(id);
    try {
      await deleteSession({ sessionId: id as Id<"chatSessions"> });
      setConfirmDeleteId(null);
      if (activeSessionId === id) {
        onDeletedActive?.();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <aside className={`kanoon-card space-y-3 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MessageSquare size={14} className="text-[#3157d5] shrink-0" aria-hidden="true" />
          <h3 className="text-xs font-black uppercase tracking-wider text-[#081a33] truncate">
            {resolvedTitle}
          </h3>
        </div>
        <button
          type="button"
          onClick={onNewChat}
          className="btn-primary shrink-0 py-1.5 px-2.5 text-[11px]"
        >
          <Plus size={12} aria-hidden="true" />
          <span>{cs.newChat}</span>
        </button>
      </div>

      {sessions.length > 0 && (
        <div className="relative">
          <Search
            size={12}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={cs.filterPlaceholder}
            placeholder={cs.filterPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-1.5 pl-7 pr-7 text-[11px] text-slate-700 placeholder:text-slate-400 outline-none transition focus:border-blue-400 focus:bg-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={cs.clearFilter}
              title={cs.clearFilter}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={11} />
            </button>
          )}
        </div>
      )}

      <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-0.5">
        {filteredSessions.length === 0 ? (
          <p className="text-[11px] text-slate-400 py-6 text-center">
            {query ? cs.noFilterMatch : resolvedEmpty}
          </p>
        ) : (
          filteredSessions.map((s) => {
            const isSelected = activeSessionId === s._id;
            const isEditing = editingId === s._id;
            const isConfirmingDelete = confirmDeleteId === s._id;
            const isBusy = busyId === s._id;
            const displayTitle = s.customTitle || s.summary || cs.defaultTitle;
            const catText =
              (s.category && categoryLabels?.[s.category]) || s.category || cs.generalCategory;

            return (
              <div
                key={s._id}
                className={`group rounded-xl border p-2.5 text-xs transition ${
                  isSelected
                    ? "border-blue-400 bg-blue-50/80 shadow-sm"
                    : s.pinned
                      ? "border-amber-200/90 bg-amber-50/40 hover:bg-white"
                      : "border-slate-100 bg-slate-50 hover:border-slate-200 hover:bg-white"
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftTitle}
                      autoFocus
                      maxLength={80}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleRenameSubmit(s._id);
                        } else if (e.key === "Escape") {
                          setEditingId(null);
                        }
                      }}
                      className="min-w-0 flex-1 rounded-lg border border-blue-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 outline-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRenameSubmit(s._id)}
                      title={cs.saveTitle}
                      aria-label={cs.saveTitle}
                      className="rounded-lg bg-emerald-600 p-1 text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      title={cs.cancelRename}
                      aria-label={cs.cancelRename}
                      className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:text-slate-700"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSession(s)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        {s.pinned && (
                          <Pin
                            size={11}
                            className="shrink-0 text-amber-600 fill-amber-500/20"
                          />
                        )}
                        <p className="font-bold text-slate-800 truncate">
                          {displayTitle}
                        </p>
                      </div>
                      <p className="mt-0.5 text-[10px] text-slate-400 truncate">
                        {new Date(s.updatedAt ?? s.createdAt).toLocaleDateString("en-IN")} ·{" "}
                        {catText}
                      </p>
                    </button>

                    <div
                      className={`flex shrink-0 items-center gap-0.5 transition-opacity ${
                        isSelected || s.pinned || isConfirmingDelete
                          ? "opacity-100"
                          : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                      }`}
                    >
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-1.5 py-0.5">
                          <span className="text-[10px] font-bold text-rose-700">{cs.deletePrompt}</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteConfirm(s._id)}
                            title={cs.confirmDelete}
                            aria-label={cs.confirmDelete}
                            className="rounded bg-rose-600 p-0.5 text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            <Check size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            title={cs.cancelDelete}
                            aria-label={cs.cancelDelete}
                            className="rounded p-0.5 text-slate-500 hover:bg-white"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handlePin(s)}
                            title={s.pinned ? cs.unpin : cs.pin}
                            aria-label={s.pinned ? cs.unpin : cs.pin}
                            className={`rounded-lg p-1 transition ${
                              s.pinned
                                ? "text-amber-600 hover:bg-amber-100/70"
                                : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            }`}
                          >
                            {s.pinned ? <PinOff size={12} /> : <Pin size={12} />}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              setEditingId(s._id);
                              setDraftTitle(displayTitle);
                            }}
                            title={cs.rename}
                            aria-label={cs.rename}
                            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-[#3157d5]"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setEditingId(null);
                              setConfirmDeleteId(s._id);
                            }}
                            title={cs.remove}
                            aria-label={cs.remove}
                            className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
