"use client";

import Link from "next/link";
import { useEffect } from "react";
import { reportErrorToSentry } from "@/lib/sentry";

export default function GlobalAppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void reportErrorToSentry(error, {
      surface: "next_app_error_boundary",
      digest: error.digest || "none",
    });
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] px-4 text-[#081a33]">
      <div className="max-w-md w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-4">
        <h1 className="text-xl font-black">Something went wrong</h1>
        <p className="text-xs text-slate-600 leading-relaxed">
          KanoonKOSH encountered an unexpected error. Your saved documents, cases, and legal drafts remain safe.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-primary text-xs px-5 py-2.5"
          >
            Try Again
          </button>
          <Link href="/" className="btn-outline text-xs px-5 py-2.5">
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
