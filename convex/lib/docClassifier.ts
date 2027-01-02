import { extractAllCitations } from "./citation";
import {
  analyzeContractDeterministic,
  extractLegalNer,
  splitIntoNumberedParagraphs,
} from "./legalNlp";
import { normalizeLanguageCode } from "../../lib/indianLanguages";
import {
  ClassificationConfidence,
  DocumentCategory,
  ExtractedFacts,
  TYPE_SPECIFIC_TEMPLATES,
  TypeSpecificBlock,
  TypeSpecificSummary,
  VerbatimClauseRef,
} from "../../lib/summarizerTypes";

export interface ClassificationResult {
  category: DocumentCategory;
  confidence: ClassificationConfidence;
  signals: string[];
  scores: Record<DocumentCategory, number>;
}

interface RuleSpec {
  pattern: RegExp;
  weight: number;
  label: string;
}

const CATEGORY_RULES: Record<DocumentCategory, RuleSpec[]> = {
  legal_notice: [
    { pattern: /\blegal\s+(?:demand\s+)?notice\b/i, weight: 6, label: "Heading mentions Legal / Demand Notice" },
    { pattern: /\bnotice\s+(?:under\s+section|u\/s)\b/i, weight: 5, label: "Statutory notice citation (u/s)" },
    { pattern: /\bsection\s+138\b|\bnegotiable\s+instruments\s+act\b|\bdishonour(?:ed)?\s+cheque\b/i, weight: 4, label: "Section 138 NI Act / cheque dishonour markers" },
    { pattern: /\bsection\s+106\b|\bquit,\s*vacate\b|\byou\s+are\s+hereby\s+called\s+upon\b/i, weight: 4, label: "Formal demand / quit-and-vacate demand language" },
    { pattern: /\bsection\s+80\s+cpc\b|\bfailing\s+which\s+(?:legal\s+)?proceedings\b/i, weight: 4, label: "Statutory pre-suit notice warning" },
    { pattern: /\bnoticee\b|\badvocate\s+for\s+(?:landlord|client|complainant)\b/i, weight: 3, label: "Advocate notice signatory wording" },
  ],
  court_judgment: [
    { pattern: /\b(?:final\s+)?judgment\b|\bjudgement\b/i, weight: 5, label: "Judgment heading / text" },
    { pattern: /\bcoram\s*:|\bhon'?ble\s+(?:mr\.?\s+|mrs\.?\s+|ms\.?\s+)?justice\b/i, weight: 3, label: "Judicial bench / Coram identified" },
    { pattern: /\bratio\s+decidendi\b|\bissues\s+for\s+consideration\b|\bquestions?\s+of\s+law\b/i, weight: 5, label: "Issues framed / ratio decidendi structure" },
    { pattern: /\bappeal\s+(?:is\s+)?(?:allowed|dismissed|partly\s+allowed)\b|\bwrit\s+petition\s+(?:is\s+)?(?:allowed|dismissed|disposed)\b|\bconviction\s+(?:is\s+)?(?:upheld|set\s+aside)\b|\bacquitted\b/i, weight: 5, label: "Final dispositive verdict phrasing" },
    { pattern: /\breported\s+in\b|\(\d{4}\)\s+\d+\s+scc\b|\bair\s+\d{4}\b|\bprecedents?\s+relied\b/i, weight: 3, label: "Reported judgment citations / precedents" },
    { pattern: /\bappellant\b.*\brespondent\b|\bpetitioner\b.*\brespondent\b/i, weight: 2, label: "Adjudicatory party pairing" },
  ],
  court_order: [
    { pattern: /\binterim\s+order\b|\bad-interim\b|\border\s+dated\b|\bper\s+curiam\b/i, weight: 6, label: "Explicit Court Order / Interim Order header" },
    { pattern: /\blist\s+(?:the\s+matter\s+)?(?:on|for)\b|\bnext\s+date\s+of\s+hearing\b|\badjourned\s+to\b/i, weight: 5, label: "Next hearing / listing direction" },
    { pattern: /\bbail\s+(?:is\s+)?(?:granted|rejected)\b|\banticipatory\s+bail\b|\bsurety\s+bond\b|\bpersonal\s+bond\b/i, weight: 5, label: "Bail / surety order terms" },
    { pattern: /\bstay\s+(?:is\s+)?granted\b|\bstatus\s+quo\b|\btemporary\s+injunction\b|\bissue\s+notice\b/i, weight: 4, label: "Interim stay / status quo / notice direction" },
    { pattern: /\border\s+reserved\b|\bdirected\s+to\s+file\b|\bcompliance\s+affidavit\b/i, weight: 3, label: "Procedural compliance order" },
  ],
  agreement_contract: [
    { pattern: /\bthis\s+(?:agreement|deed|contract|memorandum\s+of\s+understanding|mou|lease)\b/i, weight: 6, label: "Agreement / Deed / Contract execution header" },
    { pattern: /\bwhereas\b.*\bnow\s+therefore\b|\bwitnesseth\b|\bin\s+witness\s+whereof\b/i, weight: 5, label: "Recitals & execution clause phrasing" },
    { pattern: /\b(?:lessor|licensor|employer|vendor)\b.*\b(?:lessee|licensee|employee|client)\b/i, weight: 4, label: "Contractual party roles" },
    { pattern: /\bconsideration\b|\bsecurity\s+deposit\b|\btermination\s+clause\b|\bconfidentiality\b|\bindemnif/i, weight: 3, label: "Contractual commercial & protective clauses" },
    { pattern: /\bnon-disclosure\s+agreement\b|\brental\s+agreement\b|\bemployment\s+contract\b|\bsettlement\s+agreement\b/i, weight: 5, label: "Explicit contract category title" },
  ],
  petition: [
    { pattern: /\bwrit\s+petition\b|\bspecial\s+leave\s+petition\b|\bw\.p\.\s*\(c\)|\bcrl\.?\s*m\.c\.\b/i, weight: 6, label: "Writ / SLP / Criminal Misc petition header" },
    { pattern: /\bmost\s+respectfully\s+showeth\b|\bgrounds\s+urged\b|\binterim\s+relief\s+prayed\b/i, weight: 5, label: "Formal Indian pleading / prayer format" },
    { pattern: /\bin\s+the\s+(?:supreme\s+court|high\s+court|court\s+of)\b.*\bpetitioner\b/i, weight: 4, label: "Court cause-title for Petitioner filing" },
    { pattern: /\bprayer\b[\s\S]{0,200}\b(?:direct|quash|grant|issue\s+a\s+writ|pass\s+an\s+order)\b/i, weight: 4, label: "Formal Prayer relief clause" },
    { pattern: /\bplaint\b|\bwritten\s+statement\b|\bapplication\s+under\s+section\b|\bbail\s+application\b/i, weight: 4, label: "Suit plaint / written statement / statutory application" },
  ],
  act_regulation: [
    { pattern: /\ban\s+act\s+to\b|\bbe\s+it\s+enacted\s+by\s+parliament\b|\bgazette\s+of\s+india\b/i, weight: 6, label: "Parliamentary / Gazette enactment formula" },
    { pattern: /\bshort\s+title(?:,\s*extent)?\s+and\s+commencement\b|\bin\s+this\s+act,\s+unless\s+the\s+context\b/i, weight: 5, label: "Statutory short title, definitions & commencement" },
    { pattern: /\bnotwithstanding\s+anything\s+contained\s+in\b|\bprovided\s+that\b|\bexplanation\s*[—:-]/i, weight: 3, label: "Statutory proviso / non-obstante language" },
    { pattern: /\b(?:rules|regulations),\s*\d{4}\b|\bministry\s+of\b.*\bnotification\b|\bbharatiya\s+(?:nyaya|nagarik|sakshya)\b/i, weight: 5, label: "Central/State Act, Rules, or Gazette notification" },
  ],
  other_legal: [
    { pattern: /\baffidavit\b.*\bsolemnly\s+affirm\b|\bpower\s+of\s+attorney\b|\blast\s+will\s+and\s+testament\b/i, weight: 4, label: "Affidavit / POA / Will execution marker" },
    { pattern: /\bfirst\s+information\s+report\b|\bfir\s+no\.?\b|\blegal\s+opinion\b/i, weight: 4, label: "FIR / Legal Opinion / Miscellaneous filing" },
  ],
};

export function classifyLegalDocument(
  rawText: string,
  titleOrFileName?: string,
): ClassificationResult {
  const headerSample = `${titleOrFileName ?? ""}\n${rawText.slice(0, 2600)}`;
  const bodySample = rawText.slice(0, 28000);

  const scores: Record<DocumentCategory, number> = {
    legal_notice: 0,
    court_judgment: 0,
    court_order: 0,
    agreement_contract: 0,
    petition: 0,
    act_regulation: 0,
    other_legal: 0,
  };
  const signalsByCat: Record<DocumentCategory, string[]> = {
    legal_notice: [],
    court_judgment: [],
    court_order: [],
    agreement_contract: [],
    petition: [],
    act_regulation: [],
    other_legal: [],
  };

  for (const cat of Object.keys(CATEGORY_RULES) as DocumentCategory[]) {
    for (const rule of CATEGORY_RULES[cat]) {
      const inHeader = rule.pattern.test(headerSample);
      const inBody = rule.pattern.test(bodySample);
      if (inHeader || inBody) {
        scores[cat] += inHeader ? rule.weight * 2 : rule.weight;
        signalsByCat[cat].push(rule.label);
      }
    }
  }

  // Disambiguate petition vs judgment/order when prayer + showeth exist without final disposal
  if (scores.petition > 0 && scores.court_judgment > 0) {
    if (/\bmost\s+respectfully\s+showeth\b|\bprayed\s+that\s+this\s+hon'?ble\s+court\b/i.test(bodySample) &&
        !/\bappeal\s+(?:is\s+)?(?:allowed|dismissed)\b|\border\s+pronounced\b/i.test(bodySample)) {
      scores.petition += 4;
    }
  }

  // Disambiguate court_order vs court_judgment when listing/bail/interim order is dominant
  if (scores.court_order > 0 && scores.court_judgment > 0) {
    if (/\binterim\s+order\b|\blist\s+(?:the\s+matter\s+)?(?:on|for)\b|\bad-interim\b/i.test(headerSample) &&
        !/\bratio\s+decidendi\b|\bissues\s+for\s+consideration\b/i.test(bodySample)) {
      scores.court_order += 4;
    }
  }

  const ranked = (Object.keys(scores) as DocumentCategory[]).sort(
    (a, b) => scores[b] - scores[a],
  );
  const topCat = scores[ranked[0]] > 0 ? ranked[0] : "other_legal";
  const topScore = scores[topCat];
  const secondScore = scores[ranked[1]] ?? 0;

  let confidence: ClassificationConfidence = "low";
  if (topScore >= 10 && topScore - secondScore >= 3) {
    confidence = "high";
  } else if (topScore >= 5) {
    confidence = "medium";
  }

  const signals =
    signalsByCat[topCat].length > 0
      ? signalsByCat[topCat].slice(0, 5)
      : ["No strong specialized legal instrument header matched; classified as general/other document."];

  return {
    category: topCat,
    confidence,
    signals,
    scores,
  };
}

function dedupeList(items: string[], max = 14): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.replace(/\s+/g, " ").trim();
    const key = clean.toLowerCase();
    if (clean.length >= 2 && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
      if (out.length >= max) break;
    }
  }
  return out;
}

