import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("RBAC, registration, lawyer verification, and workflows", () => {
  test("client and lawyer registration isolate roles and enforce verification", async () => {
    const t = convexTest(schema, modules);

    const { clientId, lawyerId } = await t.run(async (ctx) => {
      const cId = await ctx.db.insert("users", {
        email: "client@example.com",
        name: "Client One",
      });
      const lId = await ctx.db.insert("users", {
        email: "lawyer@example.com",
        name: "Adv. Lawyer One",
      });
      return { clientId: cId, lawyerId: lId };
    });

    const asClient = t.withIdentity({ subject: `${clientId}|sess1` });
    const asLawyer = t.withIdentity({ subject: `${lawyerId}|sess2` });

    // 1. Register client
    const cReg = await asClient.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "Client One",
      phone: "9876543210",
      city: "Delhi",
    });
    expect(cReg.accountType).toBe("citizen");

    // Portal login verification succeeds for citizen, fails for advocate
    const cLogin = await asClient.mutation(api.accounts.verifyPortalLogin, {
      expectedRole: "citizen",
    });
    expect(cLogin.redirectTo).toBe("/user-dashboard");
    await expect(
      asClient.mutation(api.accounts.verifyPortalLogin, { expectedRole: "advocate" }),
    ).rejects.toThrow(/Role mismatch/i);

    // 2. Register lawyer (defaults to unverified / pending)
    const lReg = await asLawyer.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv. Lawyer One",
      phone: "9811112222",
      city: "Delhi",
      bciEnrolmentNo: "D/1001/2020",
      stateBarCouncil: "Bar Council of Delhi",
      practiceAreas: ["Property / Tenancy"],
      yearsOfExperience: 6,
    });
    expect(lReg.accountType).toBe("advocate");

    // Unauthenticated callers must NOT query directory; unverified lawyer must NOT appear in verified directory
    await expect(t.query(api.marketplace.searchDirectory, { city: "Delhi" })).rejects.toThrow(
      /Not authenticated|Sign in/i,
    );
    const dirBefore = await asClient.query(api.marketplace.searchDirectory, { city: "Delhi" });
    expect(dirBefore.length).toBe(0);

    // 3. RBAC blocks client from lawyer-only mutations/queries
    await expect(asClient.mutation(api.firms.bootstrap, { firmName: "Hack" })).rejects.toThrow(
      /Forbidden/i,
    );
    await expect(asClient.query(api.chat.leads, {})).rejects.toThrow(/Forbidden/i);
    await expect(asClient.query(api.marketplace.myBookingsAsLawyer, {})).rejects.toThrow(
      /Forbidden/i,
    );

    // 4. Approve lawyer verification via internal workflow
    const lp = await asLawyer.query(api.marketplace.myLawyerProfile, {});
    expect(lp?.verified).toBe(false);
    await t.mutation(internal.marketplace.setLawyerVerification, {
      lawyerProfileId: lp!._id,
      verified: true,
      status: "approved",
    });

    const dirAfter = await asClient.query(api.marketplace.searchDirectory, { city: "Delhi" });
    expect(dirAfter.length).toBe(1);
    expect(dirAfter[0].verified).toBe(true);

    // 5. Client saves lawyer & books consultation; lawyer accepts
    const saveRes = await asClient.mutation(api.marketplace.toggleSavedLawyer, {
      lawyerProfileId: lp!._id,
    });
    expect(saveRes.saved).toBe(true);

    const bookingId = await asClient.mutation(api.marketplace.requestBooking, {
      lawyerUserId: lawyerId,
      slot: "2026-12-20",
      requestType: "consultation",
      subject: "Tenancy Notice",
      intakePayload: { name: "Client One" },
    });

    const lawyerBookings = await asLawyer.query(api.marketplace.myBookingsAsLawyer, {});
    expect(lawyerBookings.length).toBe(1);

    await asLawyer.mutation(api.marketplace.respondToBooking, {
      bookingId,
      status: "accepted",
      lawyerNotes: "Confirmed for 4 PM",
    });

    const clientBookings = await asClient.query(api.marketplace.myBookingsAsCitizen, {});
    expect(clientBookings[0].status).toBe("accepted");
    expect(clientBookings[0].lawyerNotes).toBe("Confirmed for 4 PM");

    // 6. Client Cases & Document Summarizer & Contact
    const caseId = await asClient.mutation(api.citizenCases.createCase, {
      title: "Deposit Dispute",
      category: "Property & Tenancy",
      description: "Landlord withholding ₹50,000 security deposit",
    });
    expect(caseId).toBeTruthy();

    const summary = await asClient.action(api.summarizer.analyzeDocument, {
      title: "Eviction Notice",
      text: "Under Section 106 of the Transfer of Property Act, 1882, vacate within 15 days.",
      mode: "citizen",
    });
    expect(summary.summary.length).toBeGreaterThan(10);
    expect(summary.analysisId).toBeTruthy();

    const contact = await t.mutation(api.contact.submitMessage, {
      name: "Visitor",
      email: "visitor@example.com",
      userType: "citizen",
      subject: "Inquiry",
      message: "How does verification work?",
    });
    expect(contact.ok).toBe(true);

    // 7. Chatbot Indian statutory classification & response
    const chatReply = await asClient.action(api.chat.respond, {
      history: [],
      message: "My cheque bounced under section 138 in Mumbai",
    });
    expect(chatReply.category).toBe("cheque_bounce");
    expect(chatReply.location).toBe("Mumbai");
    expect(chatReply.answer).toContain("138");

    // 8. Law Firm & Law Student roleCategory onboarding + incomplete onboarding login gate
    const { firmId, studentId, pendingGoogleId } = await t.run(async (ctx) => {
      const fId = await ctx.db.insert("users", { email: "firm@example.com", name: "Lex Chambers" });
      const sId = await ctx.db.insert("users", { email: "student@example.com", name: "Asha Law" });
      const gId = await ctx.db.insert("users", { email: "partial@example.com", name: "Partial User" });
      await ctx.db.insert("userProfiles", {
        userId: gId,
        accountType: "citizen",
        roleCategory: "citizen",
        displayName: "Partial User",
        onboardingComplete: false,
        createdAt: Date.now(),
      });
      return { firmId: fId, studentId: sId, pendingGoogleId: gId };
    });

    const asFirm = t.withIdentity({ subject: `${firmId}|f1` });
    const fReg = await asFirm.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      roleCategory: "law_firm",
      displayName: "Lex Partners",
      phone: "9811113333",
      city: "Delhi",
      bciEnrolmentNo: "D/2002/2015",
      stateBarCouncil: "Bar Council of Delhi",
      firmDetails: {
        firmName: "Lex Partners LLP",
        authorizedRepName: "Adv. Meera",
        authorizedRepTitle: "Managing Partner",
        firmSize: "11-50 Advocates",
      },
    });
    expect(fReg.accountType).toBe("advocate");

    const asStudent = t.withIdentity({ subject: `${studentId}|s1` });
    const sReg = await asStudent.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      roleCategory: "law_student",
      displayName: "Asha Law",
      phone: "9811114444",
      city: "Lucknow",
      studentDetails: {
        institutionName: "Faculty of Law, DU",
        degreeProgram: "LL.B.",
        graduationYear: "2027",
      },
    });
    expect(sReg.accountType).toBe("citizen");

    const asPending = t.withIdentity({ subject: `${pendingGoogleId}|p1` });
    const incompleteCheck = await asPending.mutation(api.accounts.verifyPortalLogin, {
      expectedRole: "citizen",
    });
    expect(incompleteCheck.needsOnboarding).toBe(true);
    expect(incompleteCheck.redirectTo).toBe("/onboarding?role=citizen");
  });
});
