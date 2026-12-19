import { extractAllCitations } from "./citation";

export interface LegalParagraph {
  paraNo: number;
  text: string;
}

export interface LegalNerResult {
  persons: string[];
  advocates: string[];
  judges: string[];
  courts: string[];
  caseNumbers: string[];
  legalCitations: string[];
  actsAndSections: string[];
  legalInstitutions: string[];
  datesAndDeadlines: string[];
  monetaryAmounts: string[];
  locations: string[];
  partyRelationships: string[];
}

export interface TimelineEventItem {
  date: string;
  sortKey: number;
  stage: string;
  event: string;
  paraRef: string;
}

export interface TimelineIntelligenceResult {
  events: TimelineEventItem[];
  missingDateWarnings: string[];
}

export interface ContractIntelligenceResult {
  agreementType: string;
  extractedClauses: { title: string; detail: string; paraRef: string }[];
  obligations: string[];
  paymentTerms: string[];
  penalties: string[];
  terminationClauses: string[];
  confidentialityClauses: string[];
  disputeResolutionClauses: string[];
  importantDates: string[];
  missingClauses: string[];
  unusualClauses: string[];
  riskLevel: "Low" | "Moderate" | "High";
  riskIndicators: string[];
}

function dedupe(items: string[], max = 15): string[] {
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

export function splitIntoNumberedParagraphs(text: string): LegalParagraph[] {
  const blocks = text
    .replace(/\r/g, "")
    .split(/\n{2,}|\n(?=\s*(?:\d{1,3}\.|\[?\d{1,3}\]|\([a-z0-9]{1,3}\)))/i)
    .map((b) => b.replace(/\s+/g, " ").trim())
    .filter((b) => b.length >= 25);

  if (blocks.length === 0 && text.trim()) {
    return [{ paraNo: 1, text: text.replace(/\s+/g, " ").trim() }];
  }
  return blocks.map((b, idx) => ({ paraNo: idx + 1, text: b }));
}

export function extractLegalNer(rawText: string): LegalNerResult {
  const text = rawText.replace(/\s+/g, " ");
  const sample = text.slice(0, 65000);

  const judges = dedupe(
    sample.match(
      /(?:(?:The\s+)?Hon'?ble\s+(?:Mr\.?\s+|Mrs\.?\s+|Ms\.?\s+)?)?Justice\s+[A-Z][A-Za-z.\s]{2,40}(?:,?\s*JJ?\.?)?|(?:Coram|Bench)\s*:\s*[A-Z][A-Za-z.,&\s]{4,75}|\[[A-Z][A-Za-z.,&\s]{3,80},?\s*JJ?\.?\]/gi,
    ) ?? [],
    12,
  );

  const advocates = dedupe(
    sample.match(
      /(?:Senior\s+)?(?:Advocate|Adv\.?|Counsel)\s+[A-Z][A-Za-z.\s]{2,35}/g,
    ) ?? [],
    12,
  );

  const persons = dedupe(
    sample.match(
      /\b(?:Mr\.|Mrs\.|Ms\.|Shri|Smt\.|Dr\.)\s+[A-Z][A-Za-z.\s]{2,32}/g,
    ) ?? [],
    15,
  );

  const courts = dedupe(
    sample.match(
      /(?:Supreme Court of India|Hon'?ble Supreme Court|High Court of\s+[A-Z][A-Za-z\s&]{2,30}|(?:Delhi|Bombay|Madras|Calcutta|Karnataka|Rajasthan|Allahabad|Gujarat|Kerala|Punjab\s*&\s*Haryana)\s+High Court|(?:District|Sessions|Civil|Family|Magistrate|Commercial)\s+Court(?:\s+(?:at|of)\s+[A-Z][A-Za-z\s]{2,24})?|National\s+Consumer\s+Disputes\s+Redressal\s+Commission|District\s+Consumer\s+(?:Disputes\s+Redressal\s+)?(?:Commission|Forum)|NCLT|NCLAT|MACT|RERA\s+(?:Authority|Tribunal))/gi,
    ) ?? [],
    12,
  );

  const caseNumbers = dedupe(
    sample.match(
      /\b(?:W\.?P\.?\s*\(?[A-Za-z]*\)?|S\.?L\.?P\.?\s*\(?[A-Za-z]*\)?|C\.?S\.?\s*\(?[A-Za-z]*\)?|Crl\.?\s*(?:Appeal|Misc\.?|M\.C\.?)|Civil\s+Appeal|Criminal\s+Appeal|FIR|CNR|O\.?S\.?|M\.?A\.?|RFA|Execution\s+Petition)\s*(?:No\.?|#)?\s*[A-Z0-9/-]{2,28}(?:\s+of\s+\d{4})?/gi,
    ) ?? [],
    12,
  );

  const parsedCitations = extractAllCitations(sample);
  const legalCitations = dedupe(parsedCitations.map((c) => `${c.raw} [${c.canonical}]`), 15);

  const actsAndSections = dedupe(
    sample.match(
      /(?:Sections?|Secs?\.?|S\.|Ss\.|Articles?|Arts?\.?|Orders?|Rules?)\s+\d+[A-Za-z0-9()/-]*(?:\s*(?:,|and|&|to)\s*\d+[A-Za-z0-9()/-]*)*(?:\s+(?:of|u\/s|read with)\s+(?:the\s+)?[A-Z][A-Za-z0-9\s,&]{2,45}(?:Act|Code|Sanhita|Rules|Constitution)(?:,?\s*\d{4})?)?|\b(?:BNS|BNSS|BSA|IPC|CrPC|CPC|NI Act|IT Act|CPA\s*2019|DPDP\s*Act|RERA|Arbitration\s+and\s+Conciliation\s+Act|Transfer\s+of\s+Property\s+Act|Indian\s+Contract\s+Act|Limitation\s+Act)(?:,?\s*\d{4})?\b/gi,
    ) ?? [],
    24,
  );

  const legalInstitutions = dedupe(
    sample.match(
      /\b(?:Bar Council of\s+[A-Z][A-Za-z\s&]{2,30}|NALSA|DLSA|SLSA|SEBI|RBI|CBI|ED|Enforcement Directorate|Registrar of\s+[A-Z][A-Za-z\s]{2,24}|Sub-Registrar|Police Station\s+[A-Z][A-Za-z\s]{2,24}|Ministry of Law(?:\s+and\s+Justice)?)\b/gi,
    ) ?? [],
    10,
  );

  const datesAndDeadlines = dedupe(
    sample.match(
      /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?,?\s*\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s*\d{4}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}-\d{2}-\d{2}|(?:within|period of)\s+\d{1,3}\s+(?:days?|months?|years?))\b/gi,
    ) ?? [],
    15,
  );

  const monetaryAmounts = dedupe(
    sample.match(
      /(?:INR|Rs\.?|₹)\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:Lakhs?|Lacs?|Crores?|CR|\/-))?|\b\d+(?:\.\d+)?\s*(?:Lakhs?|Lacs?|Crores?)\b/gi,
    ) ?? [],
    12,
  );

  const locations = dedupe(
    sample.match(
      /\b(?:New Delhi|Delhi|Mumbai|Maharashtra|Bengaluru|Bangalore|Karnataka|Chennai|Tamil Nadu|Kolkata|West Bengal|Hyderabad|Telangana|Pune|Jaipur|Rajasthan|Ahmedabad|Gujarat|Lucknow|Uttar Pradesh|Chandigarh|Kochi|Kerala|Noida|Gurugram)\b/gi,
    ) ?? [],
    12,
  );

  const partyRelationships = dedupe(
    [
      ...(sample.match(
        /[A-Z][A-Za-z0-9.,&\s]{2,45}\s+(?:v\.?|vs\.?|versus)\s+[A-Z][A-Za-z0-9.,&\s]{2,45}/g,
      ) ?? []),
      ...( /\bpetitioner\b/i.test(sample) && /\brespondent\b/i.test(sample)
        ? ["Petitioner vs Respondent"]
        : []),
      ...( /\blandlord\b|\blessor\b/i.test(sample) && /\btenant\b|\blessee\b/i.test(sample)
        ? ["Landlord / Lessor ↔ Tenant / Lessee"]
        : []),
      ...( /\bcomplainant\b/i.test(sample) && /\bopposite party\b|\brespondent\b/i.test(sample)
        ? ["Complainant vs Opposite Party"]
        : []),
    ],
    8,
  );

  return {
    persons,
    advocates,
    judges,
    courts,
    caseNumbers,
    legalCitations,
    actsAndSections,
    legalInstitutions,
    datesAndDeadlines,
    monetaryAmounts,
    locations,
    partyRelationships,
  };
}

