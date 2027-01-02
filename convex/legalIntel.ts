import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalMutation, internalQuery } from "./_generated/server";
import { complete } from "./lib/llm";
import { redactPii } from "./lib/pii";
import {
  analyzeContractDeterministic,
  extractLegalNer,
  extractTimelineIntelligence,
  splitIntoNumberedParagraphs,
} from "./lib/legalNlp";
import { parseSummaryJson } from "./summarizer";

export const getAnalysesForIntelInternal = internalQuery({
  args: {
    userId: v.id("users"),
    analysisIds: v.array(v.id("documentAnalyses")),
  },
  handler: async (ctx, { userId, analysisIds }) => {
    const docs = await Promise.all(analysisIds.map((id) => ctx.db.get(id)));
    return docs.filter((d): d is NonNullable<typeof d> => Boolean(d && d.userId === userId));
  },
});

export const patchAnalysisIntelInternal = internalMutation({
  args: {
    analysisId: v.id("documentAnalyses"),
    userId: v.id("users"),
    judgmentProfile: v.optional(v.any()),
    contractIntelligence: v.optional(v.any()),
    nerEntities: v.optional(v.any()),
    timelineEvents: v.optional(
      v.array(
        v.object({
          date: v.string(),
          stage: v.string(),
          event: v.string(),
          paraRef: v.string(),
        }),
      ),
    ),
    missingDateWarnings: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const doc = await ctx.db.get(args.analysisId);
    if (!doc || doc.userId !== args.userId) return;
    await ctx.db.patch(args.analysisId, {
      ...(args.judgmentProfile !== undefined ? { judgmentProfile: args.judgmentProfile } : {}),
      ...(args.contractIntelligence !== undefined
        ? { contractIntelligence: args.contractIntelligence }
        : {}),
      ...(args.nerEntities !== undefined ? { nerEntities: args.nerEntities } : {}),
      ...(args.timelineEvents !== undefined ? { timelineEvents: args.timelineEvents } : {}),
      ...(args.missingDateWarnings !== undefined
        ? { missingDateWarnings: args.missingDateWarnings }
        : {}),
    });
  },
});

async function resolveFullDocText(ctx: any, doc: any): Promise<string> {
  let raw = doc.extractedText || "";
  if (doc.extractedTextStorageId) {
    try {
      const blob = await ctx.storage.get(doc.extractedTextStorageId);
      if (blob) {
        const txt = (await blob.text()).trim();
        if (txt) raw = txt;
      }
    } catch {
      // Fallback to inline extractedText
    }
  }
  return doc.role === "citizen" ? redactPii(raw).text : raw;
}

