import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { complete } from "./lib/llm";
import {
  analyzeContractDeterministic,
  extractLegalNer,
  extractTimelineIntelligence,
  splitIntoNumberedParagraphs,
} from "./lib/legalNlp";
import { redactPii } from "./lib/pii";
import { currentUserId, getUserProfile, requireUser } from "./model/access";

const CITIZEN_SYS = `You are KanoonKOSH's Intelligent Document & Legal Summarizer for everyday users (clients).
Read the provided document carefully — whether it is a legal notice, agreement, court judgment, petition, OR a general book/guide/report — and produce a rich, comprehensive, well-organized intelligence report in simple, plain everyday terms.

RULES:
- NEVER copy-paste copyright disclaimers, ISBNs, publisher blurbs, or raw alphabetical index entries as your summary.
- Automatically identify the documentType (e.g., "Legal Notice", "Rental / Tenancy Agreement", "Court Judgment / Order", "Commercial Contract", "Consumer Complaint", "General Reference / Book").
- Extract named parties/authorities (extractedParties), key dates/periods found (extractedDates), and applicable Indian legal sections/Acts (legalProvisions) if present.
- Include ALL major clauses/topics, practical rights, deadlines, and risk assessment clearly.

Return STRICT VALID JSON ONLY (no markdown fences, no commentary outside JSON):
{
  "documentType": "Concise document classification label",
  "summary": "2 clear paragraphs (6-9 sentences total) explaining the core purpose, full scope, main sections/parts, and key takeaways in plain everyday language",
  "extractedParties": ["Named party, court, company, or authority 1", "Party 2"],
  "extractedDates": ["Important date or statutory window 1", "Date 2"],
  "legalProvisions": ["Applicable Indian Act / Section (or 'General document — no statutory citation in text')"],
  "importantPoints": ["detailed takeaway 1", "detailed takeaway 2", "detailed takeaway 3", "detailed takeaway 4", "detailed takeaway 5", "detailed takeaway 6"],
  "keyClauses": ["major topic, rule, or operative clause explained simply 1", "topic/clause 2", "topic/clause 3", "topic/clause 4"],
  "deadlinesAndObligations": "Clear summary of any dates, notice periods, or practical action items (or state clearly if this is a reference/book without legal deadlines)",
  "riskLevel": "Informational / Low | Moderate | High (with concise reason)"
}`;

const ADVOCATE_SYS = `You are KanoonKOSH's Advocate Statutory & Case Document Summarizer for Indian legal practice.
Analyze the provided case filing, judgment, petition, pleading, notice, or reference text thoroughly and produce an authoritative practitioner brief.

RULES:
- NEVER copy-paste raw copyright lines, publisher metadata, or raw alphabetical back-of-book index entries.
- For legal instruments/cases: explicitly cite exact Indian Acts, Sections, Articles, CPC Orders/Rules, BNS/BNSS/BSA 2023 (and IPC/CrPC/IEA cross-references), Limitation Act windows, maintainability/jurisdiction points, and material facts/arguments.
- For general/academic reference books or guides: summarize the core doctrines, chapters, structural framework, and legal/analytical relevance clearly.

Return STRICT VALID JSON ONLY (no markdown fences, no commentary outside JSON):
{
  "summary": "Comprehensive practitioner overview covering instrument/work nature, core legal issues or chapters, operative conclusions/reliefs, and governing statutory framework",
  "importantPoints": ["key takeaway 1", "takeaway 2", "takeaway 3", "takeaway 4", "takeaway 5"],
  "keyClauses": ["operative pleading, prayer, jurisdiction, or core chapter theme 1", "clause/theme 2", "clause/theme 3", "clause/theme 4"],
  "legalProvisions": ["Exact Act, Section, Article, Order/Rule (or 'Reference work — no statutory citation in text' if non-legal)"],
  "factsAndArguments": ["material chronological fact, contention, or thesis 1", "argument/thesis 2", "argument/thesis 3"],
  "deadlinesAndObligations": "Limitation periods (Limitation Act, 1963), notice windows, or procedural compliance requirements (or note if reference guide without deadlines)",
  "riskLevel": "Procedural / Maintainability / Exposure Assessment"
}`;

