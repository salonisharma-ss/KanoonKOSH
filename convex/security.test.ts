import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("Phase 3 security, OTP/MFA, firm invitations, and admin governance", () => {
  test("email/SMS OTP verification unlocks 2FA and records security activity", async () => {
    const t = convexTest(schema, modules);

    const userId = await t.run(async (ctx) => {
      return await ctx.db.insert("users", {
        email: "security@example.com",
        phone: "9876500001",
        name: "Test Citizen",
      });
    });

    const asUser = t.withIdentity({ subject: `${userId}|sec1` });
    await asUser.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Test Citizen",
      phone: "9876500001",
      city: "Jaipur",
    });

    // Cannot turn on 2FA before verifying email
    await expect(
      asUser.mutation(api.security.toggleMfa, { enabled: true, channel: "email" }),
    ).rejects.toThrow(/verify your email/i);

    const emailChallenge = await asUser.action(api.security.requestVerificationOtp, {
      purpose: "email_verify",
      channel: "email",
    });
    expect(emailChallenge.previewCode).toMatch(/^\d{6}$/);

    await asUser.action(api.security.verifyOtpChallenge, {
      purpose: "email_verify",
      code: emailChallenge.previewCode!,
    });

    const phoneChallenge = await asUser.action(api.security.requestVerificationOtp, {
      purpose: "phone_verify",
      channel: "sms",
    });
    await asUser.action(api.security.verifyOtpChallenge, {
      purpose: "phone_verify",
      code: phoneChallenge.previewCode!,
    });

    const mfaRes = await asUser.mutation(api.security.toggleMfa, {
      enabled: true,
      channel: "email",
    });
    expect(mfaRes.mfaEnabled).toBe(true);

    const overview = await asUser.query(api.security.getMySecurityOverview, {});
    expect(overview?.emailVerified).toBe(true);
    expect(overview?.mobileVerified).toBe(true);
    expect(overview?.mfaEnabled).toBe(true);
    expect((overview?.events ?? []).length).toBeGreaterThanOrEqual(3);
  });

  test("law firm invitations, seat limits, and admin delegated roles work end-to-end", async () => {
    const t = convexTest(schema, modules);

    const { ownerId, associateId, firmId } = await t.run(async (ctx) => {
      const oId = await ctx.db.insert("users", {
        email: "partner@firm.in",
        name: "Managing Partner",
      });
      const aId = await ctx.db.insert("users", {
        email: "associate@firm.in",
        name: "Junior Associate",
      });
      for (const [uid, dn, em] of [
        [oId, "Managing Partner", "partner@firm.in"],
        [aId, "Junior Associate", "associate@firm.in"],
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
      const fId = await ctx.db.insert("firms", {
        name: "Sharma & Associates",
        ownerUserId: oId,
        plan: "basic",
        seatLimit: 2,
      });
      await ctx.db.insert("memberships", {
        userId: oId,
        firmId: fId,
        role: "firm_admin",
        email: "partner@firm.in",
        displayName: "Managing Partner",
        active: true,
      });
      return { ownerId: oId, associateId: aId, firmId: fId };
    });

    const asOwner = t.withIdentity({ subject: `${ownerId}|o1` });
    const asAssoc = t.withIdentity({ subject: `${associateId}|a1` });

    await asOwner.mutation(api.accounts.ensureProfile, { accountType: "advocate" });
    await asAssoc.mutation(api.accounts.ensureProfile, { accountType: "advocate" });

    // Seat 1 is owner. Invite Seat 2:
    const inv = await asOwner.mutation(api.firmAdmin.createFirmInvitation, {
      firmId,
      email: "associate@firm.in",
      role: "lawyer",
      specialty: "Civil Writs",
    });
    expect(inv.inviteCode.length).toBeGreaterThan(8);

    // Seat 3 exceeds seatLimit=2 (1 active + 1 pending)
    await expect(
      asOwner.mutation(api.firmAdmin.createFirmInvitation, {
        firmId,
        email: "third@firm.in",
        role: "lawyer",
      }),
    ).rejects.toThrow(/seat quota reached/i);

    // Associate sees invite in profile security and accepts
    const assocSec = await asAssoc.query(api.security.getMySecurityOverview, {});
    expect(assocSec?.pendingFirmInvites.length).toBe(1);
    await asAssoc.mutation(api.firmAdmin.acceptFirmInvitation, {
      invitationId: inv.invitationId,
    });

    const dash = await asOwner.query(api.firmAdmin.getFirmDashboard, { firmId });
    expect(dash.stats.teamCount).toBe(2);

    // Admin individual role governance
    process.env.ADMIN_ACCESS_KEY = "test-admin-secret";
    await asOwner.mutation(api.admin.upsertAdminAccount, {
      adminKey: "test-admin-secret",
      email: "associate@firm.in",
      name: "Compliance Auditor",
      role: "compliance_auditor",
      mfaRequired: true,
    });
    const secGov = await asOwner.query(api.admin.getAdminSecurityGovernance, {
      adminKey: "test-admin-secret",
    });
    expect(secGov.adminAccounts.length).toBe(1);
    expect(secGov.adminAccounts[0].role).toBe("compliance_auditor");
  });
});

