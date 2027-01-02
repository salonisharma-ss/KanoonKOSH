import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import {
  buildExtractedFacts,
  buildTypeSpecificSummary,
  classifyLegalDocument,
  detectCategoryFactGaps,
  isFactGroundedInText,
  normalizeOcrHyphenation,
} from "./lib/docClassifier";
import {
  buildSummaryTxtContent,
  buildUnifiedSummarySections,
} from "../lib/summaryExportBuilder";
import { buildDocxBytes } from "../lib/wordExport";
import { DOCUMENT_CATEGORIES } from "../lib/summarizerTypes";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("Unified Legal Summarizer: 7 Categories, Grounded Facts, Overrides, Security & Exports", () => {
  test("classifies all seven canonical document categories accurately with signals", () => {
    const samples: Record<(typeof DOCUMENT_CATEGORIES)[number], { title: string; text: string }> = {
      legal_notice: {
        title: "Demand Notice u/s 138",
        text: "LEGAL NOTICE UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881. To Mr. Vikram Mehta (Noticee). Whereas cheque no. 445512 for INR 1,50,000 was dishonoured on 10 January 2026. You are hereby called upon to pay within 15 days failing which criminal prosecution will follow.",
      },
      court_judgment: {
        title: "Civil Appeal Judgment",
        text: "IN THE SUPREME COURT OF INDIA\nFINAL JUDGMENT\nCORAM: Hon'ble Mr. Justice A. K. Rao\nIssues for consideration: Whether limitation bars the suit. Ratio decidendi applies from (2020) 4 SCC 12. For the foregoing reasons, the appeal is allowed and impugned decree set aside.",
      },
      court_order: {
        title: "Interim Stay & Bail Order",
        text: "IN THE HIGH COURT OF DELHI\nORDER DATED 18.02.2026\nAd-interim stay granted subject to deposit of INR 50,000. Anticipatory bail granted on furnishing personal bond and surety bond. Issue notice to respondent. List the matter on 24.04.2026 as next date of hearing.",
      },
      agreement_contract: {
        title: "Residential Lease Deed",
        text: "THIS AGREEMENT OF TENANCY / LEASE DEED is executed on 01 March 2026 between Mr. Suresh Verma (Lessor) and Ms. Ananya Roy (Lessee). WHEREAS the Lessor agrees to let Flat 4B. Consideration and security deposit INR 1,00,000. Arbitration clause at New Delhi. Termination upon 30 days written notice.",
      },
      petition: {
        title: "Writ Petition WP(C) 2201",
        text: "IN THE HIGH COURT OF BOMBAY\nWRIT PETITION W.P.(C) No. 2201 of 2026\nMOST RESPECTFULLY SHOWETH:\nThe Petitioner submits material facts and grounds urged hereinbelow under Article 226. PRAYER: It is therefore most respectfully prayed that this Hon'ble Court may pass an order and grant interim relief prayed.",
      },
      act_regulation: {
        title: "Digital Data Rules 2026",
        text: "MINISTRY OF ELECTRONICS AND INFORMATION TECHNOLOGY NOTIFICATION\nTHE GAZETTE OF INDIA\nAn Act to regulate personal data processing. Be it enacted by Parliament: Short title and commencement — These Rules, 2026 shall come into force on notification. Notwithstanding anything contained in sub-section (2), provided that compliance is maintained.",
      },
      other_legal: {
        title: "General Affidavit Declaration",
        text: "AFFIDAVIT BEFORE THE NOTARY PUBLIC\nI, Ramesh Kumar, do hereby solemnly affirm and declare on oath that my residential proof and identity records attached herewith are true and genuine to my personal knowledge.",
      },
    };

    for (const cat of DOCUMENT_CATEGORIES) {
      const sample = samples[cat];
      const cls = classifyLegalDocument(sample.text, sample.title);
      expect(cls.category).toBe(cat);
      expect(cls.signals.length).toBeGreaterThan(0);

      const facts = buildExtractedFacts(sample.text);
      const structured = buildTypeSpecificSummary({
        category: cat,
        rawText: sample.text,
        facts,
        langCode: "en",
        mode: "advocate",
      });
      expect(structured.category).toBe(cat);
      expect(structured.blocks.length).toBeGreaterThanOrEqual(3);
    }
  });

  test("drops fabricated AI facts and flags missing category-specific information", () => {
    const noticeWithoutDates =
      "LEGAL NOTICE\nTo: M/s Horizon Traders.\nYou are demanded to settle pending dues regarding supply of goods under Section 138 Negotiable Instruments Act.";

    expect(isFactGroundedInText("10 January 2026", noticeWithoutDates)).toBe(false);
    expect(isFactGroundedInText("Rs. 9,50,000", noticeWithoutDates)).toBe(false);
    expect(isFactGroundedInText("Section 138 Negotiable Instruments Act", noticeWithoutDates)).toBe(true);

    const facts = buildExtractedFacts(noticeWithoutDates, {
      dates: ["10 January 2026", "31 December 2028"],
      amounts: ["Rs. 9,50,000"],
      caseNumbers: ["WP(C) 9999/2026"],
      statutes: ["Section 138 Negotiable Instruments Act", "Section 420 IPC"],
    });

    expect(facts.datesAndDeadlines).toEqual([]);
    expect(facts.monetaryAmounts).toEqual([]);
    expect(facts.caseAndReferenceNumbers).toEqual([]);
    expect(facts.statutesAndSections.some((s) => /138/i.test(s))).toBe(true);
    expect(facts.statutesAndSections.some((s) => /420/i.test(s))).toBe(false);

    const gaps = detectCategoryFactGaps("legal_notice", noticeWithoutDates, facts, [], "en");
    expect(gaps.some((g) => /date|deadline/i.test(g))).toBe(true);
    expect(gaps.some((g) => /amount/i.test(g))).toBe(true);
  });

  test("preserves original auto-detected category on manual override regeneration without re-upload", async () => {
    const t = convexTest(schema, modules);
    const citizenId = await t.run(async (ctx) =>
      ctx.db.insert("users", { email: "override.user@example.com", name: "Override Citizen" }),
    );
    const asCitizen = t.withIdentity({ subject: `${citizenId}|ov1` });
    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Override Citizen",
      city: "Delhi",
    });

    const noticeText =
      "LEGAL NOTICE DATED 15 February 2026\n\n" +
      "To: Mr. Sanjay Khanna (Phone 9811122233, Email sanjay@example.com)\n" +
      "Demand is made for INR 75,000 unpaid invoice under Indian Contract Act within 15 days failing which suit will be filed.";

    const created = await asCitizen.action(api.summarizer.analyzeDocument, {
      title: "Unpaid Invoice Notice",
      text: noticeText,
      mode: "citizen",
      explanationLanguage: "EN",
      explanationLevel: "simple",
    });

    expect(created.documentCategory).toBe("legal_notice");
    expect(created.detectedDocumentCategory).toBe("legal_notice");
    expect(created.classificationSource).toBe("auto");
    expect(created.extractedFacts.monetaryAmounts.some((a: string) => a.includes("75,000"))).toBe(true);
    // Citizen PII masking remains active before storage
    expect(JSON.stringify(created.extractedFacts)).not.toContain("9811122233");

    // Override category + switch language WITHOUT re-uploading
    const updated = await asCitizen.action(api.summarizer.reexplainSavedAnalysis, {
      analysisId: created.analysisId,
      explanationLanguage: "HI",
      explanationLevel: "very_simple",
      documentCategoryOverride: "agreement_contract",
    });

    expect(updated.documentCategory).toBe("agreement_contract");
    expect(updated.detectedDocumentCategory).toBe("legal_notice");
    expect(updated.classificationSource).toBe("user_override");
    expect(updated.classificationHistory).toHaveLength(1);
    expect(updated.classificationHistory[0].fromCategory).toBe("legal_notice");
    expect(updated.classificationHistory[0].toCategory).toBe("agreement_contract");
    expect(updated.typeSpecificSummary.category).toBe("agreement_contract");

    const sections = buildUnifiedSummarySections(updated, "HI");
    const txtHi = buildSummaryTxtContent(updated, "HI");
    const txtEn = buildSummaryTxtContent({ ...updated, explanationLanguage: "en" }, "EN");
    const docxBytes = buildDocxBytes({
      title: updated.title,
      badge: updated.riskLevel,
      sections,
    });

    expect(sections.some((s) => s.heading.includes("सत्यापित दस्तावेज़ तथ्य"))).toBe(true);
    expect(sections.some((s) => s.heading.includes("AI व्याख्या"))).toBe(true);
    expect(txtHi.startsWith("\uFEFF")).toBe(true);
    expect(txtHi).toContain("Original Auto-Detected");
    expect(txtHi).toContain("Legal Notice (User-adjusted to Agreement & Contract)");
    expect(txtEn).toContain("Original Auto-Detected Category: Legal Notice");
    expect(docxBytes[0]).toBe(0x50);
    expect(docxBytes[1]).toBe(0x4b);
    const decodedDocx = new TextDecoder().decode(docxBytes);
    expect(decodedDocx).toContain("अनुबंध");
  });

  test("enforces onboarding, caseId ownership/assigned counsel authorization, and cross-user isolation", async () => {
    const t = convexTest(schema, modules);

    const { citizenA, citizenB, unonboarded, advAssigned, advOther, caseA } = await t.run(
      async (ctx) => {
        const cA = await ctx.db.insert("users", { email: "ca@example.com", name: "Citizen A" });
        const cB = await ctx.db.insert("users", { email: "cb@example.com", name: "Citizen B" });
        const uNew = await ctx.db.insert("users", { email: "unew@example.com", name: "New User" });
        const a1 = await ctx.db.insert("users", { email: "adv1@example.com", name: "Adv Assigned" });
        const a2 = await ctx.db.insert("users", { email: "adv2@example.com", name: "Adv Other" });

        const cId = await ctx.db.insert("citizenCases", {
          citizenUserId: cA,
          lawyerUserId: a1,
          title: "Citizen A Property Suit",
          category: "property",
          description: "Property possession and rent recovery suit.",
          status: "counsel_assigned",
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });

        return {
          citizenA: cA,
          citizenB: cB,
          unonboarded: uNew,
          advAssigned: a1,
          advOther: a2,
          caseA: cId,
        };
      },
    );

    const asCitizenA = t.withIdentity({ subject: `${citizenA}|sa` });
    const asCitizenB = t.withIdentity({ subject: `${citizenB}|sb` });
    const asUnonboarded = t.withIdentity({ subject: `${unonboarded}|su` });
    const asAdvAssigned = t.withIdentity({ subject: `${advAssigned}|aa` });
    const asAdvOther = t.withIdentity({ subject: `${advOther}|ao` });

    await asCitizenA.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Citizen A",
    });
    await asCitizenB.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Citizen B",
    });
    await asAdvAssigned.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv Assigned",
      bciEnrolmentNo: "D/1011/2020",
      stateBarCouncil: "Bar Council of Delhi",
    });
    await asAdvOther.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv Other",
      bciEnrolmentNo: "D/2022/2021",
      stateBarCouncil: "Bar Council of Delhi",
    });

    // Unonboarded user blocked on summarizer & legalIntel endpoints
    await expect(asUnonboarded.mutation(api.summarizer.generateUploadUrl, {})).rejects.toThrow(
      /Account setup incomplete/i,
    );
    await expect(
      asUnonboarded.action(api.summarizer.analyzeDocument, {
        title: "Blocked Doc",
        text: "Some notice text for un-onboarded caller.",
      }),
    ).rejects.toThrow(/Account setup incomplete/i);
    await expect(
      asUnonboarded.action(api.legalIntel.analyzeJudgmentDocument, {
        text: "IN THE HIGH COURT OF DELHI FINAL JUDGMENT",
      }),
    ).rejects.toThrow(/Account setup incomplete/i);

    // Cross-user caseId IDOR blocked (Citizen B and unrelated Advocate B cannot attach to Citizen A's case)
    await expect(
      asCitizenB.action(api.summarizer.analyzeDocument, {
        title: "IDOR Attack",
        caseId: caseA,
        text: "LEGAL NOTICE\nDemand notice for INR 20,000.",
      }),
    ).rejects.toThrow(/Case not found or unauthorized/i);

    await expect(
      asAdvOther.action(api.summarizer.analyzeDocument, {
        title: "Unauthorized Counsel IDOR",
        caseId: caseA,
        text: "LEGAL NOTICE\nDemand notice for INR 20,000.",
      }),
    ).rejects.toThrow(/Case not found or unauthorized/i);

    // Owner and assigned advocate ARE permitted on caseA
    const ownedAnalysis = await asCitizenA.action(api.summarizer.analyzeDocument, {
      title: "Owner Notice on Case A",
      caseId: caseA,
      text: "LEGAL NOTICE dated 10 Feb 2026 demanding INR 50,000 under Section 106 TPA.",
    });
    expect(ownedAnalysis.analysisId).toBeTruthy();

    const counselAnalysis = await asAdvAssigned.action(api.summarizer.analyzeDocument, {
      title: "Assigned Counsel Petition Brief",
      caseId: caseA,
      text: "WRIT PETITION W.P.(C) 44/2026 before High Court of Delhi. Prayer for stay.",
    });
    expect(counselAnalysis.documentCategory).toBe("petition");

    // Cross-user access on saved analyses blocked across reexplain / compare / legalIntel
    await expect(
      asCitizenB.action(api.summarizer.reexplainSavedAnalysis, {
        analysisId: ownedAnalysis.analysisId,
        explanationLanguage: "EN",
        explanationLevel: "simple",
      }),
    ).rejects.toThrow(/not found|unauthorized/i);

    await expect(
      asCitizenB.action(api.summarizer.compareDocuments, {
        leftAnalysisId: ownedAnalysis.analysisId,
        rightAnalysisId: counselAnalysis.analysisId,
      }),
    ).rejects.toThrow(/belong to your account/i);

    await expect(
      asCitizenB.action(api.legalIntel.analyzeMultipleDocuments, {
        analysisIds: [ownedAnalysis.analysisId, counselAnalysis.analysisId],
      }),
    ).rejects.toThrow(/Authorized documents not found/i);
  });

  test("rejects partial name/court hallucinations, handles multiline OCR noise, discloses unavailable regional translation & upgrades legacy records", async () => {
    const sampleDoc =
      "Notice sent by Mr. Ramesh Kumar before District Court at Delhi, India.\n" +
      "Lease executed on 12th\nOctober 2026 referencing invoice 2015 for INR 50,000.";

    // Strict token verification prevents partial name/court/number hallucinations
    expect(isFactGroundedInText("Mr. Anil Kumar", sampleDoc)).toBe(false);
    expect(isFactGroundedInText("Supreme Court of India", sampleDoc)).toBe(false);
    expect(isFactGroundedInText("15 days", sampleDoc)).toBe(false);
    // Multiline normalization grounds valid text across line breaks
    expect(isFactGroundedInText("12th October 2026", sampleDoc)).toBe(true);
    expect(isFactGroundedInText("District Court at Delhi", sampleDoc)).toBe(true);

    // OCR noise / corrupted characters flagged explicitly
    const garbledOcr =
      "LEGAL NOTICE ### @@@ ??? %%% === ||| /// ### @@@ ??? %%% === ||| illegible scan header";
    const garbledFacts = buildExtractedFacts(garbledOcr);
    const ocrGaps = detectCategoryFactGaps("legal_notice", garbledOcr, garbledFacts, [], "en");
    expect(ocrGaps.some((g) => /ocr noise|illegible|corrupted/i.test(g))).toBe(true);

    const t = convexTest(schema, modules);
    const { citId, legacyId } = await t.run(async (ctx) => {
      const uid = await ctx.db.insert("users", { email: "legacy@example.com", name: "Legacy User" });
      const lId = await ctx.db.insert("documentAnalyses", {
        userId: uid,
        role: "citizen",
        title: "Legacy Rent Deed",
        documentType: "Agreement / Contract",
        extractedText:
          "THIS LEASE AGREEMENT dated 05 May 2024 between Landlord Meera Devi and Tenant Rohit Sharma for Flat 9 at INR 25,000 rent per month with 60 days termination notice.",
        summary: "Legacy summary explaining the lease obligations.",
        importantPoints: ["Rent is INR 25,000 per month", "60 days termination notice"],
        keyClauses: ["Rent payable monthly", "Termination upon 60 days notice"],
        deadlinesAndObligations: "60 days notice window.",
        riskLevel: "Moderate",
        createdAt: Date.now() - 86_400_000,
      });
      return { citId: uid, legacyId: lId };
    });

    const asLegacy = t.withIdentity({ subject: `${citId}|leg` });
    await asLegacy.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Legacy User",
    });

    // Legacy record retains original documentType when exporting BEFORE re-explanation
    const listedBefore = await asLegacy.query(api.summarizer.listMyAnalyses, {});
    expect(listedBefore).toHaveLength(1);
    const legacySections = buildUnifiedSummarySections(listedBefore[0], "EN");
    const legacyTxt = buildSummaryTxtContent(listedBefore[0], "EN");
    expect(legacySections[0]?.items?.[0]).toContain("Agreement / Contract");
    expect(legacyTxt).toContain("Document Category: Agreement / Contract");

    // Unsupported regional language (Tamil in deterministic fallback environment) is clearly disclosed
    const taResult = await asLegacy.action(api.summarizer.analyzeDocument, {
      title: "Tamil Fallback Honesty Check",
      text: "LEGAL NOTICE dated 10 March 2026 under Section 106 TPA requesting possession within 15 days.",
      mode: "citizen",
      explanationLanguage: "ta",
      explanationLevel: "simple",
    });
    expect(taResult.translationStatus).toBe("english_fallback_unavailable");
    expect(taResult.translationDisclaimer).toMatch(/temporarily unavailable|English reference summary/i);

    // Re-explaining legacy row upgrades it cleanly without losing its detected type
    const upgraded = await asLegacy.action(api.summarizer.reexplainSavedAnalysis, {
      analysisId: legacyId,
      explanationLanguage: "HI",
      explanationLevel: "very_simple",
    });
    expect(upgraded.documentCategory).toBe("agreement_contract");
    expect(upgraded.detectedDocumentCategory).toBe("agreement_contract");
    expect(upgraded.extractedFacts.monetaryAmounts.some((a: string) => a.includes("25,000"))).toBe(true);
    expect(upgraded.typeSpecificSummary.category).toBe("agreement_contract");
  });

  test("redacts citizen PII on direct analyzeJudgmentDocument & analyzeContractDocument args.text without altering advocate access", async () => {
    const t = convexTest(schema, modules);
    const { citId, advId } = await t.run(async (ctx) => {
      const c = await ctx.db.insert("users", { email: "p1.cit@example.com", name: "Cit PII" });
      const a = await ctx.db.insert("users", { email: "p1.adv@example.com", name: "Adv PII" });
      return { citId: c, advId: a };
    });

    const asCitizen = t.withIdentity({ subject: `${citId}|cpii` });
    const asAdvocate = t.withIdentity({ subject: `${advId}|apii` });

    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Cit PII",
    });
    await asAdvocate.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv PII",
      bciEnrolmentNo: "D/5555/2018",
      stateBarCouncil: "Bar Council of Delhi",
    });

    const directJudgmentText =
      "IN THE HIGH COURT OF DELHI\n" +
      "CORAM: Hon'ble Mr. Justice A. K. Rao\n" +
      "Petitioner Mr. Rahul Verma (Phone 9876543210, Email rahul.secret@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F) challenged eviction order.";

    const citJudgment = await asCitizen.action(api.legalIntel.analyzeJudgmentDocument, {
      title: "Phone 9876543210 Writ Order",
      text: directJudgmentText,
    });
    const citJudgmentSerialized = JSON.stringify(citJudgment);
    expect(citJudgmentSerialized).not.toContain("9876543210");
    expect(citJudgmentSerialized).not.toContain("rahul.secret@example.com");
    expect(citJudgmentSerialized).not.toContain("1234 5678 9012");
    expect(citJudgmentSerialized).not.toContain("ABCDE1234F");

    const citContract = await asCitizen.action(api.legalIntel.analyzeContractDocument, {
      text: "THIS AGREEMENT executed by Mr. Rahul Verma (Phone 9876543210, PAN ABCDE1234F) shall pay Rs. 50,000 deposit.",
    });
    expect(JSON.stringify(citContract)).not.toContain("9876543210");
    expect(JSON.stringify(citContract)).not.toContain("ABCDE1234F");

    // Advocate workflow keeps privileged routing and unredacted case identifiers/text
    const advJudgment = await asAdvocate.action(api.legalIntel.analyzeJudgmentDocument, {
      title: "Advocate Judgment Brief 9811199999",
      text:
        "IN THE HIGH COURT OF DELHI\n" +
        "CORAM: Hon'ble Mr. Justice A. K. Rao\n" +
        "Appellant Contact 9811199999 vs Respondent State. Appeal allowed under Section 138 NI Act.",
    });
    expect(advJudgment.judgmentProfile.caseTitle).toContain("9811199999");
  });

  test("distinguishes person initials strictly while tolerating punctuation/spacing and OCR line-break hyphenation", () => {
    const judgmentSource =
      "IN THE HIGH COURT OF DELHI\n" +
      "CORAM: Hon'ble Mr. Justice A. K. Rao and Dr. A.P.J. Abdul Kalam\n" +
      "To: Mr. R. Sharma, M/s. Tech-India Ltd., and Jean-Luc Picard with Marc Antony.\n" +
      "Clause 4: Early Termina-\ntion requires notice before Sub-\nRegistrar.\n" +
      "Clause 5: Subject to Jurisdic-\r\n  tion of Delhi Courts and Non-\nDisclosure Covenant.\n" +
      "Clause 6: Confi\u00ADdentiality survives.";

    // Initials: formatting/spacing variants match, conflicting initials reject
    expect(isFactGroundedInText("Justice A.K. Rao", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Justice A K Rao", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Dr. A. P. J. Abdul Kalam", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("R. Sharma", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Justice B.K. Rao", judgmentSource)).toBe(false);
    expect(isFactGroundedInText("Justice K. Rao", judgmentSource)).toBe(false);
    expect(isFactGroundedInText("Mr. P. Sharma", judgmentSource)).toBe(false);

    // OCR line-break hyphenation & soft hyphens rejoin cleanly without breaking inline hyphenated compounds
    expect(normalizeOcrHyphenation("Termina-\ntion and Non-\nDisclosure")).toBe(
      "Termination and Non-Disclosure",
    );
    expect(isFactGroundedInText("Termination", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Jurisdiction", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Confidentiality", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Sub-Registrar", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Non-Disclosure Covenant", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Tech-India Ltd", judgmentSource)).toBe(true);
    expect(isFactGroundedInText("Jean-Luc Picard", judgmentSource)).toBe(true);

    // Negative hyphenated & fabricated tests
    expect(isFactGroundedInText("Jean-Marc Picard", judgmentSource)).toBe(false);
    expect(isFactGroundedInText("Arbitration", judgmentSource)).toBe(false);
  });
});
