import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { complete } from "./lib/llm";
import {
  buildExtractedFacts,
  buildTypeSpecificSummary,
  classifyLegalDocument,
  detectCategoryFactGaps,
} from "./lib/docClassifier";
import {
  analyzeContractDeterministic,
  extractLegalNer,
  extractTimelineIntelligence,
  splitIntoNumberedParagraphs,
} from "./lib/legalNlp";
import { redactPii } from "./lib/pii";
import {
  getLanguageMeta,
  hasExpectedScriptCharacters,
  normalizeLanguageCode,
} from "../lib/indianLanguages";
import {
  DocumentCategory,
  getDocumentCategoryMeta,
  TYPE_SPECIFIC_TEMPLATES,
} from "../lib/summarizerTypes";
import {
  currentUserId,
  getUserProfile,
  requireOnboardedUser,
  requireUser,
} from "./model/access";

const documentCategoryValidator = v.union(
  v.literal("legal_notice"),
  v.literal("court_judgment"),
  v.literal("court_order"),
  v.literal("agreement_contract"),
  v.literal("petition"),
  v.literal("act_regulation"),
  v.literal("other_legal"),
);

const extractedFactsValidator = v.object({
  parties: v.array(v.string()),
  datesAndDeadlines: v.array(v.string()),
  monetaryAmounts: v.array(v.string()),
  caseAndReferenceNumbers: v.array(v.string()),
  courtsAndForums: v.array(v.string()),
  judgesOrAuthorities: v.array(v.string()),
  statutesAndSections: v.array(v.string()),
  citations: v.array(v.string()),
  locations: v.array(v.string()),
  verbatimClauseRefs: v.array(
    v.object({
      label: v.string(),
      paraRef: v.string(),
      excerpt: v.string(),
    }),
  ),
});

const typeSpecificSummaryValidator = v.object({
  category: v.string(),
  headingEn: v.string(),
  headingHi: v.string(),
  blocks: v.array(
    v.object({
      key: v.string(),
      labelEn: v.string(),
      labelHi: v.string(),
      text: v.optional(v.string()),
      bullets: v.optional(v.array(v.string())),
    }),
  ),
});

const CITIZEN_SYS = `You are KanoonKOSH's Intelligent Document & Legal Summarizer for everyday users (clients).
Read the provided document carefully — whether it is a legal notice, court judgment, court order, agreement/contract, petition, act/regulation, or other legal document — and produce an accurate, grounded report.

CRITICAL GROUNDING RULES:
- Strictly SEPARATE verified extracted facts from AI-generated plain-language explanations.
- NEVER invent, guess, or extrapolate dates, currency amounts, party names, case numbers, section numbers, or citations missing from the document text.
- Preserve exact names, dates, currency amounts, and paragraph references ([Para X]) verbatim from the source text.
- NEVER copy-paste copyright disclaimers, ISBNs, publisher blurbs, or raw alphabetical index entries as your summary.
- If dates, amounts, signatures, authorities, or pages appear unclear or absent from the text, explicitly report that in unclearOrMissingNotes instead of guessing.

Return STRICT VALID JSON ONLY (no markdown fences, no commentary outside JSON):
{
  "documentType": "Concise document classification label",
  "purpose": "1-2 sentence plain statement of why this document exists and what it seeks",
  "summary": "2 clear paragraphs (6-9 sentences total) explaining core purpose, facts, scope, and takeaways in the requested output language",
  "summaryEn": "Clear English version of the summary when a non-English regional language is requested (for term verification)",
  "summaryHi": "Optional concise Hindi translation when bilingual side-by-side output is requested",
  "extractedFacts": {
    "parties": ["Verbatim party or authority name from text"],
    "dates": ["Verbatim date or time period from text"],
    "amounts": ["Verbatim currency/fee/claim amount from text"],
    "caseNumbers": ["Verbatim case/writ/FIR/cheque/reference number"],
    "courts": ["Verbatim court/commission/tribunal name"],
    "judges": ["Verbatim judge/bench/authority name"],
    "statutes": ["Verbatim Indian Act/Section/Rule cited"],
    "citations": ["Verbatim precedent citation if any"]
  },
  "typeSpecific": {},
  "importantPoints": ["detailed takeaway 1", "detailed takeaway 2", "detailed takeaway 3", "detailed takeaway 4", "detailed takeaway 5"],
  "rightsAndProtections": ["Party right or legal protection found in document"],
  "obligationsAndResponsibilities": ["Obligation, duty, or compliance step stated"],
  "keyClauses": ["major topic, rule, or operative clause explained with [Para X] reference"],
  "risksAndConditions": ["Noticeable risk, penalty, forfeiture, or condition"],
  "requiredActions": ["Practical step or document verification next step"],
  "legalGlossary": [{"term": "Legal term in document", "explanation": "Easy everyday meaning"}],
  "unclearOrMissingNotes": ["Any missing date, signature, amount, or unreadable scan detail"],
  "deadlinesAndObligations": "Clear summary of stated dates/windows in the text (or state explicitly if none appear)",
  "riskLevel": "Informational / Low | Moderate | High (with concise reason)"
}`;

const ADVOCATE_SYS = `You are KanoonKOSH's Advocate Statutory & Case Document Summarizer for Indian legal practice.
Analyze the provided legal notice, court judgment, court order, agreement, petition, statute/regulation, or other legal document thoroughly without fabricating citations or facts.

CRITICAL GROUNDING RULES:
- Strictly SEPARATE verified extracted facts from AI-generated practitioner commentary.
- NEVER invent sections, citations, party names, bench names, dates, or monetary claims absent from the source text. Preserve exact [Para X] citations verbatim.
- NEVER copy-paste raw copyright lines, publisher metadata, or back-of-book index entries.
- If expected procedural facts (e.g. next hearing date, coram, execution date, prayer) are missing from the excerpt, list them explicitly under unclearOrMissingNotes.

Return STRICT VALID JSON ONLY (no markdown fences, no commentary outside JSON):
{
  "documentType": "Instrument / Case Category",
  "purpose": "1-2 sentence litigation or transactional object",
  "summary": "Comprehensive practitioner overview covering instrument nature, core legal issues, operative conclusions/reliefs, and governing statutory framework",
  "summaryHi": "Optional concise Hindi translation when bilingual side-by-side output is requested",
  "extractedFacts": {
    "parties": ["Verbatim Petitioner/Claimant/Party"],
    "dates": ["Verbatim hearing, execution, notice, or filing date"],
    "amounts": ["Verbatim claim, decree, penalty, deposit, or cheque amount"],
    "caseNumbers": ["Verbatim case/writ/SLP/FIR/CNR/cheque number"],
    "courts": ["Verbatim Court/Tribunal name"],
    "judges": ["Verbatim Hon'ble Judge / Coram"],
    "statutes": ["Exact Act, Section, Article, Order/Rule cited"],
    "citations": ["Verbatim precedent citation from text"]
  },
  "typeSpecific": {},
  "importantPoints": ["key takeaway 1", "takeaway 2", "takeaway 3", "takeaway 4", "takeaway 5"],
  "rightsAndProtections": ["Statutory or contractual right/remedy available"],
  "obligationsAndResponsibilities": ["Statutory or contractual duty imposed"],
  "keyClauses": ["operative pleading, holding, jurisdiction, or core clause with [Para X] ref"],
  "factsAndArguments": ["material chronological fact or contention with [Para X] ref"],
  "risksAndConditions": ["Jurisdictional objection, limitation bar, penalty, or adverse inference risk"],
  "requiredActions": ["Filing step, statutory reply window, or evidentiary checklist action"],
  "legalGlossary": [{"term": "Statutory doctrine or term", "explanation": "Concise doctrinal meaning"}],
  "unclearOrMissingNotes": ["Unstated dates, missing prayer/coram details, or illegible text flags"],
  "deadlinesAndObligations": "Limitation periods (Limitation Act, 1963), notice windows, or compliance requirements grounded in text",
  "riskLevel": "Procedural / Maintainability / Exposure Assessment"
}`;