/**
 * Rejoins words split across OCR lines by hyphens or soft hyphens while
 * preserving legitimate inline hyphenated legal terms and compound names.
 */
export function normalizeOcrHyphenation(text: string): string {
  return text
    .replace(/\u00AD\r?\n?\s*/g, "")
    .replace(/([A-Za-z])-\r?\n\s*([a-z])/g, "$1$2")
    .replace(/([A-Za-z])-\r?\n\s*([A-Z])/g, "$1-$2");
}

function extractNameInitialClusters(text: string): Array<{ cluster: string; surname: string }> {
  const clusters: Array<{ cluster: string; surname: string }> = [];
  const re =
    /\b(?:([A-Z]\.(?:\s*[A-Z]\.)*)\s*|([A-Z](?:\s+[A-Z])+)\s+)([A-Z][A-Za-z]{1,})\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const rawInitials = m[1] ?? m[2] ?? "";
    const surname = m[3];
    if (/^(No|Vs|Or|Of|In|At|To|On|By|Act)$/i.test(surname)) continue;
    const cluster = rawInitials.replace(/[^A-Z]/g, "").toLowerCase();
    if (cluster.length >= 1) {
      clusters.push({ cluster, surname: surname.toLowerCase() });
    }
  }
  return clusters;
}

function normalizeInitialsInLowerText(text: string): string {
  return text
    .replace(
      /\b(?:([A-Z]\.(?:\s*[A-Z]\.)*)\s*|([A-Z](?:\s+[A-Z])+)\s+)(?=[A-Z][A-Za-z]{1,}\b)/g,
      (_match, dotted?: string, spaced?: string) =>
        `${(dotted ?? spaced ?? "").replace(/[^A-Z]/g, "").toLowerCase()} `,
    )
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/**
 * Verifies whether a candidate AI-extracted fact string is anchored in the source text
 * so fabricated dates, amounts, sections, or case numbers never enter `extractedFacts`.
 */
export function isFactGroundedInText(candidate: string, rawText: string): boolean {
  const cleanJoined = normalizeOcrHyphenation(candidate).replace(/\s+/g, " ").trim();
  if (!cleanJoined || /^(none|n\/a|not\s+specified|unknown|nil)$/i.test(cleanJoined)) return false;

  const sourceJoined = normalizeOcrHyphenation(rawText);
  const normalizedSource = sourceJoined.replace(/\s+/g, " ").toLowerCase();
  const initialNormalizedSource = normalizeInitialsInLowerText(sourceJoined);

  // If candidate contains person initial clusters (e.g. "A.K. Rao" vs "B.K. Rao"),
  // every initial cluster + surname pair must match the source with normalized punctuation/spacing.
  const initialClusters = extractNameInitialClusters(cleanJoined);
  if (initialClusters.length > 0) {
    const allInitialsMatch = initialClusters.every(({ cluster, surname }) => {
      const escapedCluster = cluster.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const escapedSurname = surname.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(
        `(?<![a-z])${escapedCluster}\\s+${escapedSurname}(?![a-z])`,
      ).test(initialNormalizedSource);
    });
    if (!allInitialsMatch) return false;
  }

  if (normalizedSource.includes(cleanJoined.toLowerCase())) return true;
  if (
    initialClusters.length > 0 &&
    initialNormalizedSource.includes(normalizeInitialsInLowerText(cleanJoined))
  ) {
    return true;
  }

  // Every numeric token must appear as a bounded number in normalized source
  // (e.g. "15" must NOT match "2015")
  const numericTokens = cleanJoined.match(/\d[\d,./-]*/g) ?? [];
  if (numericTokens.length > 0) {
    const normalizedNoCommas = normalizedSource.replace(/,/g, "");
    const everyNumericPresent = numericTokens.every((tok) => {
      const bare = tok.replace(/,/g, "").toLowerCase();
      const escaped = bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(?<!\\d)${escaped}(?!\\d)`).test(normalizedNoCommas);
    });
    if (!everyNumericPresent) return false;
  }

  // Verify any inline hyphenated compound names/terms exist verbatim (not recombined across unrelated words)
  const hyphenatedTokens = cleanJoined.match(/[a-zA-Z]{2,}(?:-[a-zA-Z]{2,})+/g) ?? [];
  if (
    hyphenatedTokens.length > 0 &&
    !hyphenatedTokens.every((h) => normalizedSource.includes(h.toLowerCase()))
  ) {
    return false;
  }

  // Preserve legitimate inline hyphenated terms & require each meaningful lexical token
  const wordTokens = (cleanJoined.match(/[a-zA-Z\u0900-\u097F]{3,}/g) ?? []).filter(
    (w) =>
      !/^(the|and|for|with|from|under|into|that|this|section|secs?|article|order|rule|dated|date|rupees|inr|court|act|hon'?ble|mr|mrs|ms|shri|smt)$/i.test(
        w,
      ),
  );
  if (wordTokens.length === 0) {
    return numericTokens.length > 0 || initialClusters.length > 0;
  }
  return wordTokens.every((w) => normalizedSource.includes(w.toLowerCase()));
}

export function buildExtractedFacts(
  rawText: string,
  aiCandidate?: {
    parties?: unknown;
    dates?: unknown;
    amounts?: unknown;
    statutes?: unknown;
    caseNumbers?: unknown;
    courts?: unknown;
    judges?: unknown;
    citations?: unknown;
  },
): ExtractedFacts {
  const ner = extractLegalNer(rawText);
  const parsedCitations = extractAllCitations(rawText).map((c) => `${c.raw} [${c.canonical}]`);
  const paras = splitIntoNumberedParagraphs(rawText);

  const filterGrounded = (rawArr: unknown): string[] => {
    if (!Array.isArray(rawArr)) return [];
    return rawArr
      .map((x) => (typeof x === "string" ? x.trim() : ""))
      .filter((item) => item.length > 0 && isFactGroundedInText(item, rawText));
  };

  const parties = dedupeList(
    [...ner.persons, ...ner.advocates, ...ner.partyRelationships, ...filterGrounded(aiCandidate?.parties)],
    12,
  );
  const datesAndDeadlines = dedupeList(
    [...ner.datesAndDeadlines, ...filterGrounded(aiCandidate?.dates)],
    12,
  );
  const monetaryAmounts = dedupeList(
    [...ner.monetaryAmounts, ...filterGrounded(aiCandidate?.amounts)],
    10,
  );
  const caseAndReferenceNumbers = dedupeList(
    [...ner.caseNumbers, ...filterGrounded(aiCandidate?.caseNumbers)],
    10,
  );
  const courtsAndForums = dedupeList(
    [...ner.courts, ...filterGrounded(aiCandidate?.courts)],
    8,
  );
  const judgesOrAuthorities = dedupeList(
    [...ner.judges, ...ner.legalInstitutions, ...filterGrounded(aiCandidate?.judges)],
    8,
  );
  const statutesAndSections = dedupeList(
    [...ner.actsAndSections, ...filterGrounded(aiCandidate?.statutes)],
    16,
  );
  const citations = dedupeList(
    [...parsedCitations, ...ner.legalCitations, ...filterGrounded(aiCandidate?.citations)],
    12,
  );
  const locations = dedupeList(ner.locations, 8);

  // Build paragraph-anchored verbatim clause excerpts
  const verbatimClauseRefs: VerbatimClauseRef[] = [];
  for (const p of paras) {
    if (verbatimClauseRefs.length >= 6) break;
    if (
      /section|article|order|prayer|whereas|hereby|notice|directed|held|disposed|allowed|dismissed|shall|₹|\binr\b|\brs\./i.test(
        p.text,
      )
    ) {
      const label =
        /prayer|relief/i.test(p.text)
          ? "Prayer / Relief Clause"
          : /ordered|directed|held|disposed|bail|stay/i.test(p.text)
            ? "Operative Direction / Holding"
            : /notice|called upon|within\s+\d+\s+days/i.test(p.text)
              ? "Notice Demand / Window"
              : /payment|rent|deposit|penalty|indemn|terminat|arbitration/i.test(p.text)
                ? "Operative Commercial Clause"
                : "Material Provision";
      verbatimClauseRefs.push({
        label,
        paraRef: `Para ${p.paraNo}`,
        excerpt: p.text.slice(0, 220) + (p.text.length > 220 ? "..." : ""),
      });
    }
  }
  if (verbatimClauseRefs.length === 0 && paras.length > 0) {
    verbatimClauseRefs.push({
      label: "Opening Passage",
      paraRef: `Para ${paras[0].paraNo}`,
      excerpt: paras[0].text.slice(0, 220) + (paras[0].text.length > 220 ? "..." : ""),
    });
  }

  return {
    parties,
    datesAndDeadlines,
    monetaryAmounts,
    caseAndReferenceNumbers,
    courtsAndForums,
    judgesOrAuthorities,
    statutesAndSections,
    citations,
    locations,
    verbatimClauseRefs,
  };
}

export function detectCategoryFactGaps(
  category: DocumentCategory,
  rawText: string,
  facts: ExtractedFacts,
  timelineWarnings: string[],
  langCode = "en",
): string[] {
  const hi = normalizeLanguageCode(langCode) === "hi";
  const gaps: string[] = [];
  const lower = rawText.toLowerCase();

  const nonSpaceChars = rawText.replace(/\s+/g, "");
  const readableAlnum = nonSpaceChars.match(/[A-Za-z0-9\u0900-\u097F]/g) ?? [];
  const symbolNoiseRatio =
    nonSpaceChars.length > 0 ? 1 - readableAlnum.length / nonSpaceChars.length : 1;

  if (
    nonSpaceChars.length > 40 &&
    (symbolNoiseRatio > 0.45 || /\billegible\b|\bunreadable\b|\[\.\.\.\]|\?{3,}/i.test(rawText))
  ) {
    gaps.push(
      hi
        ? "OCR पाठ में अस्पष्ट अक्षर या त्रुटियाँ दिखाई दे रही हैं — कृपया मूल दस्तावेज़ के साथ नाम और अंक अवश्य मिलाएं।"
        : "Detected OCR noise, illegible markers, or corrupted characters — verify numbers, names, and dates directly against the original scan.",
    );
  }

  if (rawText.trim().length < 220) {
    gaps.push(
      hi
        ? "दस्तावेज़ का पाठ बहुत संक्षिप्त है; यदि पृष्ठ स्कैन किए गए हैं तो स्पष्ट स्कैन या OCR कतार का उपयोग करें।"
        : "Extracted text is very brief; if pages are scanned images, verify completeness or use the OCR Queue.",
    );
  }

  switch (category) {
    case "legal_notice":
      if (facts.datesAndDeadlines.length === 0) {
        gaps.push(
          hi
            ? "नोटिस जारी करने की तिथि या जवाब देने की समय-सीमा पाठ में स्पष्ट नहीं मिली।"
            : "Notice issue date or explicit reply deadline window was not detected in the text.",
        );
      }
      if (facts.monetaryAmounts.length === 0 && !/\bvacate\b|\bpossession\b|\bcease\b/i.test(lower)) {
        gaps.push(
          hi
            ? "नोटिस में कोई निश्चित धनराशि स्पष्ट रूप से दर्ज नहीं है।"
            : "No specific financial claim amount is stated in the extracted text.",
        );
      }
      break;
    case "court_judgment":
      if (facts.courtsAndForums.length === 0) {
        gaps.push(hi ? "निर्णय पारित करने वाले न्यायालय का नाम स्पष्ट नहीं मिला।" : "Court / Tribunal name not explicitly identified in header text.");
      }
      if (facts.judgesOrAuthorities.length === 0) {
        gaps.push(hi ? "न्यायाधीश / पीठ (Coram) का विवरण उपलब्ध नहीं है।" : "Judge / Coram details not found in the extracted text.");
      }
      if (facts.caseAndReferenceNumbers.length === 0) {
        gaps.push(hi ? "केस नंबर / अपील नंबर स्पष्ट नहीं मिला।" : "Case or appeal number not explicitly identified.");
      }
      break;
    case "court_order":
      if (!/\bnext\s+date\b|\blist\s+(?:on|for)\b|\badjourned\b/i.test(lower)) {
        gaps.push(
          hi
            ? "आदेश के अंश में अगली सुनवाई तिथि (Next Date of Hearing) का उल्लेख नहीं मिला।"
            : "Next date of hearing / listing direction is not mentioned in this order excerpt.",
        );
      }
      if (facts.datesAndDeadlines.length === 0) {
        gaps.push(hi ? "आदेश की तिथि या अनुपालन समय-सीमा स्पष्ट नहीं है।" : "Order date or compliance deadline is missing or unclear.");
      }
      break;
    case "agreement_contract": {
      const contract = analyzeContractDeterministic(rawText);
      if (facts.datesAndDeadlines.length === 0) {
        gaps.push(hi ? "अनुबंध लागू होने या हस्ताक्षर की तिथि पाठ में नहीं मिली।" : "Execution or effective commencement date not stated in text.");
      }
      for (const missing of contract.missingClauses.slice(0, 3)) {
        gaps.push(
          hi
            ? `मानक अनुबंध खंड अनुपस्थित प्रतीत होता है: ${missing}`
            : `Standard protective clause appears absent: ${missing}`,
        );
      }
      break;
    }
    case "petition":
      if (facts.courtsAndForums.length === 0) {
        gaps.push(hi ? "याचिका किस न्यायालय/प्राधिकरण में दायर की जा रही है, यह स्पष्ट नहीं है।" : "Target court or tribunal forum is not clearly visible in text.");
      }
      if (!/\bprayer\b|\binterim\s+relief\b|\brelief\s+sought\b/i.test(lower)) {
        gaps.push(hi ? "याचिका का अंतिम प्रार्थना (Prayer) अनुच्छेद अपलोड किए गए अंश में नहीं मिला।" : "Formal Prayer / Relief sought section was not found in the uploaded excerpt.");
      }
      break;
    case "act_regulation":
      if (facts.statutesAndSections.length === 0) {
        gaps.push(hi ? "अधिनियम की विशिष्ट धाराओं या नियमों का संदर्भ स्पष्ट नहीं मिला।" : "Explicit section numbers or statutory identifiers were sparse in the extracted sample.");
      }
      break;
    case "other_legal":
    default:
      if (facts.datesAndDeadlines.length === 0) {
        gaps.push(hi ? "दस्तावेज़ में कोई स्पष्ट तिथि नहीं मिली — मूल दस्तावेज़ पर जांचें।" : "No explicit calendar date detected — verify dates on the original document.");
      }
      break;
  }

  for (const w of timelineWarnings) {
    if (!gaps.includes(w) && gaps.length < 6) {
      gaps.push(w);
    }
  }

  return dedupeList(gaps, 6);
}

export function buildTypeSpecificSummary(params: {
  category: DocumentCategory;
  rawText: string;
  facts: ExtractedFacts;
  parsedBlocks?: Record<string, unknown> | null;
  langCode: string;
  mode: "citizen" | "advocate";
}): TypeSpecificSummary {
  const { category, rawText, facts, parsedBlocks, langCode } = params;
  const hi = normalizeLanguageCode(langCode) === "hi";
  const template = TYPE_SPECIFIC_TEMPLATES[category];
  const paras = splitIntoNumberedParagraphs(rawText);
  const contractDet = category === "agreement_contract" ? analyzeContractDeterministic(rawText) : null;

  const fallbackTextForBlock = (key: string): { text?: string; bullets?: string[] } => {
    const unavailable = hi ? "दस्तावेज़ के पाठ में स्पष्ट रूप से उपलब्ध नहीं है।" : "Not explicitly specified in the uploaded document text.";
    switch (key) {
      case "senderRecipient":
        return {
          bullets: facts.parties.length
            ? facts.parties.slice(0, 4)
            : [unavailable],
        };
      case "allegedGrievance":
        return {
          text: paras[1]?.text.slice(0, 260) ?? paras[0]?.text.slice(0, 260) ?? unavailable,
        };
      case "demandAndRelief":
        return {
          text: facts.monetaryAmounts.length
            ? `${hi ? "उल्लिखित राशि: " : "Stated amount(s): "}${facts.monetaryAmounts.join(", ")}`
            : paras.find((p) => /demand|vacate|refund|pay|comply/i.test(p.text))?.text.slice(0, 240) ?? unavailable,
        };
      case "replyWindow":
        return {
          text: facts.datesAndDeadlines.length
            ? facts.datesAndDeadlines.join(" · ")
            : unavailable,
        };
      case "consequencesWarned":
        return {
          bullets: paras
            .filter((p) => /failing which|proceeding|evict|prosecut|suit|damages|liable/i.test(p.text))
            .slice(0, 3)
            .map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 200)}`) || [unavailable],
        };
      case "courtAndBench":
        return {
          text: [
            facts.courtsAndForums[0],
            facts.judgesOrAuthorities[0],
            facts.caseAndReferenceNumbers[0],
          ]
            .filter(Boolean)
            .join(" · ") || unavailable,
        };
      case "issuesFramed":
      case "partySubmissions":
        return {
          bullets: facts.verbatimClauseRefs.slice(0, 3).map((r) => `[${r.paraRef}] ${r.excerpt}`) || [unavailable],
        };
      case "judicialReasoning":
      case "finalDisposition":
      case "orderNature":
        return {
          text: paras.slice(-2).map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 200)}`).join(" ") || unavailable,
        };
      case "operativeDirections":
      case "conditionsSureties":
        return {
          bullets: paras
            .filter((p) => /direct|order|bail|surety|stay|notice|comply|dispose/i.test(p.text))
            .slice(0, 3)
            .map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 200)}`) || [unavailable],
        };
      case "nextDateAndCompliance":
        return {
          text: facts.datesAndDeadlines.join(" · ") || unavailable,
        };
      case "agreementScope":
        return {
          text: contractDet
            ? `${contractDet.agreementType} · ${hi ? "जोखिम:" : "Risk:"} ${contractDet.riskLevel}`
            : unavailable,
        };
      case "paymentConsideration":
        return {
          bullets:
            contractDet && contractDet.paymentTerms.length > 0
              ? contractDet.paymentTerms
              : facts.monetaryAmounts.length > 0
                ? facts.monetaryAmounts
                : [unavailable],
        };
      case "keyObligations":
        return {
          bullets:
            contractDet && contractDet.obligations.length > 0
              ? contractDet.obligations
              : [unavailable],
        };
      case "terminationDispute":
        return {
          bullets:
            contractDet &&
            (contractDet.terminationClauses.length > 0 || contractDet.disputeResolutionClauses.length > 0)
              ? [...contractDet.terminationClauses, ...contractDet.disputeResolutionClauses, ...contractDet.penalties].slice(0, 4)
              : [unavailable],
        };
      case "missingOrUnusual":
        return {
          bullets:
            contractDet && (contractDet.unusualClauses.length > 0 || contractDet.missingClauses.length > 0)
              ? [
                  ...contractDet.unusualClauses,
                  ...contractDet.missingClauses.map((m) => `Missing standard clause: ${m}`),
                ].slice(0, 5)
              : [hi ? "कोई असामान्य एकतरफा खंड चिन्हित नहीं हुआ।" : "No obvious one-sided or missing clause flagged deterministically."],
        };
      case "forumAndFiling":
        return {
          text:
            [facts.courtsAndForums[0], facts.caseAndReferenceNumbers[0]].filter(Boolean).join(" · ") ||
            unavailable,
        };
      case "materialFacts":
      case "keyDeclarations":
        return {
          bullets: paras.slice(0, 3).map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 190)}`) || [unavailable],
        };
      case "legalGrounds":
      case "keyProvisions":
        return {
          bullets:
            facts.statutesAndSections.length > 0
              ? facts.statutesAndSections.slice(0, 6)
              : [unavailable],
        };
      case "prayersSought":
        return {
          bullets: paras
            .filter((p) => /prayer|pray|relief|quash|direct|writ/i.test(p.text))
            .slice(0, 3)
            .map((p) => `[Para ${p.paraNo}] ${p.text.slice(0, 200)}`) || [unavailable],
        };
      case "enactmentOverview":
      case "instrumentNature":
        return {
          text: paras[0]?.text.slice(0, 260) ?? unavailable,
        };
      case "dutiesCompliances":
      case "penaltiesExceptions":
      case "validityAndExecution":
        return {
          bullets: facts.verbatimClauseRefs.slice(0, 3).map((r) => `[${r.paraRef}] ${r.excerpt}`) || [unavailable],
        };
      default:
        return { text: unavailable };
    }
  };

  const blocks: TypeSpecificBlock[] = template.blocks.map((tpl) => {
    const rawVal = parsedBlocks && typeof parsedBlocks === "object" ? parsedBlocks[tpl.key] : undefined;
    if (tpl.mode === "bullets") {
      const fromAi = Array.isArray(rawVal)
        ? rawVal.map((x) => String(x).trim()).filter(Boolean)
        : typeof rawVal === "string" && rawVal.trim()
          ? [rawVal.trim()]
          : [];
      const bullets =
        fromAi.length > 0 ? fromAi.slice(0, 6) : fallbackTextForBlock(tpl.key).bullets ?? [];
      return {
        key: tpl.key,
        labelEn: tpl.labelEn,
        labelHi: tpl.labelHi,
        bullets: bullets.length > 0 ? bullets : [hi ? "पाठ में स्पष्ट उल्लेख नहीं है।" : "Not specified in uploaded text."],
      };
    }

    const fromAi =
      typeof rawVal === "string" && rawVal.trim()
        ? rawVal.trim()
        : Array.isArray(rawVal) && rawVal.length > 0
          ? rawVal.map(String).join("; ")
          : "";
    const fb = fallbackTextForBlock(tpl.key);
    return {
      key: tpl.key,
      labelEn: tpl.labelEn,
      labelHi: tpl.labelHi,
      text: fromAi || fb.text || fb.bullets?.join(" ") || (hi ? "पाठ में स्पष्ट उल्लेख नहीं है।" : "Not specified in uploaded text."),
    };
  });

  return {
    category,
    headingEn: template.headingEn,
    headingHi: template.headingHi,
    blocks,
  };
}
