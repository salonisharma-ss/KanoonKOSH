import { getLanguageMeta } from "./indianLanguages";
import { exportFormattedPdf } from "./pdfExport";
import { getDocumentCategoryMeta } from "./summarizerTypes";
import { exportSummaryDocx } from "./wordExport";

export interface ExportSection {
  heading: string;
  body?: string;
  items?: string[];
}

export function buildUnifiedSummarySections(
  item: any,
  uiLang: string = "EN",
): ExportSection[] {
  const hi = uiLang === "HI" || item.explanationLanguage === "hi";
  const isAdvocate = item.role === "advocate" || item.mode === "advocate";
  const hasCanonicalCat = Boolean(item.documentCategory);
  const effectiveCatMeta = hasCanonicalCat
    ? getDocumentCategoryMeta(item.documentCategory)
    : null;
  const detectedCatMeta = item.detectedDocumentCategory
    ? getDocumentCategoryMeta(item.detectedDocumentCategory)
    : null;

  const classificationLines: string[] = [
    `${hi ? "वर्गीकरण (Document Category)" : "Document Category"}: ${
      effectiveCatMeta
        ? hi
          ? `${effectiveCatMeta.labelHi} (${effectiveCatMeta.labelEn})`
          : effectiveCatMeta.labelEn
        : item.documentType || "Legal Document"
    }`,
  ];
  if (
    effectiveCatMeta &&
    detectedCatMeta &&
    item.classificationSource === "user_override" &&
    item.detectedDocumentCategory !== item.documentCategory
  ) {
    classificationLines.push(
      `${hi ? "मूल स्वचालित पहचान (Original Auto-Detected)" : "Original Auto-Detected Category"}: ${detectedCatMeta.labelEn} (User-adjusted to ${effectiveCatMeta.labelEn})`,
    );
  }
  if (item.classificationConfidence) {
    classificationLines.push(
      `${hi ? "विश्वसनीयता स्तर (Confidence)" : "Classification Confidence"}: ${String(item.classificationConfidence).toUpperCase()}`,
    );
  }
  if (Array.isArray(item.classificationSignals) && item.classificationSignals.length > 0) {
    classificationLines.push(
      `${hi ? "पहचान संकेत" : "Detection Signals"}: ${item.classificationSignals.join("; ")}`,
    );
  }

  // Strictly grounded Extracted Document Facts
  const facts = item.extractedFacts;
  const factLines: string[] = [];
  const pushFact = (label: string, arr?: string[]) => {
    if (Array.isArray(arr) && arr.length > 0) {
      factLines.push(`${label}: ${arr.join(" | ")}`);
    }
  };
  if (facts) {
    pushFact(hi ? "पक्षकार एवं संस्थाएं (Parties)" : "Parties & Roles", facts.parties);
    pushFact(hi ? "तिथियाँ एवं समय-सीमा (Dates)" : "Dates & Deadlines", facts.datesAndDeadlines);
    pushFact(hi ? "वित्तीय राशि (Amounts)" : "Monetary Amounts", facts.monetaryAmounts);
    pushFact(hi ? "केस / संदर्भ संख्या (Case / Ref No.)" : "Case & Reference Numbers", facts.caseAndReferenceNumbers);
    pushFact(hi ? "न्यायालय / मंच (Courts / Forums)" : "Courts & Tribunals", facts.courtsAndForums);
    pushFact(hi ? "न्यायाधीश / प्राधिकारी (Bench / Authority)" : "Judges & Authorities", facts.judgesOrAuthorities);
    pushFact(hi ? "अधिनियम एवं धाराएं (Statutes)" : "Statutes & Sections", facts.statutesAndSections);
    pushFact(hi ? "उद्धृत निर्णय (Citations)" : "Legal Citations", facts.citations);
    if (Array.isArray(facts.verbatimClauseRefs)) {
      for (const ref of facts.verbatimClauseRefs) {
        factLines.push(`[${ref.paraRef}] ${ref.label}: ${ref.excerpt}`);
      }
    }
  } else {
    pushFact(hi ? "पक्षकार (Parties)" : "Parties", item.extractedParties);
    pushFact(hi ? "तिथियाँ (Dates)" : "Dates", item.extractedDates);
    pushFact(hi ? "वित्तीय राशि (Amounts)" : "Financial Amounts", item.financialAmounts);
    pushFact(hi ? "लागू कानून व धाराएं (Statutes)" : "Applicable Acts & Sections", item.legalProvisions);
  }

  if (factLines.length === 0) {
    factLines.push(
      hi
        ? "दस्तावेज़ से कोई विशिष्ट संरचित तथ्य नहीं निकाला जा सका — कृपया मूल दस्तावेज़ देखें।"
        : "No explicit structured dates, amounts, or citations detected verbatim in the uploaded text.",
    );
  }

  // Category-specific breakdown
  const typeBlocks: ExportSection[] = [];
  if (item.typeSpecificSummary?.blocks?.length) {
    const typeItems: string[] = [];
    for (const blk of item.typeSpecificSummary.blocks) {
      const label = hi ? blk.labelHi : blk.labelEn;
      if (blk.text) {
        typeItems.push(`${label}: ${blk.text}`);
      } else if (Array.isArray(blk.bullets) && blk.bullets.length > 0) {
        typeItems.push(`${label}: ${blk.bullets.join(" • ")}`);
      }
    }
    if (typeItems.length > 0) {
      typeBlocks.push({
        heading: hi
          ? `[AI संरचित विवरण] ${item.typeSpecificSummary.headingHi}`
          : `[AI Structured View] ${item.typeSpecificSummary.headingEn}`,
        items: typeItems,
      });
    }
  }

  const missingFlags = Array.from(
    new Set([
      ...(Array.isArray(item.factGaps) ? item.factGaps : []),
      ...(Array.isArray(item.unclearOrMissingNotes) ? item.unclearOrMissingNotes : []),
    ]),
  ).filter(Boolean);

  const glossaryItems = Array.isArray(item.legalGlossary)
    ? item.legalGlossary.map((g: { term: string; explanation: string }) => `${g.term}: ${g.explanation}`)
    : [];

  return [
    {
      heading: hi ? "दस्तावेज़ वर्गीकरण मेटाडेटा" : "Document Classification",
      items: classificationLines,
    },
    {
      heading: hi
        ? "सत्यापित दस्तावेज़ तथ्य (केवल मूल पाठ से)"
        : "Extracted Document Facts (Source-Grounded Only)",
      items: factLines,
    },
    ...typeBlocks,
    ...(item.purpose
      ? [
          {
            heading: hi
              ? "[AI व्याख्या] दस्तावेज़ का उद्देश्य"
              : "[AI Explanation] Document Purpose",
            body: item.purpose,
          },
        ]
      : []),
    {
      heading: isAdvocate
        ? "[AI Explanation] Advocate Statutory & Case Brief"
        : hi
          ? "[AI व्याख्या] सरल भाषा सारांश"
          : "[AI Explanation] Plain-Language Summary",
      body: item.summary,
    },
    ...(item.sideBySideSummary?.hi
      ? [
          {
            heading: "[AI Explanation] हिंदी सारांश (Hindi Bilingual Explanation)",
            body: item.sideBySideSummary.hi,
          },
        ]
      : []),
    ...(item.importantPoints?.length
      ? [
          {
            heading: hi ? "[AI व्याख्या] मुख्य बिंदु" : "[AI Explanation] Important Points",
            items: item.importantPoints,
          },
        ]
      : []),
    ...(item.rightsAndProtections?.length
      ? [
          {
            heading: hi ? "[AI व्याख्या] अधिकार और सुरक्षा" : "[AI Explanation] Rights & Protections",
            items: item.rightsAndProtections,
          },
        ]
      : []),
    ...(item.obligationsAndResponsibilities?.length
      ? [
          {
            heading: hi
              ? "[AI व्याख्या] दायित्व और जिम्मेदारियां"
              : "[AI Explanation] Obligations & Responsibilities",
            items: item.obligationsAndResponsibilities,
          },
        ]
      : []),
    ...(isAdvocate && item.factsAndArguments?.length
      ? [
          {
            heading: "[AI Explanation] Material Facts & Legal Arguments",
            items: item.factsAndArguments,
          },
        ]
      : []),
    ...(item.keyClauses?.length
      ? [
          {
            heading: hi ? "[AI व्याख्या] प्रमुख खंड" : "[AI Explanation] Key Clauses Explained",
            items: item.keyClauses,
          },
        ]
      : []),
    ...(item.risksAndConditions?.length
      ? [
          {
            heading: hi ? "[AI व्याख्या] जोखिम और मुख्य शर्तें" : "[AI Explanation] Risks & Conditions",
            items: item.risksAndConditions,
          },
        ]
      : []),
    ...(item.requiredActions?.length
      ? [
          {
            heading: hi ? "[AI व्याख्या] आवश्यक अगले कदम" : "[AI Explanation] Required Actions & Next Steps",
            items: item.requiredActions,
          },
        ]
      : []),
    {
      heading: hi
        ? "[AI व्याख्या] समय-सीमा और वैधानिक दायित्व"
        : "[AI Explanation] Deadlines & Statutory Exposure",
      body: item.deadlinesAndObligations,
    },
    ...(glossaryItems.length > 0
      ? [
          {
            heading: hi ? "[AI व्याख्या] कानूनी शब्दावली" : "[AI Explanation] Legal Terms Explained",
            items: glossaryItems,
          },
        ]
      : []),
    ...(missingFlags.length > 0
      ? [
          {
            heading: hi
              ? "अस्पष्ट या अनुपलब्ध जानकारी"
              : "Missing or Unclear Information Flags",
            items: missingFlags,
          },
        ]
      : []),
    ...(item.translationDisclaimer
      ? [
          {
            heading: "Language & Translation Disclosure",
            body: item.translationDisclaimer,
          },
        ]
      : []),
  ];
}

