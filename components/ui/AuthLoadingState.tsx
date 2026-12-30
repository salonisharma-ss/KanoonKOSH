"use client";

import Nav from "@/components/Nav";

/**
 * Calm editorial loading skeleton displayed while Convex Auth restores
 * client session state, preventing blank flashes or premature auth banners.
 */
export default function AuthLoadingState({ label = "Loading workspace..." }: { label?: string }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#f5f3ee] text-[#111111]">
      <Nav />
      <main className="page-container flex-1 py-10 space-y-6">
        <div className="rounded-xl border border-[#d8d5ce] bg-white p-6 animate-pulse space-y-3">
          <div className="h-3.5 w-32 rounded bg-[#e8e4dc]" />
          <div className="h-7 w-72 max-w-full rounded bg-[#e8e4dc]" />
          <div className="h-4 w-96 max-w-full rounded bg-[#efede7]" />
        </div>
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-xl border border-[#d8d5ce] bg-white p-5 h-64 animate-pulse space-y-3">
            <div className="h-4 w-28 rounded bg-[#e8e4dc]" />
            <div className="h-10 w-full rounded-lg bg-[#efede7]" />
            <div className="h-10 w-full rounded-lg bg-[#efede7]" />
          </div>
          <div className="lg:col-span-8 rounded-xl border border-[#d8d5ce] bg-white p-5 h-64 animate-pulse space-y-3">
            <div className="h-4 w-40 rounded bg-[#e8e4dc]" />
            <div className="h-24 w-full rounded-lg bg-[#efede7]" />
            <div className="h-10 w-1/2 rounded-lg bg-[#efede7]" />
          </div>
        </div>
        <p className="text-center text-xs font-medium text-[#4a4945]">{label}</p>
      </main>
    </div>
  );
}