function buildCategoryPromptExtension(category: DocumentCategory): string {
  const meta = getDocumentCategoryMeta(category);
  const template = TYPE_SPECIFIC_TEMPLATES[category];
  const keyDescriptions = template.blocks
    .map(
      (b) =>
        `  "${b.key}": ${b.mode === "bullets" ? `["${b.labelEn} item (with [Para X] ref where present)"]` : `"${b.labelEn} (write 'Not specified in uploaded text' if absent)"`}`,
    )
    .join(",\n");
  return `ACTIVE DOCUMENT CATEGORY: ${meta.labelEn} (${category}).
Populate the nested JSON object "typeSpecific" tailored strictly to this category using these EXACT keys:
{
${keyDescriptions}
}`;
}

export type ExplanationLanguage = string;
export type ExplanationLevel = "very_simple" | "simple" | "detailed" | "professional";

export function detectDocumentLanguage(text: string): string {
  const sample = text.slice(0, 8000);
  const devanagariMatches = sample.match(/[\u0900-\u097F]/g) ?? [];
  const latinMatches = sample.match(/[A-Za-z]/g) ?? [];
  if (devanagariMatches.length > 40 && latinMatches.length > 40) {
    return "Bilingual (English + Hindi)";
  }
  if (devanagariMatches.length > 30) {
    return "Hindi (Devanagari)";
  }
  return "English";
}

function buildLevelInstruction(level: ExplanationLevel, mode: "citizen" | "advocate"): string {
  switch (level) {
    case "very_simple":
      return "COMPLEXITY LEVEL: VERY SIMPLE. Explain as if speaking to an ordinary person with zero legal background. Replace complex words with short, everyday examples and explain every legal term cleanly in `legalGlossary`.";
    case "simple":
      return "COMPLEXITY LEVEL: SIMPLE. Use clear everyday sentences with plain practical takeaways and keep legal jargon explained simply.";
    case "detailed":
      return "COMPLEXITY LEVEL: DETAILED. Provide thorough section-by-section context, facts, statutory links, obligations, risks, and action items while staying clear.";
    case "professional":
    default:
      return mode === "advocate"
        ? "COMPLEXITY LEVEL: PROFESSIONAL. Use precise Indian statutory citations, procedural posture, maintainability analysis, and exact legal terminology."
        : "COMPLEXITY LEVEL: PROFESSIONAL. Preserve exact legal terminology and statutory references alongside crisp structured explanations.";
  }
}

function buildExplanationLangInstruction(explanationLang: ExplanationLanguage): string {
  const code = normalizeLanguageCode(explanationLang);
  if (code === "hi") {
    return "OUTPUT LANGUAGE: SIMPLE NATURAL HINDI (Devanagari script). Write ALL explanatory JSON strings in clear, natural, everyday Hindi (not awkward machine literal translation). Preserve original English proper names, Indian Act/Section numbers, dates, and currency amounts cleanly alongside Hindi explanations, and provide `summaryEn` in English.";
  }
  if (code === "en+hi") {
    return "OUTPUT LANGUAGE: BILINGUAL (ENGLISH + HINDI SIDE-BY-SIDE). Write main explanatory fields in clear English AND provide a complete, natural Devanagari Hindi equivalent of the main explanation in `summaryHi`, plus bilingual key takeaways where helpful. Never omit `summaryHi`.";
  }
  const meta = getLanguageMeta(code);
  if (meta && meta.code !== "en") {
    return `OUTPUT LANGUAGE: ${meta.name.toUpperCase()} (${meta.nativeName} script). Write \`purpose\`, \`summary\`, \`importantPoints\`, \`rightsAndProtections\`, \`obligationsAndResponsibilities\`, \`keyClauses\`, \`risksAndConditions\`, \`requiredActions\`, \`deadlinesAndObligations\`, and \`legalGlossary\` explanations in natural, clear ${meta.name} (${meta.nativeName}). CRITICAL ACCURACY RULE: Never distort statutory meaning; preserve exact proper names, Indian Act/Section citations (e.g. Section 138 NI Act, BNS 2023), dates, and currency amounts verbatim in English/brackets alongside ${meta.name} explanations, and populate \`summaryEn\` with the faithful English summary for term verification.`;
  }
  return "OUTPUT LANGUAGE: CLEAR PLAIN ENGLISH. Preserve exact names, dates, statutory sections, and currency amounts.";
}

const KNOWN_LEGAL_GLOSSARY: Array<{ pattern: RegExp; term: string; en: string; hi: string }> = [
  {
    pattern: /\bmesne profits\b/i,
    term: "Mesne Profits",
    en: "Compensation/rent claimed for wrongful possession of property after lease or notice expiry.",
    hi: "अवैध कब्ज़े की अवधि के लिए मांगा जाने वाला किराया या मुआवज़ा।",
  },
  {
    pattern: /\bevict|eviction\b/i,
    term: "Eviction (बेदखली)",
    en: "Legal process through court to ask a tenant or occupant to vacate premises.",
    hi: "किरायेदार या कब्ज़ाधारक से संपत्ति खाली कराने की कानूनी प्रक्रिया।",
  },
  {
    pattern: /\bsection 138\b|\bdishonour/i,
    term: "Section 138 NI Act (चेक बाउंस)",
    en: "Criminal/statutory remedy for a bounced cheque, requiring a 30-day demand notice and 15-day payment window.",
    hi: "चेक बाउंस होने पर 30 दिन में कानूनी नोटिस और 15 दिन में भुगतान मांगने की धारा।",
  },
  {
    pattern: /\bindemnif|indemnity\b/i,
    term: "Indemnity (क्षतिपूर्ति)",
    en: "A contractual promise where one party covers financial loss or legal claims suffered by the other.",
    hi: "एक पक्ष द्वारा दूसरे पक्ष को होने वाले नुकसान या दावे की भरपाई करने का वादा।",
  },
  {
    pattern: /\barbitration\b/i,
    term: "Arbitration (मध्यस्थता)",
    en: "Resolving a dispute privately before an agreed arbitrator instead of filing a regular civil suit.",
    hi: "नियमित अदालत के बजाय तय किए गए मध्यस्थ के सामने विवाद सुलझाने की प्रक्रिया।",
  },
  {
    pattern: /\blimitation\b/i,
    term: "Limitation Period (समय-सीमा)",
    en: "The maximum legal deadline within which a case, appeal, or claim must be filed in court.",
    hi: "अदालत में केस या दावा दायर करने की अधिकतम कानूनी समय-सीमा।",
  },
  {
    pattern: /\bdeficiency in service\b/i,
    term: "Deficiency in Service (सेवा में कमी)",
    en: "Any fault, delay, or inadequacy in the quality or performance promised to a consumer.",
    hi: "उपभोक्ता को दी गई सेवा की गुणवत्ता या वादे में कमी या लापरवाही।",
  },
];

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

