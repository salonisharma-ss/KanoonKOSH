import { describe, expect, it } from "vitest";
import { buildDocxBytes } from "../lib/wordExport";
import {
  INDIAN_SUMMARY_LANGUAGES,
  getLanguageMeta,
  hasExpectedScriptCharacters,
  normalizeLanguageCode,
} from "../lib/indianLanguages";
import {
  buildSmartDocumentDigest,
  deterministicFallbackAnalysis,
  parseSummaryJson,
} from "./summarizer";

describe("summarizer digest and JSON reliability", () => {
  it("parses JSON wrapped in markdown code fences or trailing commas", () => {
    const raw =
      'Here is your summary:\n```json\n{"summary":"Clear summary text.","importantPoints":["One","Two",],"keyClauses":["Clause A"],"deadlinesAndObligations":"None","riskLevel":"Informational"}\n```';
    const parsed = parseSummaryJson(raw);
    expect(parsed).not.toBeNull();
    expect(parsed.summary).toBe("Clear summary text.");
    expect(parsed.importantPoints).toEqual(["One", "Two"]);
  });

  it("extracts headings and filters copyright/index noise across huge documents", () => {
    const copyright =
      "CAMBRIDGE GRAMMAR OF ENGLISH\n© Cambridge University Press 2006 All rights reserved.\nwww.cambridge.org ISBN 9780521581660\n";
    const chapters = [
      "Chapter 1 Introduction to Spoken and Written Grammar\nEnglish grammar organizes clauses, phrases, and discourse markers across spoken and academic contexts.",
      "Chapter 4 Tense, Aspect, and Modality\nModal verbs such as can, could, may, might, shall, and should express stance, hedging, and obligation in English usage.",
      "Chapter 8 Clause Structure and Word Order\nInformation focus, cleft sentences, and passive voice shift emphasis across written sentences.",
    ].join("\n" + "Detailed explanation and illustrative examples for learners and researchers. ".repeat(160) + "\n");
    const index =
      "\n972 | Index\nhedging 146b, 390b, 412, 505d see also modal verbs; shall/should\nword order 475b, 475f, 539, 120a, 130c\n";

    const fullBook = copyright + chapters + index;
    const digest = buildSmartDocumentDigest(fullBook, 6000);
    expect(digest).toContain("Chapter 1 Introduction");
    expect(digest).toContain("Chapter 4 Tense, Aspect, and Modality");
    expect(digest).not.toContain("hedging 146b, 390b");
    expect(digest).not.toContain("ISBN 9780521581660");
  });

  it("never invents Indian legal notice deadlines for general books in fallback mode", () => {
    const book =
      "© Example Press 2006\nChapter 1 Overview\nThis comprehensive grammar guide explains spoken and written English patterns, verb forms, and clause linking.\nChapter 2 Discourse\nConversation uses discourse markers and turn-taking strategies.\nhedging 146b, 390b, 412, 505d see also modal verbs";
    const res = deterministicFallbackAnalysis(book, "citizen");
    expect(res.deadlinesAndObligations).not.toContain("7–30 days in Indian legal practice");
    expect(res.riskLevel).toContain("Informational");
  });

  it("supports extensible 14+ Indian languages registry, script verification, and RTL metadata", () => {
    expect(INDIAN_SUMMARY_LANGUAGES.length).toBeGreaterThanOrEqual(15);
    expect(normalizeLanguageCode("EN")).toBe("en");
    expect(normalizeLanguageCode("HI")).toBe("hi");
    expect(normalizeLanguageCode("BOTH")).toBe("en+hi");
    expect(normalizeLanguageCode("ta")).toBe("ta");

    const urduMeta = getLanguageMeta("ur");
    expect(urduMeta?.rtl).toBe(true);

    expect(hasExpectedScriptCharacters("இந்த சட்ட அறிவிப்பு 15 நாட்களில் பதில் அளிக்க வேண்டும்.", "ta")).toBe(true);
    expect(hasExpectedScriptCharacters("This is purely English text with no Tamil script.", "ta")).toBe(false);
    expect(hasExpectedScriptCharacters("इस कानूनी नोटिस का उत्तर 15 दिनों में देना आवश्यक है।", "hi")).toBe(true);
  });

  it("generates UTF-8 OpenXML DOCX bytes with RTL bidi tags when Urdu RTL is requested", () => {
    const bytes = buildDocxBytes({
      title: "Urdu Legal Notice",
      dir: "rtl",
      sections: [{ heading: "Summary", body: "قانونی نوٹس کا خلاصہ" }],
    });
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    const decoded = new TextDecoder().decode(bytes);
    expect(decoded).toContain("<w:bidi/>");
    expect(decoded).toContain("قانونی نوٹس کا خلاصہ");
  });
});
