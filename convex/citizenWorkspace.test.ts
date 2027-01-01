import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("Citizen Workspace: cases, hearings, vault, chat ops, summarizer & privacy", () => {
  test("manages citizen case lifecycle, hearing calendar, vault versioning, and IDOR isolation", async () => {
    const t = convexTest(schema, modules);

    const { citizenA, citizenB } = await t.run(async (ctx) => {
      const a = await ctx.db.insert("users", {
        email: "citizena@example.com",
        name: "Citizen A",
        phone: "9810010001",
      });
      const b = await ctx.db.insert("users", {
        email: "citizenb@example.com",
        name: "Citizen B",
        phone: "9810010002",
      });
      return { citizenA: a, citizenB: b };
    });

    const asA = t.withIdentity({ subject: `${citizenA}|ca1` });
    const asB = t.withIdentity({ subject: `${citizenB}|cb1` });

    await asA.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Citizen A",
      phone: "9810010001",
      city: "Jaipur",
    });
    await asB.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Citizen B",
      phone: "9810010002",
      city: "Delhi",
    });

    const caseId = await asA.mutation(api.citizenCases.createCase, {
      title: "Builder Delay RERA Claim",
      category: "Property & RERA",
      description: "Possession delayed by 18 months beyond builder-buyer agreement.",
      nextHearingDate: "2026-12-20",
      courtName: "RERA Tribunal Jaipur",
      caseNumber: "RAJ-RERA-2026-441",
    });

    const casesA = await asA.query(api.citizenCases.listMyCases, {});
    expect(casesA.length).toBe(1);
    expect(casesA[0].title).toBe("Builder Delay RERA Claim");

    // Add an extra hearing and update status
    const hearingId = await asA.mutation(api.citizenCases.addCaseHearing, {
      caseId,
      hearingDate: "2027-01-14",
      courtName: "RERA Appellate Tribunal",
      purpose: "Final Arguments",
    });
    expect(hearingId).toBeTruthy();

    const myHearings = await asA.query(api.citizenCases.listMyHearings, {});
    expect(myHearings.length).toBe(2);

    await asA.mutation(api.citizenCases.updateCaseStatus, {
      caseId,
      status: "in_review",
      note: "Counter-affidavit filed by builder.",
    });

    // Vault upload metadata with automatic version increment for duplicate title
    const docV1 = await asA.mutation(api.citizenCases.addVaultDoc, {
      caseId,
      folder: "agreements",
      title: "Builder Buyer Agreement",
      fileName: "bba-v1.pdf",
      extractedPreview: "Clause 11 guarantees possession by 01 Jan 2025 with delay compensation.",
    });
    const docV2 = await asA.mutation(api.citizenCases.addVaultDoc, {
      caseId,
      folder: "agreements",
      title: "Builder Buyer Agreement",
      fileName: "bba-v2-signed.pdf",
      extractedPreview: "Addendum executed on 12 Mar 2025.",
    });
    expect(docV1).not.toEqual(docV2);

    const vaultDocs = await asA.query(api.citizenCases.listMyVaultDocs, { caseId });
    expect(vaultDocs.length).toBe(2);
    expect(Math.max(...vaultDocs.map((d) => d.versionNumber))).toBe(2);

    // Cross-citizen IDOR protection: Citizen B cannot read/modify Citizen A case or vault docs
    await expect(asB.query(api.citizenCases.getCaseWorkspace, { caseId })).rejects.toThrow(
      /not found|unauthorized/i,
    );
    await expect(
      asB.mutation(api.citizenCases.updateCaseStatus, { caseId, status: "closed" }),
    ).rejects.toThrow(/not found|unauthorized/i);
    await expect(asB.mutation(api.citizenCases.deleteVaultDoc, { docId: docV1 })).rejects.toThrow(
      /not found|unauthorized/i,
    );

    // Privacy controls & personal data export
    await asA.mutation(api.citizenCases.updatePrivacyControls, {
      aiProcessing: true,
      lawyerDiscovery: false,
      analytics: false,
    });
    const exportBundle = await asA.mutation(api.citizenCases.exportMyPersonalData, {});
    expect(exportBundle.cases.length).toBe(1);
    expect(exportBundle.vaultDocuments.length).toBe(2);
    expect(exportBundle.exportedAt).toBeTruthy();

    const privReqs = await asA.query(api.citizenCases.listMyPrivacyRequests, {});
    expect(privReqs.some((r) => r.requestType === "data_export")).toBe(true);
    expect(privReqs.some((r) => r.requestType === "consent_update")).toBe(true);
  });

  test("supports chat session pin, rename, delete, and cross-user session isolation", async () => {
    const t = convexTest(schema, modules);

    const { u1, u2 } = await t.run(async (ctx) => {
      const a = await ctx.db.insert("users", { email: "chat1@example.com", name: "Chat User 1" });
      const b = await ctx.db.insert("users", { email: "chat2@example.com", name: "Chat User 2" });
      return { u1: a, u2: b };
    });

    const as1 = t.withIdentity({ subject: `${u1}|c1` });
    const as2 = t.withIdentity({ subject: `${u2}|c2` });

    await as1.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Chat User 1",
    });
    await as2.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Chat User 2",
    });

    const res = await as1.action(api.chat.respond, {
      history: [],
      message: "My landlord in Pune withheld INR 60,000 security deposit despite 30 days notice.",
      language: "EN",
    });
    expect(res.sessionId).toBeTruthy();

    const sessionsBefore = await as1.query(api.chat.mySessions, {});
    expect(sessionsBefore.length).toBe(1);

    // Pin and rename owned session
    const pinState = await as1.mutation(api.chat.togglePinSession, { sessionId: res.sessionId });
    expect(pinState.pinned).toBe(true);

    await as1.mutation(api.chat.renameSession, {
      sessionId: res.sessionId,
      title: "Pune Security Deposit Dispute",
    });

    // Another user cannot pin, rename, or delete User 1's conversation
    await expect(
      as2.mutation(api.chat.togglePinSession, { sessionId: res.sessionId }),
    ).rejects.toThrow(/not found/i);
    await expect(
      as2.mutation(api.chat.renameSession, { sessionId: res.sessionId, title: "Hijacked" }),
    ).rejects.toThrow(/not found/i);
    await expect(
      as2.mutation(api.chat.deleteSession, { sessionId: res.sessionId }),
    ).rejects.toThrow(/not found/i);

    const afterRename = await as1.query(api.chat.mySessions, {});
    expect(afterRename[0].customTitle).toBe("Pune Security Deposit Dispute");
    expect(afterRename[0].pinned).toBe(true);

    await as1.mutation(api.chat.deleteSession, { sessionId: res.sessionId });
    expect((await as1.query(api.chat.mySessions, {})).length).toBe(0);
  });

  test("summarizer extracts structured NER/timeline without leaking raw text in listMyAnalyses", async () => {
    const t = convexTest(schema, modules);

    const { u1, u2 } = await t.run(async (ctx) => {
      const a = await ctx.db.insert("users", { email: "sum1@example.com", name: "Sum User 1" });
      const b = await ctx.db.insert("users", { email: "sum2@example.com", name: "Sum User 2" });
      return { u1: a, u2: b };
    });

    const as1 = t.withIdentity({ subject: `${u1}|s1` });
    const as2 = t.withIdentity({ subject: `${u2}|s2` });

    await as1.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Sum User 1",
      phone: "9810022222",
    });

    const legalNoticeText =
      "LEGAL DEMAND NOTICE DATED 15 January 2026\n\n" +
      "Under instructions from Mr. Rajesh Kumar (PAN ABCDE1234F, Phone 9876543210), notice is issued under Section 138 of the Negotiable Instruments Act, 1881.\n\n" +
      "Cheque No. 458912 for Rs. 2,50,000/- drawn on SBI New Delhi was dishonoured on 02 January 2026. Payment must be cleared within 15 days of receipt before Magistrate Court at Delhi.";

    const analysis = await as1.action(api.summarizer.analyzeDocument, {
      title: "Cheque Bounce Demand Notice",
      fileName: "notice.txt",
      text: legalNoticeText,
      pageCount: 1,
      mode: "citizen",
      language: "EN",
    });

    expect(analysis.analysisId).toBeTruthy();
    expect(analysis.summary.length).toBeGreaterThan(20);
    expect(analysis.nerEntities.monetaryAmounts.length).toBeGreaterThanOrEqual(1);
    expect(analysis.timelineEvents.length).toBeGreaterThanOrEqual(1);

    const listed = await as1.query(api.summarizer.listMyAnalyses, {});
    expect(listed.length).toBe(1);
    // Security invariant: raw extractedText must never be returned in listMyAnalyses
    expect("extractedText" in listed[0]).toBe(false);

    // Cross-user deletion must be blocked
    await expect(
      as2.mutation(api.summarizer.deleteAnalysis, { analysisId: analysis.analysisId! }),
    ).rejects.toThrow(/not found|unauthorized/i);

    await as1.mutation(api.summarizer.deleteAnalysis, { analysisId: analysis.analysisId! });
    expect((await as1.query(api.summarizer.listMyAnalyses, {})).length).toBe(0);
  });
});
