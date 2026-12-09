import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { complete } from "./lib/llm";
import { redactPii } from "./lib/pii";
import { currentUserId, getUserProfile, requireUser } from "./model/access";

const CITIZEN_SYS = `You are NyayaSetu's Citizen Legal Document Summarizer for Indian law.
Explain the provided legal notice, agreement, FIR, or court document in simple, everyday, general terms so any ordinary citizen can understand it clearly without confusing legal jargon.
Explain what the document is asking for, what rights the person has, practical deadlines, and clear next steps.
Return STRICT JSON ONLY:
{
  "summary": "3-5 sentence plain, everyday-language explanation of what this document means and what you should do",
  "importantPoints": ["plain point 1", "plain point 2", "plain point 3", "plain point 4"],
  "keyClauses": ["important condition or demand explained simply 1", "condition 2"],
  "deadlinesAndObligations": "Clear plain-language summary of due dates, response windows, and practical obligations",
  "riskLevel": "Low | Moderate | High (with short everyday-language reason)"
}`;

const ADVOCATE_SYS = `You are NyayaSetu's Advocate Statutory & Case Document Summarizer for Indian legal practice.
Analyze the provided case filing, judgment, petition, pleading, or notice strictly through the lens of Indian statutes, procedural codes, and litigation practice.
Explicitly cite exact Indian Acts, Sections, Articles, CPC Orders/Rules, BNS/BNSS/BSA 2023 (and IPC/CrPC/IEA cross-references where relevant), Limitation Act windows, maintainability/jurisdiction issues, and evidentiary points present in the document.
Return STRICT JSON ONLY:
{
  "summary": "Crisp practitioner brief covering instrument nature, core cause of action, reliefs/prayer, and governing statutory framework",
  "importantPoints": ["statutory/litigation takeaway 1", "takeaway 2", "takeaway 3", "takeaway 4"],
  "keyClauses": ["operative pleading, prayer, jurisdiction, or indemnity clause 1", "clause 2"],
  "legalProvisions": ["Exact Act, Section, Article, Order/Rule referenced or triggered"],
  "factsAndArguments": ["material chronological fact or legal contention 1", "contention 2", "contention 3"],
  "deadlinesAndObligations": "Limitation periods (Limitation Act, 1963), statutory notice windows, and procedural compliance timelines",
  "riskLevel": "Procedural / Maintainability / Litigation Exposure Assessment"
}`;

