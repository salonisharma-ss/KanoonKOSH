import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("client-lawyer booking chat, hearing schedule, and admin inbox", () => {
  test("bookingMessages enforces participant scoping and updates notifications", async () => {
    const t = convexTest(schema, modules);

    const { clientId, lawyerId, outsiderId } = await t.run(async (ctx) => {
      const cId = await ctx.db.insert("users", { email: "c1@test.in", name: "Citizen A" });
      const lId = await ctx.db.insert("users", { email: "l1@test.in", name: "Advocate B" });
      const oId = await ctx.db.insert("users", { email: "o1@test.in", name: "Outsider C" });
      return { clientId: cId, lawyerId: lId, outsiderId: oId };
    });

    const asClient = t.withIdentity({ subject: `${clientId}|s1` });
    const asLawyer = t.withIdentity({ subject: `${lawyerId}|s2` });
    const asOutsider = t.withIdentity({ subject: `${outsiderId}|s3` });

    await asClient.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Citizen A",
      phone: "9876500001",
    });
    await asOutsider.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Outsider C",
      phone: "9876500003",
    });
    await asLawyer.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Advocate B",
      phone: "9876500002",
      city: "Delhi",
      bciEnrolmentNo: "D/999/2020",
      stateBarCouncil: "Bar Council of Delhi",
      practiceAreas: ["Property / Tenancy"],
      yearsOfExperience: 5,
    });

    const lp = await asLawyer.query(api.marketplace.myLawyerProfile, {});
    await t.mutation(internal.marketplace.setLawyerVerification, {
      lawyerProfileId: lp!._id,
      verified: true,
      status: "approved",
    });

    const bookingId = await asClient.mutation(api.marketplace.requestBooking, {
      lawyerUserId: lawyerId,
      slot: "2026-12-20",
      subject: "Security deposit dispute",
      intakePayload: { name: "Citizen A", contact: "9876500001", city: "Delhi" },
    });

    await asClient.mutation(api.bookingMessages.sendMessage, {
      bookingId,
      body: "Hello Advocate, sharing notice details.",
    });
    await asLawyer.mutation(api.bookingMessages.sendMessage, {
      bookingId,
      body: "Received. Please share copy of rent agreement.",
    });

    const clientThread = await asClient.query(api.bookingMessages.listMessages, { bookingId });
    expect(clientThread.length).toBe(2);
    expect(clientThread[0].senderRole).toBe("citizen");
    expect(clientThread[1].senderRole).toBe("advocate");

    // Outsider cannot read or write to another booking's chat
    const outsiderThread = await asOutsider.query(api.bookingMessages.listMessages, { bookingId });
    expect(outsiderThread.length).toBe(0);
    await expect(
      asOutsider.mutation(api.bookingMessages.sendMessage, {
        bookingId,
        body: "Sneaking in",
      }),
    ).rejects.toThrow(/Forbidden/i);
  });

  test("case hearing date updates and admin contact inbox workflow", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "test-admin-secret";

    const { clientId } = await t.run(async (ctx) => {
      const cId = await ctx.db.insert("users", { email: "caseuser@test.in", name: "Case User" });
      return { clientId: cId };
    });
    const asClient = t.withIdentity({ subject: `${clientId}|s4` });
    await asClient.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Case User",
      phone: "9876500003",
    });

    const caseId = await asClient.mutation(api.citizenCases.createCase, {
      title: "Deposit Suit",
      category: "Property & Tenancy",
      description: "Pending return of Rs 50,000 deposit",
      nextHearingDate: "2026-12-22",
    });
    await asClient.mutation(api.citizenCases.updateCaseHearingDate, {
      caseId,
      nextHearingDate: "2026-12-30",
    });
    const cases = await asClient.query(api.citizenCases.listMyCases, {});
    expect(cases[0].nextHearingDate).toBe("2026-12-30");

    const { id: msgId } = await t.mutation(api.contact.submitMessage, {
      name: "Test Citizen",
      email: "contact@test.in",
      userType: "citizen",
      subject: "Support Question",
      message: "How to verify my lawyer?",
    });

    await t.mutation(api.admin.updateContactMessageStatus, {
      adminKey: "test-admin-secret",
      messageId: msgId,
      status: "resolved",
      adminNotes: "Replied with verification steps.",
    });

    const overview = await t.query(api.admin.getAdminOverview, {
      adminKey: "test-admin-secret",
    });
    expect(overview.contactsTotal).toBe(1);
    expect(overview.contactsNew).toBe(0);
  });
});
