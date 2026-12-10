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

    await asUser.mutation(api.security.verifyOtpChallenge, {
      purpose: "email_verify",
      code: emailChallenge.previewCode!,
    });

    const phoneChallenge = await asUser.action(api.security.requestVerificationOtp, {
      purpose: "phone_verify",
      channel: "sms",
    });
    await asUser.mutation(api.security.verifyOtpChallenge, {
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
