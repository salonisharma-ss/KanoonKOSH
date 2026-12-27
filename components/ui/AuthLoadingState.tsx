"use client";

import Nav from "@/components/Nav";

/**
 * Calm light-theme loading skeleton displayed while Convex Auth restores
 * client session state, preventing blank white flashes or premature auth banners.
 */
export default function AuthLoadingState({ label = "Loading workspace..." }: { label?: string }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] text-[#111827]">
      <Nav />
      <main className="page-container flex-1 py-10 space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 animate-pulse space-y-3">
          <div className="h-3.5 w-32 rounded bg-slate-200" />
          <div className="h-7 w-72 max-w-full rounded bg-slate-200" />
          <div className="h-4 w-96 max-w-full rounded bg-slate-100" />
        </div>
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 h-64 animate-pulse space-y-3">
            <div className="h-4 w-28 rounded bg-slate-200" />
            <div className="h-10 w-full rounded-xl bg-slate-100" />
            <div className="h-10 w-full rounded-xl bg-slate-100" />
          </div>
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 h-64 animate-pulse space-y-3">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="h-24 w-full rounded-xl bg-slate-100" />
            <div className="h-10 w-1/2 rounded-xl bg-slate-100" />
          </div>
        </div>
        <p className="text-center text-xs font-medium text-[#475569]">{label}</p>
      </main>
    </div>
  );
}
