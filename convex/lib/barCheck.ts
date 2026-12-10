export interface BarCouncilSourceInfo {
  council: string;
  sourceName: string;
  sourceUrl: string;
  portalDescription: string;
  machineReadableEndpointConfigured: boolean;
}

export const STATE_BAR_COUNCIL_DIRECTORY: Record<string, BarCouncilSourceInfo> = {
  "Bar Council of Rajasthan": {
    council: "Bar Council of Rajasthan",
    sourceName: "Bar Council of Rajasthan — Enrolled Advocate Search & Intimation Records",
    sourceUrl: "https://barcouncilofrajasthan.org/",
    portalDescription:
      "Public enrolled advocate lookup, enrolment status, and intimation records where permitted.",
    machineReadableEndpointConfigured: false,
  },
  "Bar Council of Delhi": {
    council: "Bar Council of Delhi",
    sourceName: "Bar Council of Delhi — Advocate Roll Verification Desk",
    sourceUrl: "https://delhibarcouncil.com/",
    portalDescription:
      "State Bar Council of Delhi roll register and Certificate of Practice records.",
    machineReadableEndpointConfigured: false,
  },
  "Bar Council of Maharashtra & Goa": {
    council: "Bar Council of Maharashtra & Goa",
    sourceName: "Bar Council of Maharashtra & Goa — Roll & Sanad Register",
    sourceUrl: "https://barcouncilmahgoa.org/",
    portalDescription:
      "Sanad / enrolment register and disciplinary status notifications.",
    machineReadableEndpointConfigured: false,
  },
  "Bar Council of Uttar Pradesh": {
    council: "Bar Council of Uttar Pradesh",
    sourceName: "Bar Council of Uttar Pradesh — Advocate Enrolment Register",
    sourceUrl: "https://upbarcouncil.com/",
    portalDescription: "UP Bar Council COP and advocate enrolment records.",
    machineReadableEndpointConfigured: false,
  },
  "Bar Council of Karnataka": {
    council: "Bar Council of Karnataka",
    sourceName: "Karnataka State Bar Council — Enrolled Advocates Directory",
    sourceUrl: "https://ksbc.org.in/",
    portalDescription: "Karnataka State Bar Council enrolment verification register.",
    machineReadableEndpointConfigured: false,
  },
  "Bar Council of Tamil Nadu & Puducherry": {
    council: "Bar Council of Tamil Nadu & Puducherry",
    sourceName: "Bar Council of Tamil Nadu & Puducherry — Enrolment Desk",
    sourceUrl: "https://barcounciloftamilnadupuducherry.org/",
    portalDescription: "State roll verification and AIBE/COP confirmation records.",
    machineReadableEndpointConfigured: false,
  },
};

export function getBarCouncilSourceInfo(stateBarCouncil?: string): BarCouncilSourceInfo {
  const key = (stateBarCouncil || "").trim();
  if (key && STATE_BAR_COUNCIL_DIRECTORY[key]) {
    return STATE_BAR_COUNCIL_DIRECTORY[key];
  }
  const matchedKey = Object.keys(STATE_BAR_COUNCIL_DIRECTORY).find((k) =>
    key && (k.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(k.toLowerCase())),
  );
  if (matchedKey) return STATE_BAR_COUNCIL_DIRECTORY[matchedKey];
  return {
    council: key || "State Bar Council",
    sourceName: key ? `${key} Official Verification Desk` : "Bar Council of India / State Bar Council",
    sourceUrl: "https://www.barcouncilofindia.org/",
    portalDescription:
      "No machine-readable public API is published; requires permitted official roll sync or manual verification against official Bar Council records.",
    machineReadableEndpointConfigured: false,
  };
}

