import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob(["./**/*.ts", "!./**/*.test.ts", "!./http.ts", "!./auth.ts"]);

describe("Marketplace Discovery, Verification Gate, Bookings & Reviews", () => {
  test("hides unverified advocates from searchDirectory and enforces completed booking before reviews", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "mkt-admin-key";

    const { citizenId, pendingAdvId, verifiedAdvId } = await t.run(async (ctx) => {
      const c = await ctx.db.insert("users", {
        email: "client.mkt@example.com",
        name: "MKT Client",
        phone: "9811223344",
      });
      const pAdv = await ctx.db.insert("users", {
        email: "pending.adv@example.com",
        name: "Adv. Pending",
      });
      const vAdv = await ctx.db.insert("users", {
        email: "verified.adv@example.com",
        name: "Adv. Verified",
      });
      return { citizenId: c, pendingAdvId: pAdv, verifiedAdvId: vAdv };
    });

    const asCitizen = t.withIdentity({ subject: `${citizenId}|c1` });
    const asPendingAdv = t.withIdentity({ subject: `${pendingAdvId}|pa1` });
    const asVerifiedAdv = t.withIdentity({ subject: `${verifiedAdvId}|va1` });

    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "MKT Client",
      phone: "9811223344",
    });
    await asPendingAdv.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv. Pending",
      phone: "9811223345",
      city: "Jaipur",
      bciEnrolmentNo: "R/1001/2020",
      stateBarCouncil: "Bar Council of Rajasthan",
    });
    await asVerifiedAdv.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv. Verified",
      phone: "9811223346",
      city: "Jaipur",
      bciEnrolmentNo: "R/2002/2018",
      stateBarCouncil: "Bar Council of Rajasthan",
      practiceAreas: ["Property, Tenancy & Real Estate"],
    });
    const verifiedProfile = await asVerifiedAdv.query(api.marketplace.myLawyerProfile, {});
    expect(verifiedProfile).toBeTruthy();

    // Unauthenticated & incomplete-onboarding callers are blocked on searchDirectory, getLawyerReviews, and mutations
    await expect(t.query(api.marketplace.searchDirectory, { city: "Jaipur" })).rejects.toThrow(
      /Not authenticated|Sign in/i,
    );
    await expect(
      t.query(api.marketplace.getLawyerReviews, { lawyerProfileId: verifiedProfile!._id }),
    ).rejects.toThrow(/Not authenticated|Sign in/i);
    const incMktUserId = await t.run(async (ctx) =>
      ctx.db.insert("users", { email: "inc.mkt@example.com", name: "Incomplete MKT" }),
    );
    const asIncMkt = t.withIdentity({ subject: `${incMktUserId}|im1` });
    await expect(
      asIncMkt.query(api.marketplace.searchDirectory, { city: "Jaipur" }),
    ).rejects.toThrow(/Account setup incomplete/i);
    await expect(
      asIncMkt.query(api.marketplace.getLawyerReviews, { lawyerProfileId: verifiedProfile!._id }),
    ).rejects.toThrow(/Account setup incomplete/i);
    await expect(
      asIncMkt.mutation(api.marketplace.toggleSavedLawyer, { lawyerProfileId: verifiedProfile!._id }),
    ).rejects.toThrow(/Account setup incomplete/i);
    await expect(
      asIncMkt.mutation(api.marketplace.requestBooking, {
        lawyerUserId: verifiedAdvId,
        slot: "Tomorrow 10 AM",
        intakePayload: { issue: "Test" },
      }),
    ).rejects.toThrow(/Account setup incomplete/i);
    const beforeDir = await asCitizen.query(api.marketplace.searchDirectory, { city: "Jaipur" });
    expect(beforeDir.length).toBe(0);

    // Citizen cannot book an unverified advocate
    await expect(
      asCitizen.mutation(api.marketplace.requestBooking, {
        lawyerUserId: pendingAdvId,
        slot: "Tomorrow 11:00 AM",
        intakePayload: { name: "MKT Client", issue: "Property" },
      }),
    ).rejects.toThrow(/not currently available for verified bookings/i);

    // Admin approves only verifiedAdvId
    await t.mutation(api.admin.reviewLawyerProfile, {
      adminKey: "mkt-admin-key",
      lawyerProfileId: verifiedProfile!._id,
      decision: "approved",
      remarks: "Bar roll verified",
    });

    const afterDir = await asCitizen.query(api.marketplace.searchDirectory, { city: "Jaipur" });
    expect(afterDir.length).toBe(1);
    expect(afterDir[0].displayName).toBe("Adv. Verified");
    expect(afterDir[0].verified).toBe(true);

    // Citizen saves lawyer & submits review before consultation -> blocked
    const saveRes = await asCitizen.mutation(api.marketplace.toggleSavedLawyer, {
      lawyerProfileId: verifiedProfile!._id,
    });
    expect(saveRes.saved).toBe(true);
    expect((await asCitizen.query(api.marketplace.listSavedLawyers, {})).length).toBe(1);

    await expect(
      asCitizen.mutation(api.marketplace.submitLawyerReview, {
        lawyerUserId: verifiedAdvId,
        rating: 5,
        comment: "Trying to review before consultation",
      }),
    ).rejects.toThrow(/only after an accepted or completed consultation/i);

    // Advocate cannot request booking as a client
    await expect(
      asPendingAdv.mutation(api.marketplace.requestBooking, {
        lawyerUserId: verifiedAdvId,
        slot: "Friday 4:00 PM",
        intakePayload: { issue: "Test" },
      }),
    ).rejects.toThrow(/Only Client \/ Citizen accounts/i);

    // Valid citizen booking -> advocate acceptance -> verified review
    const bookingId = await asCitizen.mutation(api.marketplace.requestBooking, {
      lawyerUserId: verifiedAdvId,
      slot: "2026-12-22 11:30 AM",
      requestType: "consultation",
      subject: "Sale Deed Review",
      intakePayload: { city: "Jaipur", category: "Property" },
    });

    // Pending advocate cannot modify another advocate's booking
    await expect(
      asPendingAdv.mutation(api.marketplace.respondToBooking, {
        bookingId,
        status: "accepted",
      }),
    ).rejects.toThrow(/Forbidden/i);

    await asVerifiedAdv.mutation(api.marketplace.respondToBooking, {
      bookingId,
      status: "completed",
      lawyerNotes: "Reviewed title chain and sale agreement.",
    });

    const reviewId = await asCitizen.mutation(api.marketplace.submitLawyerReview, {
      lawyerUserId: verifiedAdvId,
      rating: 5,
      comment: "Clear guidance on encumbrance verification.",
    });
    expect(reviewId).toBeTruthy();

    const reviews = await asCitizen.query(api.marketplace.getLawyerReviews, {
      lawyerProfileId: verifiedProfile!._id,
    });
    expect(reviews.length).toBe(1);
    expect(reviews[0].rating).toBe(5);

    // Revoking lawyerDiscovery consent hides even an approved advocate immediately
    await t.run(async (ctx) => {
      const profile = await ctx.db
        .query("userProfiles")
        .withIndex("by_user", (q) => q.eq("userId", verifiedAdvId))
        .unique();
      if (profile) {
        await ctx.db.patch(profile._id, {
          consentSettings: {
            aiProcessing: true,
            lawyerDiscovery: false,
            analytics: true,
            updatedAt: Date.now(),
          },
        });
      }
    });
    const afterConsentRevoke = await asCitizen.query(api.marketplace.searchDirectory, {
      city: "Jaipur",
    });
    expect(afterConsentRevoke.length).toBe(0);
  });

  test("keeps external public discovery listings strictly non-bookable and separate from registered chambers", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "mkt-admin-key";

    const sourceId = await t.mutation(api.admin.upsertPublicDiscoverySource, {
      adminKey: "mkt-admin-key",
      sourceName: "Bar Association Public Directory",
      jurisdictionState: "Rajasthan",
      courtScope: "Rajasthan High Court",
      sourceUrl: "https://example.org/bar-directory",
      collectionPolicy: "Public record attribution only",
      collectionMethod: "manual_import",
      reliabilityScore: 88,
      refreshIntervalHours: 168,
      enabled: true,
    });

    await t.mutation(api.admin.importRecordsToPublicSource, {
      adminKey: "mkt-admin-key",
      sourceId,
      payloadText: JSON.stringify([
        {
          fullName: "Adv. External Public Counsel",
          city: "Jodhpur",
          state: "Rajasthan",
          court: "Rajasthan High Court",
          enrolmentNo: "R/999/2015",
          practiceAreas: ["Writ Litigation"],
        },
      ]),
    });

    const readerId = await t.run(async (ctx) => {
      return await ctx.db.insert("users", {
        email: "reader.mkt@example.com",
        name: "MKT Reader",
      });
    });
    const asReader = t.withIdentity({ subject: `${readerId}|r1` });
    await expect(
      t.query(api.publicDiscovery.searchPublicDirectory, { state: "Rajasthan" }),
    ).rejects.toThrow(/Not authenticated|Sign in/i);
    await expect(
      asReader.query(api.publicDiscovery.searchPublicDirectory, { state: "Rajasthan" }),
    ).rejects.toThrow(/Account setup incomplete/i);

    await asReader.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "MKT Reader",
      phone: "9811223399",
    });

    const publicResults = await asReader.query(api.publicDiscovery.searchPublicDirectory, {
      state: "Rajasthan",
    });
    expect(publicResults.length).toBe(1);
    expect(publicResults[0].fullName).toBe("Adv. External Public Counsel");

    // Public directory listings must never leak into verified bookable searchDirectory
    const registeredDir = await asReader.query(api.marketplace.searchDirectory, {
      city: "Jodhpur",
    });
    expect(registeredDir.length).toBe(0);
  });

  test("getLawyerProfile, searchDirectory, and listSavedLawyers strictly redact KYC storage IDs, extracted KYC text, DOB, phone, and office address", async () => {
    const t = convexTest(schema, modules);
    process.env.ADMIN_ACCESS_KEY = "mkt-admin-key";

    const { citizenId, advId, incompleteCitizenId, fakeStorageId } = await t.run(async (ctx) => {
      const c = await ctx.db.insert("users", { email: "c.pii@example.com", name: "PII Checker" });
      const inc = await ctx.db.insert("users", { email: "inc.pii@example.com", name: "Incomplete" });
      const a = await ctx.db.insert("users", { email: "a.pii@example.com", name: "Adv. Secret" });
      const sid = await ctx.storage.store(new Blob(["secret-gov-id-pdf"], { type: "application/pdf" }));
      return { citizenId: c, advId: a, incompleteCitizenId: inc, fakeStorageId: sid };
    });

    const asCitizen = t.withIdentity({ subject: `${citizenId}|cp1` });
    const asIncomplete = t.withIdentity({ subject: `${incompleteCitizenId}|ip1` });
    const asAdv = t.withIdentity({ subject: `${advId}|ap1` });

    await asCitizen.mutation(api.accounts.completeRegistration, {
      accountType: "citizen",
      displayName: "PII Checker",
      phone: "9810011111",
    });

    await asAdv.mutation(api.accounts.completeRegistration, {
      accountType: "advocate",
      displayName: "Adv. Secret",
      phone: "9999888877",
      city: "Pune",
      bciEnrolmentNo: "MAH/5555/2017",
      stateBarCouncil: "Bar Council of Maharashtra & Goa",
      officeAddress: "Flat 402 Private Residence Lane, Pune",
    });

    const advOwn = await asAdv.query(api.marketplace.myLawyerProfile, {});
    expect(advOwn).toBeTruthy();

    await t.run(async (ctx) => {
      await ctx.db.patch(advOwn!._id, {
        dateOfBirth: "1986-04-19",
        govIdType: "Aadhaar Card",
        govIdLast4: "4321",
        govIdStorageId: fakeStorageId,
        barCertificateStorageId: fakeStorageId,
        barIdCardStorageId: fakeStorageId,
        copStorageId: fakeStorageId,
        govIdFileHash: "hash-gov-123",
        barCertFileHash: "hash-bar-456",
        govIdExtractedText: "AADHAAR FULL CONFIDENTIAL TEXT 1234",
        barCertExtractedText: "BAR ROLL CERTIFICATE RAW TEXT",
        copExtractedText: "COP RAW TEXT",
        verificationRemarks: "Internal admin verification note",
      });
    });

    // Pending/unapproved profile must never be returned via getLawyerProfile
    expect(
      await asCitizen.query(api.marketplace.getLawyerProfile, { lawyerProfileId: advOwn!._id }),
    ).toBeNull();

    await t.mutation(api.admin.reviewLawyerProfile, {
      adminKey: "mkt-admin-key",
      lawyerProfileId: advOwn!._id,
      decision: "approved",
      remarks: "Admin internal audit remark",
    });

    // Unauthenticated & incomplete-onboarding callers are blocked on getLawyerProfile
    await expect(
      t.query(api.marketplace.getLawyerProfile, { lawyerProfileId: advOwn!._id }),
    ).rejects.toThrow(/Not authenticated|Sign in/i);
    await expect(
      asIncomplete.query(api.marketplace.getLawyerProfile, { lawyerProfileId: advOwn!._id }),
    ).rejects.toThrow(/Account setup incomplete/i);

    // Save advocate and test all three projections: getLawyerProfile, searchDirectory, listSavedLawyers
    await asCitizen.mutation(api.marketplace.toggleSavedLawyer, {
      lawyerProfileId: advOwn!._id,
    });

    const single = await asCitizen.query(api.marketplace.getLawyerProfile, {
      lawyerProfileId: advOwn!._id,
    });
    const dir = await asCitizen.query(api.marketplace.searchDirectory, { city: "Pune" });
    const saved = await asCitizen.query(api.marketplace.listSavedLawyers, {});

    expect(single).toBeTruthy();
    expect(dir.length).toBe(1);
    expect(saved.length).toBe(1);

    for (const proj of [single as any, dir[0] as any, saved[0] as any]) {
      expect(proj.displayName).toBe("Adv. Secret");
      expect(proj.bciEnrolmentNo).toBe("MAH/5555/2017");
      expect(proj.verified).toBe(true);

      expect(proj.govIdStorageId).toBeUndefined();
      expect(proj.barCertificateStorageId).toBeUndefined();
      expect(proj.barIdCardStorageId).toBeUndefined();
      expect(proj.copStorageId).toBeUndefined();
      expect(proj.photoStorageId).toBeUndefined();
      expect(proj.govIdFileHash).toBeUndefined();
      expect(proj.barCertFileHash).toBeUndefined();
      expect(proj.govIdLast4).toBeUndefined();
      expect(proj.govIdType).toBeUndefined();
      expect(proj.dateOfBirth).toBeUndefined();
      expect(proj.govIdExtractedText).toBeUndefined();
      expect(proj.barCertExtractedText).toBeUndefined();
      expect(proj.copExtractedText).toBeUndefined();
      expect(proj.phone).toBeUndefined();
      expect(proj.officeAddress).toBeUndefined();
      expect(proj.verificationRemarks).toBeUndefined();
      expect(proj.aiVerificationStatus).toBeUndefined();
    }

    // Revoking discovery consent hides profile from getLawyerProfile and listSavedLawyers too
    await t.run(async (ctx) => {
      const up = await ctx.db
        .query("userProfiles")
        .withIndex("by_user", (q) => q.eq("userId", advId))
        .unique();
      if (up) {
        await ctx.db.patch(up._id, {
          consentSettings: { aiProcessing: true, lawyerDiscovery: false, analytics: true, updatedAt: Date.now() },
        });
      }
    });
    expect(
      await asCitizen.query(api.marketplace.getLawyerProfile, { lawyerProfileId: advOwn!._id }),
    ).toBeNull();
    expect((await asCitizen.query(api.marketplace.listSavedLawyers, {})).length).toBe(0);
  });
});