export function deterministicFallbackAnalysis(
  rawText: string,
  mode: "citizen" | "advocate",
  explanationLanguage: ExplanationLanguage = "en",
) {
  const normalizedLang = normalizeLanguageCode(explanationLanguage);
  const digest = buildSmartDocumentDigest(rawText, 12000);
  const cleanLines = digest
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => !l.startsWith("[") && !isBoilerplateOrIndexLine(l));
  const clean = cleanLines.join(" ").replace(/\s+/g, " ").trim();
  const hi = normalizedLang === "hi";

  const sentences = clean
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25 && !isBoilerplateOrIndexLine(s));
  const words = rawText.trim().split(/\s+/).length;

  const isLegalDoc =
    /\b(legal notice|petition|plaintiff|defendant|petitioner|respondent|court|section \d+|ipc|bns|bnss|crpc|cpc|affidavit|agreement|tenant|evict|cheque|tribunal|judgment|appellant|नोटिस|न्यायालय|धारा|याचिका|अनुबंध)\b/i.test(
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
    /\b\d+\s+(?:days?|months?|weeks?|years?|दिन|माह|सप्ताह|वर्ष)\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/gi,
  );

  const financialAmounts = Array.from(
    new Set(
      clean.match(
        /(?:INR|Rs\.?|₹)\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:lakh|crore|thousand))?/gi,
      ) ?? [],
    ),
  ).slice(0, 8);

  const summaryEn =
    sentences.slice(0, 4).join(" ") ||
    `Analyzed a ${words.toLocaleString()}-word document across its sections. Review key topics, dates, and action steps below.`;

  const summaryHi =
    `यह दस्तावेज़ लगभग ${words.toLocaleString()} शब्दों का है। ` +
    (isLegalDoc
      ? "इसमें कानूनी प्रावधान, पक्षकारों के विवरण और महत्वपूर्ण तिथियाँ शामिल हैं — नीचे दिए गए मुख्य बिंदु, समय-सीमा और अगला कदम ध्यान से देखें।"
      : "यह एक सामान्य संदर्भ या सूचनात्मक दस्तावेज़ है — मुख्य विषय और बिंदु नीचे दिए गए हैं।");

  const summary = hi ? `${summaryHi}\n\n${summaryEn}` : summaryEn;

  const importantPoints =
    sentences.slice(0, 5).length > 0
      ? sentences.slice(0, 5)
      : [
          hi
            ? `यह दस्तावेज़ लगभग ${words.toLocaleString()} शब्दों का है और आपके वॉल्ट में सुरक्षित है।`
            : `Document spans approximately ${words.toLocaleString()} words stored securely in backend.`,
          hi ? "नीचे दिए गए मुख्य खंड और बिंदु देखें।" : "Review the extracted sections and main points listed below.",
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
    ? hi
      ? `दस्तावेज़ में मिली समय-सीमा / तिथियाँ: ${Array.from(new Set(deadlineMatches)).slice(0, 6).join(", ")}।`
      : `Timeframes/references mentioned in text: ${Array.from(new Set(deadlineMatches)).slice(0, 6).join(", ")}.`
    : isLegalDoc
      ? mode === "advocate"
        ? "No explicit numerical deadline parsed; verify limitation under the Limitation Act, 1963 or applicable special statute."
        : hi
          ? "कोई निश्चित संख्यात्मक तारीख नहीं मिली — नोटिस की तिथि जांचें और उचित समय में उत्तर दें।"
          : "Check the notice date and reply within any stated notice period."
      : hi
        ? "कोई कानूनी समय-सीमा नहीं मिली — यह एक सूचनात्मक / संदर्भ दस्तावेज़ प्रतीत होता है।"
        : "No legal or contractual deadlines found — this appears to be an informational/reference document.";

  const riskLevel = isLegalDoc
    ? /evict|summons|arrest|warrant|criminal|fir|section 138|dishonour|termination|forfeit/i.test(clean)
      ? hi ? "मध्यम से उच्च (समय पर कानूनी कार्रवाई आवश्यक)" : "Moderate–High (Timely legal response recommended)"
      : hi ? "मध्यम (शर्तें और प्रमाण सुरक्षित रखें)" : "Moderate (Review terms and preserve documentary evidence)"
    : hi ? "सूचनात्मक (संदर्भ / सामान्य दस्तावेज़)" : "Informational (Reference / General Document)";

  const documentType = /\blegal notice\b|\bdemand notice\b|\bnotice u\/s\b/i.test(clean)
    ? "Legal Notice"
    : /\bjudgment\b|\border\b|\bpetitioner\b|\brespondent\b|\bhon'ble court\b/i.test(clean)
      ? "Court Order / Judgment"
      : /\bagreement\b|\blease\b|\btenancy\b|\bcontract\b|\bindemn/i.test(clean)
        ? "Agreement / Contract"
        : isLegalDoc
          ? "Legal Pleading / Filing"
          : "General / Reference Document";

  const purpose = isLegalDoc
    ? hi
      ? `${documentType} के रूप में पक्षकारों के अधिकार, शर्तें और संभावित कानूनी दायित्व स्पष्ट करना।`
      : `This ${documentType} sets out formal legal rights, obligations, or demands between the stated parties.`
    : hi
      ? "सामान्य संदर्भ या शैक्षिक जानकारी प्रदान करना।"
      : "Provides general informational or reference guidance across the included sections.";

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

  const rightsAndProtections = isLegalDoc
    ? [
        hi
          ? "लिखित रूप में उत्तर देने, साक्ष्य प्रस्तुत करने और सक्षम न्यायालय/प्राधिकरण के समक्ष पक्ष रखने का अधिकार।"
          : "Right to respond in writing, preserve receipts/replies, and present evidence before the appropriate authority.",
      ]
    : [hi ? "दस्तावेज़ की मुख्य जानकारी सुरक्षित उपयोग के लिए उपलब्ध है।" : "Reference rights depend on the applicable statutory framework."];

  const obligationsAndResponsibilities = keyClauses.length > 0 ? keyClauses.slice(0, 3) : [deadlinesAndObligations];

  const risksAndConditions = isLegalDoc
    ? [
        hi
          ? "तय समय-सीमा के भीतर जवाब न देने पर एकपक्षीय कानूनी कार्रवाई या जुर्माने का जोखिम हो सकता है।"
          : "Ignoring stated deadlines or payment/reply terms may expose a party to litigation or adverse claims.",
      ]
    : [hi ? "कोई प्रत्यक्ष कानूनी जोखिम नहीं मिला।" : "No direct litigation or penalty clauses detected in excerpts."];

  const requiredActions = isLegalDoc
    ? [
        hi
          ? "मूल दस्तावेज़ पर तिथि और हस्ताक्षर जांचें, संबंधित रसीदें/संदेश सुरक्षित रखें, और आवश्यकता हो तो सत्यापित अधिवक्ता से परामर्श लें।"
          : "Verify dates and signatures on the original signed copy, preserve supporting proofs, and consult a qualified advocate before sending a formal reply.",
      ]
    : [hi ? "आवश्यक संदर्भ बिंदु बुकमार्क करें।" : "Review relevant chapters and bookmark sections for quick reference."];

  const legalGlossary = KNOWN_LEGAL_GLOSSARY.filter((g) => g.pattern.test(rawText.slice(0, 20000)))
    .slice(0, 6)
    .map((g) => ({ term: g.term, explanation: hi ? g.hi : g.en }));

  const unclearOrMissingNotes: string[] = [];
  if (isLegalDoc && extractedDates.length === 0) {
    unclearOrMissingNotes.push(
      hi
        ? "पाठ में कोई स्पष्ट कैलेंडर तिथि नहीं मिली — मूल स्कैन या हस्ताक्षर पृष्ठ पर तिथि जांचें।"
        : "No explicit calendar date was detected in the extracted text — verify the issue date on the original header.",
    );
  }
  if (rawText.trim().length < 250) {
    unclearOrMissingNotes.push(
      hi
        ? "दस्तावेज़ का पाठ बहुत छोटा है; यदि यह स्कैन कॉपी है तो OCR कतार या स्पष्ट फ़ोटो आज़माएं।"
        : "Extracted text is brief; if pages were scanned images, check clarity or use the Scanned-PDF OCR Queue.",
    );
  }

  return {
    documentType,
    purpose,
    sourceLanguage: detectDocumentLanguage(rawText),
    extractedDates,
    extractedParties: partyMatches,
    financialAmounts: financialAmounts.length ? financialAmounts : [hi ? "कोई राशि स्पष्ट नहीं" : "No specific amount stated"],
    summary,
    summaryHi,
    importantPoints,
    rightsAndProtections,
    obligationsAndResponsibilities,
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
    risksAndConditions,
    requiredActions,
    legalGlossary,
    unclearOrMissingNotes,
    deadlinesAndObligations,
    riskLevel,
  };
}

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireOnboardedUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const getCallerRole = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const profile = await getUserProfile(ctx, userId);
    if (!profile || !profile.onboardingComplete) {
      throw new Error("Account setup incomplete. Please complete registration first.");
    }
    return profile.accountType;
  },
});