function parseSortableDate(raw: string): number {
  const cleaned = raw.replace(/(\d+)(st|nd|rd|th)/gi, "$1").trim();
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(cleaned);
  if (dmy) {
    const year = dmy[3].length === 2 ? Number(`20${dmy[3]}`) : Number(dmy[3]);
    return new Date(year, Number(dmy[2]) - 1, Number(dmy[1])).getTime() || Number.MAX_SAFE_INTEGER;
  }
  const parsed = Date.parse(cleaned);
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
}

export function extractTimelineIntelligence(rawText: string): TimelineIntelligenceResult {
  const paras = splitIntoNumberedParagraphs(rawText);
  const datePattern =
    /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?,?\s*\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s*\d{4}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}-\d{2}-\d{2})\b/gi;

  const events: TimelineEventItem[] = [];
  for (const p of paras) {
    const matches = p.text.match(datePattern);
    if (!matches || matches.length === 0) continue;
    const date = matches[0].trim();
    const lower = p.text.toLowerCase();
    const stage =
      /judgment|decree|disposed|ordered|acquitted|convicted/.test(lower)
        ? "Judgment / Order"
        : /hearing|listed|argued|adjourned/.test(lower)
          ? "Court Hearing"
          : /fir|complaint|petition|suit|appeal|filed|instituted/.test(lower)
            ? "Filing / Institution"
            : /notice|demand|default|dishonour|breach/.test(lower)
              ? "Notice / Cause of Action"
              : /agreement|lease|executed|contract|signed/.test(lower)
                ? "Agreement / Execution"
                : "Event / Milestone";

    events.push({
      date,
      sortKey: parseSortableDate(date),
      stage,
      event: p.text.slice(0, 180) + (p.text.length > 180 ? "..." : ""),
      paraRef: `Para ${p.paraNo}`,
    });
  }

  events.sort((a, b) => a.sortKey - b.sortKey);

  const missingDateWarnings: string[] = [];
  const lowerAll = rawText.toLowerCase();
  if (events.length === 0) {
    missingDateWarnings.push("No explicit calendar dates found in text; verify execution, notice, and filing dates manually.");
  } else {
    if (/legal notice|demand notice/.test(lowerAll) && !events.some((e) => e.stage === "Notice / Cause of Action")) {
      missingDateWarnings.push("Notice referenced, but exact notice dispatch/receipt date was not clearly tied to a dated paragraph.");
    }
    if (/agreement|lease|contract/.test(lowerAll) && !events.some((e) => e.stage === "Agreement / Execution")) {
      missingDateWarnings.push("Agreement referenced without a clear execution or commencement date.");
    }
    if (/judgment|appeal|writ/.test(lowerAll) && !events.some((e) => e.stage === "Judgment / Order")) {
      missingDateWarnings.push("Procedural/judgment posture mentioned without a dated order or pronouncement milestone.");
    }
  }

  return {
    events: events.slice(0, 18),
    missingDateWarnings,
  };
}

