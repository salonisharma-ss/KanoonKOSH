"use client";

import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  FileText,
  Newspaper,
  RefreshCw,
  Scale,
  Search,
  ScrollText,
  Sparkles,
  Award,
  Clock,
  Landmark,
  X,
} from "lucide-react";
import { useMutation, useQuery } from "convex/react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import { useLanguage } from "@/components/LanguageProvider";

const KINDS = [
  { key: "", label: "All Updates", icon: Newspaper },
  { key: "judgment", label: "SC & HC Judgments", icon: Scale },
  { key: "legislation", label: "New Laws & Amendments", icon: ScrollText },
  { key: "news", label: "Govt Notices & Legal News", icon: Landmark },
];

function timeAgo(ms: number) {
  const days = Math.floor((Date.now() - ms) / 86400000);

  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;

  return new Date(ms).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function kindLabel(kind: string) {
  if (kind === "judgment") return "Precedent Judgment";
  if (kind === "legislation") return "Central / State Act";
  if (kind === "news") return "Official Legal Update";
  return kind || "General Update";
}

function kindIcon(kind: string) {
  if (kind === "judgment") return Scale;
  if (kind === "legislation") return ScrollText;
  return Landmark;
}

export default function UpdatesPage() {
  const { t } = useLanguage();
  const [kind, setKind] = useState("");
  const [area, setArea] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [search, setSearch] = useState("");
  const [selectedUpdate, setSelectedUpdate] = useState<any | null>(null);

  const items = useQuery(api.updates.feed, {
    kind: (kind || undefined) as any,
    practiceArea: area || undefined,
    jurisdiction: jurisdiction || undefined,
  });

  const areas = useQuery(api.updates.practiceAreas);
  const seed = useMutation(api.updates.seedDemoUpdates);

  const filteredItems = useMemo(() => {
    if (!items) return undefined;

    const query = search.trim().toLowerCase();

    if (!query) return items;

    return items.filter((item: any) => {
      const searchableText = [
        item.title,
        item.summary,
        item.source,
        item.jurisdiction,
        ...(item.practiceAreas ?? []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [items, search]);

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f8fc] text-[#081a33]">
      <Nav />

      <main className="page-container flex-1 py-8">
        {/* Hero Section */}
        <section className="relative overflow-hidden rounded-3xl bg-[#081a33] p-6 text-white shadow-2xl sm:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-blue-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="mb-4">
                <PageBreadcrumb dark items={[{ label: "Legal Updates" }]} />
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1.5 text-xs font-semibold text-amber-300">
                <Sparkles size={14} />
                <span>{t.pages.updatesHeroBadge}</span>
              </div>

              <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl">
                {t.pages.updatesHeroTitle}
              </h1>

              <p className="mt-4 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-300 sm:text-base">
                {t.pages.updatesHeroSub}
              </p>
            </div>

            {items && process.env.NEXT_PUBLIC_PRODUCTION_STRICT !== "true" && (
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-200 transition hover:bg-amber-400/20 shrink-0"
                onClick={() => void seed()}
              >
                <RefreshCw size={15} />
                <span>Refresh Sample Updates</span>
              </button>
            )}
          </div>
        </section>

        {/* Search & Filters */}
        <section className="card mt-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5]">
              <Search size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#081a33]">Filter Updates & Precedents</h2>
              <p className="text-xs text-slate-500">
                Explore latest legal news, statutory amendments, Supreme Court &amp; High Court rulings, and government notifications
              </p>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-[1fr_200px_200px]">
            <div className="relative">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="input pl-10 text-xs sm:text-sm"
                placeholder="Search judgments, new laws, amendments, or notifications..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="input text-xs sm:text-sm"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
            >
              <option value="">All Jurisdictions</option>
              <option value="IN">Central / Supreme Court (IN)</option>
              <option value="IN-DL">Delhi High Court (IN-DL)</option>
            </select>

            <select
              className="input text-xs sm:text-sm"
              value={area}
              onChange={(e) => setArea(e.target.value)}
            >
              <option value="">All Practice Areas</option>
              {areas?.map((practiceArea: any) => (
                <option key={practiceArea} value={practiceArea}>
                  {practiceArea}
                </option>
              ))}
            </select>
          </div>

          {/* Kind Selector Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1 border-t border-slate-100 pt-3">
            {KINDS.map((item) => {
              const Icon = item.icon;
              const selected = kind === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setKind(item.key)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                    selected
                      ? "bg-[#081a33] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon size={14} className={selected ? "text-amber-300" : "text-slate-400"} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Feed Header */}
        <div className="mt-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="section-label">CURATED INTELLIGENCE</p>
            <h2 className="mt-1 text-2xl font-black text-[#081a33]">
              Precedents & Statutory Bulletins
            </h2>
          </div>

          <p className="text-xs sm:text-sm font-semibold text-slate-500">
            {filteredItems === undefined
              ? "Scanning legal repository..."
              : `${filteredItems.length} record${filteredItems.length === 1 ? "" : "s"} indexed`}
          </p>
        </div>

        {/* Loading Skeleton */}
        {filteredItems === undefined && (
          <div className="mt-5 space-y-4">
            {[1, 2, 3].map((item) => (
              <div key={item} className="card animate-pulse p-6">
                <div className="h-4 w-32 bg-slate-200 rounded mb-3" />
                <div className="h-6 w-3/4 bg-slate-200 rounded mb-2" />
                <div className="h-4 w-full bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {filteredItems && filteredItems.length === 0 && (
          <div className="card mt-6 text-center py-16">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 text-[#3157d5]">
              <BookOpen size={30} />
            </div>

            <h3 className="mt-4 text-xl font-black text-[#081a33]">
              No Updates Matching Your Query
            </h3>

            <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm leading-relaxed text-slate-500">
              Try resetting your search terms or clearing jurisdiction and practice area filters.
            </p>

            {process.env.NEXT_PUBLIC_PRODUCTION_STRICT !== "true" && (
              <button
                type="button"
                className="btn-outline mt-6 text-xs sm:text-sm px-5 py-2"
                onClick={() => void seed()}
              >
                <RefreshCw size={14} className="mr-2" />
                <span>Load Sample Legal Updates</span>
              </button>
            )}
          </div>
        )}

        {/* Update Cards */}
        {filteredItems && filteredItems.length > 0 && (
          <div className="mt-5 space-y-4">
            {filteredItems.map((item: any) => {
              const Icon = kindIcon(item.kind);

              return (
                <article
                  key={item._id}
                  className="card group border-slate-200/90 shadow-sm transition hover:shadow-md hover:border-blue-300"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5] transition group-hover:bg-[#081a33] group-hover:text-amber-300">
                        <Icon size={22} />
                      </div>

                      <div>
                        {/* Meta Tags */}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="badge text-[10px] font-bold">
                            {kindLabel(item.kind)}
                          </span>

                          {item.jurisdiction && (
                            <span className="badge-gold text-[10px] font-bold">
                              {item.jurisdiction}
                            </span>
                          )}

                          <span className="flex items-center gap-1 text-[11px] text-slate-400">
                            <CalendarDays size={12} />
                            {timeAgo(item.publishedAt)}
                          </span>
                        </div>

                        {/* Title */}
                        <h3 className="mt-2.5 text-base sm:text-lg font-bold text-[#081a33] transition group-hover:text-[#3157d5]">
                          {item.title}
                        </h3>

                        {/* Summary */}
                        <p className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                          {item.summary}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start">
                      <button
                        type="button"
                        onClick={() => setSelectedUpdate(item)}
                        className="btn-outline py-1.5 px-3 text-xs"
                      >
                        Read Brief
                      </button>
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-[#3157d5] hover:underline rounded-xl bg-blue-50 px-3 py-1.5 transition hover:bg-blue-100"
                        >
                          <span>Official Source</span>
                          <ArrowUpRight size={14} />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Footer Tags */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
                    <span className="font-semibold text-slate-400 text-[11px] uppercase tracking-wider">
                      Authority:
                    </span>
                    <span className="font-bold text-slate-700">{item.source}</span>

                    {item.practiceAreas?.map((practiceArea: string) => (
                      <span key={practiceArea} className="badge text-[10px] font-medium">
                        {practiceArea}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="mx-auto mt-10 max-w-2xl text-center text-xs leading-relaxed text-slate-400">
          <strong>Research Disclaimer:</strong> Summaries are generated to assist legal practitioners and citizens with rapid overview. Citations must be cross-verified against official reporters (SCC, AIR, or Supreme Court Reports) before court presentation.
        </p>
      </main>

      {selectedUpdate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedUpdate(null)}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-600"
            >
              <X size={20} />
            </button>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="badge text-[10px] font-bold">{kindLabel(selectedUpdate.kind)}</span>
              {selectedUpdate.jurisdiction && (
                <span className="badge-gold text-[10px] font-bold">{selectedUpdate.jurisdiction}</span>
              )}
              <span className="text-[11px] text-slate-400">
                {new Date(selectedUpdate.publishedAt).toLocaleDateString("en-IN")}
              </span>
            </div>
            <h2 className="text-xl font-black text-[#081a33] pr-6">{selectedUpdate.title}</h2>
            <p className="text-xs sm:text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {selectedUpdate.summary}
            </p>
            <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500">
                Source / Authority: <strong className="text-slate-800">{selectedUpdate.source}</strong>
              </span>
              {selectedUpdate.url && (
                <a
                  href={selectedUpdate.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary text-xs py-1.5 px-3.5"
                >
                  Open Official Notification →
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}