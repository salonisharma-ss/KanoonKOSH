import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import { DEMO_CORPUS } from "./lib/demoData";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("Phase 30 Security Hardening & IDOR Regression Suite", () => {
  test("blocks anonymous and normal-user seed, ingest, and sync operations while preserving Admin execution", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "phase30-admin-secret";
    delete process.env.DISABLE_LEGACY_ADMIN_KEY;
    delete process.env.PRODUCTION_STRICT;

    const { citizenId, advocateId, adminUserId } = await t.run(async (ctx) => {
      const cId = await ctx.db.insert("users", { email: "c.sec@example.com", name: "Citizen" });
      const aId = await ctx.db.insert("users", { email: "a.sec@example.com", name: "Advocate" });
      const admId = await ctx.db.insert("users", { email: "admin@kanoonkosh.in", name: "Admin" });
      await ctx.db.insert("adminAccounts", {
        email: "admin@kanoonkosh.in",
        name: "Admin",
        role: "super_admin",
        mfaRequired: false,
        active: true,
        createdBy: "system",
        createdAt: Date.now(),
      });
      return { citizenId: cId, advocateId: aId, adminUserId: admId };
    });

    const asCitizen = t.withIdentity({ subject: `${citizenId}|c1` });
    const asAdvocate = t.withIdentity({ subject: `${advocateId}|a1` });
    const asAdmin = t.withIdentity({ subject: `${adminUserId}|adm1` });

    // Anonymous & non-admin blocked from ingestRecords
    await expect(t.action(api.ingest.ingestRecords, { records: DEMO_CORPUS })).rejects.toThrow();
    await expect(asCitizen.action(api.ingest.ingestRecords, { records: DEMO_CORPUS })).rejects.toThrow();
    await expect(asAdvocate.action(api.ingest.ingestRecords, { records: DEMO_CORPUS })).rejects.toThrow();

    // Anonymous & non-admin blocked from loadDemoCorpus & ingestBulk
    await expect(t.action(api.seed.loadDemoCorpus, {})).rejects.toThrow();
    await expect(asCitizen.action(api.seed.loadDemoCorpus, {})).rejects.toThrow();
    await expect(
      asAdvocate.action(api.ingestBulk.ingestBulk, { source: "test", shardUrls: [] }),
    ).rejects.toThrow();

    // Anonymous & non-admin blocked from seedDemoUpdates, seedSampleLawyers, seedDemoPublicSourcesAndListings, syncNow
    await expect(t.mutation(api.updates.seedDemoUpdates, {})).rejects.toThrow();
    await expect(asCitizen.mutation(api.updates.seedDemoUpdates, {})).rejects.toThrow();
    await expect(t.action(api.updates.syncNow, {})).rejects.toThrow();
    await expect(asCitizen.action(api.updates.syncNow, {})).rejects.toThrow();

    await expect(t.mutation(api.marketplace.seedSampleLawyers, {})).rejects.toThrow();
    await expect(asAdvocate.mutation(api.marketplace.seedSampleLawyers, {})).rejects.toThrow();

    await expect(t.mutation(api.publicDiscovery.seedDemoPublicSourcesAndListings, {})).rejects.toThrow();
    await expect(
      asCitizen.mutation(api.publicDiscovery.seedDemoPublicSourcesAndListings, {}),
    ).rejects.toThrow();

    // Authorized Admin account succeeds cleanly without needing shared static key
    const seededUpdates = await asAdmin.mutation(api.updates.seedDemoUpdates, {});
    expect(seededUpdates.inserted).toBeGreaterThan(0);

    const ingestStats = await asAdmin.action(api.ingest.ingestRecords, { records: DEMO_CORPUS });
    expect(ingestStats.ingested).toBe(3);

    // PRODUCTION_STRICT blocks demo seeders even for admins
    process.env.PRODUCTION_STRICT = "true";
    await expect(asAdmin.mutation(api.updates.seedDemoUpdates, {})).rejects.toThrow(/strict production/i);
    await expect(asAdmin.mutation(api.marketplace.seedSampleLawyers, {})).rejects.toThrow(/strict production/i);
    await expect(asAdmin.action(api.seed.loadDemoCorpus, {})).rejects.toThrow(/strict production/i);
    delete process.env.PRODUCTION_STRICT;

    // DISABLE_LEGACY_ADMIN_KEY blocks shared static key while preserving Admin email access
    process.env.DISABLE_LEGACY_ADMIN_KEY = "true";
    await expect(
      t.query(api.admin.getAdminOverview, { adminKey: "phase30-admin-secret" }),
    ).rejects.toThrow(/disabled/i);
    const overview = await asAdmin.query(api.admin.getAdminOverview, {});
    expect(overview).toBeTruthy();
    delete process.env.DISABLE_LEGACY_ADMIN_KEY;
  });

  test("enforces Citizen chat authentication, cross-user session/consent isolation, and verified-only lead inbox", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "phase30-admin-secret";

    const { userA, userB, pendingAdv, verifiedAdv } = await t.run(async (ctx) => {
      const a = await ctx.db.insert("users", { email: "a@citizen.test", name: "User A" });
      const b = await ctx.db.insert("users", { email: "b@citizen.test", name: "User B" });
      const pAdv = await ctx.db.insert("users", { email: "p@adv.test", name: "Pending Adv" });
      const vAdv = await ctx.db.insert("users", { email: "v@adv.test", name: "Verified Adv" });
      return { userA: a, userB: b, pendingAdv: pAdv, verifiedAdv: vAdv };
    });

    const asA = t.withIdentity({ subject: `${userA}|sa` });
    const asB = t.withIdentity({ subject: `${userB}|sb` });
    const asPendingAdv = t.withIdentity({ subject: `${pendingAdv}|spa` });
    const asVerifiedAdv = t.withIdentity({ subject: `${verifiedAdv}|sva` });

    await asA.mutation(api.accounts.completeRegistration, { accountType: "citizen", displayName: "User A" });
    await asB.mutation(api.accounts.completeRegistration, { accountType: "citizen", displayName: "User B" });
    await asPendingAdv.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Pending Adv",
      bciEnrolmentNo: "D/1111/2021",
      stateBarCouncil: "Bar Council of Delhi",
    });
    await asVerifiedAdv.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Verified Adv",
      bciEnrolmentNo: "D/2222/2018",
      stateBarCouncil: "Bar Council of Delhi",
    });

    // User A creates a chat session
    const chatRes = await asA.action(api.chat.respond, {
      history: [],
      message: "My security deposit was withheld",
    });

    // Advocates cannot invoke citizen chat.respond
    await expect(
      asVerifiedAdv.action(api.chat.respond, { history: [], message: "Test" }),
    ).rejects.toThrow(/client accounts only/i);

    // IDOR: User B CANNOT continue or overwrite User A's session
    await expect(
      asB.action(api.chat.respond, {
        sessionId: chatRes.sessionId,
        history: [],
        message: "Injected turn",
      }),
    ).rejects.toThrow(/Unauthorized/i);

    // IDOR: User B CANNOT grant consent on User A's session
    await expect(
      asB.action(api.chat.grantConsent, {
        sessionId: chatRes.sessionId,
        contactName: "Spoof",
        contactPhone: "0000000000",
      }),
    ).rejects.toThrow(/Unauthorized/i);

    // User B cannot delete or rename User A's session
    await expect(
      asB.mutation(api.chat.deleteSession, { sessionId: chatRes.sessionId }),
    ).rejects.toThrow(/not found/i);

    // User A consents legitimately
    await asA.action(api.chat.grantConsent, {
      sessionId: chatRes.sessionId,
      contactName: "User A",
      contactPhone: "9810000001",
    });

    // Unverified advocate blocked from reading consented citizen leads
    await expect(asPendingAdv.query(api.chat.leads, {})).rejects.toThrow(/verification approval/i);

    // Admin approves Verified Adv -> leads visible
    const vProfile = await asVerifiedAdv.query(api.marketplace.myLawyerProfile, {});
    await t.mutation(api.admin.reviewLawyerProfile, {
      adminKey: "phase30-admin-secret",
      lawyerProfileId: vProfile!._id,
      decision: "approved",
    });
    const leads = await asVerifiedAdv.query(api.chat.leads, {});
    expect(leads.length).toBe(1);
    expect(leads[0].contactName).toBe("User A");
  });

  test("prevents KYC verification IDOR, self-verification, and cross-user role switching", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "phase30-admin-secret";

    const { citizenId, advAId, advBId } = await t.run(async (ctx) => {
      const c = await ctx.db.insert("users", { email: "c.kyc@example.com", name: "Citizen" });
      const aA = await ctx.db.insert("users", { email: "a1.kyc@example.com", name: "Adv A" });
      const aB = await ctx.db.insert("users", { email: "a2.kyc@example.com", name: "Adv B" });
      return { citizenId: c, advAId: aA, advBId: aB };
    });

    const asCitizen = t.withIdentity({ subject: `${citizenId}|sc` });
    const asAdvA = t.withIdentity({ subject: `${advAId}|sa1` });
    const asAdvB = t.withIdentity({ subject: `${advBId}|sa2` });

    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Citizen",
    });
    await asAdvA.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv A",
      bciEnrolmentNo: "R/1234/2020",
      stateBarCouncil: "Bar Council of Rajasthan",
    });
    await asAdvB.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv B",
      bciEnrolmentNo: "R/5678/2020",
      stateBarCouncil: "Bar Council of Rajasthan",
    });

    // Citizen cannot switch themselves into Advocate role via ensureProfile or completeRegistration
    await expect(asCitizen.mutation(api.accounts.ensureProfile, { accountType: "advocate" })).rejects.toThrow();
    await expect(
      asCitizen.mutation(api.accounts.completeRegistration, {
        accountType: "advocate",
        displayName: "Citizen",
        bciEnrolmentNo: "R/9999/2022",
        stateBarCouncil: "Bar Council of Delhi",
      }),
    ).rejects.toThrow(/already registered/i);

    // Adv A profile starts unverified and stays unverified after updates
    const lpA = await asAdvA.query(api.marketplace.myLawyerProfile, {});
    expect(lpA?.verified).toBe(false);
    expect(lpA?.verificationStatus).toBe("pending");

    // Adv B cannot run verification pipeline against Adv A's profile (IDOR blocked)
    await expect(
      asAdvB.action(api.barVerification.runAdvocateVerificationPipeline, {
        lawyerProfileId: lpA!._id,
      }),
    ).rejects.toThrow(/Forbidden/i);

    // Citizen cannot approve or reject Adv A
    await expect(
      asCitizen.mutation(api.admin.reviewLawyerProfile, {
        lawyerProfileId: lpA!._id,
        decision: "approved",
      }),
    ).rejects.toThrow();

    // Distributed rate-limit bucket rejects mismatched or unauthenticated userHint calls without sharedSecret
    await expect(
      asCitizen.mutation(api.rateLimits.consumeExtractUploadRateLimit, {
        clientIp: "198.51.100.1",
        userHint: String(advAId),
      }),
    ).rejects.toThrow(/mismatch/i);
    await expect(
      t.mutation(api.rateLimits.consumeExtractUploadRateLimit, {
        clientIp: "198.51.100.1",
      }),
    ).rejects.toThrow(/Authentication required/i);
  });

  test("blocks cross-firm IDOR across matter, hearing, billing, time, onboarding, calendar, and DMS operations in convex/practice.ts", async () => {
    const t = convexTest(schema, modules);

    const { advAId, advBId, firmAId, firmBId } = await t.run(async (ctx) => {
      const a = await ctx.db.insert("users", { email: "alpha@firm-a.in", name: "Alpha Counsel" });
      const b = await ctx.db.insert("users", { email: "beta@firm-b.in", name: "Beta Counsel" });
      for (const [uid, dn, em] of [
        [a, "Alpha Counsel", "alpha@firm-a.in"],
        [b, "Beta Counsel", "beta@firm-b.in"],
      ] as const) {
        await ctx.db.insert("userProfiles", {
          userId: uid,
          accountType: "advocate",
          roleCategory: "advocate",
          displayName: dn,
          email: em,
          onboardingComplete: true,
          createdAt: Date.now(),
        });
      }
      const fA = await ctx.db.insert("firms", { name: "Firm A", ownerUserId: a, plan: "pro" });
      const fB = await ctx.db.insert("firms", { name: "Firm B", ownerUserId: b, plan: "pro" });
      await ctx.db.insert("memberships", { userId: a, firmId: fA, role: "firm_admin", active: true });
      await ctx.db.insert("memberships", { userId: b, firmId: fB, role: "firm_admin", active: true });
      return { advAId: a, advBId: b, firmAId: fA, firmBId: fB };
    });

    const asFirmA = t.withIdentity({ subject: `${advAId}|fa` });
    const asFirmB = t.withIdentity({ subject: `${advBId}|fb` });

    const clientB = await asFirmB.mutation(api.crm.createClient, {
      firmId: firmBId,
      name: "Confidential Firm B Client",
      phone: "9899001122",
    });
    const matterB = await asFirmB.mutation(api.crm.createMatter, {
      firmId: firmBId,
      clientId: clientB,
      title: "Confidential Arbitration B",
      category: "Commercial",
      subcategory: "Arbitration",
      summaryText: "Privileged Firm B brief.",
    });
    const docB = await asFirmB.mutation(api.practice.addFirmDocument, {
      firmId: firmBId,
      matterId: matterB,
      clientId: clientB,
      title: "Firm B Exhibit",
      fileName: "exhibit-b.pdf",
      type: "Evidence",
    });

    // Firm A member passes own firmId + Firm B's matterId / clientId / parentDocId -> ALL must reject
    await expect(
      asFirmA.mutation(api.practice.createTask, {
        firmId: firmAId,
        matterId: matterB,
        title: "Cross-firm task",
        priority: "high",
      }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.query(api.practice.listFirmTasks, { firmId: firmAId, matterId: matterB }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.createHearing, {
        firmId: firmAId,
        matterId: matterB,
        hearingDate: "2027-02-15",
        courtName: "Injected Court",
        purpose: "Cross-firm hearing",
      }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.query(api.practice.listFirmHearings, { firmId: firmAId, matterId: matterB }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.addMatterNote, {
        firmId: firmAId,
        matterId: matterB,
        content: "Injected note",
      }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.sendMatterMessage, {
        firmId: firmAId,
        matterId: matterB,
        body: "Injected message",
      }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.createInvoice, {
        firmId: firmAId,
        matterId: matterB,
        title: "Injected Invoice",
        amountInr: 10000,
        taxInr: 1800,
        dueDate: "2027-02-01",
      }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.createInvoice, {
        firmId: firmAId,
        clientId: clientB,
        title: "Client-B Invoice",
        amountInr: 10000,
        taxInr: 1800,
        dueDate: "2027-02-01",
      }),
    ).rejects.toThrow(/Client does not belong to your firm/i);

    await expect(
      asFirmA.query(api.practice.listFirmInvoices, { firmId: firmAId, matterId: matterB }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.logTimeEntry, {
        firmId: firmAId,
        matterId: matterB,
        workType: "research",
        minutes: 30,
        billable: true,
        description: "Unauthorized entry",
        entryDate: "2027-01-10",
      }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.query(api.practice.listTimeEntries, { firmId: firmAId, matterId: matterB }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.submitClientOnboarding, {
        firmId: firmAId,
        clientId: clientB,
        matterType: "Arbitration",
        factsSummary: "IDOR attempt",
        checklistCompleted: ["ID", "Vakalatnama"],
      }),
    ).rejects.toThrow(/Client does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.createCalendarEvent, {
        firmId: firmAId,
        matterId: matterB,
        title: "Cross-firm date",
        eventType: "court_date",
        eventDate: "2027-02-20",
        reminderEnabled: false,
      }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    // Firm A creates its own valid matter, then tries attaching Firm B's clientId or docB as parentDocId
    const clientA = await asFirmA.mutation(api.crm.createClient, {
      firmId: firmAId,
      name: "Legit Firm A Client",
    });
    const matterA = await asFirmA.mutation(api.crm.createMatter, {
      firmId: firmAId,
      clientId: clientA,
      title: "Legit Matter A",
      category: "Civil",
      subcategory: "Recovery",
      summaryText: "Valid summary.",
    });

    await expect(
      asFirmA.mutation(api.practice.addFirmDocument, {
        firmId: firmAId,
        matterId: matterA,
        clientId: clientB,
        title: "Cross-firm client attachment",
        fileName: "a.pdf",
        type: "Notice",
      }),
    ).rejects.toThrow(/Client does not belong to your firm/i);

    await expect(
      asFirmA.mutation(api.practice.addFirmDocument, {
        firmId: firmAId,
        matterId: matterA,
        title: "Cross-firm parent doc",
        fileName: "a.pdf",
        type: "Notice",
        parentDocId: docB,
      }),
    ).rejects.toThrow(/Parent document does not belong to your firm/i);

    await expect(
      asFirmA.query(api.practice.listFirmDocuments, { firmId: firmAId, matterId: matterB }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    // Firm A cannot attach a firmDocuments record to Firm B's matter via firmAdmin.addFirmDocument
    await expect(
      asFirmA.mutation(api.firmAdmin.addFirmDocument, {
        firmId: firmAId,
        matterId: matterB,
        title: "Cross-firm Admin Doc",
        category: "Notice",
      }),
    ).rejects.toThrow(/Matter does not belong to your firm/i);

    // Firm A cannot assign Firm A's matter to Firm B's non-member advocate
    await expect(
      asFirmA.mutation(api.firmAdmin.assignMatterToAdvocate, {
        firmId: firmAId,
        matterId: matterA,
        assignedToUserId: advBId,
      }),
    ).rejects.toThrow(/active member of your firm/i);

    // Attaching a firmAdmin document to Firm A's own matter succeeds
    const legitFirmDocId = await asFirmA.mutation(api.firmAdmin.addFirmDocument, {
      firmId: firmAId,
      matterId: matterA,
      title: "Legitimate Firm A Precedent Note",
      category: "Brief",
    });
    expect(legitFirmDocId).toBeTruthy();

    // Verify Firm B's matter record was never modified by rejected hearing/updates
    const untouchedB = await t.run(async (ctx) => ctx.db.get(matterB));
    expect(untouchedB?.nextHearingDate).toBeUndefined();
    expect(untouchedB?.courtName).toBeUndefined();
  });

  test("secures recordAdminAccessAttempt, submitCorrectionOrRemovalRequest, citizenCases cascade/role checks, lawyerAssistant onboarding, and OCR IDOR", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "phase30-admin-secret";
    delete process.env.DISABLE_LEGACY_ADMIN_KEY;

    const { citizenId, citizen2Id, incompleteAdvId, advId, adminUserId } = await t.run(async (ctx) => {
      const c1 = await ctx.db.insert("users", { email: "c1.hard@example.com", name: "Citizen One" });
      const c2 = await ctx.db.insert("users", { email: "c2.hard@example.com", name: "Citizen Two" });
      const incAdv = await ctx.db.insert("users", { email: "inc.adv@example.com", name: "Incomplete Adv" });
      const a = await ctx.db.insert("users", { email: "adv.hard@example.com", name: "Verified Adv" });
      const adm = await ctx.db.insert("users", { email: "adm.hard@example.com", name: "Admin User" });

      await ctx.db.insert("userProfiles", {
        userId: incAdv,
        accountType: "advocate",
        roleCategory: "advocate",
        displayName: "Incomplete Adv",
        email: "inc.adv@example.com",
        onboardingComplete: false,
        createdAt: Date.now(),
      });
      await ctx.db.insert("adminAccounts", {
        email: "adm.hard@example.com",
        name: "Admin User",
        role: "super_admin",
        mfaRequired: false,
        active: true,
        createdBy: "system",
        createdAt: Date.now(),
      });
      return { citizenId: c1, citizen2Id: c2, incompleteAdvId: incAdv, advId: a, adminUserId: adm };
    });

    const asCit1 = t.withIdentity({ subject: `${citizenId}|h1` });
    const asCit2 = t.withIdentity({ subject: `${citizen2Id}|h2` });
    const asIncAdv = t.withIdentity({ subject: `${incompleteAdvId}|hia` });
    const asAdv = t.withIdentity({ subject: `${advId}|ha` });
    const asAdmin = t.withIdentity({ subject: `${adminUserId}|hadm` });

    await asCit1.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Citizen One",
    });
    await asCit2.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Citizen Two",
    });
    await asAdv.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Verified Adv",
      bciEnrolmentNo: "D/7777/2020",
      stateBarCouncil: "Bar Council of Delhi",
    });

    // 1. recordAdminAccessAttempt: blocks anonymous & non-admin success forgery, throttles blocked logs
    await expect(
      t.mutation(api.admin.recordAdminAccessAttempt, {
        status: "blocked",
        detail: "Anonymous spam attempt",
      }),
    ).rejects.toThrow(/Not authenticated|Sign in/i);

    await expect(
      asCit1.mutation(api.admin.recordAdminAccessAttempt, {
        status: "success",
        detail: "Forged admin unlock",
      }),
    ).rejects.toThrow(/Invalid Admin Verification Key|Unauthorized/i);

    const forgedEvents = await t.run(async (ctx) =>
      ctx.db.query("loginEvents").collect(),
    );
    expect(forgedEvents.some((e) => e.eventType === "admin_unlock")).toBe(false);

    for (let i = 0; i < 5; i++) {
      await asCit1.mutation(api.admin.recordAdminAccessAttempt, {
        status: "blocked",
        detail: `Wrong admin key attempt ${i + 1}`,
      });
    }
    await expect(
      asCit1.mutation(api.admin.recordAdminAccessAttempt, {
        status: "blocked",
        detail: "Flood attempt 6",
      }),
    ).rejects.toThrow(/Too many blocked admin access logs/i);

    const adminLogRes = await asAdmin.mutation(api.admin.recordAdminAccessAttempt, {
      status: "success",
      detail: "Admin console opened via verified email",
    });
    expect(adminLogRes.ok).toBe(true);

    // 2. submitCorrectionOrRemovalRequest: requires onboarding, validates, deduplicates & rate-limits
    await expect(
      t.mutation(api.publicDiscovery.submitCorrectionOrRemovalRequest, {
        advocateName: "Adv. External Counsel",
        requestType: "correction",
        requesterEmail: "adv@example.com",
        requestedChanges: "Update chamber city",
        reason: "Moved practice location",
      }),
    ).rejects.toThrow(/Not authenticated|Sign in/i);

    await expect(
      asIncAdv.mutation(api.publicDiscovery.submitCorrectionOrRemovalRequest, {
        advocateName: "Adv. External Counsel",
        requestType: "correction",
        requesterEmail: "adv@example.com",
        requestedChanges: "Update chamber city",
        reason: "Moved practice location",
      }),
    ).rejects.toThrow(/Account setup incomplete/i);

    await expect(
      asCit1.mutation(api.publicDiscovery.submitCorrectionOrRemovalRequest, {
        advocateName: "Adv. External Counsel",
        requestType: "correction",
        requesterEmail: "bad-email",
        requestedChanges: "Update chamber city",
        reason: "Moved practice location",
      }),
    ).rejects.toThrow(/Valid advocate name/i);

    const reqOk = await asCit1.mutation(api.publicDiscovery.submitCorrectionOrRemovalRequest, {
      advocateName: "Adv. External Counsel",
      requestType: "correction",
      requesterEmail: "adv.external@example.com",
      requestedChanges: "Update practice city from Jaipur to Delhi",
      reason: "Relocated chamber practice in 2026",
    });
    expect(reqOk.ok).toBe(true);

    // Duplicate open request rejected
    await expect(
      asCit1.mutation(api.publicDiscovery.submitCorrectionOrRemovalRequest, {
        advocateName: "Adv. External Counsel",
        requestType: "correction",
        requesterEmail: "adv.external@example.com",
        requestedChanges: "Duplicate request details",
        reason: "Duplicate reason text",
      }),
    ).rejects.toThrow(/already under review/i);

    // Additional distinct requests hit durable rate limit on 4th submission
    await asCit1.mutation(api.publicDiscovery.submitCorrectionOrRemovalRequest, {
      advocateName: "Adv. Second Counsel",
      requestType: "removal",
      requesterEmail: "adv.two@example.com",
      requestedChanges: "Remove listing completely",
      reason: "Retired from practice",
    });
    await asCit1.mutation(api.publicDiscovery.submitCorrectionOrRemovalRequest, {
      advocateName: "Adv. Third Counsel",
      requestType: "removal",
      requesterEmail: "adv.three@example.com",
      requestedChanges: "Remove listing completely",
      reason: "Retired from practice",
    });
    await expect(
      asCit1.mutation(api.publicDiscovery.submitCorrectionOrRemovalRequest, {
        advocateName: "Adv. Fourth Counsel",
        requestType: "removal",
        requesterEmail: "adv.four@example.com",
        requestedChanges: "Remove listing completely",
        reason: "Should hit 3 per 15m limit",
      }),
    ).rejects.toThrow(/Too many correction or removal requests/i);

    // 3. lawyerAssistant rejects incomplete onboarding advocate
    await expect(
      asIncAdv.action(api.lawyerAssistant.ask, {
        mode: "research",
        prompt: "Summarize Section 482 BNSS bail parameters",
      }),
    ).rejects.toThrow(/Completed Advocate registration required/i);

    // 4. citizenCases: explainCaseWithAi/askCaseAssistant enforce Citizen role + deleteCase cascades child records & storage
    const caseId = await asCit1.mutation(api.citizenCases.createCase, {
      title: "Tenancy Deposit Recovery",
      category: "Property / Tenancy",
      description: "Security deposit withheld despite vacating flat.",
    });
    await asCit1.mutation(api.citizenCases.addCaseHearing, {
      caseId,
      hearingDate: "2027-03-10",
      courtName: "Saket Civil Court",
      purpose: "Notice & Appearance",
    });
    const fakeVaultStorageId = await t.run(async (ctx) =>
      ctx.storage.store(new Blob(["vault-evidence"], { type: "text/plain" })),
    );
    await asCit1.mutation(api.citizenCases.addVaultDoc, {
      caseId,
      title: "Rent Agreement",
      folder: "notices",
      fileName: "rent.pdf",
      storageId: fakeVaultStorageId,
      extractedPreview: "Clause 9 security deposit refund within 15 days.",
    });

    await expect(
      asAdv.action(api.citizenCases.explainCaseWithAi, { caseId }),
    ).rejects.toThrow(/Client \/ Citizen access required/i);
    await expect(
      asAdv.action(api.citizenCases.askCaseAssistant, { caseId, question: "What next?" }),
    ).rejects.toThrow(/Client \/ Citizen access required/i);

    await asCit1.mutation(api.citizenCases.deleteCase, { caseId });
    const remainingChildren = await t.run(async (ctx) => {
      const h = await ctx.db
        .query("citizenCaseHearings")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .collect();
      const e = await ctx.db
        .query("citizenCaseEvents")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .collect();
      const d = await ctx.db
        .query("citizenVaultDocs")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .collect();
      const blobUrl = await ctx.storage.getUrl(fakeVaultStorageId);
      return { hearings: h.length, events: e.length, docs: d.length, blobUrl };
    });
    expect(remainingChildren.hearings).toBe(0);
    expect(remainingChildren.events).toBe(0);
    expect(remainingChildren.docs).toBe(0);
    expect(remainingChildren.blobUrl).toBeNull();

    // 5. ocrQueue: blocks incomplete onboarding and blocks cross-user runServerOcrSummaryPass IDOR
    await expect(
      asIncAdv.mutation(api.ocrQueue.createOcrJob, {
        fileName: "scan.pdf",
        totalPages: 4,
      }),
    ).rejects.toThrow(/Account setup incomplete/i);

    const ocrJobId = await asCit1.mutation(api.ocrQueue.createOcrJob, {
      fileName: "cit1-scan.pdf",
      totalPages: 2,
    });
    await expect(
      asCit2.action(api.ocrQueue.runServerOcrSummaryPass, {
        jobId: ocrJobId,
        extractedText: "Attempt to bind OCR summary pass to Citizen One jobId",
      }),
    ).rejects.toThrow(/OCR job not found/i);
  });

  test("hardens public contact form (validation, bounds, dedup, rate limiting), strict demo blocks, and auth/onboarding guards", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "phase30-admin-secret";

    // 1. Contact form validation, oversized payload, duplicate spam & rate limiting
    await expect(
      t.mutation(api.contact.submitMessage, {
        name: "A",
        email: "user@example.com",
        userType: "citizen",
        subject: "Help",
        message: "Valid message body text here.",
      }),
    ).rejects.toThrow(/valid name/i);

    await expect(
      t.mutation(api.contact.submitMessage, {
        name: "Priya Sharma",
        email: "not-an-email",
        userType: "citizen",
        subject: "Verification Question",
        message: "Valid message body text here.",
      }),
    ).rejects.toThrow(/valid email/i);

    await expect(
      t.mutation(api.contact.submitMessage, {
        name: "Priya Sharma",
        email: "priya@example.com",
        userType: "citizen",
        subject: "Oversized message",
        message: "X".repeat(4001),
      }),
    ).rejects.toThrow(/between 10 and 4000/i);

    // Valid public submission succeeds & normalizes email
    const okRes = await t.mutation(api.contact.submitMessage, {
      name: "Priya Sharma",
      email: "Priya.Sharma@Example.COM ",
      phone: "+91 9811223344",
      userType: "citizen",
      subject: "Account verification help",
      message: "Hello team, I need assistance checking my Bar Council status.",
    });
    expect(okRes.ok).toBe(true);

    // Exact duplicate within 10 minutes is rejected
    await expect(
      t.mutation(api.contact.submitMessage, {
        name: "Priya Sharma",
        email: "priya.sharma@example.com",
        userType: "citizen",
        subject: "Account verification help",
        message: "Hello team, I need assistance checking my Bar Council status.",
      }),
    ).rejects.toThrow(/already received recently/i);

    // Distinct valid submissions hit rate limit on 4th attempt within 15 minutes
    await t.mutation(api.contact.submitMessage, {
      name: "Priya Sharma",
      email: "priya.sharma@example.com",
      userType: "citizen",
      subject: "Second inquiry",
      message: "Follow-up message number two regarding profile status.",
    });
    await t.mutation(api.contact.submitMessage, {
      name: "Priya Sharma",
      email: "priya.sharma@example.com",
      userType: "citizen",
      subject: "Third inquiry",
      message: "Follow-up message number three regarding support ticket.",
    });
    await expect(
      t.mutation(api.contact.submitMessage, {
        name: "Priya Sharma",
        email: "priya.sharma@example.com",
        userType: "citizen",
        subject: "Fourth spam burst",
        message: "Fourth distinct submission within 15 minutes should be rate limited.",
      }),
    ).rejects.toThrow(/Too many contact submissions/i);

    // 2. NEXT_PUBLIC_PRODUCTION_STRICT blocks all 5 demo seeders consistently
    process.env.NEXT_PUBLIC_PRODUCTION_STRICT = "true";
    await expect(
      t.mutation(api.marketplace.seedSampleLawyers, { adminKey: "phase30-admin-secret" }),
    ).rejects.toThrow(/strict production/i);
    await expect(
      t.mutation(api.publicDiscovery.seedDemoPublicSourcesAndListings, { adminKey: "phase30-admin-secret" }),
    ).rejects.toThrow(/strict production/i);
    await expect(
      t.mutation(api.updates.seedDemoUpdates, { adminKey: "phase30-admin-secret" }),
    ).rejects.toThrow(/strict production/i);
    await expect(
      t.action(api.seed.loadDemoCorpus, { adminKey: "phase30-admin-secret" }),
    ).rejects.toThrow(/strict production/i);
    await expect(
      t.mutation(api.admin.seedSampleBarCouncilRolls, { adminKey: "phase30-admin-secret" }),
    ).rejects.toThrow(/strict production/i);
    delete process.env.NEXT_PUBLIC_PRODUCTION_STRICT;

    // 3. Login throttle reset bypass prevention + bookingMessages/billing/chat onboarding enforcement
    const { victimId, attackerId, incompleteId } = await t.run(async (ctx) => {
      const vId = await ctx.db.insert("users", { email: "victim@example.com", name: "Victim" });
      const aId = await ctx.db.insert("users", { email: "attacker@example.com", name: "Attacker" });
      const incId = await ctx.db.insert("users", { email: "inc.t3@example.com", name: "Incomplete" });
      return { victimId: vId, attackerId: aId, incompleteId: incId };
    });

    const asVictim = t.withIdentity({ subject: `${victimId}|v1` });
    const asAttacker = t.withIdentity({ subject: `${attackerId}|a1` });
    const asIncomplete = t.withIdentity({ subject: `${incompleteId}|i1` });

    // Unauthenticated & mismatched email callers cannot reset victim's login throttle
    await expect(
      t.mutation(api.security.checkLoginThrottleAndRecordFailure, {
        email: "victim@example.com",
        outcome: "succeeded",
      }),
    ).rejects.toThrow(/Authentication required/i);
    await expect(
      asAttacker.mutation(api.security.checkLoginThrottleAndRecordFailure, {
        email: "victim@example.com",
        outcome: "succeeded",
      }),
    ).rejects.toThrow(/email mismatch/i);
    await asVictim.mutation(api.security.checkLoginThrottleAndRecordFailure, {
      email: "victim@example.com",
      outcome: "succeeded",
    });

    // Incomplete-onboarding user rejected on bookingMessages, billing, and chat session actions
    await expect(
      asIncomplete.mutation(api.bookingMessages.generateChatAttachmentUrl, {}),
    ).rejects.toThrow(/Account setup incomplete/i);
    await expect(
      asIncomplete.mutation(api.billing.activateFreePlanDirect, {}),
    ).rejects.toThrow(/Account setup incomplete/i);
  });
});