// 1. Advanced Legal Judgment Analysis + Legal NER + Timeline
export const analyzeJudgmentDocument = action({
  args: {
    analysisId: v.optional(v.id("documentAnalyses")),
    title: v.optional(v.string()),
    text: v.optional(v.string()),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (ctx, args): Promise<any> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in required for Advanced Legal Judgment Analysis.");
    const accountType = await ctx.runQuery(internal.summarizer.getCallerRole, { userId });

    let rawText = (args.text ?? "").trim();
    let title = args.title?.trim() || "Judgment Analysis";

    if (args.analysisId) {
      const docs = await ctx.runQuery(internal.legalIntel.getAnalysesForIntelInternal, {
        userId,
        analysisIds: [args.analysisId],
      });
      if (docs[0]) {
        title = docs[0].title;
        rawText = await resolveFullDocText(ctx, docs[0]);
      }
    }
    if (!rawText) throw new Error("No judgment text provided.");

    // Always redact citizen PII server-side before NLP or external AI calls (including direct args.text)
    if (accountType === "citizen") {
      rawText = redactPii(rawText).text;
      title = redactPii(title).text;
    }

    const ner = extractLegalNer(rawText);
    const timeline = extractTimelineIntelligence(rawText);
    const paras = splitIntoNumberedParagraphs(rawText);
    const numberedExcerpt = paras
      .slice(0, 18)
      .map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 500)}`)
      .join("\n\n");

    const langRule =
      args.language === "HI"
        ? "Write explanatory JSON strings in clear Hindi (Devanagari script), preserving Indian Act names, citations, and court/party names clearly."
        : "Write clear, precise Indian legal English.";

    const res = await complete(
      "privileged",
      `You are KanoonKOSH's Indian Judgment Analysis Engine. Analyze numbered paragraphs accurately without fabricating citations or outcomes. ${langRule}
Return STRICT VALID JSON ONLY:
{
  "classification": "Civil / Constitutional / Criminal / Commercial / Consumer / Family / Tax / Writ",
  "caseTitle": "Petitioner vs Respondent title",
  "courtName": "Court name",
  "judges": ["Judge name(s)"],
  "judgmentDate": "Date or Not specified",
  "petitioner": "Petitioner / Appellant name",
  "respondent": "Respondent / Opposite Party name",
  "proceduralHistory": "How the matter reached this court",
  "legalIssues": ["Issue 1", "Issue 2"],
  "argumentsPetitioner": ["Submission 1", "Submission 2"],
  "argumentsRespondent": ["Counter-submission 1", "Counter-submission 2"],
  "courtObservations": ["Key observation with [Para X] reference"],
  "judicialReasoning": "Core ratio decidendi and reasoning",
  "finalDecision": "Allowed / Dismissed / Partly Allowed / Disposed with directions",
  "reliefStatus": "Granted / Denied / Modified (concise summary)",
  "importantParagraphs": ["[Para X] Important holding or observation"],
  "precedentsCited": ["Cited judgment / citation"]
}`,
      `TITLE: ${title}\n\nNUMBERED PARAGRAPHS:\n${numberedExcerpt.slice(0, 12000)}`,
      { maxTokens: 2400 },
    );

    const parsed = parseSummaryJson(res.text);
    const rel = ner.partyRelationships[0] || `${title}`;
    const [petGuess, respGuess] = rel.split(/\s+v\.?s?\.?\s+/i);

    const judgmentProfile = {
      classification: parsed?.classification || "Legal Judgment / Order",
      caseTitle: parsed?.caseTitle || rel,
      courtName: parsed?.courtName || ner.courts[0] || "Not explicitly identified",
      judges:
        Array.isArray(parsed?.judges) && parsed.judges.length > 0
          ? parsed.judges.map(String)
          : ner.judges,
      judgmentDate: parsed?.judgmentDate || ner.datesAndDeadlines[0] || "Verify in order header",
      petitioner: parsed?.petitioner || petGuess || "See cause title",
      respondent: parsed?.respondent || respGuess || "See cause title",
      proceduralHistory:
        parsed?.proceduralHistory ||
        (timeline.events.length
          ? timeline.events.map((e) => `${e.date}: ${e.stage}`).join(" → ")
          : "Extracted from judgment filings."),
      legalIssues:
        Array.isArray(parsed?.legalIssues) && parsed.legalIssues.length > 0
          ? parsed.legalIssues.map(String)
          : ["Determination of statutory rights and maintainability under applicable Indian law."],
      argumentsPetitioner:
        Array.isArray(parsed?.argumentsPetitioner) && parsed.argumentsPetitioner.length > 0
          ? parsed.argumentsPetitioner.map(String)
          : paras.slice(1, 3).map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 180)}`),
      argumentsRespondent:
        Array.isArray(parsed?.argumentsRespondent) && parsed.argumentsRespondent.length > 0
          ? parsed.argumentsRespondent.map(String)
          : ["See respondent counter-pleadings and statutory objections noted in the text."],
      courtObservations:
        Array.isArray(parsed?.courtObservations) && parsed.courtObservations.length > 0
          ? parsed.courtObservations.map(String)
          : paras.slice(-3, -1).map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 200)}`),
      judicialReasoning:
        parsed?.judicialReasoning ||
        "Reasoning grounded in statutory interpretation and factual findings recorded in the judgment paragraphs.",
      finalDecision: parsed?.finalDecision || "See operative order paragraph.",
      reliefStatus: parsed?.reliefStatus || "Review operative directions.",
      importantParagraphs:
        Array.isArray(parsed?.importantParagraphs) && parsed.importantParagraphs.length > 0
          ? parsed.importantParagraphs.map(String)
          : paras.slice(0, 3).map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 180)}`),
      precedentsCited:
        Array.isArray(parsed?.precedentsCited) && parsed.precedentsCited.length > 0
          ? parsed.precedentsCited.map(String)
          : ner.legalCitations,
    };

    const timelineEvents = timeline.events.map((e) => ({
      date: e.date,
      stage: e.stage,
      event: e.event,
      paraRef: e.paraRef,
    }));

    if (args.analysisId) {
      await ctx.runMutation(internal.legalIntel.patchAnalysisIntelInternal, {
        analysisId: args.analysisId,
        userId,
        judgmentProfile,
        nerEntities: ner,
        timelineEvents,
        missingDateWarnings: timeline.missingDateWarnings,
      });
    }

    return {
      judgmentProfile,
      nerEntities: ner,
      timelineEvents,
      missingDateWarnings: timeline.missingDateWarnings,
      modelUsed: `${res.provider}:${res.model}`,
    };
  },
});

