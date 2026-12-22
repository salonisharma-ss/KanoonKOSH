"use client";

import { AlertCircle, RefreshCw, X } from "lucide-react";
import { ErrorLang, FriendlyErrorInfo, toStructuredFriendlyError } from "@/lib/errorMessage";

interface FriendlyErrorBannerProps {
  error: unknown;
  lang?: ErrorLang;
  fallback?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export default function FriendlyErrorBanner({
  error,
  lang = "EN",
  fallback,
  onRetry,
  onDismiss,
  className = "",
}: FriendlyErrorBannerProps) {
  if (!error) return null;

  const info: FriendlyErrorInfo =
    typeof error === "object" &&
    error !== null &&
    "title" in error &&
    "message" in error &&
    "nextStep" in error
      ? (error as FriendlyErrorInfo)
      : toStructuredFriendlyError(error, { lang, fallback });

  const hi = lang === "HI";

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-rose-900 shadow-xs ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle size={17} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-black text-rose-950">{info.title}</p>
            {info.referenceId && (
              <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-700 border border-rose-200">
                {info.referenceId}
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-rose-800">{info.message}</p>
          <p className="text-[11px] font-medium text-rose-700">
            <strong className="font-bold">{hi ? "आगे क्या करें: " : "What to do next: "}</strong>
            {info.nextStep}
          </p>
          {onRetry && info.retryable && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100 transition"
              >
                <RefreshCw size={12} aria-hidden="true" />
                <span>{hi ? "फिर प्रयास करें" : "Try Again"}</span>
              </button>
            </div>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label={hi ? "त्रुटि संदेश बंद करें" : "Dismiss error message"}
            className="rounded-lg p-1 text-rose-500 hover:bg-rose-100 hover:text-rose-800 transition shrink-0"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