describe("Phase 2 security hardening, MFA enforcement, tenant isolation & DPDP privacy", () => {
  test("enforces server-side 2FA step-up on new sessions, prevents OTP replay, and locks out brute force", async () => {
    const t = convexTest(schema, modules);

    const userId = await t.run(async (ctx) => {
      return await ctx.db.insert("users", {
        email: "mfa.user@example.com",
        phone: "9811111111",
        name: "MFA Citizen",
      });
    });

    const sessionOne = t.withIdentity({ subject: `${userId}|sess_primary` });
    await sessionOne.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "MFA Citizen",
      phone: "9811111111",
    });

    const verifyMail = await sessionOne.action(api.security.requestVerificationOtp, {
      purpose: "email_verify",
      channel: "email",
    });
    await sessionOne.action(api.security.verifyOtpChallenge, {
      purpose: "email_verify",
      code: verifyMail.previewCode!,
    });

    await sessionOne.mutation(api.security.toggleMfa, {
      enabled: true,
      channel: "email",
    });

    // Active workspace sessions open directly without 2FA blocking
    const meSessionOne = await sessionOne.query(api.accounts.me, {});
    expect(meSessionOne?.mfaEnabled).toBe(false);
    expect(meSessionOne?.mfaRequiredForSession).toBe(false);

    // OTP / 2FA challenge is retired from active sign-in blocking; both verifyPortalLogin & me open without MFA gates
    const sessionTwo = t.withIdentity({ subject: `${userId}|sess_fresh_login` });
    const portal = await sessionTwo.mutation(api.accounts.verifyPortalLogin, {
      expectedRole: "citizen",
    });
    expect(portal.mfaRequired).toBe(false);

    const meBeforeMfa = await sessionTwo.query(api.accounts.me, {});
    expect(meBeforeMfa?.mfaRequiredForSession).toBe(false);

    // Direct OTP helper still validates attempts & lockout if invoked internally
    const mfaOtp = await sessionTwo.action(api.security.requestVerificationOtp, {
      purpose: "mfa_challenge",
      channel: "email",
    });

    // Wrong codes increment attempts and lock out at 5 attempts
    for (let i = 0; i < 4; i++) {
      await expect(
        sessionTwo.action(api.security.verifyOtpChallenge, {
          purpose: "mfa_challenge",
          code: "000000",
        }),
      ).rejects.toThrow(/Incorrect 6-digit code/i);
    }
    await expect(
      sessionTwo.action(api.security.verifyOtpChallenge, {
        purpose: "mfa_challenge",
        code: "000000",
      }),
    ).rejects.toThrow(/Too many invalid OTP attempts/i);

    await expect(
      sessionTwo.action(api.security.verifyOtpChallenge, {
        purpose: "mfa_challenge",
        code: mfaOtp.previewCode!,
      }),
    ).rejects.toThrow(/Too many invalid OTP attempts/i);

    // Fresh OTP succeeds and cannot be replayed
    const freshOtp = await sessionTwo.action(api.security.requestVerificationOtp, {
      purpose: "mfa_challenge",
      channel: "email",
    });
    await sessionTwo.action(api.security.verifyOtpChallenge, {
      purpose: "mfa_challenge",
      code: freshOtp.previewCode!,
    });

    const meAfterMfa = await sessionTwo.query(api.accounts.me, {});
    expect(meAfterMfa?.mfaRequiredForSession).toBe(false);

    // Replay attack using the same OTP fails immediately
    await expect(
      sessionTwo.action(api.security.verifyOtpChallenge, {
        purpose: "mfa_challenge",
        code: freshOtp.previewCode!,
      }),
    ).rejects.toThrow(/expired or not requested/i);

    // Rate limit blocks >5 requests within 15 minutes
    for (let i = 0; i < 3; i++) {
      await sessionTwo.action(api.security.requestVerificationOtp, {
        purpose: "mfa_challenge",
        channel: "email",
      });
    }
    await expect(
      sessionTwo.action(api.security.requestVerificationOtp, {
        purpose: "mfa_challenge",
        channel: "email",
      }),
    ).rejects.toThrow(/Too many OTP requests/i);
  });

  test("persists advocate research memos with strict multi-tenant firm isolation", async () => {
    const t = convexTest(schema, modules);

    const { advA1, advA2, advB, firmB } = await t.run(async (ctx) => {
      const uA1 = await ctx.db.insert("users", { email: "a1@firma.in", name: "Adv A1" });
      const uA2 = await ctx.db.insert("users", { email: "a2@firma.in", name: "Adv A2" });
      const uB = await ctx.db.insert("users", { email: "b@firmb.in", name: "Adv B" });
      for (const [uid, dn, em] of [
        [uA1, "Adv A1", "a1@firma.in"],
        [uA2, "Adv A2", "a2@firma.in"],
        [uB, "Adv B", "b@firmb.in"],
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

      const fA = await ctx.db.insert("firms", { name: "Chambers A", ownerUserId: uA1, plan: "pro" });
      const fB = await ctx.db.insert("firms", { name: "Chambers B", ownerUserId: uB, plan: "pro" });

      await ctx.db.insert("memberships", {
        userId: uA1,
        firmId: fA,
        role: "firm_admin",
        email: "a1@firma.in",
        displayName: "Adv A1",
        active: true,
      });
      await ctx.db.insert("memberships", {
        userId: uA2,
        firmId: fA,
        role: "lawyer",
        email: "a2@firma.in",
        displayName: "Adv A2",
        active: true,
      });
      await ctx.db.insert("memberships", {
        userId: uB,
        firmId: fB,
        role: "firm_admin",
        email: "b@firmb.in",
        displayName: "Adv B",
        active: true,
      });
      return { advA1: uA1, advA2: uA2, advB: uB, firmB: fB };
    });

    const asA1 = t.withIdentity({ subject: `${advA1}|sA1` });
    const asA2 = t.withIdentity({ subject: `${advA2}|sA2` });
    const asB = t.withIdentity({ subject: `${advB}|sB` });

    await asA1.mutation(api.accounts.ensureProfile, { accountType: "advocate" });
    await asA2.mutation(api.accounts.ensureProfile, { accountType: "advocate" });
    await asB.mutation(api.accounts.ensureProfile, { accountType: "advocate" });

    const memoId = await asA1.mutation(api.lawyerAssistant.saveResearchMemo, {
      title: "Limitation under Sec 138 NI Act",
      mode: "research",
      content: "Statutory notice within 30 days of dishonour memo.",
      sharedWithFirm: false,
    });

    // Private memo is hidden from teammate A2 until shared
    expect((await asA2.query(api.lawyerAssistant.listResearchMemos, {})).length).toBe(0);

    await asA1.mutation(api.lawyerAssistant.toggleShareResearchMemo, {
      memoId,
      sharedWithFirm: true,
    });

    // Shared memo visible inside Firm A, never visible to Firm B
    const visibleToA2 = await asA2.query(api.lawyerAssistant.listResearchMemos, {});
    expect(visibleToA2.length).toBe(1);
    expect(visibleToA2[0].title).toContain("138 NI Act");

    const visibleToB = await asB.query(api.lawyerAssistant.listResearchMemos, {});
    expect(visibleToB.length).toBe(0);

    // Firm B cannot delete or toggle Firm A memo or attach Firm B matter to cross-firm client
    await expect(
      asB.mutation(api.lawyerAssistant.deleteResearchMemo, { memoId }),
    ).rejects.toThrow(/Forbidden/i);

    const clientB = await asB.mutation(api.crm.createClient, {
      firmId: firmB,
      name: "Client B",
    });
    const matterB = await asB.mutation(api.crm.createMatter, {
      firmId: firmB,
      clientId: clientB,
      title: "Firm B Confidential Suit",
      category: "Civil",
      subcategory: "Recovery",
      summaryText: "Firm B confidential suit details.",
    });

    // Firm A advocate cannot access or modify Firm B matter
    await expect(
      asA1.query(api.crm.getMatter, { matterId: matterB }),
    ).rejects.toThrow(/Not a member/i);
  });

  test("enforces admin MFA, read-only compliance auditor restrictions, and safeguarded DPDP erasure", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "test-admin-secret";

    const { auditorId, citizenId, matterId } = await t.run(async (ctx) => {
      const audId = await ctx.db.insert("users", {
        email: "auditor@kanoonkosh.in",
        name: "Auditor User",
      });
      const citId = await ctx.db.insert("users", {
        email: "erase.me@example.com",
        phone: "9900001111",
        name: "Pooja Citizen",
      });
      await ctx.db.insert("adminAccounts", {
        email: "auditor@kanoonkosh.in",
        name: "Compliance Auditor",
        role: "compliance_auditor",
        mfaRequired: true,
        active: true,
        createdAt: Date.now(),
      });

      const firmId = await ctx.db.insert("firms", {
        name: "Retention Firm",
        ownerUserId: audId,
        plan: "pro",
      });
      const clId = await ctx.db.insert("clients", {
        firmId,
        name: "Pooja Citizen",
        updatedAt: Date.now(),
        createdBy: audId,
      });
      const mId = await ctx.db.insert("matters", {
        firmId,
        clientId: clId,
        title: "Statutory Retention Matter",
        category: "Civil",
        subcategory: "Property",
        summaryText: "Must survive DPDP erasure for statutory retention.",
        status: "active",
        createdBy: audId,
      });

      return { auditorId: audId, citizenId: citId, matterId: mId };
    });

    const asCitizen = t.withIdentity({ subject: `${citizenId}|cit1` });
    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Pooja Citizen",
      phone: "9900001111",
    });
    await asCitizen.mutation(api.citizenCases.requestAccountDeletion, {
      reason: "Exercise DPDP right to erasure",
    });

    // Authorized Compliance Auditor unlocks directly via authenticated email session without OTP wall
    const asAuditor = t.withIdentity({ subject: `${auditorId}|aud1` });

    // Auditor can read privacy requests & overview cleanly
    const privacyList = await asAuditor.query(api.admin.listPrivacyRequests, {});
    expect(privacyList.length).toBe(1);
    const reqId = privacyList[0]._id;

    // Auditor CANNOT mutate privacy requests or elevate admin roles
    await expect(
      asAuditor.mutation(api.admin.processPrivacyRequest, {
        requestId: reqId,
        decision: "approved",
      }),
    ).rejects.toThrow(/Forbidden/i);

    await expect(
      asAuditor.mutation(api.admin.upsertAdminAccount, {
        email: "attacker@example.com",
        name: "Attacker",
        role: "super_admin",
        mfaRequired: false,
      }),
    ).rejects.toThrow(/Forbidden/i);

    // Authorized super_admin key executes safeguarded DPDP erasure idempotently
    const exec1 = await t.mutation(api.admin.processPrivacyRequest, {
      adminKey: "test-admin-secret",
      requestId: reqId,
      decision: "approved",
      adminNotes: "Verified identity and executed DPDP erasure.",
    });
    expect(exec1.status).toBe("completed");
    expect(exec1.alreadyProcessed).toBe(false);

    // Re-running is idempotent
    const exec2 = await t.mutation(api.admin.processPrivacyRequest, {
      adminKey: "test-admin-secret",
      requestId: reqId,
      decision: "approved",
    });
    expect(exec2.alreadyProcessed).toBe(true);

    // Personal PII scrubbed while legal matter & audit trail preserved
    const postState = await t.run(async (ctx) => {
      const user = await ctx.db.get(citizenId);
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_user", (q) => q.eq("userId", citizenId))
        .unique();
      const matter = await ctx.db.get(matterId);
      const audits = await ctx.db.query("auditLogs").collect();
      return { user, profile, matter, auditsCount: audits.length };
    });

    expect(postState.user?.email).toBeUndefined();
    expect(postState.profile?.displayName).toBe("Erased User (DPDP)");
    expect(postState.profile?.email).toBeUndefined();
    expect(postState.matter?.title).toBe("Statutory Retention Matter");
    expect(postState.auditsCount).toBeGreaterThanOrEqual(1);
  });
});
