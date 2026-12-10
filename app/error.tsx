"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RefreshCw, Home, Scale, ShieldAlert } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("KanoonKOSH Error Boundary caught:", error);
  }, [error]);

  const looksLikeBackend =
    /function|convex|not found|deployment|fetch|network/i.test(error?.message ?? "");

  return (
    <div className="flex min-h-[85vh] flex-col items-center justify-center bg-[#f6f8fc] px-4 py-12 text-[#081a33]">
      <div className="card w-full max-w-lg border-slate-200/90 p-8 text-center shadow-xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-50 text-amber-600 shadow-inner">
          {looksLikeBackend ? <ShieldAlert size={32} /> : <AlertTriangle size={32} />}
        </div>

        <p className="section-label mt-5">SYSTEM NOTIFICATION</p>
        <h1 className="mt-2 text-2xl font-black text-[#081a33]">
          {looksLikeBackend ? "Backend Service Synchronizing" : "An Unexpected Issue Occurred"}
        </h1>

        {looksLikeBackend ? (
          <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-600">
            The platform is attempting to connect to its Convex backend service. If running locally, ensure your backend is active (<code>npm run dev</code> or <code>npx convex dev</code>).
          </p>
        ) : (
          <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-600">
            A temporary client error was encountered while processing this legal view. You can reload the component or return to the platform homepage.
          </p>
        )}

        {error?.message && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left font-mono text-[11px] text-slate-600 break-words max-h-24 overflow-y-auto">
            {error.message}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={reset}
            className="btn text-xs sm:text-sm px-5 py-2.5 flex items-center gap-1.5"
          >
            <RefreshCw size={14} />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="btn-ghost text-xs sm:text-sm px-5 py-2.5 flex items-center gap-1.5"
          >
            <Home size={14} />
            <span>Return Home</span>
          </Link>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
          KanoonKOSH Indian Legal Intelligence System · Support & Diagnostic Mode
        </div>
      </div>
    </div>
  );
}
