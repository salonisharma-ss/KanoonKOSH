import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("Advocate Practice Management, Drafting, Firm Permissions & Auth Edge Cases", () => {
  test("executes CRM, matter workflow, tasks, calendar, DMS, drafting, invoices & time tracking with firm isolation", async () => {
    const t = convexTest(schema, modules);

    const { partnerId, associateId, outsiderId, firmId, otherFirmId } = await t.run(async (ctx) => {
      const p = await ctx.db.insert("users", { email: "partner@apexlaw.in", name: "Senior Partner" });
      const a = await ctx.db.insert("users", { email: "assoc@apexlaw.in", name: "Associate Counsel" });
      const o = await ctx.db.insert("users", { email: "other@rival.in", name: "Rival Advocate" });

      for (const [uid, dn, em] of [
        [p, "Senior Partner", "partner@apexlaw.in"],
        [a, "Associate Counsel", "assoc@apexlaw.in"],
        [o, "Rival Advocate", "other@rival.in"],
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

      const f1 = await ctx.db.insert("firms", { name: "Apex Law Chambers", ownerUserId: p, plan: "pro" });
      const f2 = await ctx.db.insert("firms", { name: "Rival Chambers", ownerUserId: o, plan: "basic" });

      await ctx.db.insert("memberships", {
        userId: p,
        firmId: f1,
        role: "firm_admin",
        email: "partner@apexlaw.in",
        displayName: "Senior Partner",
        active: true,
      });
      await ctx.db.insert("memberships", {
        userId: a,
        firmId: f1,
        role: "lawyer",
        email: "assoc@apexlaw.in",
        displayName: "Associate Counsel",
        active: true,
      });
      await ctx.db.insert("memberships", {
        userId: o,
        firmId: f2,
        role: "firm_admin",
        email: "other@rival.in",
        displayName: "Rival Advocate",
        active: true,
      });

      return { partnerId: p, associateId: a, outsiderId: o, firmId: f1, otherFirmId: f2 };
    });

    const asPartner = t.withIdentity({ subject: `${partnerId}|p1` });
    const asAssoc = t.withIdentity({ subject: `${associateId}|a1` });
    const asOutsider = t.withIdentity({ subject: `${outsiderId}|o1` });

    await asPartner.mutation(api.accounts.ensureProfile, { accountType: "advocate" });
    await asAssoc.mutation(api.accounts.ensureProfile, { accountType: "advocate" });
    await asOutsider.mutation(api.accounts.ensureProfile, { accountType: "advocate" });

    // CRM & Matter
    const clientId = await asPartner.mutation(api.crm.createClient, {
      firmId,
      name: "Mehta Logistics Pvt Ltd",
      city: "Mumbai",
      clientType: "corporate",
    });
    const matterId = await asPartner.mutation(api.crm.createMatter, {
      firmId,
      clientId,
      title: "Mehta Logistics Arbitration Sec 11",
      category: "Commercial",
      subcategory: "Arbitration",
      summaryText: "Section 11 petition for appointment of sole arbitrator.",
    });

    await asAssoc.mutation(api.crm.updateMatterStatus, { matterId, status: "active" });

    // Tasks & Calendar
    const taskId = await asPartner.mutation(api.practice.createTask, {
      firmId,
      matterId,
      title: "Draft Section 11 Arbitration Petition",
      priority: "high",
      dueDate: "2026-12-28",
    });
    await asAssoc.mutation(api.practice.updateTaskStatus, { taskId, status: "completed" });
    const tasks = await asPartner.query(api.practice.listFirmTasks, { firmId, matterId });
    expect(tasks[0].status).toBe("completed");

    const calId = await asPartner.mutation(api.practice.createCalendarEvent, {
      firmId,
      matterId,
      title: "High Court Filing Mention",
      eventType: "court_date",
      eventDate: "2027-01-05",
      reminderEnabled: true,
    });
    expect((await asAssoc.query(api.practice.listFirmCalendarEvents, { firmId })).length).toBe(1);

    // DMS versioned document + cross-firm isolation
    const doc1 = await asPartner.mutation(api.practice.addFirmDocument, {
      firmId,
      matterId,
      title: "Arbitration Notice",
      fileName: "arb-notice-v1.pdf",
      type: "Notice",
      sharingPermission: "firm_only",
    });
    const doc2 = await asAssoc.mutation(api.practice.addFirmDocument, {
      firmId,
      matterId,
      title: "Arbitration Notice",
      fileName: "arb-notice-v2.pdf",
      type: "Notice",
      parentDocId: doc1,
    });
    expect(doc2).not.toEqual(doc1);

    await expect(
      asOutsider.query(api.practice.listFirmDocuments, { firmId }),
    ).rejects.toThrow(/Not a member/i);
    await expect(
      asOutsider.mutation(api.practice.deleteCalendarEvent, { eventId: calId }),
    ).rejects.toThrow(/Not a member/i);

    // Drafting + cross-firm matter attachment guard
    const rivalClient = await asOutsider.mutation(api.crm.createClient, {
      firmId: otherFirmId,
      name: "Rival Client",
    });
    const rivalMatter = await asOutsider.mutation(api.crm.createMatter, {
      firmId: otherFirmId,
      clientId: rivalClient,
      title: "Rival Matter",
      category: "Civil",
      subcategory: "Injunction",
      summaryText: "Rival injunction suit.",
    });

    const draft = await asPartner.action(api.drafting.createOrGenerateChamberDraft, {
      title: "Section 11 Petition Draft",
      docType: "Arbitration Petition",
      facts: "Arbitration clause 14 invoked on 10 Nov 2026.",
      matterId,
      mode: "blank",
    });
    expect(draft.content).toContain("SECTION 11 PETITION DRAFT");

    await expect(
      asPartner.mutation(api.drafting.updateChamberDraft, {
        draftId: draft.draftId,
        matterId: rivalMatter,
      }),
    ).rejects.toThrow(/does not belong to your firm/i);

    await expect(asOutsider.mutation(api.drafting.deleteChamberDraft, { draftId: draft.draftId })).rejects.toThrow(
      /Not a member/i,
    );

    // Billing & time logging
    const invId = await asPartner.mutation(api.practice.createInvoice, {
      firmId,
      matterId,
      clientId,
      title: "Phase 1 Petition Retainer",
      amountInr: 25000,
      taxInr: 4500,
      dueDate: "2027-01-10",
    });
    await asAssoc.mutation(api.practice.logTimeEntry, {
      firmId,
      matterId,
      workType: "research",
      description: "Legal research on Section 11(6A) scope",
      minutes: 90,
      hourlyRateInr: 3000,
      billable: true,
      entryDate: "2026-12-12",
    });

    const overview = await asPartner.query(api.practice.getPracticeOverview, { firmId });
    expect(overview.pendingRevenueInr).toBe(29500);
    expect(overview.totalBillableHours).toBe(1.5);
    expect(overview.completedTasksCount).toBe(1);
    expect(invId).toBeTruthy();

    // Role permission: non-admin associate cannot remove members
    const partnerMem = (await asPartner.query(api.firmAdmin.getFirmDashboard, { firmId })).team.find(
      (m) => m.userId === partnerId,
    )!;
    await expect(
      asAssoc.mutation(api.firmAdmin.removeFirmMember, { firmId, membershipId: partnerMem._id }),
    ).rejects.toThrow(/Law Firm Admin privileges required/i);
  });

  test("enforces portal role isolation and password reset rate limit & attempt lockout", async () => {
    const t = convexTest(schema, modules);

    const { citizenId, resetEmail } = await t.run(async (ctx) => {
      const email = "portal.reset@example.com";
      const cid = await ctx.db.insert("users", {
        email,
        phone: "9810099999",
        name: "Portal Citizen",
      });
      // Password account row so findPasswordAccountByEmail locates this user
      await ctx.db.insert("authAccounts", {
        userId: cid,
        provider: "password",
        providerAccountId: email,
      });
      return { citizenId: cid, resetEmail: email };
    });

    const asCit = t.withIdentity({ subject: `${citizenId}|pr1` });
    await asCit.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Portal Citizen",
      phone: "9810099999",
    });

    // Role mismatch at portal login is denied cleanly
    await expect(
      asCit.mutation(api.accounts.verifyPortalLogin, { expectedRole: "advocate" }),
    ).rejects.toThrow(/Role mismatch/i);

    // Non-existent account returns generic success without leaking existence or code
    const ghost = await t.action(api.accounts.requestPasswordReset, {
      email: "nobody@example.com",
    });
    expect(ghost.ok).toBe(true);
    expect(ghost.otpCode).toBeUndefined();
    expect(ghost.resetToken).toBeUndefined();

    // Request password reset for valid user
    const req1 = await t.action(api.accounts.requestPasswordReset, { email: resetEmail });
    expect(req1.ok).toBe(true);
    expect(req1.otpCode).toBeUndefined();
    expect(req1.resetToken).toBeTruthy();

    // 4 wrong attempts + 5th attempt triggers reset code lockout (stored atomically!)
    for (let i = 0; i < 4; i++) {
      await expect(
        t.action(api.accounts.resetPassword, {
          email: resetEmail,
          tokenOrCode: "000000",
          newPassword: "NewStrongPassword123!",
        }),
      ).rejects.toThrow(/Invalid or expired password reset/i);
    }
    await expect(
      t.action(api.accounts.resetPassword, {
        email: resetEmail,
        tokenOrCode: "000000",
        newPassword: "NewStrongPassword123!",
      }),
    ).rejects.toThrow(/Too many failed reset attempts/i);

    // Original token is now locked out cleanly
    await expect(
      t.action(api.accounts.resetPassword, {
        email: resetEmail,
        tokenOrCode: req1.resetToken!,
        newPassword: "NewStrongPassword123!",
      }),
    ).rejects.toThrow(/Invalid or expired|Too many/i);

    // Request 4 more resets (reaching 5 within 15m), then 6th hits rate limit
    for (let i = 0; i < 4; i++) {
      await t.action(api.accounts.requestPasswordReset, { email: resetEmail });
    }
    await expect(
      t.action(api.accounts.requestPasswordReset, { email: resetEmail }),
    ).rejects.toThrow(/Too many password reset requests/i);
  });
});
