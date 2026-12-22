"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { toStructuredFriendlyError } from "@/lib/errorMessage";
import { reportErrorToSentry } from "@/lib/sentry";

export default function GlobalAppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const friendly = toStructuredFriendlyError(error, {
    lang,
    fallback: hi
      ? "इस पृष्ठ को लोड करते समय कुछ समस्या आ गई। कृपया पुनः प्रयास करें।"
      : "KanoonKOSH encountered an unexpected error while loading this screen.",
  });

  useEffect(() => {
    void reportErrorToSentry(error, {
      surface: "next_app_error_boundary",
      digest: error.digest || "none",
    });
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] px-4 text-[#081a33]">
      <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-4">
        <h1 className="text-xl font-black">{friendly.title}</h1>
        <p className="text-xs text-slate-600 leading-relaxed">{friendly.message}</p>
        <p className="text-[11px] font-medium text-slate-500">{friendly.nextStep}</p>
        {friendly.referenceId && (
          <p className="text-[10px] font-mono text-slate-400">{friendly.referenceId}</p>
        )}
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-primary text-xs px-5 py-2.5"
          >
            {hi ? "फिर प्रयास करें" : "Try Again"}
          </button>
          <Link href="/" className="btn-outline text-xs px-5 py-2.5">
            {hi ? "होम पर वापस जाएं" : "Return Home"}
          </Link>
        </div>
      </div>
    </div>
  );
}