export const assertAuthorizedCaseAccessInternal = internalQuery({
  args: {
    userId: v.id("users"),
    caseId: v.id("citizenCases"),
  },
  handler: async (ctx, { userId, caseId }) => {
    const caseItem = await ctx.db.get(caseId);
    if (
      !caseItem ||
      (caseItem.citizenUserId !== userId && caseItem.lawyerUserId !== userId)
    ) {
      throw new Error("Case not found or unauthorized.");
    }
    return true;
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
    explanationLanguage: v.optional(v.string()),
    requestedLanguageName: v.optional(v.string()),
    sourceLanguage: v.optional(v.string()),
    translationStatus: v.optional(
      v.union(
        v.literal("verified_native"),
        v.literal("ai_machine_translation"),
        v.literal("english_fallback_unavailable"),
      ),
    ),
    translationDisclaimer: v.optional(v.string()),
    englishReferenceSummary: v.optional(v.string()),
    explanationLevel: v.optional(
      v.union(
        v.literal("very_simple"),
        v.literal("simple"),
        v.literal("detailed"),
        v.literal("professional"),
      ),
    ),
    purpose: v.optional(v.string()),
    rightsAndProtections: v.optional(v.array(v.string())),
    obligationsAndResponsibilities: v.optional(v.array(v.string())),
    financialAmounts: v.optional(v.array(v.string())),
    risksAndConditions: v.optional(v.array(v.string())),
    requiredActions: v.optional(v.array(v.string())),
    legalGlossary: v.optional(
      v.array(
        v.object({
          term: v.string(),
          explanation: v.string(),
        }),
      ),
    ),
    sideBySideSummary: v.optional(
      v.object({
        en: v.string(),
        hi: v.string(),
      }),
    ),
    unclearOrMissingNotes: v.optional(v.array(v.string())),
    documentCategory: v.optional(documentCategoryValidator),
    detectedDocumentCategory: v.optional(documentCategoryValidator),
    classificationSource: v.optional(v.union(v.literal("auto"), v.literal("user_override"))),
    classificationConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
    classificationSignals: v.optional(v.array(v.string())),
    classificationHistory: v.optional(
      v.array(
        v.object({
          fromCategory: v.string(),
          toCategory: v.string(),
          source: v.union(v.literal("auto"), v.literal("user_override")),
          changedAt: v.number(),
        }),
      ),
    ),
    extractedFacts: v.optional(extractedFactsValidator),
    typeSpecificSummary: v.optional(typeSpecificSummaryValidator),
    factGaps: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args): Promise<Id<"documentAnalyses">> => {
    return ctx.db.insert("documentAnalyses", {
      ...args,
      createdAt: Date.now(),
    });
  },
});

export const getOwnedAnalysisInternal = internalQuery({
  args: {
    userId: v.id("users"),
    analysisId: v.id("documentAnalyses"),
  },
  handler: async (ctx, { userId, analysisId }) => {
    const doc = await ctx.db.get(analysisId);
    if (!doc || doc.userId !== userId) return null;
    return doc;
  },
});

