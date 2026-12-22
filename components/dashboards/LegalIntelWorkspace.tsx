"use client";

import { useAction } from "convex/react";
import { useState } from "react";
import {
  Sparkles,
  Scale,
  Tag,
  Clock,
  FileWarning,
  GitCompare,
  Layers,
  Send,
  Download,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Gavel,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { useLanguage } from "@/components/LanguageProvider";
import { toUserFriendlyError } from "@/lib/errorMessage";
import { exportFormattedPdf } from "@/lib/pdfExport";
import { exportSummaryDocx } from "@/lib/wordExport";

type IntelMode = "deep" | "compare_judgments" | "multi_doc";

export default function LegalIntelWorkspace({
  analyses,
  activeDoc,
}: {
  analyses: any[];
  activeDoc?: any | null;
}) {
  const { lang } = useLanguage();
  const runJudgment = useAction(api.legalIntel.analyzeJudgmentDocument);
  const runContract = useAction(api.legalIntel.analyzeContractDocument);
  const compareJudgments = useAction(api.legalIntel.compareJudgmentsEngine);
  const analyzeMultiDoc = useAction(api.legalIntel.analyzeMultipleDocuments);

  const targetDoc = activeDoc || analyses[0] || null;

  const [mode, setMode] = useState<IntelMode>("deep");
  const [summaryDepth, setSummaryDepth] = useState<"short" | "detailed" | "sections">("detailed");
  const [busyTag, setBusyTag] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const [liveJudgment, setLiveJudgment] = useState<any | null>(null);
  const [liveContract, setLiveContract] = useState<any | null>(null);

  // Judgment Comparison Engine state
  const [judgeSelectedIds, setJudgeSelectedIds] = useState<string[]>([]);
  const [judgeCompareResult, setJudgeCompareResult] = useState<any | null>(null);

  // Multi-Document Analysis state
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const [multiQuestion, setMultiQuestion] = useState("");
  const [multiResult, setMultiResult] = useState<any | null>(null);

  function toggleId(list: string[], setList: (v: string[]) => void, id: string, max: number) {
    if (list.includes(id)) {
      setList(list.filter((x) => x !== id));
    } else if (list.length < max) {
      setList([...list, id]);
    }
  }

  const judgmentProfile = liveJudgment?.judgmentProfile ?? targetDoc?.judgmentProfile;
  const contractIntel = liveContract?.contractIntelligence ?? targetDoc?.contractIntelligence;
  const ner = liveJudgment?.nerEntities ?? liveContract?.nerEntities ?? targetDoc?.nerEntities;
  const timeline = liveJudgment?.timelineEvents ?? targetDoc?.timelineEvents ?? [];
  const missingDates = liveJudgment?.missingDateWarnings ?? targetDoc?.missingDateWarnings ?? [];

  if (!targetDoc && analyses.length === 0) {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Phase 6 Control Bar */}
      <div className="kanoon-card p-3 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2 text-xs font-black text-[#081a33]">
          <Sparkles size={15} className="text-blue-600" />
          <span>Legal Intelligence &amp; Document Analytics Studio</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "deep", label: "Deep Analysis, Entities & Timeline", icon: Tag },
              { id: "compare_judgments", label: "Judgment Comparison Engine", icon: GitCompare },
              { id: "multi_doc", label: "Multi-Doc Analysis & Q&A", icon: Layers },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setErrMsg(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  active ? "bg-[#081a33] text-white shadow-sm" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon size={13} className={active ? "text-amber-300" : "text-slate-400"} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
          {errMsg}
        </div>
      )}

      {/* MODE 1: SINGLE DOCUMENT DEEP INTELLIGENCE (SUMMARIES + NER + JUDGMENT + CONTRACT + TIMELINE) */}
      {mode === "deep" && targetDoc && (
        <div className="space-y-5">
          {/* Action Triggers + Multi-Depth Summary Switcher */}
          <div className="kanoon-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold">
                {(
                  [
                    { id: "short", label: "Short Summary" },
                    { id: "detailed", label: "Detailed Summary" },
                    { id: "sections", label: "Section / Para Refs" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSummaryDepth(tab.id)}
                    className={`rounded-lg px-2.5 py-1 ${
                      summaryDepth === tab.id ? "bg-[#081a33] text-white" : "text-slate-600"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {targetDoc._id && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyTag !== null}
                    onClick={async () => {
                      setBusyTag("judgment");
                      setErrMsg(null);
                      try {
                        const res = await runJudgment({
                          analysisId: targetDoc._id,
                          language: lang,
                        });
                        setLiveJudgment(res);
                      } catch (err) {
                        setErrMsg(toUserFriendlyError(err, "Judgment analysis could not be completed right now.", lang));
                      } finally {
                        setBusyTag(null);
                      }
                    }}
                    className="btn-outline py-1.5 px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    {busyTag === "judgment" ? <Loader2 size={12} className="animate-spin" /> : <Gavel size={12} />}
                    <span>Extract Full Judgment Structure</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyTag !== null}
                    onClick={async () => {
                      setBusyTag("contract");
                      setErrMsg(null);
                      try {
                        const res = await runContract({
                          analysisId: targetDoc._id,
                          language: lang,
                        });
                        setLiveContract(res);
                      } catch (err) {
                        setErrMsg(toUserFriendlyError(err, "Contract analysis could not be completed right now.", lang));
                      } finally {
                        setBusyTag(null);
                      }
                    }}
                    className="btn-outline py-1.5 px-3 text-xs inline-flex items-center gap-1.5"
                  >
                    {busyTag === "contract" ? <Loader2 size={12} className="animate-spin" /> : <FileWarning size={12} />}
                    <span>Analyze Contract &amp; Missing Clauses</span>
                  </button>
                </div>
              )}
            </div>

            {summaryDepth === "short" && (
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {targetDoc.shortSummary || targetDoc.summary}
              </p>
            )}
            {summaryDepth === "detailed" && (
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {targetDoc.detailedSummary || targetDoc.summary}
              </p>
            )}
            {summaryDepth === "sections" && (
              <div className="space-y-2 text-xs">
                {(targetDoc.sectionWiseSummary ?? []).length === 0 ? (
                  <p className="text-slate-500">Summarize a document to view paragraph-referenced sections.</p>
                ) : (
                  (targetDoc.sectionWiseSummary ?? []).map((sec: any, i: number) => (
                    <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <div className="flex items-center justify-between font-bold text-[#081a33]">
                        <span>{sec.section}</span>
                        {sec.paraRef && (
                          <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] text-blue-700">
                            {sec.paraRef}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-slate-600">{sec.summary}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Judgment Profile Card */}
          {judgmentProfile && (
            <div className="kanoon-card space-y-4 border-blue-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="badge text-[10px]">{judgmentProfile.classification}</span>
                  <h4 className="mt-1 text-base font-black text-[#081a33]">{judgmentProfile.caseTitle}</h4>
                  <p className="text-xs text-slate-500">
                    {judgmentProfile.courtName} · Date: {judgmentProfile.judgmentDate}
                    {judgmentProfile.judges?.length ? ` · Bench: ${judgmentProfile.judges.join(", ")}` : ""}
                  </p>
                </div>
                <span className="badge-gold text-[10px] font-bold">
                  {judgmentProfile.finalDecision}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-[#081a33] mb-1">Petitioner / Appellant &amp; Submissions</p>
                  <p className="font-semibold text-blue-700 mb-1">{judgmentProfile.petitioner}</p>
                  <ul className="space-y-1 text-slate-600">
                    {judgmentProfile.argumentsPetitioner?.map((a: string, i: number) => <li key={i}>• {a}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-[#081a33] mb-1">Respondent &amp; Counter-Submissions</p>
                  <p className="font-semibold text-amber-700 mb-1">{judgmentProfile.respondent}</p>
                  <ul className="space-y-1 text-slate-600">
                    {judgmentProfile.argumentsRespondent?.map((a: string, i: number) => <li key={i}>• {a}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-[#081a33] mb-1">Legal Issues &amp; Court Observations</p>
                  <ul className="space-y-1 text-slate-600">
                    {judgmentProfile.legalIssues?.map((iss: string, i: number) => <li key={i}>• {iss}</li>)}
                    {judgmentProfile.courtObservations?.map((obs: string, i: number) => <li key={`o-${i}`}>→ {obs}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-[#081a33] mb-1">Judicial Reasoning, Relief &amp; Precedents</p>
                  <p className="text-slate-700">{judgmentProfile.judicialReasoning}</p>
                  <p className="mt-1.5 font-semibold text-emerald-700">Relief: {judgmentProfile.reliefStatus}</p>
                  {judgmentProfile.precedentsCited?.length > 0 && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Precedents: {judgmentProfile.precedentsCited.join(", ")}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Contract Intelligence Card */}
          {contractIntel && (
            <div className="kanoon-card space-y-4 border-amber-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="badge text-[10px]">Contract Intelligence</span>
                  <h4 className="mt-1 text-base font-black text-[#081a33]">{contractIntel.agreementType}</h4>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-black uppercase ${
                    contractIntel.riskLevel === "High"
                      ? "bg-rose-100 text-rose-800"
                      : contractIntel.riskLevel === "Moderate"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  Contract Risk: {contractIntel.riskLevel}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="rounded-xl bg-rose-50/70 border border-rose-200 p-3 space-y-1">
                  <p className="font-black text-rose-900">Missing Standard Protective Clauses</p>
                  {contractIntel.missingClauses?.length === 0 ? (
                    <p className="text-emerald-700">All core protective clauses detected.</p>
                  ) : (
                    <ul className="space-y-1 text-rose-800">
                      {contractIntel.missingClauses?.map((m: string, i: number) => <li key={i}>• Missing: {m}</li>)}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 space-y-1">
                  <p className="font-black text-amber-950">Unusual / One-Sided Clause Alerts</p>
                  {contractIntel.unusualClauses?.length === 0 ? (
                    <p className="text-slate-600">No onerous forfeiture or extreme penalty clause flagged.</p>
                  ) : (
                    <ul className="space-y-1 text-amber-900">
                      {contractIntel.unusualClauses?.map((u: string, i: number) => <li key={i}>⚠ {u}</li>)}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                  <p className="font-bold text-[#081a33]">Obligations &amp; Payment Terms</p>
                  {[...(contractIntel.obligations ?? []), ...(contractIntel.paymentTerms ?? [])].slice(0, 5).map((item: string, i: number) => (
                    <p key={i} className="text-slate-600">• {item}</p>
                  ))}
                </div>

                <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                  <p className="font-bold text-[#081a33]">Termination, Confidentiality &amp; Arbitration</p>
                  {[
                    ...(contractIntel.terminationClauses ?? []),
                    ...(contractIntel.confidentialityClauses ?? []),
                    ...(contractIntel.disputeResolutionClauses ?? []),
                  ]
                    .slice(0, 5)
                    .map((item: string, i: number) => (
                      <p key={i} className="text-slate-600">• {item}</p>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* Legal NER Explorer & Chronological Timeline */}
          <div className="grid gap-5 lg:grid-cols-2">
            {ner && (
              <div className="kanoon-card space-y-3">
                <h4 className="text-sm font-black text-[#081a33] flex items-center gap-1.5">
                  <Tag size={15} className="text-blue-600" />
                  <span>Key Legal Entities &amp; Parties Extracted</span>
                </h4>
                <div className="grid gap-2 sm:grid-cols-2 text-[11px]">
                  {(
                    [
                      ["Courts & Tribunals", ner.courts],
                      ["Judges", ner.judges],
                      ["Advocates", ner.advocates],
                      ["Case Numbers", ner.caseNumbers],
                      ["Legal Citations", ner.legalCitations],
                      ["Acts & Sections", ner.actsAndSections],
                      ["Institutions", ner.legalInstitutions],
                      ["Monetary Amounts", ner.monetaryAmounts],
                      ["Persons & Parties", [...(ner.persons ?? []), ...(ner.partyRelationships ?? [])]],
                      ["Dates & Locations", [...(ner.datesAndDeadlines ?? []), ...(ner.locations ?? [])]],
                    ] as [string, string[] | undefined][]
                  )
                    .filter(([, vals]) => vals && vals.length > 0)
                    .map(([label, vals]) => (
                      <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                        <p className="font-bold text-[#081a33] mb-1">{label}</p>
                        <div className="flex flex-wrap gap-1">
                          {vals!.slice(0, 5).map((v, i) => (
                            <span key={i} className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-slate-700">
                              {v}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="kanoon-card space-y-3">
              <h4 className="text-sm font-black text-[#081a33] flex items-center gap-1.5">
                <Clock size={15} className="text-amber-600" />
                <span>Chronological Legal Timeline Intelligence</span>
              </h4>
              {missingDates.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 space-y-1">
                  {missingDates.map((w: string, i: number) => (
                    <p key={i} className="flex items-start gap-1.5">
                      <AlertTriangle size={12} className="shrink-0 mt-0.5 text-amber-700" />
                      <span>{w}</span>
                    </p>
                  ))}
                </div>
              )}
              {timeline.length === 0 ? (
                <p className="text-xs text-slate-500">No dated milestone events extracted from text.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {timeline.map((ev: any, i: number) => (
                    <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-blue-700">{ev.date}</span>
                        <span className="badge text-[10px]">
                          {ev.stage} · {ev.paraRef}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-700">{ev.event}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: JUDGMENT COMPARISON ENGINE */}
      {mode === "compare_judgments" && (
        <div className="kanoon-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-[#081a33]">Judgment Comparison Engine (2–5 Judgments)</h3>
              <p className="text-xs text-slate-500">
                Select saved judgments to compare legal issues, similar facts, conflicting judicial observations, provisions, precedents, and outcomes.
              </p>
            </div>
            <button
              type="button"
              disabled={judgeSelectedIds.length < 2 || busyTag === "judge_cmp"}
              onClick={async () => {
                setBusyTag("judge_cmp");
                setErrMsg(null);
                try {
                  const res = await compareJudgments({
                    analysisIds: judgeSelectedIds as any,
                    language: lang,
                  });
                  setJudgeCompareResult(res);
                } catch (err) {
                  setErrMsg(toUserFriendlyError(err, "Judgment comparison could not be completed right now.", lang));
                } finally {
                  setBusyTag(null);
                }
              }}
              className="btn-primary py-2 px-4 text-xs"
            >
              {busyTag === "judge_cmp" ? "Comparing Judgments..." : `Compare Judgments (${judgeSelectedIds.length})`}
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {analyses.map((a: any) => {
              const checked = judgeSelectedIds.includes(a._id);
              return (
                <label
                  key={a._id}
                  className={`flex items-start gap-2 rounded-xl border p-2.5 cursor-pointer ${
                    checked ? "border-blue-500 bg-blue-50/70" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleId(judgeSelectedIds, setJudgeSelectedIds, a._id, 5)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-[#081a33] truncate">{a.title}</p>
                    <p className="text-[10px] text-slate-500">{a.documentType || a.role}</p>
                  </div>
                </label>
              );
            })}
          </div>

          {judgeCompareResult && (
            <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-black text-sm text-[#081a33]">
                  Compared: {judgeCompareResult.comparedTitles?.join(" vs ")}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      exportSummaryDocx({
                        title: "Judgment Comparison Report",
                        subtitle: judgeCompareResult.comparedTitles?.join(" vs "),
                        sections: [
                          { heading: "Synthesis", body: judgeCompareResult.structuredReportSummary },
                          { heading: "Common Legal Issues", items: judgeCompareResult.commonLegalIssues },
                          { heading: "Conflicting Observations", items: judgeCompareResult.conflictingObservations },
                          { heading: "Reasoning & Outcomes", items: judgeCompareResult.outcomeDifferences },
                        ],
                      })
                    }
                    className="btn-outline py-1 px-2.5 text-[11px]"
                  >
                    <Download size={11} /> DOCX
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      exportFormattedPdf({
                        title: "Judgment Comparison Report",
                        subtitle: judgeCompareResult.comparedTitles?.join(" vs "),
                        sections: [
                          { heading: "Synthesis", body: judgeCompareResult.structuredReportSummary },
                          { heading: "Common Legal Issues", items: judgeCompareResult.commonLegalIssues },
                          { heading: "Conflicting Observations", items: judgeCompareResult.conflictingObservations },
                          { heading: "Reasoning & Outcomes", items: judgeCompareResult.outcomeDifferences },
                        ],
                      })
                    }
                    className="btn-primary py-1 px-2.5 text-[11px]"
                  >
                    <Download size={11} /> PDF
                  </button>
                </div>
              </div>
              <p className="text-slate-700 leading-relaxed">{judgeCompareResult.structuredReportSummary}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-3 border border-slate-200">
                  <p className="font-bold text-[#081a33] mb-1">Common Legal Issues &amp; Similar Facts</p>
                  {[...(judgeCompareResult.commonLegalIssues ?? []), ...(judgeCompareResult.similarFacts ?? [])].map((x: string, i: number) => (
                    <p key={i} className="text-slate-600">• {x}</p>
                  ))}
                </div>
                <div className="rounded-xl bg-white p-3 border border-slate-200">
                  <p className="font-bold text-rose-900 mb-1">Conflicting Observations &amp; Outcomes</p>
                  {[...(judgeCompareResult.conflictingObservations ?? []), ...(judgeCompareResult.outcomeDifferences ?? [])].map((x: string, i: number) => (
                    <p key={i} className="text-slate-600">• {x}</p>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODE 3: MULTI-DOCUMENT LEGAL ANALYSIS & CROSS-DOCUMENT Q&A */}
      {mode === "multi_doc" && (
        <div className="kanoon-card space-y-4">
          <div>
            <h3 className="text-base font-black text-[#081a33]">
              Multi-Document Legal Analysis &amp; Cross-Document Q&amp;A (2–6 Files)
            </h3>
            <p className="text-xs text-slate-500">
              Analyze judgments, agreements, petitions, and notices together. Detect factual contradictions and get answers citing specific document paragraphs.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            {analyses.map((a: any) => {
              const checked = multiSelectedIds.includes(a._id);
              return (
                <label
                  key={a._id}
                  className={`flex items-start gap-2 rounded-xl border p-2.5 cursor-pointer ${
                    checked ? "border-blue-500 bg-blue-50/70" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleId(multiSelectedIds, setMultiSelectedIds, a._id, 6)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-[#081a33] truncate">{a.title}</p>
                    <p className="text-[10px] text-slate-500">{a.documentType || a.role}</p>
                  </div>
                </label>
              );
            })}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (multiSelectedIds.length < 2) {
                setErrMsg("Select at least 2 documents to analyze together.");
                return;
              }
              setBusyTag("multi");
              setErrMsg(null);
              try {
                const res = await analyzeMultiDoc({
                  analysisIds: multiSelectedIds as any,
                  question: multiQuestion.trim() || undefined,
                  language: lang,
                });
                setMultiResult(res);
              } catch (err) {
                setErrMsg(toUserFriendlyError(err, "Multi-document analysis could not be completed right now.", lang));
              } finally {
                setBusyTag(null);
              }
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              className="input text-xs flex-1 min-w-[240px]"
              placeholder="Ask a cross-document question (e.g. Compare notice demand dates vs rent agreement terms) or leave blank for combined audit..."
              value={multiQuestion}
              onChange={(e) => setMultiQuestion(e.target.value)}
            />
            <button
              type="submit"
              disabled={multiSelectedIds.length < 2 || busyTag === "multi"}
              className="btn-primary py-2 px-4 text-xs inline-flex items-center gap-1.5"
            >
              {busyTag === "multi" ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              <span>Analyze Together ({multiSelectedIds.length})</span>
            </button>
          </form>

          {multiResult && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-black text-sm text-[#081a33] flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-emerald-600" /> Combined Multi-Document Synthesis
                </p>
                <button
                  type="button"
                  onClick={() =>
                    exportFormattedPdf({
                      title: "Combined Multi-Document Legal Analysis",
                      sections: [
                        { heading: "Combined Answer & Analysis", body: multiResult.combinedAnswer },
                        { heading: "Detected Contradictions", items: multiResult.contradictions },
                        { heading: "Extracted Facts Comparison", items: multiResult.extractedFactsComparison },
                        { heading: "Source Paragraph References", items: multiResult.sourceReferences },
                      ],
                    })
                  }
                  className="btn-primary py-1 px-2.5 text-[11px]"
                >
                  <Download size={11} /> Export Combined Report (.pdf)
                </button>
              </div>
              <p className="text-slate-800 leading-relaxed whitespace-pre-line">{multiResult.combinedAnswer}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-white p-3 border border-rose-200">
                  <p className="font-bold text-rose-900 mb-1">Contradictions &amp; Discrepancies</p>
                  {multiResult.contradictions?.map((c: string, i: number) => <p key={i} className="text-slate-700">• {c}</p>)}
                </div>
                <div className="rounded-xl bg-white p-3 border border-slate-200">
                  <p className="font-bold text-[#081a33] mb-1">Source-Specific References</p>
                  {multiResult.sourceReferences?.map((s: string, i: number) => <p key={i} className="text-slate-600">• {s}</p>)}
                </div>
              </div>
              <p className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 font-semibold text-amber-900">
                Recommendation: {multiResult.combinedRecommendation}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
