"use client";

import { useAction, useQuery } from "convex/react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import RoleGuard from "@/components/RoleGuard";
import WorkspaceShell from "@/components/WorkspaceShell";
import { useLanguage } from "@/components/LanguageProvider";
import { getAdvocateWorkspaceNav } from "@/lib/workspaceNav";
import {
  ArrowLeft,
  Briefcase,
  FileText,
  Search,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  Scale,
  Printer,
  Calendar,
  User,
  ChevronDown,
  Layers,
} from "lucide-react";

export default function MatterPage() {
  const { t } = useLanguage();
  return (
    <RoleGuard requiredRole="advocate">
      <WorkspaceShell
        roleLabel="Advocate Chambers"
        workspaceTitle="Matter Research & Case File"
        workspaceSubtitle="Verified precedent research, citation verification, and pleading preparation"
        navItems={getAdvocateWorkspaceNav(t)}
        activeId="practice"
      >
        <MatterDetailContent />
      </WorkspaceShell>
    </RoleGuard>
  );
}

function MatterDetailContent() {
  const params = useParams();
  const matterId = params.id as string;
  const data = useQuery(api.crm.getMatter, { matterId: matterId as any });

  return (
    <div>
        {data === undefined ? (
          <div className="card max-w-xl mx-auto py-12 text-center animate-pulse">
            <div className="h-6 w-48 bg-slate-200 rounded mx-auto mb-3" />
            <div className="h-4 w-72 bg-slate-100 rounded mx-auto" />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Navigation & Header */}
            <div>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#3157d5] hover:underline"
              >
                <ArrowLeft size={14} />
                <span>Back to Chambers Workspace</span>
              </Link>

              <div className="card mt-3 border-slate-200/90 shadow-md">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge-gold text-[10px] font-bold">
                        {data.matter.category} / {data.matter.subcategory}
                      </span>
                      <span className="badge text-[10px] font-bold uppercase">
                        Status: {data.matter.status}
                      </span>
                    </div>

                    <h1 className="mt-2 text-2xl sm:text-3xl font-black text-[#081a33]">
                      {data.matter.title}
                    </h1>

                    <p className="mt-1 text-xs sm:text-sm text-slate-500 flex items-center gap-2">
                      <User size={13} className="text-[#3157d5]" />
                      <span>Client: <strong>{data.client?.name}</strong></span>
                      {data.client?.phone && <span>({data.client.phone})</span>}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      <ShieldCheck size={14} /> Grounded AI Verification
                    </span>
                  </div>
                </div>

                {/* Case Summary */}
                {data.matter.summaryText && (
                  <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Case Facts & Summary
                    </p>
                    <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-700">
                      {data.matter.summaryText}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Main Grid: Research Panel (Left) & Metadata (Right) */}
            <div className="grid gap-6 xl:grid-cols-12">
              <div className="xl:col-span-8">
                <ResearchPanel
                  matterId={matterId}
                  defaultQuery={data.matter.summaryText || `${data.matter.category} ${data.matter.subcategory}`}
                />
              </div>

              <div className="xl:col-span-4">
                <RightSummaryPanel data={data} />
              </div>
            </div>

            {/* Drafting Studio Panel */}
            {data.briefs.length > 0 && (
              <DraftPanel briefId={data.briefs[0]._id} briefs={data.briefs} />
            )}

            {/* Existing Drafts List */}
            {data.drafts.length > 0 && (
              <section className="card space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-xl font-black text-[#081a33]">Matter Drafts Repository</h2>
                    <p className="text-xs text-slate-500">
                      {data.drafts.length} generated legal document{data.drafts.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <span className="badge-gold font-bold">Court Ready</span>
                </div>

                <div className="space-y-4">
                  {data.drafts.map((d: any) => (
                    <DraftViewCard key={d._id} draft={d} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
    </div>
  );
}

function DraftViewCard({ draft }: { draft: any }) {
  const [copied, setCopied] = useState(false);

  function copyContent() {
    void navigator.clipboard.writeText(draft.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <details className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" open>
      <summary className="flex cursor-pointer items-center justify-between list-none">
        <div className="flex items-center gap-2">
          <FileText size={18} className="text-[#3157d5]" />
          <span className="font-bold text-sm text-[#081a33] capitalize">
            {draft.docType.replace("_", " ")}
          </span>
          <span className="badge text-[10px] font-bold uppercase">{draft.status}</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            copyContent();
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          {copied ? (
            <>
              <Check size={13} className="text-emerald-600" />
              <span className="text-emerald-600">Copied</span>
            </>
          ) : (
            <>
              <Copy size={13} />
              <span>Copy Text</span>
            </>
          )}
        </button>
      </summary>

      <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 border border-slate-200 max-h-96 overflow-y-auto">
        {draft.content}
      </pre>
    </details>
  );
}

function RightSummaryPanel({ data }: { data: any }) {
  return (
    <aside className="space-y-5">
      {/* Matter Status Snapshot */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Briefcase size={16} className="text-[#3157d5]" />
          <h3 className="text-sm font-bold text-[#081a33]">Matter Snapshot</h3>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Client</p>
            <p className="mt-0.5 font-bold text-slate-800">{data.client?.name}</p>
            {data.client?.phone && <p className="text-slate-500 mt-0.5">{data.client.phone}</p>}
          </div>

          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Category</p>
            <p className="mt-0.5 font-bold text-slate-800">
              {data.matter.category} · {data.matter.subcategory}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">Current Status</p>
            <p className="mt-0.5 font-bold text-emerald-700 capitalize">{data.matter.status}</p>
          </div>
        </div>
      </div>

      {/* AI Intelligence Metrics */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-amber-500" />
          <h3 className="text-sm font-bold text-[#081a33]">Intelligence Assets</h3>
        </div>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-blue-50/70 p-3 border border-blue-100">
            <p className="text-2xl font-black text-[#3157d5]">{data.briefs?.length || 0}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mt-1">
              Verified Briefs
            </p>
          </div>

          <div className="rounded-xl bg-emerald-50/70 p-3 border border-emerald-100">
            <p className="text-2xl font-black text-emerald-700">{data.drafts?.length || 0}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mt-1">
              Legal Drafts
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-[11px] text-slate-500 leading-relaxed">
          <strong className="text-slate-700">Verification Guarantee:</strong> All citations match verified entries from Indian Kanoon or the eCourts corpus. Zero fabricated citations.
        </div>
      </div>
    </aside>
  );
}

function ResearchPanel({ matterId, defaultQuery }: { matterId: string; defaultQuery: string }) {
  const runResearch = useAction(api.research.runResearch);
  const [query, setQuery] = useState(defaultQuery);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);

  return (
    <section className="card space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-label">INDIAN PRECEDENTS</p>
          <h2 className="mt-1 text-xl font-black text-[#081a33]">
            Grounded Legal Research Engine
          </h2>
          <p className="text-xs text-slate-500">
            Query the Indian judgment corpus for relevant authorities, ratio, and statutory provisions.
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5]">
          <Search size={20} />
        </div>
      </div>

      <div>
        <label className="label text-xs">Research Query or Case Facts</label>
        <textarea
          className="input min-h-[90px] text-xs leading-relaxed"
          placeholder="e.g. Compensation for loss of future prospects in motor accident case under Section 166"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <button
        type="button"
        className="btn text-xs py-2.5 flex items-center gap-2"
        disabled={busy || !query.trim()}
        onClick={async () => {
          setBusy(true);
          try {
            const res = await runResearch({ matterId: matterId as any, query });
            setResult(res);
          } catch {
            setResult({ authorities: [], error: "Failed to connect to research service." });
          } finally {
            setBusy(false);
          }
        }}
      >
        <Sparkles size={14} className="text-amber-300" />
        <span>{busy ? "Retrieving & Grounding Precedents..." : "Run Grounded Precedent Search"}</span>
      </button>

      {/* Research Results */}
      {result && (
        <div className="mt-5 space-y-4 border-t border-slate-100 pt-4 animate-in fade-in">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {result.modelUsed && <span className="badge">Model: {result.modelUsed}</span>}
            {result.fabricationRate !== undefined && (
              <span className="badge-success">
                Fabrication Rate: {(result.fabricationRate * 100).toFixed(0)}% (Verified Grounded)
              </span>
            )}
            {result.droppedCount !== undefined && (
              <span className="badge">Unverified Dropped: {result.droppedCount}</span>
            )}
          </div>

          {result.authorities?.length === 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
              <p className="font-bold">No authorities found for this query.</p>
              <p className="mt-1">
                Tip: Click &ldquo;Seed Legal Precedents&rdquo; on the Chambers Workspace home to populate sample Supreme Court & High Court judgments.
              </p>
            </div>
          )}

          {result.authorities?.map((a: any, i: number) => (
            <div key={i} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-[#081a33]">
                  {a.caseName}
                </h4>
                {a.citationString && (
                  <span className="badge-gold text-[10px] font-bold">
                    {a.citationString}
                  </span>
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-700">{a.summary}</p>

              <div className="flex flex-wrap items-center gap-3 pt-2 text-[11px] text-slate-500 border-t border-slate-200/60">
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 size={12} /> Verified via {a.matchMethod || "Direct Citation Match"}
                </span>
                {a.sourceUrl && (
                  <a
                    href={a.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 font-bold text-[#3157d5] hover:underline"
                  >
                    <span>View Judgment Source</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function DraftPanel({ briefId, briefs }: { briefId: string; briefs: any[] }) {
  const generate = useAction(api.drafting.generateDraft);
  const [docType, setDocType] = useState("legal_notice");
  const [facts, setFacts] = useState("");
  const [busy, setBusy] = useState(false);
  const [content, setContent] = useState<string | null>(null);
  const [selected, setSelected] = useState(briefId);
  const [copied, setCopied] = useState(false);

  function copyDraft() {
    if (!content) return;
    void navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section className="card space-y-5">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <p className="section-label">ASSISTED DRAFTING STUDIO</p>
          <h2 className="mt-1 text-xl font-black text-[#081a33]">
            Generate Court-Ready Legal Draft
          </h2>
          <p className="text-xs text-slate-500">
            Combine verified precedent research with case facts to generate notices and petitions
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
          <FileText size={20} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label text-xs">Select Grounded Research Brief</label>
          <select
            className="input text-xs"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {briefs.map((b) => (
              <option key={b._id} value={b._id}>
                Brief ({new Date(b._creationTime).toLocaleDateString("en-IN")})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label text-xs">Document Type</label>
          <select
            className="input text-xs"
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
          >
            <option value="legal_notice">Formal Legal Notice</option>
            <option value="claim_petition">Claim Petition (MACT / MV Act)</option>
            <option value="demand_letter">Pre-litigation Demand Letter</option>
            <option value="written_statement">Written Statement (CPC)</option>
          </select>
        </div>
      </div>

      <div>
        <label className="label text-xs">Key Facts & Specific Clauses for Draft</label>
        <textarea
          className="input min-h-[100px] text-xs leading-relaxed"
          placeholder="Specify amounts claimed, dates of default, address of recipient, statutory limitation notice, etc."
          value={facts}
          onChange={(e) => setFacts(e.target.value)}
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          className="btn text-xs py-2.5"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await generate({ briefId: selected as any, docType, facts });
              setContent(r.content);
            } catch {
              setContent("Error generating draft. Please ensure the backend is connected.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Sparkles size={14} className="mr-1.5 text-amber-300" />
          <span>{busy ? "Drafting Document..." : "Generate Assisted Draft"}</span>
        </button>

        {content && (
          <button
            type="button"
            onClick={copyDraft}
            className="btn-ghost text-xs py-2.5 flex items-center gap-1.5"
          >
            {copied ? (
              <>
                <Check size={14} className="text-emerald-600" />
                <span className="text-emerald-600">Copied to Clipboard</span>
              </>
            ) : (
              <>
                <Copy size={14} />
                <span>Copy Draft</span>
              </>
            )}
          </button>
        )}
      </div>

      {content && (
        <div className="mt-4 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-2 rounded-t-2xl">
            <span className="text-[11px] font-bold text-slate-700 uppercase">
              Generated Draft Preview
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              {content.split(/\s+/).length} words
            </span>
          </div>
          <pre className="whitespace-pre-wrap rounded-b-2xl bg-white p-5 font-mono text-xs leading-relaxed text-slate-800 border border-slate-200 border-t-0 shadow-inner max-h-[500px] overflow-y-auto">
            {content}
          </pre>
        </div>
      )}
    </section>
  );
}