export function parseSummaryJson(text: string): any {
  if (!text) return null;
  const cleaned = text
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  const candidate = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    // Attempt light cleanup for trailing commas
    try {
      const noTrailingCommas = candidate.replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(noTrailingCommas);
    } catch {
      return null;
    }
  }
}

function isBoilerplateOrIndexLine(line: string): boolean {
  const s = line.trim();
  if (s.length < 30) return true;
  if (/©|copyright|isbn|all rights reserved|printed in|cambridge university press|www\.[a-z0-9.-]+/i.test(s)) {
    return true;
  }
  // Detect book index lines like "word order 475b, 539 ... see also ..."
  const numberTokens = (s.match(/\b\d{1,4}[a-z]?\b/g) ?? []).length;
  if (numberTokens >= 5 && (s.includes("see also") || s.includes("| Index") || numberTokens / s.split(/\s+/).length > 0.25)) {
    return true;
  }
  return false;
}

/**
 * Builds a compact, high-signal digest (~13,500 chars, ~3,400 tokens) covering the ENTIRE span
 * of a large document (up to 1,000 pages) so a single LLM call reads TOC/headings + beginning +
 * middle + conclusion without hitting free-tier TPM rate limits.
 */
export function buildSmartDocumentDigest(fullText: string, maxBudget = 13500): string {
  const clean = fullText.replace(/\r/g, "").trim();
  if (clean.length <= maxBudget) {
    return clean;
  }

  // 1. Extract structural chapter / heading / contents lines across the full document
  const allLines = clean.split("\n").map((l) => l.trim()).filter(Boolean);
  const headingLines: string[] = [];
  for (const line of allLines) {
    if (
      line.length >= 6 &&
      line.length <= 120 &&
      /^(?:chapter|part|unit|section|article|appendix|introduction|preface|contents|table of contents|summary|conclusion|schedule|order|prayer|\d+(?:\.\d+)?\s+[A-Z])/i.test(
        line,
      ) &&
      !isBoilerplateOrIndexLine(line)
    ) {
      headingLines.push(line);
      if (headingLines.join("\n").length >= 2600) break;
    }
  }

  // 2. Sample substantive excerpts across 6 evenly spaced positions (avoiding pure front-cover/back-index)
  const positions = [0.02, 0.14, 0.32, 0.50, 0.68, 0.85];
  const sliceBudget = Math.floor((maxBudget - 2800) / positions.length);
  const excerpts: string[] = [];

  for (let i = 0; i < positions.length; i++) {
    const start = Math.max(0, Math.floor((clean.length - sliceBudget) * positions[i]));
    const rawSlice = clean.slice(start, start + sliceBudget + 600);
    const filtered = rawSlice
      .split(/\n+/)
      .filter((l) => !isBoilerplateOrIndexLine(l))
      .join("\n")
      .slice(0, sliceBudget)
      .trim();
    const chosen = filtered.length >= 200 ? filtered : rawSlice.slice(0, sliceBudget).trim();
    if (chosen) {
      excerpts.push(`[Excerpt ${i + 1} — ~${Math.round(positions[i] * 100)}% through document]\n${chosen}`);
    }
  }

  const tocBlock =
    headingLines.length > 0
      ? `[DETECTED TABLE OF CONTENTS / HEADINGS ACROSS DOCUMENT]\n${Array.from(new Set(headingLines)).slice(0, 65).join("\n")}\n\n`
      : "";

  return `${tocBlock}${excerpts.join("\n\n")}`.slice(0, maxBudget);
}

