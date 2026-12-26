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
});
