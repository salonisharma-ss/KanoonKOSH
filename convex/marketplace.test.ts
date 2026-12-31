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

    // Anonymous callers are rejected; before Admin approval, neither advocate appears in verified searchDirectory
    await expect(t.query(api.marketplace.searchDirectory, { city: "Jaipur" })).rejects.toThrow(
      /Not authenticated|Sign in/i,
    );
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
});
