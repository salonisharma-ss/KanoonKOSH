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
  const { lang, t } = useLanguage();
  const hi = lang === "HI";
  return (
    <RoleGuard requiredRole="advocate">
      <WorkspaceShell
        variant="advocate"
        roleLabel={hi ? "वकील चैंबर्स" : "Advocate Chambers"}
        workspaceTitle={hi ? "मामला शोध एवं केस फ़ाइल" : "Matter Research & Case File"}
        workspaceSubtitle={
          hi
            ? "सत्यापित निर्णय शोध, उद्धरण जांच और याचिका ड्राफ्टिंग"
            : "Verified precedent research, citation verification, and pleading preparation"
        }
        navItems={getAdvocateWorkspaceNav(t)}
        activeId="practice"
      >
        <MatterDetailContent />
      </WorkspaceShell>
    </RoleGuard>
  );
}

function MatterDetailContent() {
  const { lang } = useLanguage();
  const hi = lang === "HI";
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
                <ArrowLeft size={14} aria-hidden="true" />
                <span>{hi ? "चैंबर्स वर्कस्पेस पर वापस जाएं" : "Back to Chambers Workspace"}</span>
              </Link>

              <div className="card mt-3 border-slate-200/90 shadow-md">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="badge-gold text-[10px] font-bold">
                        {data.matter.category} / {data.matter.subcategory}
                      </span>
                      <span className="badge text-[10px] font-bold uppercase">
                        {hi ? "स्थिति:" : "Status:"} {data.matter.status}
                      </span>
                    </div>

                    <h1 className="mt-2 text-2xl sm:text-3xl font-black text-[#081a33]">
                      {data.matter.title}
                    </h1>

                    <p className="mt-1 text-xs sm:text-sm text-slate-500 flex items-center gap-2">
                      <User size={13} className="text-[#3157d5]" aria-hidden="true" />
                      <span>
                        {hi ? "क्लाइंट:" : "Client:"} <strong>{data.client?.name}</strong>
                      </span>
                      {data.client?.phone && <span>({data.client.phone})</span>}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      <ShieldCheck size={14} aria-hidden="true" />{" "}
                      {hi ? "सत्यापित AI उद्धरण जांच" : "Grounded AI Verification"}
                    </span>
                  </div>
                </div>

                {/* Case Summary */}
                {data.matter.summaryText && (
                  <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {hi ? "केस तथ्य और सारांश" : "Case Facts & Summary"}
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
                    <h2 className="text-xl font-black text-[#081a33]">
                      {hi ? "मामला ड्राफ्ट संग्रह" : "Matter Drafts Repository"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {hi
                        ? `${data.drafts.length} तैयार कानूनी दस्तावेज़`
                        : `${data.drafts.length} generated legal document${data.drafts.length === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  <span className="badge-gold font-bold">
                    {hi ? "कोर्ट-रेडी" : "Court Ready"}
                  </span>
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
  const { lang } = useLanguage();
  const hi = lang === "HI";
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
          <FileText size={18} className="text-[#3157d5]" aria-hidden="true" />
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
              <Check size={13} className="text-emerald-600" aria-hidden="true" />
              <span className="text-emerald-600">{hi ? "कॉपी हुआ" : "Copied"}</span>
            </>
          ) : (
            <>
              <Copy size={13} aria-hidden="true" />
              <span>{hi ? "पाठ कॉपी करें" : "Copy Text"}</span>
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
  const { lang } = useLanguage();
  const hi = lang === "HI";
  return (
    <aside className="space-y-5">
      {/* Matter Status Snapshot */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Briefcase size={16} className="text-[#3157d5]" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#081a33]">
            {hi ? "मामला सारांश" : "Matter Snapshot"}
          </h3>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">
              {hi ? "क्लाइंट" : "Client"}
            </p>
            <p className="mt-0.5 font-bold text-slate-800">{data.client?.name}</p>
            {data.client?.phone && <p className="text-slate-500 mt-0.5">{data.client.phone}</p>}
          </div>

          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">
              {hi ? "श्रेणी" : "Category"}
            </p>
            <p className="mt-0.5 font-bold text-slate-800">
              {data.matter.category} · {data.matter.subcategory}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <p className="text-slate-400 text-[10px] uppercase font-bold tracking-wider">
              {hi ? "वर्तमान स्थिति" : "Current Status"}
            </p>
            <p className="mt-0.5 font-bold text-emerald-700 capitalize">{data.matter.status}</p>
          </div>
        </div>
      </div>

      {/* AI Intelligence Metrics */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-amber-500" aria-hidden="true" />
          <h3 className="text-sm font-bold text-[#081a33]">
            {hi ? "AI शोध संपत्तियां" : "Intelligence Assets"}
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-blue-50/70 p-3 border border-blue-100">
            <p className="text-2xl font-black text-[#3157d5]">{data.briefs?.length || 0}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mt-1">
              {hi ? "सत्यापित ब्रीफ़" : "Verified Briefs"}
            </p>
          </div>

          <div className="rounded-xl bg-emerald-50/70 p-3 border border-emerald-100">
            <p className="text-2xl font-black text-emerald-700">{data.drafts?.length || 0}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mt-1">
              {hi ? "कानूनी ड्राफ्ट" : "Legal Drafts"}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-[11px] text-slate-500 leading-relaxed">
          <strong className="text-slate-700">
            {hi ? "सत्यापन गारंटी:" : "Verification Guarantee:"}
          </strong>{" "}
          {hi
            ? "सभी उद्धरण Indian Kanoon और eCourts डेटाबेस की सत्यापित प्रविष्टियों से जांचे जाते हैं।"
            : "All citations match verified entries from Indian Kanoon or the eCourts corpus. Zero fabricated citations."}
        </div>
      </div>
    </aside>
  );
}

function ResearchPanel({ matterId, defaultQuery }: { matterId: string; defaultQuery: string }) {
  const { lang } = useLanguage();
  const hi = lang === "HI";
  const runResearch = useAction(api.research.runResearch);
  const [query, setQuery] = useState(defaultQuery);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);

  return (
    <section className="card space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-label">{hi ? "भारतीय न्यायिक दृष्टांत" : "INDIAN PRECEDENTS"}</p>
          <h2 className="mt-1 text-xl font-black text-[#081a33]">
            {hi ? "सत्यापित कानूनी शोध इंजन" : "Grounded Legal Research Engine"}
          </h2>
          <p className="text-xs text-slate-500">
            {hi
              ? "प्रासंगिक निर्णयों, रेशियो और वैधानिक प्रावधानों के लिए भारतीय निर्णय कोष में खोजें।"
              : "Query the Indian judgment corpus for relevant authorities, ratio, and statutory provisions."}
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-[#3157d5] shrink-0">
          <Search size={20} aria-hidden="true" />
        </div>
      </div>

      <div>
        <label className="label text-xs">
          {hi ? "शोध प्रश्न या मामले के तथ्य" : "Research Query or Case Facts"}
        </label>
        <textarea
          className="input min-h-[90px] text-xs leading-relaxed"
          placeholder={
            hi
              ? "जैसे: मोटर दुर्घटना मामले में धारा 166 के अंतर्गत भविष्य की आय के नुकसान का मुआवज़ा"
              : "e.g. Compensation for loss of future prospects in motor accident case under Section 166"
          }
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
            setResult({
              authorities: [],
              error: hi
                ? "शोध सेवा से संपर्क नहीं हो सका। कृपया पुनः प्रयास करें।"
                : "Failed to connect to research service.",
            });
          } finally {
            setBusy(false);
          }
        }}
      >
        <Sparkles size={14} className="text-amber-300" aria-hidden="true" />
        <span>
          {busy
            ? hi
              ? "दृष्टांत खोजे जा रहे हैं..."
              : "Retrieving & Grounding Precedents..."
            : hi
              ? "सत्यापित निर्णय शोध चलाएं"
              : "Run Grounded Precedent Search"}
        </span>
      </button>

      {/* Research Results */}
      {result && (
        <div className="mt-5 space-y-4 border-t border-slate-100 pt-4 animate-in fade-in">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {result.modelUsed && <span className="badge">Model: {result.modelUsed}</span>}
            {result.fabricationRate !== undefined && (
              <span className="badge-success">
                {hi ? "गलत उद्धरण दर:" : "Fabrication Rate:"} {(result.fabricationRate * 100).toFixed(0)}% (
                {hi ? "सत्यापित" : "Verified Grounded"})
              </span>
            )}
            {result.droppedCount !== undefined && (
              <span className="badge">
                {hi ? "असत्यापित हटाए गए:" : "Unverified Dropped:"} {result.droppedCount}
              </span>
            )}
          </div>

          {result.authorities?.length === 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
              <p className="font-bold">
                {result.error ||
                  (hi
                    ? "इस खोज के लिए कोई निर्णय नहीं मिला।"
                    : "No authorities found for this query.")}
              </p>
              <p className="mt-1">
                {hi
                  ? "सुझाव: नमूना सुप्रीम कोर्ट और हाई कोर्ट निर्णय जोड़ने के लिए चैंबर्स होम पर 'Seed Legal Precedents' क्लिक करें।"
                  : 'Tip: Click "Seed Legal Precedents" on the Chambers Workspace home to populate sample Supreme Court & High Court judgments.'}
              </p>
            </div>
          )}

          {result.authorities?.map((a: any, i: number) => (
            <div key={i} className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-[#081a33]">{a.caseName}</h4>
                {a.citationString && (
                  <span className="badge-gold text-[10px] font-bold">{a.citationString}</span>
                )}
              </div>

              <p className="text-xs leading-relaxed text-slate-700">{a.summary}</p>

              <div className="flex flex-wrap items-center gap-3 pt-2 text-[11px] text-slate-500 border-t border-slate-200/60">
                <span className="flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 size={12} aria-hidden="true" />{" "}
                  {hi ? "सत्यापन विधि:" : "Verified via"} {a.matchMethod || "Direct Citation Match"}
                </span>
                {a.sourceUrl && (
                  <a
                    href={a.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 font-bold text-[#3157d5] hover:underline"
                  >
                    <span>{hi ? "निर्णय स्रोत देखें" : "View Judgment Source"}</span>
                    <ExternalLink size={11} aria-hidden="true" />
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
  const { lang } = useLanguage();
  const hi = lang === "HI";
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
          <p className="section-label">{hi ? "सहायक ड्राफ्टिंग स्टूडियो" : "ASSISTED DRAFTING STUDIO"}</p>
          <h2 className="mt-1 text-xl font-black text-[#081a33]">
            {hi ? "कोर्ट-रेडी कानूनी ड्राफ्ट तैयार करें" : "Generate Court-Ready Legal Draft"}
          </h2>
          <p className="text-xs text-slate-500">
            {hi
              ? "नोटिस और याचिकाएं तैयार करने के लिए सत्यापित शोध को केस तथ्यों के साथ जोड़ें"
              : "Combine verified precedent research with case facts to generate notices and petitions"}
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 shrink-0">
          <FileText size={20} aria-hidden="true" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label text-xs">
            {hi ? "सत्यापित शोध ब्रीफ़ चुनें" : "Select Grounded Research Brief"}
          </label>
          <select
            className="input text-xs"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {briefs.map((b) => (
              <option key={b._id} value={b._id}>
                {hi ? "ब्रीफ़" : "Brief"} ({new Date(b._creationTime).toLocaleDateString("en-IN")})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label text-xs">{hi ? "दस्तावेज़ का प्रकार" : "Document Type"}</label>
          <select
            className="input text-xs"
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
          >
            <option value="legal_notice">{hi ? "औपचारिक कानूनी नोटिस" : "Formal Legal Notice"}</option>
            <option value="claim_petition">{hi ? "दावा याचिका (MACT / MV Act)" : "Claim Petition (MACT / MV Act)"}</option>
            <option value="demand_letter">{hi ? "मुकदमा-पूर्व मांग पत्र" : "Pre-litigation Demand Letter"}</option>
            <option value="written_statement">{hi ? "लिखित कथन (CPC)" : "Written Statement (CPC)"}</option>
          </select>
        </div>
      </div>

      <div>
        <label className="label text-xs">
          {hi ? "ड्राफ्ट के लिए मुख्य तथ्य और शर्तें" : "Key Facts & Specific Clauses for Draft"}
        </label>
        <textarea
          className="input min-h-[100px] text-xs leading-relaxed"
          placeholder={
            hi
              ? "दावा राशि, चूक की तिथि, प्राप्तकर्ता का पता, वैधानिक समय-सीमा आदि लिखें..."
              : "Specify amounts claimed, dates of default, address of recipient, statutory limitation notice, etc."
          }
          value={facts}
          onChange={(e) => setFacts(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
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
              setContent(
                hi
                  ? "ड्राफ्ट तैयार करने में त्रुटि हुई। कृपया पुनः प्रयास करें।"
                  : "Error generating draft. Please ensure the service is available.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <Sparkles size={14} className="mr-1.5 text-amber-300" aria-hidden="true" />
          <span>
            {busy
              ? hi
                ? "दस्तावेज़ ड्राफ्ट हो रहा है..."
                : "Drafting Document..."
              : hi
                ? "सहायक ड्राफ्ट तैयार करें"
                : "Generate Assisted Draft"}
          </span>
        </button>

        {content && (
          <button
            type="button"
            onClick={copyDraft}
            className="btn-ghost text-xs py-2.5 flex items-center gap-1.5"
          >
            {copied ? (
              <>
                <Check size={14} className="text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-600">
                  {hi ? "क्लिपबोर्ड पर कॉपी हुआ" : "Copied to Clipboard"}
                </span>
              </>
            ) : (
              <>
                <Copy size={14} aria-hidden="true" />
                <span>{hi ? "ड्राफ्ट कॉपी करें" : "Copy Draft"}</span>
              </>
            )}
          </button>
        )}
      </div>

      {content && (
        <div className="mt-4 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-4 py-2 rounded-t-2xl">
            <span className="text-[11px] font-bold text-slate-700 uppercase">
              {hi ? "तैयार ड्राफ्ट पूर्वावलोकन" : "Generated Draft Preview"}
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              {content.split(/\s+/).length} {hi ? "शब्द" : "words"}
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