export function buildSummaryTxtContent(item: any, uiLang = "EN"): string {
  const sections = buildUnifiedSummarySections(item, uiLang);
  const lines: string[] = [
    item.title || "Legal Document Summary",
    item.requestedLanguageName ? `Explanation Language: ${item.requestedLanguageName}` : "",
    item.riskLevel ? `Risk / Posture: ${item.riskLevel}` : "",
    "Note: Extracted Document Facts come strictly from the uploaded text. AI Explanations are informational aids only.",
    "",
    ...sections.flatMap((sec) => [
      `## ${sec.heading}`,
      ...(sec.body ? [sec.body] : []),
      ...(sec.items ? sec.items.map((x) => `- ${x}`) : []),
      "",
    ]),
  ].filter((x) => x !== undefined);
  return "\uFEFF" + lines.join("\n");
}

export function exportUnifiedPdf(item: any, uiLang = "EN"): void {
  const isAdvocate = item.role === "advocate" || item.mode === "advocate";
  const meta = getLanguageMeta(item.explanationLanguage || uiLang);
  exportFormattedPdf({
    title: item.title || "Legal Document Summary",
    badge: item.riskLevel,
    subtitle: isAdvocate
      ? "Advocate Statutory & Fact-Separated Legal Brief"
      : "Client Plain-Language Legal Intelligence Report",
    langCode: meta?.bcp47,
    dir: meta?.rtl ? "rtl" : "ltr",
    sections: buildUnifiedSummarySections(item, uiLang),
  });
}

export function exportUnifiedDocx(item: any, uiLang = "EN"): void {
  const isAdvocate = item.role === "advocate" || item.mode === "advocate";
  const meta = getLanguageMeta(item.explanationLanguage || uiLang);
  exportSummaryDocx({
    title: item.title || "Legal Document Summary",
    badge: item.riskLevel,
    subtitle: isAdvocate
      ? "Advocate Statutory & Fact-Separated Legal Brief"
      : "Client Plain-Language Legal Intelligence Report",
    dir: meta?.rtl ? "rtl" : "ltr",
    sections: buildUnifiedSummarySections(item, uiLang),
  });
}

export function exportUnifiedTxt(item: any, uiLang = "EN"): void {
  const content = buildSummaryTxtContent(item, uiLang);
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(item.title || "kanoonkosh-summary").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60)}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