export function deterministicFallbackAnalysis(rawText: string, mode: "citizen" | "advocate") {
  const digest = buildSmartDocumentDigest(rawText, 12000);
  const cleanLines = digest
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => !l.startsWith("[") && !isBoilerplateOrIndexLine(l));
  const clean = cleanLines.join(" ").replace(/\s+/g, " ").trim();

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 30 && !isBoilerplateOrIndexLine(s));
  const words = rawText.trim().split(/\s+/).length;

  const isLegalDoc =
    /\b(legal notice|petition|plaintiff|defendant|petitioner|respondent|court|section \d+|ipc|bns|bnss|crpc|cpc|affidavit|agreement|tenant|evict|cheque|tribunal|plaintiff|judgment|appellant)\b/i.test(
      rawText.slice(0, 20000),
    );

  const statuteMatches = Array.from(
    new Set(
      clean.match(
        /(?:Section|Sec\.?|Article|Order|Rule)\s+\d+[A-Za-z0-9()/-]*(?:\s+(?:of\s+)?(?:the\s+)?[A-Z][A-Za-z\s]{2,35}(?:Act|Code|Sanhita|Rules|Constitution)(?:,?\s*\d{4})?)?/g,
      ) ?? [],
    ),
  ).slice(0, 8);

  const deadlineMatches = clean.match(
    /\b\d+\s+(?:days?|months?|weeks?|years?)\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/gi,
  );

  const summary =
    sentences.slice(0, 4).join(" ") ||
    `Analyzed a ${words.toLocaleString()}-word document across its sections. Review key topics and takeaways below.`;

  const importantPoints =
    sentences.slice(0, 5).length > 0
      ? sentences.slice(0, 5)
      : [
          `Document spans approximately ${words.toLocaleString()} words stored securely in backend.`,
          "Review the extracted sections and main points listed below.",
        ];

  const keyClauses = isLegalDoc
    ? sentences
        .filter((s) =>
          /shall|hereby|liable|notice|payment|evict|refund|arbitration|jurisdiction|terminat|indemn|prayer|relief/i.test(
            s,
          ),
        )
        .slice(0, 5)
    : sentences.slice(5, 9);

  const deadlinesAndObligations = deadlineMatches?.length
    ? `Timeframes/references mentioned in text: ${Array.from(new Set(deadlineMatches)).slice(0, 6).join(", ")}.`
    : isLegalDoc
      ? mode === "advocate"
        ? "No explicit numerical deadline parsed; verify limitation under the Limitation Act, 1963 or applicable special statute."
        : "Check the notice date and reply within any stated notice period."
      : "No legal or contractual deadlines found — this appears to be an informational/reference document.";

  const riskLevel = isLegalDoc
    ? /evict|summons|arrest|warrant|criminal|fir|section 138|dishonour|termination|forfeit/i.test(clean)
      ? "Moderate–High (Timely legal response recommended)"
      : "Moderate (Review terms and preserve documentary evidence)"
    : "Informational (Reference / General Document)";

  const documentType = /\blegal notice\b|\bdemand notice\b|\bnotice u\/s\b/i.test(clean)
    ? "Legal Notice"
    : /\bjudgment\b|\border\b|\bpetitioner\b|\brespondent\b|\bhon'ble court\b/i.test(clean)
      ? "Court Order / Judgment"
      : /\bagreement\b|\blease\b|\btenancy\b|\bcontract\b|\bindemn/i.test(clean)
        ? "Agreement / Contract"
        : isLegalDoc
          ? "Legal Pleading / Filing"
          : "General / Reference Document";

  const extractedDates = Array.from(
    new Set(
      clean.match(
        /\b(?:\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4})\b/gi,
      ) ?? [],
    ),
  ).slice(0, 8);

  const partyMatches = Array.from(
    new Set(
      clean.match(
        /\b(?:M\/s\.?\s+[A-Z][A-Za-z0-9&.\s]{2,35}|(?:High Court|Supreme Court|District Court|Consumer Commission)\s*(?:of\s+[A-Z][A-Za-z\s]{2,20})?|(?:Mr\.|Mrs\.|Ms\.|Shri|Adv\.)\s+[A-Z][A-Za-z.\s]{2,30})/g,
      ) ?? [],
    ),
  ).slice(0, 8);

  return {
    documentType,
    extractedDates,
    extractedParties: partyMatches,
    summary,
    importantPoints,
    keyClauses:
      keyClauses.length > 0
        ? keyClauses
        : sentences.slice(0, 3).length > 0
          ? sentences.slice(0, 3)
          : ["Main themes and operative provisions extracted across the uploaded document."],
    legalProvisions:
      statuteMatches.length > 0
        ? statuteMatches
        : [isLegalDoc ? "Verify governing Indian statute manually." : "General reference document — no statutory sections cited."],
    factsAndArguments:
      sentences.slice(0, 4).length > 0
        ? sentences.slice(0, 4)
        : ["Key points extracted from uploaded content."],
    deadlinesAndObligations,
    riskLevel,
  };
}

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const getCallerRole = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const profile = await getUserProfile(ctx, userId);
    return profile?.accountType ?? null;
  },
});

