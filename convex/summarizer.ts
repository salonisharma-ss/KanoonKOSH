import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, mutation, query } from "./_generated/server";
import { complete } from "./lib/llm";
import { redactPii } from "./lib/pii";
import { currentUserId, requireUser } from "./model/access";

const CITIZEN_SYS = `You are NyayaSetu's Citizen Legal Document Summarizer for Indian law.
Explain the provided legal notice, agreement, or document in clear, plain English for a layperson.
Return STRICT JSON ONLY:
{
  "summary": "2-4 sentence plain-language explanation of what this document is and means",
  "importantPoints": ["bullet 1", "bullet 2", "bullet 3"],
  "keyClauses": ["clause 1", "clause 2"],
  "deadlinesAndObligations": "Clear summary of statutory/contractual deadlines and obligations",
  "riskLevel": "Low | Moderate | High (with short reason)"
}`;

const ADVOCATE_SYS = `You are NyayaSetu's Advocate Legal Document Summarizer for Indian legal practice.
Analyze the provided case document, judgment, pleading, or notice for a practicing lawyer.
Return STRICT JSON ONLY:
{
  "summary": "Concise practitioner summary of the instrument/case",
  "importantPoints": ["key takeaway 1", "key takeaway 2", "key takeaway 3"],
  "keyClauses": ["material clause/relief/prayer 1", "clause 2"],
  "legalProvisions": ["Section / Act / Article referenced or applicable"],
  "factsAndArguments": ["material fact or legal argument 1", "argument 2"],
  "deadlinesAndObligations": "Limitation periods, reply deadlines, or procedural compliance requirements",
  "riskLevel": "Procedural / Litigation Exposure Assessment"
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

function deterministicFallbackAnalysis(rawText: string, mode: "citizen" | "advocate") {
  const clean = rawText.replace(/\s+/g, " ").trim();
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
  const words = clean.split(/\s+/).length;

  const statuteMatches = Array.from(
    new Set(
      clean.match(
        /(?:Section|Sec\.?|Article|Order|Rule)\s+\d+[A-Za-z0-9()/-]*(?:\s+(?:of\s+)?(?:the\s+)?[A-Z][A-Za-z\s]{2,35}(?:Act|Code|Sanhita|Rules|Constitution)(?:,?\s*\d{4})?)?/g,
      ) ?? [],
    ),
  ).slice(0, 6);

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
          `Document length: ${words} words extracted for review.`,
          "Verify party names, execution dates, and jurisdictional clauses.",
        ];

  const keyClauses =
    sentences
      .filter((s) =>
        /shall|hereby|liable|notice|payment|evict|refund|arbitration|jurisdiction|terminat|indemn/i.test(
          s,
        ),
      )
      .slice(0, 4) || [];

  const deadlinesAndObligations = deadlineMatches?.length
    ? `Timeframes/dates detected in text: ${Array.from(new Set(deadlineMatches)).slice(0, 5).join(", ")}. Confirm statutory limitation and reply deadlines.`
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
      sentences.slice(0, 3).length > 0
        ? sentences.slice(0, 3)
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

export const saveAnalysis = internalMutation({
  args: {
    userId: v.id("users"),
    role: v.union(v.literal("citizen"), v.literal("advocate")),
    title: v.string(),
    fileName: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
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
    text: v.string(),
    mode: v.union(v.literal("citizen"), v.literal("advocate")),
    language: v.optional(v.union(v.literal("EN"), v.literal("HI"))),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    analysisId: Id<"documentAnalyses"> | null;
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
    const trimmed = args.text.trim();
    if (!trimmed) {
      throw new Error("Document text cannot be empty.");
    }

    const inputText =
      args.mode === "citizen" ? redactPii(trimmed).text : trimmed;

    const language = args.language ?? "EN";
    const langInstruction =
      language === "HI"
        ? "\n\nIMPORTANT: Write all JSON string values (summary, importantPoints, keyClauses, legalProvisions, factsAndArguments, deadlinesAndObligations, riskLevel) in clear, simple Hindi (Devanagari script), keeping Act/Section numbers clear."
        : "";

    const res = await complete(
      args.mode === "advocate" ? "privileged" : "general",
      (args.mode === "advocate" ? ADVOCATE_SYS : CITIZEN_SYS) + langInstruction,
      `DOCUMENT TITLE: ${args.title}\n\nDOCUMENT TEXT:\n${inputText.slice(0, 12000)}`,
    );

    const parsed = parseJson(res.text);
    const fallback = deterministicFallbackAnalysis(inputText, args.mode);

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

    let analysisId: Id<"documentAnalyses"> | null = null;
    if (userId) {
      analysisId = await ctx.runMutation(internal.summarizer.saveAnalysis, {
        userId,
        role: args.mode,
        title: args.title.trim() || args.fileName || "Legal Document Summary",
        fileName: args.fileName,
        storageId: args.storageId,
        extractedText: inputText.slice(0, 15000),
        summary,
        importantPoints,
        keyClauses,
        legalProvisions,
        factsAndArguments,
        deadlinesAndObligations,
        riskLevel,
      });
    }

    return {
      analysisId,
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
    return ctx.db
      .query("documentAnalyses")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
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
    await ctx.db.delete(analysisId);
    return { ok: true };
  },
});
