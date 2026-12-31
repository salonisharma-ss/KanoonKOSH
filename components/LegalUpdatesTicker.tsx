"use client";

import Link from "next/link";
import { useState } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";

function formatShortDate(ms: number) {
  try {
    return new Date(ms).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function kindText(kind: string, hi: boolean) {
  if (kind === "judgment") return hi ? "निर्णय" : "Judgment";
  if (kind === "legislation") return hi ? "अधिनियम" : "Legislation";
  return hi ? "सूचना" : "Notice";
}

export default function LegalUpdatesTicker() {
  const { isAuthenticated } = useConvexAuth();
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const updates = useQuery(api.updates.tickerPreview, { limit: 6 });
  const [paused, setPaused] = useState(false);

  const updatesDest = isAuthenticated
    ? "/updates"
    : `/login?redirect=${encodeURIComponent("/updates")}`;

  return (
    <div
      className="ticker-pause-scope w-full bg-[#111111] text-[#F5F3EE] border-b border-[#252525] text-xs"
      role="region"
      aria-label={hi ? "कानूनी अपडेट टिकर" : "Verified Legal Updates Ticker"}
    >
      <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-[#762B3C]" aria-hidden="true" />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] whitespace-nowrap text-white">
            {hi ? "कानूनी अपडेट" : "Legal Updates"}
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume legal updates ticker" : "Pause legal updates ticker"}
            title={paused ? "Resume ticker" : "Pause ticker"}
            className="hidden sm:inline-flex h-5 w-5 items-center justify-center rounded hover:bg-white/10 text-[#A3A098] transition"
          >
            {paused ? <Play size={10} /> : <Pause size={10} />}
          </button>
        </div>

        <div className="flex-1 min-w-0 overflow-hidden">
          {updates === undefined ? (
            <p className="truncate text-[11px] text-[#A3A098]">
              {hi ? "नवीनतम कानूनी अपडेट देखे जा रहे हैं..." : "Checking indexed legal updates..."}
            </p>
          ) : updates.length === 0 ? (
            <p className="truncate text-[11px] text-[#A3A098]">
              {hi
                ? "आज कोई नया सत्यापित अपडेट नहीं। नवीनतम उपलब्ध अपडेट दिखाए जा रहे हैं।"
                : "No new verified updates today. Showing latest available updates."}
            </p>
          ) : (
            <div
              className="animate-legal-ticker flex items-center gap-8"
              style={paused ? { animationPlayState: "paused" } : undefined}
            >
              {[...updates, ...updates].map((item: any, i: number) => (
                <Link
                  key={`${item._id}-${i}`}
                  href={updatesDest}
                  className="inline-flex items-center gap-2.5 whitespace-nowrap group focus:underline outline-none"
                >
                  <span className="border border-[#3A3A3A] bg-[#252525] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#D8D5CE]">
                    {kindText(item.kind, hi)}
                  </span>
                  <span className="font-medium text-[#F5F3EE] group-hover:underline truncate max-w-[300px] sm:max-w-[440px]">
                    {item.title}
                  </span>
                  <span className="text-[11px] text-[#A3A098]">
                    {item.source} · {formatShortDate(item.publishedAt)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <Link
          href={updatesDest}
          className="inline-flex items-center gap-1 pl-2.5 sm:pl-3 border-l border-[#252525] text-[11px] font-semibold whitespace-nowrap shrink-0 text-[#F5F3EE] hover:text-white hover:underline transition"
        >
          <span className="sm:hidden">{hi ? "सभी" : "All"}</span>
          <span className="hidden sm:inline">{hi ? "सभी अपडेट देखें" : "View All Updates"}</span>
          <ArrowRight size={11} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