export const patchReexplainedAnalysis = internalMutation({
  args: {
    analysisId: v.id("documentAnalyses"),
    userId: v.id("users"),
    documentType: v.optional(v.string()),
    documentCategory: v.optional(documentCategoryValidator),
    detectedDocumentCategory: v.optional(documentCategoryValidator),
    classificationSource: v.optional(v.union(v.literal("auto"), v.literal("user_override"))),
    classificationConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
    classificationSignals: v.optional(v.array(v.string())),
    classificationHistory: v.optional(
      v.array(
        v.object({
          fromCategory: v.string(),
          toCategory: v.string(),
          source: v.union(v.literal("auto"), v.literal("user_override")),
          changedAt: v.number(),
        }),
      ),
    ),
    extractedFacts: v.optional(extractedFactsValidator),
    typeSpecificSummary: v.optional(typeSpecificSummaryValidator),
    factGaps: v.optional(v.array(v.string())),
    contractIntelligence: v.optional(v.any()),
    extractedDates: v.optional(v.array(v.string())),
    extractedParties: v.optional(v.array(v.string())),
    explanationLanguage: v.string(),
    requestedLanguageName: v.optional(v.string()),
    sourceLanguage: v.string(),
    translationStatus: v.optional(
      v.union(
        v.literal("verified_native"),
        v.literal("ai_machine_translation"),
        v.literal("english_fallback_unavailable"),
      ),
    ),
    translationDisclaimer: v.optional(v.string()),
    englishReferenceSummary: v.optional(v.string()),
    explanationLevel: v.union(
      v.literal("very_simple"),
      v.literal("simple"),
      v.literal("detailed"),
      v.literal("professional"),
    ),
    purpose: v.string(),
    summary: v.string(),
    importantPoints: v.array(v.string()),
    rightsAndProtections: v.array(v.string()),
    obligationsAndResponsibilities: v.array(v.string()),
    financialAmounts: v.array(v.string()),
    keyClauses: v.array(v.string()),
    legalProvisions: v.array(v.string()),
    risksAndConditions: v.array(v.string()),
    requiredActions: v.array(v.string()),
    legalGlossary: v.array(v.object({ term: v.string(), explanation: v.string() })),
    sideBySideSummary: v.optional(v.object({ en: v.string(), hi: v.string() })),
    unclearOrMissingNotes: v.array(v.string()),
    deadlinesAndObligations: v.string(),
    riskLevel: v.string(),
    shortSummary: v.string(),
    detailedSummary: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.analysisId);
    if (!existing || existing.userId !== args.userId) {
      throw new Error("Document summary not found or unauthorized.");
    }
    const { analysisId, userId: _omitUser, ...fields } = args;
    await ctx.db.patch(analysisId, fields);
    return { ...existing, ...fields };
  },
});