// 4. Contract Intelligence & Clause Analysis
export const analyzeContractDocument = action({
  args: {
    analysisId: v.optional(v.id("documentAnalyses")),
    text: v.optional(v.string()),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (ctx, args): Promise<any> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in required for Contract Intelligence.");
    const accountType = await ctx.runQuery(internal.summarizer.getCallerRole, { userId });

    let rawText = (args.text ?? "").trim();
    if (args.analysisId) {
      const docs = await ctx.runQuery(internal.legalIntel.getAnalysesForIntelInternal, {
        userId,
        analysisIds: [args.analysisId],
      });
      if (docs[0]) rawText = await resolveFullDocText(ctx, docs[0]);
    }
    if (!rawText) throw new Error("No contract/agreement text provided.");

    if (accountType === "citizen") {
      rawText = redactPii(rawText).text;
    }

    const det = analyzeContractDeterministic(rawText);
    const ner = extractLegalNer(rawText);

    if (args.analysisId) {
      await ctx.runMutation(internal.legalIntel.patchAnalysisIntelInternal, {
        analysisId: args.analysisId,
        userId,
        contractIntelligence: det,
        nerEntities: ner,
      });
    }

    return { contractIntelligence: det, nerEntities: ner };
  },
});

// 5. Judgment Comparison Engine (2 to 5 judgments)
export const compareJudgmentsEngine = action({
  args: {
    analysisIds: v.array(v.id("documentAnalyses")),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (ctx, args): Promise<any> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in required.");
    await ctx.runQuery(internal.summarizer.getCallerRole, { userId });
    if (args.analysisIds.length < 2) throw new Error("Select at least 2 judgments/documents to compare.");

    const docs = await ctx.runQuery(internal.legalIntel.getAnalysesForIntelInternal, {
      userId,
      analysisIds: args.analysisIds.slice(0, 5),
    });
    if (docs.length < 2) throw new Error("At least 2 authorized documents are required.");

    const digest = docs
      .map(
        (d, idx) =>
          `[JUDGMENT ${idx + 1}: "${d.title}"]\nSummary: ${d.summary}\nProvisions: ${(d.legalProvisions ?? []).join(", ")}\nClauses/Holdings: ${d.keyClauses.join(" | ")}\nFacts: ${(d.factsAndArguments ?? []).join(" | ")}`,
      )
      .join("\n\n");

    const langRule =
      args.language === "HI"
        ? "Write all JSON string values in clear Hindi (Devanagari script)."
        : "Write clear analytical legal English.";

    const res = await complete(
      "privileged",
      `You are KanoonKOSH's Judgment Comparison Engine. Compare multiple Indian judgments accurately. ${langRule}
Return STRICT VALID JSON ONLY:
{
  "commonLegalIssues": ["Common issue 1"],
  "similarFacts": ["Similar factual pattern 1"],
  "conflictingObservations": ["Any divergence or distinction between benches"],
  "judicialReasoningComparison": ["How each judgment reasoned on the core law"],
  "applicableProvisions": ["Shared or contrasting Acts/Sections"],
  "outcomeDifferences": ["Comparison of final rulings and reliefs granted/denied"],
  "citedPrecedents": ["Common or distinguishing precedents cited"],
  "structuredReportSummary": "Executive synthesis comparing all selected judgments"
}`,
      digest.slice(0, 12500),
      { maxTokens: 2000 },
    );

    const parsed = parseSummaryJson(res.text);
    const allProvisions = Array.from(
      new Set(docs.flatMap((d) => d.legalProvisions ?? [])),
    ).slice(0, 12);

    return {
      comparedTitles: docs.map((d) => d.title),
      commonLegalIssues:
        Array.isArray(parsed?.commonLegalIssues) && parsed.commonLegalIssues.length > 0
          ? parsed.commonLegalIssues.map(String)
          : ["Statutory interpretation and evidentiary burden across selected matters."],
      similarFacts:
        Array.isArray(parsed?.similarFacts) && parsed.similarFacts.length > 0
          ? parsed.similarFacts.map(String)
          : docs.map((d) => `${d.title}: ${(d.factsAndArguments ?? [d.summary])[0]}`),
      conflictingObservations:
        Array.isArray(parsed?.conflictingObservations) && parsed.conflictingObservations.length > 0
          ? parsed.conflictingObservations.map(String)
          : ["Review distinct procedural stages and statutory triggers across the compared orders."],
      judicialReasoningComparison:
        Array.isArray(parsed?.judicialReasoningComparison) && parsed.judicialReasoningComparison.length > 0
          ? parsed.judicialReasoningComparison.map(String)
          : docs.map((d) => `${d.title}: ${d.summary.slice(0, 180)}`),
      applicableProvisions:
        Array.isArray(parsed?.applicableProvisions) && parsed.applicableProvisions.length > 0
          ? parsed.applicableProvisions.map(String)
          : allProvisions,
      outcomeDifferences:
        Array.isArray(parsed?.outcomeDifferences) && parsed.outcomeDifferences.length > 0
          ? parsed.outcomeDifferences.map(String)
          : docs.map((d) => `${d.title}: Risk/Outcome — ${d.riskLevel}`),
      citedPrecedents:
        Array.isArray(parsed?.citedPrecedents) && parsed.citedPrecedents.length > 0
          ? parsed.citedPrecedents.map(String)
          : Array.from(
              new Set(docs.flatMap((d) => d.nerEntities?.legalCitations ?? [])),
            ).slice(0, 10),
      structuredReportSummary:
        parsed?.structuredReportSummary ||
        `Structured comparison completed across ${docs.length} judgments (${docs.map((d) => d.title).join(", ")}).`,
      modelUsed: `${res.provider}:${res.model}`,
    };
  },
});