export const saveAnalysis = internalMutation({
  args: {
    userId: v.id("users"),
    role: v.union(v.literal("citizen"), v.literal("advocate")),
    caseId: v.optional(v.id("citizenCases")),
    title: v.string(),
    fileName: v.optional(v.string()),
    documentType: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    pageCount: v.optional(v.number()),
    extractedText: v.string(),
    summary: v.string(),
    importantPoints: v.array(v.string()),
    keyClauses: v.array(v.string()),
    legalProvisions: v.optional(v.array(v.string())),
    extractedDates: v.optional(v.array(v.string())),
    extractedParties: v.optional(v.array(v.string())),
    factsAndArguments: v.optional(v.array(v.string())),
    deadlinesAndObligations: v.string(),
    riskLevel: v.string(),
    shortSummary: v.optional(v.string()),
    detailedSummary: v.optional(v.string()),
    sectionWiseSummary: v.optional(
      v.array(
        v.object({
          section: v.string(),
          summary: v.string(),
          paraRef: v.optional(v.string()),
        }),
      ),
    ),
    nerEntities: v.optional(v.any()),
    contractIntelligence: v.optional(v.any()),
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
  handler: async (ctx, args): Promise<Id<"documentAnalyses">> => {
    return ctx.db.insert("documentAnalyses", {
      ...args,
      createdAt: Date.now(),
    });
  },
});

export const analyzeDocument = action({
  args: {
    title: v.string(),
    fileName: v.optional(v.string()),
    caseId: v.optional(v.id("citizenCases")),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    pageCount: v.optional(v.number()),
    text: v.optional(v.string()),
    mode: v.optional(v.union(v.literal("citizen"), v.literal("advocate"))),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    analysisId: Id<"documentAnalyses"> | null;
    mode: "citizen" | "advocate";
    documentType: string;
    extractedDates: string[];
    extractedParties: string[];
    summary: string;
    importantPoints: string[];
    keyClauses: string[];
    legalProvisions: string[];
    factsAndArguments: string[];
    deadlinesAndObligations: string;
    riskLevel: string;
    shortSummary: string;
    detailedSummary: string;
    sectionWiseSummary: { section: string; summary: string; paraRef?: string }[];
    nerEntities: any;
    contractIntelligence: any;
    timelineEvents: { date: string; stage: string; event: string; paraRef: string }[];
    missingDateWarnings: string[];
    modelUsed: string;
  }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Please sign up or sign in to summarize legal documents.");
    }

    const accountType = await ctx.runQuery(internal.summarizer.getCallerRole, { userId });
    const effectiveMode: "citizen" | "advocate" =
      accountType === "advocate" ? "advocate" : accountType === "citizen" ? "citizen" : (args.mode ?? "citizen");

    let rawFullText = (args.text ?? "").trim();
    if (args.extractedTextStorageId) {
      const blob = await ctx.storage.get(args.extractedTextStorageId);
      if (blob) {
        rawFullText = (await blob.text()).trim();
      }
    }

    if (!rawFullText) {
      throw new Error("Document text cannot be empty.");
    }

    await ctx.runMutation(internal.billing.consumeMeteredUsage, {
      userId,
      metric: "docAnalyses",
    });

    // Store full extracted text safely in Convex Storage (supports 1000-page docs without hitting 1 MiB DB cap)
    let storedTextId = args.extractedTextStorageId;
    if (!storedTextId) {
      try {
        storedTextId = await ctx.storage.store(
          new Blob([rawFullText], { type: "text/plain;charset=utf-8" }),
        );
      } catch {
        // Ignore storage fallback failure in unit-test environments without blob store
      }
    }

    const inputText =
      effectiveMode === "citizen" ? redactPii(rawFullText).text : rawFullText;

    const language = args.language ?? "EN";
    const langInstruction =
      language === "HI"
        ? "\n\nIMPORTANT: Write all JSON string values in clear, simple Hindi (Devanagari script), keeping book/case titles and Act/Section numbers clear."
        : "";

    const sysPrompt = (effectiveMode === "advocate" ? ADVOCATE_SYS : CITIZEN_SYS) + langInstruction;
    const sensitivity = effectiveMode === "advocate" ? "privileged" : "general";

    // Build a single rate-limit-safe digest covering full document (TOC/headings + 6 substantive excerpts)
    const digest = buildSmartDocumentDigest(inputText, 13500);
    const totalWords = inputText.trim().split(/\s+/).length;
    const docHeader =
      `DOCUMENT TITLE: ${args.title}\n` +
      `TOTAL LENGTH: ${args.pageCount ? `${args.pageCount} pages, ` : ""}${totalWords.toLocaleString()} words\n\n`;

    let res = await complete(
      sensitivity,
      sysPrompt,
      `${docHeader}DOCUMENT DIGEST (Headings & Representative Content Across Full Document):\n${digest}`,
      { maxTokens: 2800 },
    );

    let parsed = parseSummaryJson(res.text);

    // If first LLM attempt returned non-JSON (e.g. reasoning cut off or minor formatting glitch), retry once compactly
    if (!parsed && res.provider !== "echo") {
      const compactDigest = buildSmartDocumentDigest(inputText, 7500);
      res = await complete(
        sensitivity,
        sysPrompt,
        `${docHeader}DOCUMENT EXCERPTS:\n${compactDigest}`,
        { maxTokens: 2800 },
      );
      parsed = parseSummaryJson(res.text);
    }

    const fallback = deterministicFallbackAnalysis(inputText, effectiveMode);

    const summary: string =
      typeof parsed?.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : fallback.summary;
    const importantPoints: string[] =
      Array.isArray(parsed?.importantPoints) && parsed.importantPoints.length > 0
        ? parsed.importantPoints.map(String)
        : fallback.importantPoints;
    const keyClauses: string[] =
      Array.isArray(parsed?.keyClauses) && parsed.keyClauses.length > 0
        ? parsed.keyClauses.map(String)
        : fallback.keyClauses;
    const legalProvisions: string[] =
      Array.isArray(parsed?.legalProvisions) && parsed.legalProvisions.length > 0
        ? parsed.legalProvisions.map(String)
        : fallback.legalProvisions;
    const factsAndArguments: string[] =
      Array.isArray(parsed?.factsAndArguments) && parsed.factsAndArguments.length > 0
        ? parsed.factsAndArguments.map(String)
        : fallback.factsAndArguments;
    const deadlinesAndObligations: string =
      typeof parsed?.deadlinesAndObligations === "string" &&
      parsed.deadlinesAndObligations.trim()
        ? parsed.deadlinesAndObligations.trim()
        : fallback.deadlinesAndObligations;
    const documentType: string =
      typeof parsed?.documentType === "string" && parsed.documentType.trim()
        ? parsed.documentType.trim()
        : fallback.documentType;
    const extractedDates: string[] =
      Array.isArray(parsed?.extractedDates) && parsed.extractedDates.length > 0
        ? parsed.extractedDates.map(String)
        : fallback.extractedDates;
    const extractedParties: string[] =
      Array.isArray(parsed?.extractedParties) && parsed.extractedParties.length > 0
        ? parsed.extractedParties.map(String)
        : fallback.extractedParties;
    const riskLevel: string =
      typeof parsed?.riskLevel === "string" && parsed.riskLevel.trim()
        ? parsed.riskLevel.trim()
        : fallback.riskLevel;

    // Phase 6: Enrich every analyzed document with Legal NER, Chronological Timeline, Section-wise Refs & Contract Risk
    const nerEntities = extractLegalNer(inputText);
    const timeline = extractTimelineIntelligence(inputText);
    const isContract = /agreement|contract|lease|tenancy|nda|vendor|employment/i.test(
      `${documentType} ${inputText.slice(0, 8000)}`,
    );
    const contractIntelligence = isContract ? analyzeContractDeterministic(inputText) : undefined;
    const paras = splitIntoNumberedParagraphs(inputText);
    const shortSummary = summary.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ") || summary;
    const detailedSummary = [summary, ...importantPoints.slice(0, 3)].join("\n\n");
    const sectionWiseSummary = paras.slice(0, 5).map((p, idx) => ({
      section: `Section / Paragraph ${idx + 1}`,
      summary: p.text.slice(0, 220) + (p.text.length > 220 ? "..." : ""),
      paraRef: `Para ${p.paraNo}`,
    }));
    const timelineEvents = timeline.events.map((e) => ({
      date: e.date,
      stage: e.stage,
      event: e.event,
      paraRef: e.paraRef,
    }));

    const analysisId = await ctx.runMutation(internal.summarizer.saveAnalysis, {
      userId,
      role: effectiveMode,
      caseId: args.caseId,
      title: args.title.trim() || args.fileName || "Legal Document Summary",
      fileName: args.fileName,
      documentType,
      storageId: args.storageId,
      extractedTextStorageId: storedTextId,
      pageCount: args.pageCount,
      extractedText: inputText.slice(0, 12000),
      summary,
      importantPoints,
      keyClauses,
      legalProvisions,
      extractedDates: extractedDates.length ? extractedDates : nerEntities.datesAndDeadlines.slice(0, 8),
      extractedParties:
        extractedParties.length
          ? extractedParties
          : [...nerEntities.persons, ...nerEntities.partyRelationships].slice(0, 8),
      factsAndArguments,
      deadlinesAndObligations,
      riskLevel,
      shortSummary,
      detailedSummary,
      sectionWiseSummary,
      nerEntities,
      contractIntelligence,
      timelineEvents,
      missingDateWarnings: timeline.missingDateWarnings,
    });

    return {
      analysisId,
      mode: effectiveMode,
      documentType,
      extractedDates: extractedDates.length ? extractedDates : nerEntities.datesAndDeadlines.slice(0, 8),
      extractedParties:
        extractedParties.length
          ? extractedParties
          : [...nerEntities.persons, ...nerEntities.partyRelationships].slice(0, 8),
      summary,
      importantPoints,
      keyClauses,
      legalProvisions,
      factsAndArguments,
      deadlinesAndObligations,
      riskLevel,
      shortSummary,
      detailedSummary,
      sectionWiseSummary,
      nerEntities,
      contractIntelligence,
      timelineEvents,
      missingDateWarnings: timeline.missingDateWarnings,
      modelUsed: `${res.provider}:${res.model}`,
    };
  },
});