async function runCoreSummarySynthesis(params: {
  title: string;
  inputText: string;
  pageCount?: number;
  mode: "citizen" | "advocate";
  explanationLanguage: ExplanationLanguage;
  explanationLevel: ExplanationLevel;
  category: DocumentCategory;
}) {
  const { title, inputText, pageCount, mode, explanationLanguage, explanationLevel, category } = params;
  const langCode = normalizeLanguageCode(explanationLanguage);
  const langMeta = getLanguageMeta(langCode);
  const requestedLanguageName = langMeta?.name ?? (langCode || "English");
  const sensitivity = mode === "advocate" ? "privileged" : "general";
  const baseSys = mode === "advocate" ? ADVOCATE_SYS : CITIZEN_SYS;
  const sysPrompt = `${baseSys}\n\n${buildCategoryPromptExtension(category)}\n\n${buildLevelInstruction(explanationLevel, mode)}\n${buildExplanationLangInstruction(langCode)}`;

  const digest = buildSmartDocumentDigest(inputText, 13500);
  const totalWords = inputText.trim().split(/\s+/).length;
  const docHeader =
    `DOCUMENT TITLE: ${title}\n` +
    `SOURCE LANGUAGE DETECTED: ${detectDocumentLanguage(inputText)}\n` +
    `TOTAL LENGTH: ${pageCount ? `${pageCount} pages, ` : ""}${totalWords.toLocaleString()} words\n\n`;

  let res = await complete(
    sensitivity,
    sysPrompt,
    `${docHeader}DOCUMENT DIGEST (Headings & Representative Content Across Full Document):\n${digest}`,
    { maxTokens: 2800 },
  );

  let parsed = parseSummaryJson(res.text);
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

  const fallback = deterministicFallbackAnalysis(inputText, mode, langCode);
  const strArr = (val: unknown, fb: string[]) =>
    Array.isArray(val) && val.length > 0 ? val.map(String).filter(Boolean) : fb;
  const glossaryArr = (
    val: unknown,
    fb: Array<{ term: string; explanation: string }>,
  ): Array<{ term: string; explanation: string }> => {
    if (!Array.isArray(val) || val.length === 0) return fb;
    const clean = val
      .map((item: any) => ({
        term: typeof item?.term === "string" ? item.term.trim() : "",
        explanation: typeof item?.explanation === "string" ? item.explanation.trim() : "",
      }))
      .filter((g) => g.term && g.explanation);
    return clean.length > 0 ? clean : fb;
  };

  const timelineInfo = extractTimelineIntelligence(inputText);
  const extractedFacts = buildExtractedFacts(inputText, parsed?.extractedFacts);
  const factGaps = detectCategoryFactGaps(
    category,
    inputText,
    extractedFacts,
    timelineInfo.missingDateWarnings,
    langCode,
  );
  const typeSpecificSummary = buildTypeSpecificSummary({
    category,
    rawText: inputText,
    facts: extractedFacts,
    parsedBlocks: parsed?.typeSpecific && typeof parsed.typeSpecific === "object" ? parsed.typeSpecific : null,
    langCode,
    mode,
  });

  const summary =
    typeof parsed?.summary === "string" && parsed.summary.trim()
      ? parsed.summary.trim()
      : fallback.summary;
  const summaryEn =
    typeof parsed?.summaryEn === "string" && parsed.summaryEn.trim()
      ? parsed.summaryEn.trim()
      : undefined;
  const summaryHi =
    typeof parsed?.summaryHi === "string" && parsed.summaryHi.trim()
      ? parsed.summaryHi.trim()
      : fallback.summaryHi;
  const importantPoints = strArr(parsed?.importantPoints, fallback.importantPoints);
  const keyClauses = strArr(parsed?.keyClauses, fallback.keyClauses);
  const legalProvisions =
    extractedFacts.statutesAndSections.length > 0
      ? extractedFacts.statutesAndSections
      : fallback.legalProvisions;
  const factsAndArguments = strArr(parsed?.factsAndArguments, fallback.factsAndArguments);
  const extractedDates =
    extractedFacts.datesAndDeadlines.length > 0
      ? extractedFacts.datesAndDeadlines
      : fallback.extractedDates;
  const extractedParties =
    extractedFacts.parties.length > 0
      ? extractedFacts.parties
      : fallback.extractedParties;
  const financialAmounts =
    extractedFacts.monetaryAmounts.length > 0
      ? extractedFacts.monetaryAmounts
      : fallback.financialAmounts;
  const rightsAndProtections = strArr(parsed?.rightsAndProtections, fallback.rightsAndProtections);
  const obligationsAndResponsibilities = strArr(
    parsed?.obligationsAndResponsibilities,
    fallback.obligationsAndResponsibilities,
  );
  const risksAndConditions = strArr(parsed?.risksAndConditions, fallback.risksAndConditions);
  const requiredActions = strArr(parsed?.requiredActions, fallback.requiredActions);
  const legalGlossary = glossaryArr(parsed?.legalGlossary, fallback.legalGlossary);
  const aiUnclear = Array.isArray(parsed?.unclearOrMissingNotes)
    ? parsed.unclearOrMissingNotes.map(String).filter(Boolean)
    : [];
  const unclearOrMissingNotes = Array.from(new Set([...factGaps, ...aiUnclear])).slice(0, 8);

  const deadlinesAndObligations =
    typeof parsed?.deadlinesAndObligations === "string" && parsed.deadlinesAndObligations.trim()
      ? parsed.deadlinesAndObligations.trim()
      : fallback.deadlinesAndObligations;
  const catMeta = getDocumentCategoryMeta(category);
  const documentType =
    langCode === "hi" ? `${catMeta.labelEn} (${catMeta.labelHi})` : catMeta.labelEn;
  const purpose =
    typeof parsed?.purpose === "string" && parsed.purpose.trim()
      ? parsed.purpose.trim()
      : fallback.purpose;
  const riskLevel =
    typeof parsed?.riskLevel === "string" && parsed.riskLevel.trim()
      ? parsed.riskLevel.trim()
      : fallback.riskLevel;

  const sideBySideSummary =
    langCode === "en+hi"
      ? {
          en: summary,
          hi: summaryHi,
        }
      : undefined;

  let translationStatus:
    | "verified_native"
    | "ai_machine_translation"
    | "english_fallback_unavailable" = "verified_native";
  let translationDisclaimer: string | undefined;
  let englishReferenceSummary: string | undefined = summaryEn;

  if (langCode === "en") {
    translationStatus = "verified_native";
    translationDisclaimer = undefined;
  } else if (langCode === "hi" || langCode === "en+hi") {
    const checkSample = langCode === "en+hi" ? summaryHi : summary;
    if (res.provider !== "echo" && hasExpectedScriptCharacters(checkSample, langCode)) {
      translationStatus = "ai_machine_translation";
      translationDisclaimer =
        "AI-assisted Hindi legal explanation. Verify exact statutory sections, names, and dates against the source text or qualified counsel.";
      if (!englishReferenceSummary) englishReferenceSummary = langCode === "en+hi" ? summary : fallback.summary;
    } else if (langMeta?.offlineFallbackSupported) {
      translationStatus = "verified_native";
      translationDisclaimer =
        "Offline deterministic Hindi/English summary shown while live AI translation is unavailable.";
    }
  } else {
    const scriptVerified =
      res.provider !== "echo" &&
      Boolean(parsed) &&
      hasExpectedScriptCharacters(summary, langCode);
    if (scriptVerified) {
      translationStatus = "ai_machine_translation";
      translationDisclaimer = `AI-generated ${requestedLanguageName} (${langMeta?.nativeName ?? langCode}) translation. Verify statutory terms against the English summary or source document.`;
      if (!englishReferenceSummary) englishReferenceSummary = fallback.summary;
    } else {
      translationStatus = "english_fallback_unavailable";
      translationDisclaimer = `Live translation to ${requestedLanguageName} is temporarily unavailable, so a faithful English reference summary is displayed instead. Please retry or switch to English.`;
      englishReferenceSummary = summary;
    }
  }

  return {
    documentType,
    documentCategory: category,
    extractedFacts,
    typeSpecificSummary,
    factGaps,
    missingDateWarnings: timelineInfo.missingDateWarnings,
    sourceLanguage: fallback.sourceLanguage,
    requestedLanguageName,
    translationStatus,
    translationDisclaimer,
    englishReferenceSummary,
    purpose,
    extractedDates,
    extractedParties,
    financialAmounts,
    summary,
    importantPoints,
    rightsAndProtections,
    obligationsAndResponsibilities,
    keyClauses,
    legalProvisions,
    factsAndArguments,
    risksAndConditions,
    requiredActions,
    legalGlossary,
    sideBySideSummary,
    unclearOrMissingNotes,
    deadlinesAndObligations,
    riskLevel,
    shortSummary: summary.split(/(?<=[.!?।])\s+/).slice(0, 2).join(" ") || summary,
    detailedSummary: [summary, ...importantPoints.slice(0, 3)].join("\n\n"),
    modelUsed: `${res.provider}:${res.model}`,
  };
}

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
    language: v.optional(v.string()),
    explanationLanguage: v.optional(v.string()),
    explanationLevel: v.optional(
      v.union(
        v.literal("very_simple"),
        v.literal("simple"),
        v.literal("detailed"),
        v.literal("professional"),
      ),
    ),
    documentCategoryOverride: v.optional(documentCategoryValidator),
  },
  handler: async (
    ctx,
    args,
  ): Promise<any> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Please sign up or sign in to summarize legal documents.");
    }

    const accountType = await ctx.runQuery(internal.summarizer.getCallerRole, { userId });
    const effectiveMode: "citizen" | "advocate" =
      accountType === "advocate" ? "advocate" : accountType === "citizen" ? "citizen" : (args.mode ?? "citizen");

    if (args.caseId) {
      await ctx.runQuery(internal.summarizer.assertAuthorizedCaseAccessInternal, {
        userId,
        caseId: args.caseId,
      });
    }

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

    const classification = classifyLegalDocument(inputText, args.title || args.fileName);
    const detectedDocumentCategory: DocumentCategory = classification.category;
    const documentCategory: DocumentCategory =
      args.documentCategoryOverride ?? detectedDocumentCategory;
    const classificationSource =
      args.documentCategoryOverride &&
      args.documentCategoryOverride !== detectedDocumentCategory
        ? ("user_override" as const)
        : ("auto" as const);
    const classificationHistory =
      classificationSource === "user_override"
        ? [
            {
              fromCategory: detectedDocumentCategory,
              toCategory: documentCategory,
              source: "user_override" as const,
              changedAt: Date.now(),
            },
          ]
        : [];

    const explanationLanguage: ExplanationLanguage = normalizeLanguageCode(
      args.explanationLanguage ?? (args.language || "en"),
    );
    const explanationLevel: ExplanationLevel =
      args.explanationLevel ?? (effectiveMode === "advocate" ? "professional" : "simple");

    const core = await runCoreSummarySynthesis({
      title: args.title,
      inputText,
      pageCount: args.pageCount,
      mode: effectiveMode,
      explanationLanguage,
      explanationLevel,
      category: documentCategory,
    });

    const nerEntities = extractLegalNer(inputText);
    const timeline = extractTimelineIntelligence(inputText);
    const contractIntelligence =
      documentCategory === "agreement_contract"
        ? analyzeContractDeterministic(inputText)
        : undefined;
    const paras = splitIntoNumberedParagraphs(inputText);
    const sectionWiseSummary = paras.slice(0, 8).map((p, idx) => ({
      section: `Section / Paragraph ${idx + 1}`,
      summary: p.text.slice(0, 240) + (p.text.length > 240 ? "..." : ""),
      paraRef: `Para ${p.paraNo}`,
    }));
    const timelineEvents = timeline.events.map((e) => ({
      date: e.date,
      stage: e.stage,
      event: e.event,
      paraRef: e.paraRef,
    }));

    const finalDates = core.extractedDates.length ? core.extractedDates : nerEntities.datesAndDeadlines.slice(0, 8);
    const finalParties = core.extractedParties.length
      ? core.extractedParties
      : [...nerEntities.persons, ...nerEntities.partyRelationships].slice(0, 8);

    const analysisId = await ctx.runMutation(internal.summarizer.saveAnalysis, {
      userId,
      role: effectiveMode,
      caseId: args.caseId,
      title: args.title.trim() || args.fileName || "Legal Document Summary",
      fileName: args.fileName,
      documentType: core.documentType,
      documentCategory,
      detectedDocumentCategory,
      classificationSource,
      classificationConfidence: classification.confidence,
      classificationSignals: classification.signals,
      classificationHistory,
      extractedFacts: core.extractedFacts,
      typeSpecificSummary: core.typeSpecificSummary,
      factGaps: core.factGaps,
      storageId: args.storageId,
      extractedTextStorageId: storedTextId,
      pageCount: args.pageCount,
      extractedText: inputText.slice(0, 12000),
      summary: core.summary,
      importantPoints: core.importantPoints,
      keyClauses: core.keyClauses,
      legalProvisions: core.legalProvisions,
      extractedDates: finalDates,
      extractedParties: finalParties,
      factsAndArguments: core.factsAndArguments,
      deadlinesAndObligations: core.deadlinesAndObligations,
      riskLevel: core.riskLevel,
      shortSummary: core.shortSummary,
      detailedSummary: core.detailedSummary,
      sectionWiseSummary,
      nerEntities,
      contractIntelligence,
      timelineEvents,
      missingDateWarnings: timeline.missingDateWarnings,
      explanationLanguage,
      requestedLanguageName: core.requestedLanguageName,
      sourceLanguage: core.sourceLanguage,
      translationStatus: core.translationStatus,
      translationDisclaimer: core.translationDisclaimer,
      englishReferenceSummary: core.englishReferenceSummary,
      explanationLevel,
      purpose: core.purpose,
      rightsAndProtections: core.rightsAndProtections,
      obligationsAndResponsibilities: core.obligationsAndResponsibilities,
      financialAmounts: core.financialAmounts,
      risksAndConditions: core.risksAndConditions,
      requiredActions: core.requiredActions,
      legalGlossary: core.legalGlossary,
      sideBySideSummary: core.sideBySideSummary,
      unclearOrMissingNotes: core.unclearOrMissingNotes,
    });

    return {
      analysisId,
      mode: effectiveMode,
      explanationLanguage,
      explanationLevel,
      detectedDocumentCategory,
      classificationSource,
      classificationConfidence: classification.confidence,
      classificationSignals: classification.signals,
      classificationHistory,
      ...core,
      extractedDates: finalDates,
      extractedParties: finalParties,
      sectionWiseSummary,
      nerEntities,
      contractIntelligence,
      timelineEvents,
      missingDateWarnings: timeline.missingDateWarnings,
    };
  },
});