export function analyzeContractDeterministic(rawText: string): ContractIntelligenceResult {
  const paras = splitIntoNumberedParagraphs(rawText);
  const lower = rawText.toLowerCase();

  const agreementType =
    /\brent\b|\blease\b|\btenancy\b|\blandlord\b/.test(lower)
      ? "Tenancy / Lease Agreement"
      : /\bemployment\b|\bsalary\b|\bemployee\b/.test(lower)
        ? "Employment Contract"
        : /\bnon-disclosure\b|\bnda\b|\bconfidentiality agreement\b/.test(lower)
          ? "Non-Disclosure Agreement (NDA)"
          : /\bsettlement\b|\bloan\b|\bcredit\b/.test(lower)
            ? "Loan / Settlement Agreement"
            : /\bservice\b|\bsaas\b|\bvendor\b|\bsupply\b/.test(lower)
              ? "Commercial Service Agreement"
              : "General Legal Agreement / Contract";

  const extractedClauses: { title: string; detail: string; paraRef: string }[] = [];
  const obligations: string[] = [];
  const paymentTerms: string[] = [];
  const penalties: string[] = [];
  const terminationClauses: string[] = [];
  const confidentialityClauses: string[] = [];
  const disputeResolutionClauses: string[] = [];
  const unusualClauses: string[] = [];

  for (const p of paras) {
    const l = p.text.toLowerCase();
    const snippet = p.text.slice(0, 210);
    const ref = `Para ${p.paraNo}`;

    if (/\bshall\b|\bundertakes\b|\bobligated\b|\bagrees to\b/.test(l) && obligations.length < 6) {
      obligations.push(`[${ref}] ${snippet}`);
    }
    if (/\bpayment\b|\bfee\b|\brent\b|\bconsideration\b|\binvoice\b|\bdeposit\b|₹|\binr\b|\brs\./.test(l) && paymentTerms.length < 5) {
      paymentTerms.push(`[${ref}] ${snippet}`);
      extractedClauses.push({ title: "Payment & Consideration", detail: snippet, paraRef: ref });
    }
    if (/\bpenalty\b|\bliquidated damages\b|\bforfeit\b|\binterest\b|\blate fee\b/.test(l) && penalties.length < 5) {
      penalties.push(`[${ref}] ${snippet}`);
      extractedClauses.push({ title: "Penalty / Interest", detail: snippet, paraRef: ref });
    }
    if (/\bterminat\b|\bcancel\b|\bnotice period\b|\bevict\b/.test(l) && terminationClauses.length < 5) {
      terminationClauses.push(`[${ref}] ${snippet}`);
      extractedClauses.push({ title: "Termination & Notice", detail: snippet, paraRef: ref });
    }
    if (/\bconfidential\b|\bnon-disclosure\b|\bproprietary\b|\bprivacy\b|\bdpdp\b/.test(l) && confidentialityClauses.length < 5) {
      confidentialityClauses.push(`[${ref}] ${snippet}`);
      extractedClauses.push({ title: "Confidentiality / Data Protection", detail: snippet, paraRef: ref });
    }
    if (/\barbitration\b|\bjurisdiction\b|\bcourts?\s+at\b|\bmediation\b|\bgoverning law\b/.test(l) && disputeResolutionClauses.length < 5) {
      disputeResolutionClauses.push(`[${ref}] ${snippet}`);
      extractedClauses.push({ title: "Dispute Resolution & Jurisdiction", detail: snippet, paraRef: ref });
    }

    // Unusual / high-risk heuristics
    if (
      /without\s+(?:any\s+)?prior\s+notice|sole\s+discretion\s+(?:to|of)\s+terminate|forfeit\s+(?:the\s+)?entire|unlimited\s+liability|irrevocable\s+waiver/i.test(
        p.text,
      )
    ) {
      unusualClauses.push(`[${ref}] Potentially one-sided / onerous provision: "${snippet}"`);
    }
    const highRate = /(\d{2,3})\s*%\s*(?:per\s*annum|interest|penalty|per\s*month)/i.exec(p.text);
    if (highRate && Number(highRate[1]) >= 24) {
      unusualClauses.push(`[${ref}] High interest/penalty rate detected (${highRate[1]}%). Verify unconscionability/usury limits.`);
    }
  }

  const missingClauses: string[] = [];
  if (terminationClauses.length === 0) missingClauses.push("Termination & Notice Period Clause");
  if (confidentialityClauses.length === 0) missingClauses.push("Confidentiality / DPDP Data Safeguard Clause");
  if (disputeResolutionClauses.length === 0) missingClauses.push("Dispute Resolution, Arbitration Seat & Jurisdiction Clause");
  if (!/force\s+majeure|act\s+of\s+god/i.test(rawText)) missingClauses.push("Force Majeure Clause");
  if (!/indemnif|liability\s+cap|limitation\s+of\s+liability/i.test(rawText)) {
    missingClauses.push("Indemnity & Liability Cap Clause");
  }

  const importantDates = dedupe(
    rawText.match(
      /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*,?\s*\d{4}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}-\d{2}-\d{2}|within\s+\d+\s+days?)\b/gi,
    ) ?? [],
    10,
  );

  const riskIndicators: string[] = [];
  if (unusualClauses.length > 0) riskIndicators.push(`${unusualClauses.length} potentially one-sided or onerous clause(s) highlighted`);
  if (missingClauses.length >= 3) riskIndicators.push(`${missingClauses.length} standard protective clauses are missing`);
  if (penalties.length > 0) riskIndicators.push("Financial penalty / forfeiture / interest terms present");

  const riskLevel: "Low" | "Moderate" | "High" =
    unusualClauses.length > 0 || missingClauses.length >= 4
      ? "High"
      : missingClauses.length >= 2 || penalties.length > 0
        ? "Moderate"
        : "Low";

  return {
    agreementType,
    extractedClauses: extractedClauses.slice(0, 10),
    obligations,
    paymentTerms,
    penalties,
    terminationClauses,
    confidentialityClauses,
    disputeResolutionClauses,
    importantDates,
    missingClauses,
    unusualClauses,
    riskLevel,
    riskIndicators,
  };
}