export const getAnalysisComparisonPairInternal = internalQuery({
  args: {
    userId: v.id("users"),
    leftAnalysisId: v.id("documentAnalyses"),
    rightAnalysisId: v.id("documentAnalyses"),
  },
  handler: async (ctx, { userId, leftAnalysisId, rightAnalysisId }) => {
    const [left, right] = await Promise.all([
      ctx.db.get(leftAnalysisId),
      ctx.db.get(rightAnalysisId),
    ]);
    if (!left || left.userId !== userId || !right || right.userId !== userId) {
      throw new Error("Both selected documents must belong to your account.");
    }
    return { left, right };
  },
});

export const compareDocuments = action({
  args: {
    leftAnalysisId: v.id("documentAnalyses"),
    rightAnalysisId: v.id("documentAnalyses"),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    leftTitle: string;
    rightTitle: string;
    keyDifferences: string[];
    clauseComparison: string[];
    dateAndDeadlineDiffs: string;
    provisionDiffs: string[];
    recommendation: string;
    modelUsed: string;
  }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Please sign in to compare documents.");

    const { left, right } = await ctx.runQuery(
      internal.summarizer.getAnalysisComparisonPairInternal,
      {
        userId,
        leftAnalysisId: args.leftAnalysisId,
        rightAnalysisId: args.rightAnalysisId,
      },
    );

    await ctx.runMutation(internal.billing.consumeMeteredUsage, {
      userId,
      metric: "multiDocOps",
    });

    const langRule =
      args.language === "HI"
        ? "Write all JSON values in clear, simple Hindi (Devanagari script)."
        : "Write all JSON values in clear, plain English.";

    const prompt =
      `DOCUMENT A: "${left.title}" (${left.documentType ?? "Document"})\nSummary: ${left.summary}\nClauses: ${left.keyClauses.join(" | ")}\nProvisions: ${(left.legalProvisions ?? []).join(", ")}\nDeadlines: ${left.deadlinesAndObligations}\n\n` +
      `DOCUMENT B: "${right.title}" (${right.documentType ?? "Document"})\nSummary: ${right.summary}\nClauses: ${right.keyClauses.join(" | ")}\nProvisions: ${(right.legalProvisions ?? []).join(", ")}\nDeadlines: ${right.deadlinesAndObligations}\n\n` +
      `Return STRICT VALID JSON ONLY:\n{"keyDifferences":["diff 1","diff 2","diff 3"],"clauseComparison":["clause diff 1","clause diff 2"],"dateAndDeadlineDiffs":"concise deadline comparison","provisionDiffs":["law/section difference 1"],"recommendation":"practical next step for the citizen"}`;

    const res = await complete(
      "general",
      `You are KanoonKOSH's Document Comparison Assistant for Indian legal documents. Compare two documents accurately without inventing facts. ${langRule}`,
      prompt,
      { maxTokens: 1600 },
    );

    const parsed = parseSummaryJson(res.text);
    const leftClauses = new Set(left.keyClauses.map((c: string) => c.toLowerCase()));
    const onlyInRight = right.keyClauses.filter((c: string) => !leftClauses.has(c.toLowerCase()));

    return {
      leftTitle: left.title,
      rightTitle: right.title,
      keyDifferences:
        Array.isArray(parsed?.keyDifferences) && parsed.keyDifferences.length > 0
          ? parsed.keyDifferences.map(String)
          : [
              `Document A classified as "${left.documentType ?? "General"}"; Document B classified as "${right.documentType ?? "General"}".`,
              `Risk levels: "${left.riskLevel}" vs "${right.riskLevel}".`,
              onlyInRight.length
                ? `Additional operative points in "${right.title}": ${onlyInRight.slice(0, 2).join("; ")}`
                : "Review full clause lists below for wording variations.",
            ],
      clauseComparison:
        Array.isArray(parsed?.clauseComparison) && parsed.clauseComparison.length > 0
          ? parsed.clauseComparison.map(String)
          : [
              `${left.title}: ${left.keyClauses[0] ?? "No major clause flagged"}`,
              `${right.title}: ${right.keyClauses[0] ?? "No major clause flagged"}`,
            ],
      dateAndDeadlineDiffs:
        typeof parsed?.dateAndDeadlineDiffs === "string" && parsed.dateAndDeadlineDiffs.trim()
          ? parsed.dateAndDeadlineDiffs.trim()
          : `${left.title}: ${left.deadlinesAndObligations} | ${right.title}: ${right.deadlinesAndObligations}`,
      provisionDiffs:
        Array.isArray(parsed?.provisionDiffs) && parsed.provisionDiffs.length > 0
          ? parsed.provisionDiffs.map(String)
          : Array.from(new Set([...(left.legalProvisions ?? []), ...(right.legalProvisions ?? [])])).slice(0, 8),
      recommendation:
        typeof parsed?.recommendation === "string" && parsed.recommendation.trim()
          ? parsed.recommendation.trim()
          : "Verify conflicting dates or payment obligations with a verified advocate before signing or replying.",
      modelUsed: `${res.provider}:${res.model}`,
    };
  },
});

export const listMyAnalyses = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return [];
    const docs = await ctx.db
      .query("documentAnalyses")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();

    // Never return raw extracted text to the client UI
    return docs.map(({ extractedText: _omit, ...rest }) => rest);
  },
});

export const deleteAnalysis = mutation({
  args: { analysisId: v.id("documentAnalyses") },
  handler: async (ctx, { analysisId }) => {
    const userId = await requireUser(ctx);
    const doc = await ctx.db.get(analysisId);
    if (!doc || doc.userId !== userId) {
      throw new Error("Document summary not found or unauthorized.");
    }
    if (doc.storageId) {
      await ctx.storage.delete(doc.storageId);
    }
    if (doc.extractedTextStorageId) {
      await ctx.storage.delete(doc.extractedTextStorageId);
    }
    await ctx.db.delete(analysisId);
    return { ok: true };
  },
});