/**
 * Allows switching explanation language, complexity level, or overriding document category
 * on an already uploaded document without requiring re-upload.
 */
export const reexplainSavedAnalysis = action({
  args: {
    analysisId: v.id("documentAnalyses"),
    explanationLanguage: v.string(),
    explanationLevel: v.union(
      v.literal("very_simple"),
      v.literal("simple"),
      v.literal("detailed"),
      v.literal("professional"),
    ),
    documentCategoryOverride: v.optional(documentCategoryValidator),
  },
  handler: async (ctx, args): Promise<any> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Please sign in to customize this document explanation.");
    await ctx.runQuery(internal.summarizer.getCallerRole, { userId });

    const existing = await ctx.runQuery(internal.summarizer.getOwnedAnalysisInternal, {
      userId,
      analysisId: args.analysisId,
    });
    if (!existing) throw new Error("Saved document summary not found.");

    let inputText = (existing.extractedText || "").trim();
    if (existing.extractedTextStorageId) {
      const blob = await ctx.storage.get(existing.extractedTextStorageId);
      if (blob) {
        const storedText = (await blob.text()).trim();
        if (storedText) inputText = storedText;
      }
    }
    if (existing.role === "citizen") {
      inputText = redactPii(inputText).text;
    }

    const fallbackClassification = classifyLegalDocument(inputText, existing.title || existing.fileName);
    const originalDetectedCategory: DocumentCategory =
      (existing.detectedDocumentCategory as DocumentCategory | undefined) ??
      (existing.documentCategory as DocumentCategory | undefined) ??
      fallbackClassification.category;
    const confidence =
      existing.classificationConfidence ?? fallbackClassification.confidence;
    const signals =
      existing.classificationSignals && existing.classificationSignals.length > 0
        ? existing.classificationSignals
        : fallbackClassification.signals;

    const currentCategory: DocumentCategory =
      (existing.documentCategory as DocumentCategory | undefined) ?? originalDetectedCategory;
    const nextCategory: DocumentCategory = args.documentCategoryOverride ?? currentCategory;

    const existingHistory = Array.isArray(existing.classificationHistory)
      ? existing.classificationHistory
      : [];
    const nextHistory =
      args.documentCategoryOverride && args.documentCategoryOverride !== currentCategory
        ? [
            ...existingHistory,
            {
              fromCategory: currentCategory,
              toCategory: nextCategory,
              source: "user_override" as const,
              changedAt: Date.now(),
            },
          ]
        : existingHistory;
    const nextSource =
      args.documentCategoryOverride !== undefined
        ? nextCategory === originalDetectedCategory && existingHistory.length === 0
          ? ("auto" as const)
          : ("user_override" as const)
        : (existing.classificationSource ?? ("auto" as const));

    const explanationLanguage = normalizeLanguageCode(args.explanationLanguage);
    const core = await runCoreSummarySynthesis({
      title: existing.title,
      inputText,
      pageCount: existing.pageCount,
      mode: existing.role,
      explanationLanguage,
      explanationLevel: args.explanationLevel,
      category: nextCategory,
    });

    const contractIntelligence =
      nextCategory === "agreement_contract"
        ? analyzeContractDeterministic(inputText)
        : existing.contractIntelligence;

    const updated = await ctx.runMutation(internal.summarizer.patchReexplainedAnalysis, {
      analysisId: args.analysisId,
      userId,
      documentType: core.documentType,
      documentCategory: nextCategory,
      detectedDocumentCategory: originalDetectedCategory,
      classificationSource: nextSource,
      classificationConfidence: confidence,
      classificationSignals: signals,
      classificationHistory: nextHistory,
      extractedFacts: core.extractedFacts,
      typeSpecificSummary: core.typeSpecificSummary,
      factGaps: core.factGaps,
      contractIntelligence,
      extractedDates: core.extractedDates,
      extractedParties: core.extractedParties,
      explanationLanguage,
      requestedLanguageName: core.requestedLanguageName,
      sourceLanguage: core.sourceLanguage,
      translationStatus: core.translationStatus,
      translationDisclaimer: core.translationDisclaimer,
      englishReferenceSummary: core.englishReferenceSummary,
      explanationLevel: args.explanationLevel,
      purpose: core.purpose,
      summary: core.summary,
      importantPoints: core.importantPoints,
      rightsAndProtections: core.rightsAndProtections,
      obligationsAndResponsibilities: core.obligationsAndResponsibilities,
      financialAmounts: core.financialAmounts,
      keyClauses: core.keyClauses,
      legalProvisions: core.legalProvisions,
      risksAndConditions: core.risksAndConditions,
      requiredActions: core.requiredActions,
      legalGlossary: core.legalGlossary,
      sideBySideSummary: core.sideBySideSummary,
      unclearOrMissingNotes: core.unclearOrMissingNotes,
      deadlinesAndObligations: core.deadlinesAndObligations,
      riskLevel: core.riskLevel,
      shortSummary: core.shortSummary,
      detailedSummary: core.detailedSummary,
    });

    return {
      ...updated,
      analysisId: updated._id,
      modelUsed: core.modelUsed,
    };
  },
});