export function normalizeAdvocateName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(advocate|adv|shri|smt|mr|mrs|ms|dr|ku)\.?\b/g, " ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function compareAdvocateNames(
  applicantName: string,
  referenceName: string,
): { score: number; classification: "exact" | "minor_variation" | "mismatch"; note: string } {
  const a = normalizeAdvocateName(applicantName);
  const b = normalizeAdvocateName(referenceName);
  if (!a || !b) {
    return {
      score: 0,
      classification: "mismatch",
      note: "Missing name on applicant profile or official/document record.",
    };
  }
  if (a === b) {
    return { score: 100, classification: "exact", note: "Exact full legal name match." };
  }

  const tokensA = a.split(" ");
  const tokensB = b.split(" ");
  const surnameA = tokensA[tokensA.length - 1];
  const surnameB = tokensB[tokensB.length - 1];

  // Check initial expansions like "R K Sharma" vs "Rajesh Kumar Sharma"
  const lastNameMatches = surnameA === surnameB;
  const sharedTokens = tokensA.filter((t) => tokensB.includes(t)).length;
  const maxLen = Math.max(a.length, b.length);
  const levScore = Math.round(((maxLen - levenshtein(a, b)) / Math.max(1, maxLen)) * 100);

  if (lastNameMatches && (sharedTokens >= 1 || tokensA.some((t) => t.length === 1))) {
    const initialExpansionMatch =
      tokensA.length === tokensB.length &&
      tokensA.every((ta, idx) => ta === tokensB[idx] || (ta.length === 1 && tokensB[idx].startsWith(ta)) || (tokensB[idx].length === 1 && ta.startsWith(tokensB[idx])));

    if (initialExpansionMatch || sharedTokens >= 2) {
      return {
        score: Math.max(82, levScore),
        classification: "minor_variation",
        note: `Minor spelling / initial variation detected ("${applicantName}" vs "${referenceName}").`,
      };
    }
    if (levScore >= 65) {
      return {
        score: levScore,
        classification: "minor_variation",
        note: `Partial name match with spelling/middle-name variation ("${applicantName}" vs "${referenceName}").`,
      };
    }
  }

  if (levScore >= 85) {
    return {
      score: levScore,
      classification: "minor_variation",
      note: `Minor spelling difference detected ("${applicantName}" vs "${referenceName}").`,
    };
  }

  return {
    score: levScore,
    classification: "mismatch",
    note: `Material name mismatch ("${applicantName}" vs "${referenceName}").`,
  };
}

