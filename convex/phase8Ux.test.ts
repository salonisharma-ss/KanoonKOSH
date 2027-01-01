import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";
import { detectDocumentLanguage } from "./summarizer";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("Phase 8 Bilingual UX, Summarizer Re-explanation, Follow-up Q&A & Hearing Reminders", () => {
  test("detects document language and switches explanation language/level without re-uploading", async () => {
    expect(detectDocumentLanguage("This Legal Notice under Section 106 TPA requires possession.")).toBe(
      "English",
    );
    expect(
      detectDocumentLanguage(
        "यह किराया नोटिस संपत्ति अंतरण अधिनियम की धारा 106 के अंतर्गत जारी किया गया है और 15 दिनों का समय देता है।",
      ),
    ).toBe("Hindi (Devanagari)");

    const t = convexTest(schema, modules);
    const userId = await t.run(async (ctx) => {
      return await ctx.db.insert("users", {
        email: "bilingual.citizen@example.com",
        name: "Kavita Citizen",
      });
    });

    const asCitizen = t.withIdentity({ subject: `${userId}|cit_p8` });
    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Kavita Citizen",
      city: "Jaipur",
    });

    // Persist HI language preference in user profile
    const langRes = await asCitizen.mutation(api.accounts.setPreferredLanguage, {
      language: "HI",
    });
    expect(langRes.preferredLanguage).toBe("Hindi");

    const meAfterLang = await asCitizen.query(api.accounts.me, {});
    expect(meAfterLang?.preferredLanguage).toBe("Hindi");

    // Analyze an English eviction notice into Simple Hindi ("HI", "very_simple")
    const summaryRes = await asCitizen.action(api.summarizer.analyzeDocument, {
      title: "Tenancy Notice Sec 106",
      text: "LEGAL NOTICE UNDER SECTION 106 OF THE TRANSFER OF PROPERTY ACT, 1882.\nTenant Mr. R. Sharma defaulted on INR 60,000 rent.\nVacate Flat 302, New Delhi within 15 days or eviction and mesne profits suit will be filed. Dated 12 Oct 2026.",
      mode: "citizen",
      explanationLanguage: "HI",
      explanationLevel: "very_simple",
    });

    expect(summaryRes.analysisId).toBeTruthy();
    expect(summaryRes.sourceLanguage).toBe("English");
    expect(summaryRes.explanationLanguage).toBe("hi");
    expect(summaryRes.explanationLevel).toBe("very_simple");
    expect(summaryRes.purpose).toBeTruthy();
    expect(summaryRes.rightsAndProtections.length).toBeGreaterThan(0);
    expect(summaryRes.legalGlossary.length).toBeGreaterThan(0);

    // Re-explain SAME saved document in Bilingual Side-by-Side ("BOTH", "detailed") WITHOUT re-uploading
    const reexplained = await asCitizen.action(api.summarizer.reexplainSavedAnalysis, {
      analysisId: summaryRes.analysisId,
      explanationLanguage: "BOTH",
      explanationLevel: "detailed",
    });
    expect(reexplained.explanationLanguage).toBe("en+hi");
    expect(reexplained.explanationLevel).toBe("detailed");
    expect(reexplained.sideBySideSummary?.en).toBeTruthy();
    expect(reexplained.sideBySideSummary?.hi).toBeTruthy();

    // Retrieve original excerpts on demand & ask follow-up question
    const excerpts = await asCitizen.action(api.summarizer.getOriginalDocumentExcerpts, {
      analysisId: summaryRes.analysisId,
    });
    expect(excerpts.paragraphs.length).toBeGreaterThan(0);
    expect(excerpts.paragraphs[0]?.text).toContain("SECTION 106");

    const followUp = await asCitizen.action(api.summarizer.askDocumentFollowUp, {
      analysisId: summaryRes.analysisId,
      question: "How many days notice is stated?",
      explanationLanguage: "EN",
      explanationLevel: "simple",
    });
    expect(followUp.answer.length).toBeGreaterThan(10);

    // Raw text stays hidden in listMyAnalyses
    const savedList = await asCitizen.query(api.summarizer.listMyAnalyses, {});
    expect(savedList).toHaveLength(1);
    expect((savedList[0] as any).extractedText).toBeUndefined();
  });

  test("delivers deduplicated upcoming hearing reminder notifications without duplicates", async () => {
    const t = convexTest(schema, modules);

    const { citizenId, caseId } = await t.run(async (ctx) => {
      const cId = await ctx.db.insert("users", {
        email: "hearing.reminder@example.com",
        name: "Rakesh Verma",
      });
      const caseDocId = await ctx.db.insert("citizenCases", {
        citizenUserId: cId,
        title: "Verma Tenancy Case",
        category: "Property",
        description: "Rent recovery dispute",
        status: "open",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      const tomorrowIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      await ctx.db.insert("citizenCaseHearings", {
        caseId: caseDocId,
        citizenUserId: cId,
        hearingDate: tomorrowIso,
        courtName: "Saket District Court",
        purpose: "Final Arguments",
        status: "upcoming",
        reminderEnabled: true,
        createdAt: Date.now(),
      });
      return { citizenId: cId, caseId: caseDocId };
    });

    expect(caseId).toBeTruthy();

    // First cron sweep creates 1 reminder notification
    const run1 = await t.mutation(internal.notifications.syncUpcomingHearingReminders, {});
    expect(run1.remindersCreated).toBe(1);

    // Second sweep does NOT duplicate reminder
    const run2 = await t.mutation(internal.notifications.syncUpcomingHearingReminders, {});
    expect(run2.remindersCreated).toBe(0);

    const asCit = t.withIdentity({ subject: `${citizenId}|hr1` });
    const notifs = await asCit.query(api.notifications.listMine, {});
    expect(notifs.some((n) => n.title.includes("Upcoming Hearing Reminder"))).toBe(true);
  });
});