/**
 * Safely returns numbered source paragraphs [Para X] on demand for side-by-side comparison,
 * without exposing full raw extracted text inside `listMyAnalyses`.
 */
export const getOriginalDocumentExcerpts = action({
  args: {
    analysisId: v.id("documentAnalyses"),
    limit: v.optional(v.number()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ paragraphs: Array<{ paraNo: number; text: string }>; totalParagraphs: number }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Please sign in to inspect original document excerpts.");
    await ctx.runQuery(internal.summarizer.getCallerRole, { userId });

    const existing = await ctx.runQuery(internal.summarizer.getOwnedAnalysisInternal, {
      userId,
      analysisId: args.analysisId,
    });
    if (!existing) throw new Error("Saved document not found.");

    let fullText = (existing.extractedText || "").trim();
    if (existing.extractedTextStorageId) {
      const blob = await ctx.storage.get(existing.extractedTextStorageId);
      if (blob) {
        const storedText = (await blob.text()).trim();
        if (storedText) fullText = storedText;
      }
    }

    const paras = splitIntoNumberedParagraphs(fullText);
    const cap = Math.max(1, Math.min(25, args.limit ?? 12));
    return {
      paragraphs: paras.slice(0, cap).map((p) => ({ paraNo: p.paraNo, text: p.text })),
      totalParagraphs: paras.length,
    };
  },
});

/**
 * Document-grounded follow-up Q&A over an already summarized document.
 */
export const askDocumentFollowUp = action({
  args: {
    analysisId: v.id("documentAnalyses"),
    question: v.string(),
    explanationLanguage: v.optional(v.string()),
    explanationLevel: v.optional(
      v.union(
        v.literal("very_simple"),
        v.literal("simple"),
        v.literal("detailed"),
        v.literal("professional"),
      ),
    ),
  },
  handler: async (ctx, args): Promise<{ answer: string; modelUsed: string }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Please sign in to ask questions about this document.");
    await ctx.runQuery(internal.summarizer.getCallerRole, { userId });

    const q = args.question.trim();
    if (!q) throw new Error("Please enter a question.");

    const existing = await ctx.runQuery(internal.summarizer.getOwnedAnalysisInternal, {
      userId,
      analysisId: args.analysisId,
    });
    if (!existing) throw new Error("Saved document not found.");

    let fullText = (existing.extractedText || "").trim();
    if (existing.extractedTextStorageId) {
      const blob = await ctx.storage.get(existing.extractedTextStorageId);
      if (blob) {
        const storedText = (await blob.text()).trim();
        if (storedText) fullText = storedText;
      }
    }
    if (existing.role === "citizen") {
      fullText = redactPii(fullText).text;
    }

    const paras = splitIntoNumberedParagraphs(fullText);
    const qWords = q
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 2);
    const scored = paras
      .map((p) => ({
        p,
        score: qWords.reduce((acc, w) => acc + (p.text.toLowerCase().includes(w) ? 1 : 0), 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
    const contextSnippets = (scored.length > 0 ? scored.map((s) => s.p) : paras.slice(0, 6))
      .map((p) => `[Para ${p.paraNo}] ${p.text}`)
      .join("\n\n");

    const expLang = normalizeLanguageCode(args.explanationLanguage ?? existing.explanationLanguage ?? "en");
    const expLevel = args.explanationLevel ?? existing.explanationLevel ?? "simple";
    const sensitivity = existing.role === "advocate" ? "privileged" : "general";

    const safeQuestion = existing.role === "citizen" ? redactPii(q).text : q;

    const res = await complete(
      sensitivity,
      `You answer user questions strictly from the provided legal document paragraphs. Never invent dates, names, amounts, or provisions absent from the text. Cite paragraph numbers like [Para X]. ${buildLevelInstruction(
        expLevel,
        existing.role,
      )} ${buildExplanationLangInstruction(expLang)} Always note clearly that this is informational, not legal advice.`,
      `DOCUMENT: "${existing.title}"\nSUMMARY: ${existing.summary}\n\nRELEVANT PARAGRAPHS:\n${contextSnippets.slice(0, 11000)}\n\nUSER QUESTION: ${safeQuestion}`,
      { maxTokens: 1200 },
    );

    const answer =
      res.provider === "echo"
        ? expLang === "hi"
          ? `दस्तावेज़ "${existing.title}" के प्रासंगिक अंशों के आधार पर: ${scored[0]?.p?.text.slice(0, 320) || existing.summary} [Para ${scored[0]?.p?.paraNo ?? 1}] (सूचनात्मक सहायता — कानूनी सलाह नहीं)`
          : `Based on "${existing.title}" [Para ${scored[0]?.p?.paraNo ?? 1}]: ${scored[0]?.p?.text.slice(0, 320) || existing.summary} (Informational explanation — not formal legal advice.)`
        : res.text;

    return { answer, modelUsed: `${res.provider}:${res.model}` };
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
    await ctx.runQuery(internal.summarizer.getCallerRole, { userId });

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
    const profile = await getUserProfile(ctx, userId);
    if (!profile || !profile.onboardingComplete) {
      throw new Error("Unauthorized: Account setup incomplete. Please complete registration first.");
    }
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
