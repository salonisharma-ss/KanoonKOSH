"use client";

import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  FileText,
  Newspaper,
  Scale,
  Search,
  ScrollText,
  Sparkles,
  Award,
  Clock,
  Landmark,
  X,
} from "lucide-react";
import { useConvexAuth, useQuery } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import PageBreadcrumb from "@/components/PageBreadcrumb";
import AuthLoadingState from "@/components/ui/AuthLoadingState";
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
  const router = useRouter();
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  const { t } = useLanguage();
  const me = useQuery(api.accounts.me, isAuthenticated ? {} : "skip");
  const onboarded = Boolean(isAuthenticated && me?.onboardingComplete);
  const [kind, setKind] = useState("");
  const [area, setArea] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [dateWindow, setDateWindow] = useState<"all" | "7d" | "30d">("all");
  const [mountNow] = useState(() => Date.now());
  const [search, setSearch] = useState("");
  const [selectedUpdate, setSelectedUpdate] = useState<any | null>(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.replace(`/login?redirect=${encodeURIComponent("/updates")}`);
    } else if (!authLoading && isAuthenticated && me !== undefined && (me === null || !me.onboardingComplete)) {
      router.replace(`/onboarding?redirect=${encodeURIComponent("/updates")}`);
    }
  }, [authLoading, isAuthenticated, me, router]);

  const items = useQuery(
    api.updates.feed,
    onboarded
      ? {
          kind: (kind || undefined) as any,
          practiceArea: area || undefined,
          jurisdiction: jurisdiction || undefined,
        }
      : "skip",
  );

  const areas = useQuery(api.updates.practiceAreas, onboarded ? {} : "skip");
  const syncStatus = useQuery(api.updates.getSyncStatus, onboarded ? {} : "skip");

  const filteredItems = useMemo(() => {
    if (!items) return undefined;

    const query = search.trim().toLowerCase();
    const cutoff =
      dateWindow === "7d"
        ? mountNow - 7 * 86400000
        : dateWindow === "30d"
          ? mountNow - 30 * 86400000
          : 0;

    return items.filter((item: any) => {
      if (cutoff && item.publishedAt < cutoff) return false;
      if (!query) return true;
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
  }, [items, search, dateWindow, mountNow]);

  if (authLoading || !isAuthenticated || me === undefined || !me?.onboardingComplete) {
    return <AuthLoadingState label="Checking workspace session for Legal Updates..." />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f3ee] text-[#111111]">
      <Nav />

      <main className="flex-1">
        {/* Concept A Monochrome Editorial Header */}
        <section className="relative overflow-hidden border-b border-[#252525] bg-[#111111] py-10 sm:py-12 text-[#f5f3ee]">
          <div className="relative page-container max-w-5xl">
            <div className="mb-3">
              <PageBreadcrumb dark items={[{ label: "Legal Updates" }]} />
            </div>
            <h1 className="font-editorial mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {t.pages.updatesHeroTitle}
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm sm:text-[15px] leading-relaxed text-[#d8d5ce]">
              {t.pages.updatesHeroSub}
            </p>
          </div>
        </section>

        <div className="page-container py-8">
        {/* Search & Filters */}
        <section className="kanoon-card space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#d8d5ce] bg-[#f5f3ee] text-[#762b3c]">
              <Search size={19} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111111]">Filter Updates & Precedents</h2>
              <p className="text-xs text-[#4a4945]">
                Explore Supreme Court &amp; High Court rulings, statutory amendments, and official notifications
              </p>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-[1fr_180px_180px_170px]">
            <div className="relative">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#4a4945]"
              />
              <input
                className="input !pl-10 text-sm"
                placeholder="Search judgments, new laws, amendments, or notifications..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              className="input text-sm"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
            >
              <option value="">All Jurisdictions</option>
              <option value="IN">Central / Supreme Court (IN)</option>
              <option value="IN-DL">Delhi High Court (IN-DL)</option>
            </select>

            <select
              className="input text-sm"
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

            <select
              className="input text-sm"
              value={dateWindow}
              onChange={(e) => setDateWindow(e.target.value as "all" | "7d" | "30d")}
            >
              <option value="all">All Dates</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>

          {/* Kind Selector Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1 border-t border-[#d8d5ce] pt-3">
            {KINDS.map((item) => {
              const Icon = item.icon;
              const selected = kind === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setKind(item.key)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition ${
                    selected
                      ? "bg-[#111111] text-white"
                      : "border border-[#d8d5ce] bg-white text-[#252525] hover:border-[#111111]"
                  }`}
                >
                  <Icon size={14} className={selected ? "text-white" : "text-[#762b3c]"} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Feed Header */}
        <div className="mt-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="section-label">CURATED UPDATES · SUPREME COURT &amp; OFFICIAL STATUTES</p>
            <h2 className="font-editorial mt-1 text-2xl font-bold text-[#111111]">
              Precedents &amp; Statutory Bulletins
            </h2>
          </div>

          <div className="flex flex-col sm:items-end gap-1">
            {syncStatus && (
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#4a4945]">
                <Clock size={12} className="text-[#762b3c]" />
                <span>
                  {syncStatus.lastSuccessAt
                    ? `Last synced: ${new Date(syncStatus.lastSuccessAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`
                    : syncStatus.lastRunAt
                      ? `Last check: ${new Date(syncStatus.lastRunAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`
                      : "Official source sync awaiting first schedule"}
                  {syncStatus.totalUpdates > 0 ? ` · ${syncStatus.totalUpdates} official items` : ""}
                </span>
              </p>
            )}
            <p className="text-xs sm:text-sm font-semibold text-[#4a4945]">
              {filteredItems === undefined
                ? "Scanning legal repository..."
                : `${filteredItems.length} record${filteredItems.length === 1 ? "" : "s"} indexed`}
            </p>
          </div>
        </div>

        {syncStatus?.sources?.some((s) => s.lastError) && (!filteredItems || filteredItems.length === 0) && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Official update source temporarily unreachable ({syncStatus.sources.find((s) => s.lastError)?.lastError}). Existing saved bulletins remain visible whenever available.
          </div>
        )}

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
          <div className="card mt-6 text-center py-14">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-[#d8d5ce] bg-[#f5f3ee] text-[#762b3c]">
              <BookOpen size={26} />
            </div>

            <h3 className="mt-4 text-lg font-bold text-[#111111]">
              No new verified updates today. Showing the latest available updates.
            </h3>

            <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm leading-relaxed text-[#4a4945]">
              {search || kind || area || jurisdiction || dateWindow !== "all"
                ? "Try resetting your search terms or clearing date, jurisdiction, and practice area filters."
                : "New judgments and statutory notices appear automatically after feed synchronization runs."}
            </p>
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
                  className="card group transition hover:border-[#762b3c]"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#d8d5ce] bg-[#f5f3ee] text-[#111111] transition group-hover:bg-[#111111] group-hover:text-white">
                        <Icon size={20} />
                      </div>

                      <div>
                        {/* Meta Tags */}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="badge text-[10px] font-bold">
                            {kindLabel(item.kind)}
                          </span>

                          {item.sourceCategory && (
                            <span className="rounded bg-[#f5f3ee] border border-[#d8d5ce] px-2 py-0.5 text-[10px] font-semibold text-[#4a4945]">
                              {item.sourceCategory}
                            </span>
                          )}

                          {item.jurisdiction && (
                            <span className="badge-gold text-[10px] font-bold">
                              {item.jurisdiction}
                            </span>
                          )}

                          <span className="flex items-center gap-1 text-[11px] text-[#5a5852]">
                            <CalendarDays size={12} />
                            {timeAgo(item.publishedAt)}
                          </span>
                        </div>

                        {/* Title */}
                        <h3 className="mt-2.5 text-base sm:text-lg font-bold text-[#111111] transition group-hover:text-[#762b3c]">
                          {item.title}
                        </h3>

                        {/* Summary */}
                        <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#4a4945]">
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
                          className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#111111] hover:text-[#762b3c] rounded-md border border-[#d8d5ce] bg-[#f5f3ee] px-3 py-1.5 transition"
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
        </div>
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