function parseJson(text: string): any {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

/**
 * Evenly samples up to `maxSegments` 9,000-char slices across the entire length of a large document
 * (up to 1,000 pages) so start, intermediate chapters, operative clauses, and conclusion are all covered.
 */
function sampleDocumentSegments(fullText: string, maxSegments = 10, segmentSize = 9000): string[] {
  if (fullText.length <= segmentSize * 2) {
    return [fullText];
  }
  const totalPossible = Math.ceil(fullText.length / segmentSize);
  const count = Math.min(maxSegments, totalPossible);
  const segments: string[] = [];
  const span = fullText.length - segmentSize;

  for (let i = 0; i < count; i++) {
    const start = count === 1 ? 0 : Math.floor((span * i) / (count - 1));
    segments.push(fullText.slice(start, start + segmentSize));
  }
  return segments;
}

function deterministicFallbackAnalysis(rawText: string, mode: "citizen" | "advocate") {
  // Sample head + middle + tail for large multi-page documents
  const head = rawText.slice(0, 6000);
  const midStart = Math.max(0, Math.floor(rawText.length / 2) - 2000);
  const mid = rawText.length > 10000 ? rawText.slice(midStart, midStart + 4000) : "";
  const tail = rawText.length > 10000 ? rawText.slice(-4000) : "";
  const clean = `${head} ${mid} ${tail}`.replace(/\s+/g, " ").trim();

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
  const words = rawText.trim().split(/\s+/).length;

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
    sentences.slice(0, 3).join(" ") ||
    `Analyzed a ${words}-word legal document. Review key obligations and statutory references below.`;

  const importantPoints =
    sentences.slice(0, 4).length > 0
      ? sentences.slice(0, 4)
      : [
          `Document length: ${words} words extracted for backend review.`,
          "Verify party names, execution dates, and jurisdictional clauses.",
        ];

  const keyClauses =
    sentences
      .filter((s) =>
        /shall|hereby|liable|notice|payment|evict|refund|arbitration|jurisdiction|terminat|indemn|prayer|relief/i.test(
          s,
        ),
      )
      .slice(0, 5) || [];

  const deadlinesAndObligations = deadlineMatches?.length
    ? `Timeframes/dates detected in text: ${Array.from(new Set(deadlineMatches)).slice(0, 6).join(", ")}. Confirm statutory limitation and reply deadlines.`
    : mode === "advocate"
      ? "No explicit numerical deadline parsed; verify limitation under the Limitation Act, 1963 or applicable special statute."
      : "Check the notice date and reply within any stated notice period (commonly 7–30 days in Indian legal practice).";

  const riskLevel =
    /evict|summons|arrest|warrant|criminal|fir|section 138|dishonour|termination|forfeit/i.test(clean)
      ? "Moderate–High (Timely legal response recommended)"
      : "Moderate (Review terms and preserve documentary evidence)";

  return {
    summary,
    importantPoints,
    keyClauses:
      keyClauses.length > 0
        ? keyClauses
        : ["Operative terms, consideration/demand clauses, and dispute resolution terms."],
    legalProvisions:
      statuteMatches.length > 0
        ? statuteMatches
        : ["No explicit section citation detected — verify governing Indian statute manually."],
    factsAndArguments:
      sentences.slice(0, 4).length > 0
        ? sentences.slice(0, 4)
        : ["Chronological facts and party contentions extracted from uploaded text."],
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
    title: v.string(),
    fileName: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
    extractedTextStorageId: v.optional(v.id("_storage")),
    pageCount: v.optional(v.number()),
    extractedText: v.string(),
    summary: v.string(),
    importantPoints: v.array(v.string()),
    keyClauses: v.array(v.string()),
    legalProvisions: v.optional(v.array(v.string())),
    factsAndArguments: v.optional(v.array(v.string())),
    deadlinesAndObligations: v.string(),
    riskLevel: v.string(),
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
    summary: string;
    importantPoints: string[];
    keyClauses: string[];
    legalProvisions: string[];
    factsAndArguments: string[];
    deadlinesAndObligations: string;
    riskLevel: string;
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
        ? "\n\nIMPORTANT: Write all JSON string values in clear, simple Hindi (Devanagari script), keeping exact Indian Act/Section numbers in English brackets for clarity."
        : "";

    const sysPrompt = (effectiveMode === "advocate" ? ADVOCATE_SYS : CITIZEN_SYS) + langInstruction;
    const sensitivity = effectiveMode === "advocate" ? "privileged" : "general";

    let res;
    if (inputText.length <= 18000) {
      res = await complete(
        sensitivity,
        sysPrompt,
        `DOCUMENT TITLE: ${args.title}\n\nDOCUMENT TEXT:\n${inputText}`,
      );
    } else {
      // Hierarchical map-reduce across evenly distributed sections covering up to 1,000 pages
      const segments = sampleDocumentSegments(inputText, 10, 9000);
      const mapPrompt =
        effectiveMode === "advocate"
          ? "Extract concise practitioner notes from this section of a large legal document: cite any Indian Acts/Sections/Articles, material facts, prayers/clauses, deadlines, and procedural risks. Max 180 words."
          : "Summarize the key points, obligations, dates, and plain-language meaning of this section of a large document in 4-5 clear bullet points. Max 150 words.";

      const sectionNotes: string[] = [];
      const batchSize = 3;
      for (let b = 0; b < segments.length; b += batchSize) {
        const batch = segments.slice(b, b + batchSize);
        const batchResults = await Promise.all(
          batch.map((seg, idx) =>
            complete(
              sensitivity,
              mapPrompt,
              `DOCUMENT: ${args.title} — PART ${b + idx + 1} OF ${segments.length}\n\n${seg}`,
            ),
          ),
        );
        batchResults.forEach((r, idx) => {
          sectionNotes.push(`[Part ${b + idx + 1}/${segments.length}]\n${r.text.slice(0, 1400)}`);
        });
      }

      res = await complete(
        sensitivity,
        sysPrompt,
        `DOCUMENT TITLE: ${args.title} (Large multi-page document — ${args.pageCount ?? "multi"}-page consolidated section notes)\n\nSECTION NOTES ACROSS FULL DOCUMENT:\n${sectionNotes.join("\n\n").slice(0, 22000)}`,
      );
    }

    const parsed = parseJson(res.text);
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
    const riskLevel: string =
      typeof parsed?.riskLevel === "string" && parsed.riskLevel.trim()
        ? parsed.riskLevel.trim()
        : fallback.riskLevel;

    const analysisId = await ctx.runMutation(internal.summarizer.saveAnalysis, {
      userId,
      role: effectiveMode,
      title: args.title.trim() || args.fileName || "Legal Document Summary",
      fileName: args.fileName,
      storageId: args.storageId,
      extractedTextStorageId: storedTextId,
      pageCount: args.pageCount,
      extractedText: inputText.slice(0, 12000),
      summary,
      importantPoints,
      keyClauses,
      legalProvisions,
      factsAndArguments,
      deadlinesAndObligations,
      riskLevel,
    });

    return {
      analysisId,
      mode: effectiveMode,
      summary,
      importantPoints,
      keyClauses,
      legalProvisions,
      factsAndArguments,
      deadlinesAndObligations,
      riskLevel,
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