export function extractDocumentIntelligenceSignals(input: {
  barCertText?: string;
  barIdText?: string;
  copText?: string;
  govIdText?: string;
  applicantName: string;
  enrolmentNo?: string;
  stateBarCouncil?: string;
  dateOfBirth?: string;
  copExpiryDate?: string;
  barIdExpiryDate?: string;
  govIdExpiry?: string;
}) {
  const combined = [
    input.barCertText || "",
    input.barIdText || "",
    input.copText || "",
    input.govIdText || "",
  ]
    .filter(Boolean)
    .join("\n");

  const enrolmentMatches = combined.match(/\b[A-Z]{1,5}\/\d{2,6}\/\d{4}\b/gi) ?? [];
  const certMatches =
    combined.match(/(?:Certificate\s*(?:No|Number|#)\.?\s*[:\-]?\s*)([A-Z0-9\/-]{4,25})/i) ?? [];
  const aibeMatches = combined.match(/\b(?:AIBE|COP)[-\s:/]*([A-Z0-9\/-]{4,25})/i) ?? [];
  const dateMatches =
    combined.match(/\b(?:\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2})\b/g) ?? [];
  const barCouncilMatch = combined.match(/Bar\s+Council\s+of\s+[A-Za-z\s&]{3,40}/i);

  const detectedTypes: string[] = [];
  if (input.barCertText || /enrolment|sanad/i.test(combined)) detectedTypes.push("Enrolment Certificate");
  if (input.barIdText || /identity\s*card|advocate\s*id/i.test(combined)) detectedTypes.push("Bar Council ID Card");
  if (input.copText || /certificate\s*of\s*practice|cop/i.test(combined)) detectedTypes.push("Certificate of Practice");
  if (input.govIdText || /aadhaar|pan|passport|voter|driving/i.test(combined)) detectedTypes.push("Government Identity Document");

  const tamperingSignals: string[] = [];
  if (/(photoshop|canva|edited\s+by|sample\s+certificate|specimen|fake|template)/i.test(combined)) {
    tamperingSignals.push("Suspicious document editing / template markers detected in text metadata.");
  }
  const uniqueEnrols = Array.from(new Set(enrolmentMatches.map((x) => x.toUpperCase())));
  if (
    input.enrolmentNo &&
    uniqueEnrols.length > 0 &&
    !uniqueEnrols.includes(input.enrolmentNo.trim().toUpperCase())
  ) {
    tamperingSignals.push(
      `Enrolment number on document (${uniqueEnrols.join(", ")}) conflicts with application (${input.enrolmentNo}).`,
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const expiredDocuments: string[] = [];
  if (input.copExpiryDate && input.copExpiryDate < todayIso) {
    expiredDocuments.push(`Certificate of Practice expired on ${input.copExpiryDate}`);
  }
  if (input.barIdExpiryDate && input.barIdExpiryDate < todayIso) {
    expiredDocuments.push(`Bar Council ID Card expired on ${input.barIdExpiryDate}`);
  }
  if (input.govIdExpiry && input.govIdExpiry < todayIso) {
    expiredDocuments.push(`Government ID expired on ${input.govIdExpiry}`);
  }

  return {
    extractedEnrolmentNo: uniqueEnrols[0],
    extractedBarCouncilName: barCouncilMatch?.[0]?.trim(),
    extractedCertificateNo: certMatches[1] || aibeMatches[1],
    extractedDates: Array.from(new Set(dateMatches)).slice(0, 8),
    detectedTypes,
    tamperingSignals,
    expiredDocuments,
  };
}

export type VerificationDecision =
  | "verified"
  | "needs_review"
  | "verification_failed"
  | "unable_to_verify";

export function computeVerificationDecision(params: {
  missingFields: string[];
  duplicateSignals: string[];
  tamperingSignals: string[];
  expiredDocuments: string[];
  nameComparison: { score: number; classification: "exact" | "minor_variation" | "mismatch"; note: string };
  officialRecord?: {
    sourceAvailable: boolean;
    enrolmentExists: boolean;
    officialName?: string;
    officialStatus?: "active" | "suspended" | "removed" | "inactive";
    councilMatches: boolean;
    yearMatches: boolean;
    aibeCopConfirmed?: boolean;
  };
}): {
  decision: VerificationDecision;
  confidenceScore: number;
  discrepancies: string[];
} {
  const discrepancies: string[] = [];

  if (params.duplicateSignals.length > 0) {
    discrepancies.push(...params.duplicateSignals);
  }
  if (params.tamperingSignals.length > 0) {
    discrepancies.push(...params.tamperingSignals);
  }
  if (params.expiredDocuments.length > 0) {
    discrepancies.push(...params.expiredDocuments);
  }
  if (params.missingFields.length > 0) {
    discrepancies.push(`Missing credentials/documents: ${params.missingFields.join(", ")}`);
  }

  // Hard failure conditions
  if (params.officialRecord?.sourceAvailable) {
    if (!params.officialRecord.enrolmentExists) {
      discrepancies.push("Enrolment number not found in authoritative Bar Council roll record.");
      return { decision: "verification_failed", confidenceScore: 18, discrepancies };
    }
    if (
      params.officialRecord.officialStatus === "suspended" ||
      params.officialRecord.officialStatus === "removed" ||
      params.officialRecord.officialStatus === "inactive"
    ) {
      discrepancies.push(
        `Authoritative Bar Council status is "${params.officialRecord.officialStatus.toUpperCase()}".`,
      );
      return { decision: "verification_failed", confidenceScore: 10, discrepancies };
    }
    if (params.nameComparison.classification === "mismatch") {
      discrepancies.push(params.nameComparison.note);
      return { decision: "verification_failed", confidenceScore: 22, discrepancies };
    }
    if (!params.officialRecord.councilMatches) {
      discrepancies.push("State Bar Council does not match authoritative enrolment roll.");
      return { decision: "verification_failed", confidenceScore: 28, discrepancies };
    }
    if (!params.officialRecord.yearMatches) {
      discrepancies.push("Enrolment year does not match official Bar Council record.");
    }
  }

  if (params.duplicateSignals.length > 0 || params.tamperingSignals.length > 0) {
    return { decision: "verification_failed", confidenceScore: 25, discrepancies };
  }

  if (params.expiredDocuments.length > 0) {
    return { decision: "verification_failed", confidenceScore: 35, discrepancies };
  }

  // If official source is NOT available / accessible
  if (!params.officialRecord?.sourceAvailable) {
    if (params.missingFields.length >= 3) {
      return { decision: "needs_review", confidenceScore: 42, discrepancies };
    }
    return {
      decision: "unable_to_verify",
      confidenceScore: params.missingFields.length === 0 ? 58 : 44,
      discrepancies,
    };
  }

  // Official source available and active match!
  if (
    params.nameComparison.classification === "minor_variation" ||
    params.missingFields.length > 0 ||
    !params.officialRecord.yearMatches
  ) {
    if (params.nameComparison.classification === "minor_variation") {
      discrepancies.push(params.nameComparison.note);
    }
    return { decision: "needs_review", confidenceScore: 72, discrepancies };
  }

  // High confidence match!
  let score = 94;
  if (params.officialRecord.aibeCopConfirmed) score = 98;
  return {
    decision: "verified",
    confidenceScore: score,
    discrepancies,
  };
}