// 7. Multi-Document Legal Analysis & Cross-Document Q&A
export const analyzeMultipleDocuments = action({
  args: {
    analysisIds: v.array(v.id("documentAnalyses")),
    question: v.optional(v.string()),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (ctx, args): Promise<any> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Sign in required.");
    await ctx.runQuery(internal.summarizer.getCallerRole, { userId });
    if (args.analysisIds.length < 2) {
      throw new Error("Select at least 2 documents (judgments, agreements, petitions, notices) to analyze together.");
    }

    const docs = await ctx.runQuery(internal.legalIntel.getAnalysesForIntelInternal, {
      userId,
      analysisIds: args.analysisIds.slice(0, 6),
    });
    if (docs.length < 2) throw new Error("Authorized documents not found.");

    const combinedContext = await Promise.all(
      docs.map(async (d) => {
        const text = await resolveFullDocText(ctx, d);
        const paras = splitIntoNumberedParagraphs(text).slice(0, 6);
        const snippets = paras.map((p) => `[${d.title} · Para ${p.paraNo}] ${p.text.slice(0, 320)}`).join("\n");
        return `DOCUMENT: "${d.title}" (${d.documentType || d.role})\nSummary: ${d.summary}\nDates: ${(d.extractedDates ?? []).join(", ")}\n${snippets}`;
      }),
    );

    const langRule =
      args.language === "HI"
        ? "Write all JSON string values in clear Hindi (Devanagari script)."
        : "Write clear analytical legal English.";

    const userPrompt = args.question?.trim()
      ? `USER CROSS-DOCUMENT QUESTION: ${args.question.trim()}\n\nDOCUMENTS:\n${combinedContext.join("\n\n")}`
      : `Perform a full multi-document cross-analysis.\n\nDOCUMENTS:\n${combinedContext.join("\n\n")}`;

    const res = await complete(
      "privileged",
      `You are KanoonKOSH's Multi-Document Legal Synthesis Engine. Analyze multiple judgments, agreements, petitions, and notices together. Always cite exact sources as [Document Title · Para X]. ${langRule}
Return STRICT VALID JSON ONLY:
{
  "combinedAnswer": "Direct comprehensive answer to the user's question or unified case brief with [Doc · Para] references",
  "contradictions": ["Factual, date, or monetary discrepancy found across documents"],
  "extractedFactsComparison": ["Side-by-side alignment of dates, parties, obligations, or claims across files"],
  "sourceReferences": ["[Document Title · Para X] Supporting quote/fact"],
  "combinedRecommendation": "Practical unified action plan"
}`,
      userPrompt.slice(0, 13000),
      { maxTokens: 2200 },
    );

    const parsed = parseSummaryJson(res.text);
    const allDates = Array.from(new Set(docs.flatMap((d) => d.extractedDates ?? []))).slice(0, 12);

    return {
      documentsAnalyzed: docs.map((d) => ({ _id: d._id, title: d.title, type: d.documentType || d.role })),
      combinedAnswer:
        parsed?.combinedAnswer ||
        `Cross-analyzed ${docs.length} documents together (${docs.map((d) => d.title).join(", ")}). ${
          args.question ? `Regarding "${args.question}": review the aligned facts and source references below.` : ""
        }`,
      contradictions:
        Array.isArray(parsed?.contradictions) && parsed.contradictions.length > 0
          ? parsed.contradictions.map(String)
          : [
              allDates.length > 1
                ? `Multiple dates referenced across filings (${allDates.slice(0, 5).join(", ")}); verify notice vs filing sequence.`
                : "No major facial contradiction flagged across summarized excerpts; verify original signed exhibits.",
            ],
      extractedFactsComparison:
        Array.isArray(parsed?.extractedFactsComparison) && parsed.extractedFactsComparison.length > 0
          ? parsed.extractedFactsComparison.map(String)
          : docs.map((d) => `${d.title}: ${d.deadlinesAndObligations}`),
      sourceReferences:
        Array.isArray(parsed?.sourceReferences) && parsed.sourceReferences.length > 0
          ? parsed.sourceReferences.map(String)
          : docs.map((d) => `[${d.title} · Para 1] ${d.summary.slice(0, 160)}`),
      combinedRecommendation:
        parsed?.combinedRecommendation ||
        "Consolidate timeline dates and resolve any notice/agreement variance before filing pleadings.",
      modelUsed: `${res.provider}:${res.model}`,
    };
  },
});
