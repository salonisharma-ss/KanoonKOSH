// Verified advocate directory + consultation/hiring booking + saved lawyers.
// Compliance-safe (BCI Rule 36):
//   - Only VERIFIED + LISTED profiles are returned in public discovery.
//   - Neutral ordering (city, then name) — NO ranking by engagement/quality.
//   - Unverified profiles are NEVER presented as verified professionals.
import { v } from "convex/values";
import { Doc } from "./_generated/dataModel";
import { QueryCtx, internalMutation, mutation, query } from "./_generated/server";
import { assertAdminAccess } from "./admin";
import {
  createNotification,
  currentUserId,
  getUserProfile,
  requireAdvocate,
  requireOnboardedUser,
} from "./model/access";

/**
 * Strict public/directory chamber projection:
 * NEVER exposes KYC storage IDs, extracted KYC text, file hashes, DOB, private phone numbers,
 * private office addresses, verification remarks, or internal review metadata.
 */
async function toPublicLawyerProjection(
  ctx: QueryCtx,
  p: Doc<"lawyerProfiles">,
  stats?: { ratingAvg: number | null; reviewCount: number },
) {
  const resolvedPhoto = p.photoStorageId
    ? (await ctx.storage.getUrl(p.photoStorageId)) ?? p.photoUrl
    : p.photoUrl;
  return {
    _id: p._id,
    userId: p.userId,
    displayName: p.displayName,
    professionalTitle: p.professionalTitle ?? "Advocate",
    bciEnrolmentNo: p.bciEnrolmentNo,
    stateBarCouncil: p.stateBarCouncil,
    yearsOfExperience: p.yearsOfExperience ?? 0,
    bio: p.bio,
    qualifications: p.qualifications ?? ["LL.B."],
    courtAdmissions: p.courtAdmissions ?? [],
    casesHandledCount: p.casesHandledCount ?? 0,
    notableCaseHistory: p.notableCaseHistory ?? [],
    availability: p.availability ?? "By Appointment",
    availabilityStatus: p.availabilityStatus ?? ("available" as const),
    state: p.state,
    practiceLocation: p.practiceLocation,
    photoUrl: resolvedPhoto,
    practiceAreas: p.practiceAreas,
    languages: p.languages,
    city: p.city,
    feeRange: p.feeRange,
    verified: p.verified,
    ...(stats ? { ratingAvg: stats.ratingAvg, reviewCount: stats.reviewCount } : {}),
  };
}

export const upsertLawyerProfile = mutation({
  args: {
    displayName: v.string(),
    professionalTitle: v.optional(v.string()),
    bciEnrolmentNo: v.optional(v.string()),
    stateBarCouncil: v.optional(v.string()),
    enrolmentYear: v.optional(v.number()),
    dateOfBirth: v.optional(v.string()),
    practiceLocation: v.optional(v.string()),
    yearsOfExperience: v.optional(v.number()),
    bio: v.optional(v.string()),
    qualifications: v.optional(v.array(v.string())),
    courtAdmissions: v.optional(v.array(v.string())),
    casesHandledCount: v.optional(v.number()),
    notableCaseHistory: v.optional(v.array(v.string())),
    availability: v.optional(v.string()),
    availabilityStatus: v.optional(
      v.union(v.literal("available"), v.literal("limited"), v.literal("unavailable")),
    ),
    state: v.optional(v.string()),
    phone: v.optional(v.string()),
    officeAddress: v.optional(v.string()),
    practiceAreas: v.array(v.string()),
    languages: v.array(v.string()),
    city: v.optional(v.string()),
    feeRange: v.optional(v.string()),
    aibeCertificateNumber: v.optional(v.string()),
    aibeYear: v.optional(v.number()),
    aibeQualifyingStatus: v.optional(
      v.union(v.literal("passed"), v.literal("exempted_pre_2010"), v.literal("pending")),
    ),
    copExpiryDate: v.optional(v.string()),
    barIdExpiryDate: v.optional(v.string()),
    govIdExpiry: v.optional(v.string()),
    barCertExpiry: v.optional(v.string()),
    photoStorageId: v.optional(v.id("_storage")),
    govIdType: v.optional(v.string()),
    govIdLast4: v.optional(v.string()),
    govIdStorageId: v.optional(v.id("_storage")),
    barCertificateStorageId: v.optional(v.id("_storage")),
    barIdCardStorageId: v.optional(v.id("_storage")),
    copStorageId: v.optional(v.id("_storage")),
    govIdFileHash: v.optional(v.string()),
    barCertFileHash: v.optional(v.string()),
    barIdCardFileHash: v.optional(v.string()),
    copFileHash: v.optional(v.string()),
    govIdExtractedText: v.optional(v.string()),
    barCertExtractedText: v.optional(v.string()),
    barIdCardExtractedText: v.optional(v.string()),
    copExtractedText: v.optional(v.string()),
    resubmitForReview: v.optional(v.boolean()),
    listed: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireAdvocate(ctx);
    const existing = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const isResubmitting = Boolean(
      args.resubmitForReview &&
        (existing?.verificationStatus === "rejected" ||
          existing?.verificationStatus === "revoked" ||
          existing?.verificationStatus === "more_info_required"),
    );

    const nextVerificationStatus = isResubmitting
      ? ("pending" as const)
      : existing?.verificationStatus ?? ("pending" as const);

    const fields = {
      userId,
      displayName: args.displayName.trim(),
      professionalTitle: args.professionalTitle?.trim() || existing?.professionalTitle || "Advocate",
      bciEnrolmentNo: args.bciEnrolmentNo?.trim().toUpperCase() || existing?.bciEnrolmentNo,
      stateBarCouncil: args.stateBarCouncil?.trim() || existing?.stateBarCouncil,
      enrolmentYear: args.enrolmentYear ?? existing?.enrolmentYear,
      dateOfBirth: args.dateOfBirth?.trim() || existing?.dateOfBirth,
      practiceLocation: args.practiceLocation?.trim() || args.city?.trim() || existing?.practiceLocation,
      yearsOfExperience: args.yearsOfExperience ?? existing?.yearsOfExperience ?? 0,
      bio: args.bio?.trim() || existing?.bio,
      qualifications: args.qualifications ?? existing?.qualifications,
      courtAdmissions: args.courtAdmissions ?? existing?.courtAdmissions,
      casesHandledCount: args.casesHandledCount ?? existing?.casesHandledCount,
      notableCaseHistory: args.notableCaseHistory ?? existing?.notableCaseHistory,
      availability: args.availability?.trim() || existing?.availability || "Mon–Sat, 10:00 AM – 6:00 PM",
      availabilityStatus: args.availabilityStatus ?? existing?.availabilityStatus ?? ("available" as const),
      state: args.state?.trim() || existing?.state,
      phone: args.phone?.trim() || existing?.phone,
      officeAddress: args.officeAddress?.trim() || existing?.officeAddress,
      practiceAreas: args.practiceAreas,
      languages: args.languages,
      city: args.city?.trim() || undefined,
      feeRange: args.feeRange?.trim() || undefined,
      aibeCertificateNumber:
        args.aibeCertificateNumber?.trim().toUpperCase() || existing?.aibeCertificateNumber,
      aibeYear: args.aibeYear ?? existing?.aibeYear,
      aibeQualifyingStatus: args.aibeQualifyingStatus ?? existing?.aibeQualifyingStatus,
      copExpiryDate: args.copExpiryDate?.trim() || existing?.copExpiryDate,
      barIdExpiryDate: args.barIdExpiryDate?.trim() || existing?.barIdExpiryDate,
      govIdExpiry: args.govIdExpiry?.trim() || existing?.govIdExpiry,
      barCertExpiry: args.barCertExpiry?.trim() || existing?.barCertExpiry,
      photoStorageId: args.photoStorageId ?? existing?.photoStorageId,
      govIdType: args.govIdType?.trim() || existing?.govIdType,
      govIdLast4: args.govIdLast4?.trim().slice(-4) || existing?.govIdLast4,
      govIdStorageId: args.govIdStorageId ?? existing?.govIdStorageId,
      barCertificateStorageId: args.barCertificateStorageId ?? existing?.barCertificateStorageId,
      barIdCardStorageId: args.barIdCardStorageId ?? existing?.barIdCardStorageId,
      copStorageId: args.copStorageId ?? existing?.copStorageId,
      govIdFileHash: args.govIdFileHash ?? existing?.govIdFileHash,
      barCertFileHash: args.barCertFileHash ?? existing?.barCertFileHash,
      barIdCardFileHash: args.barIdCardFileHash ?? existing?.barIdCardFileHash,
      copFileHash: args.copFileHash ?? existing?.copFileHash,
      govIdExtractedText:
        args.govIdExtractedText?.slice(0, 6000) ?? existing?.govIdExtractedText,
      barCertExtractedText:
        args.barCertExtractedText?.slice(0, 6000) ?? existing?.barCertExtractedText,
      barIdCardExtractedText:
        args.barIdCardExtractedText?.slice(0, 6000) ?? existing?.barIdCardExtractedText,
      copExtractedText:
        args.copExtractedText?.slice(0, 6000) ?? existing?.copExtractedText,
      listed: args.listed,
      // Verification is NEVER self-serve — preserved from admin approval state or reset on resubmission.
      verified: isResubmitting ? false : (existing?.verified ?? false),
      verificationStatus: nextVerificationStatus,
      verifiedAt: isResubmitting ? undefined : existing?.verifiedAt,
    };
    if (existing) {
      await ctx.db.patch(existing._id, fields);
      if (isResubmitting) {
        await ctx.db.insert("advocateVerificationEvents", {
          lawyerProfileId: existing._id,
          userId,
          eventType: "reverification_requested",
          title: "Advocate Resubmitted Verification KYC",
          detail: "Advocate updated profile/KYC details and resubmitted for verification review.",
          actor: existing.displayName || "advocate",
          createdAt: Date.now(),
        });
      }
      return existing._id;
    }
    return ctx.db.insert("lawyerProfiles", fields);
  },
});

export const myLawyerProfile = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;
    const lp = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!lp) return null;
    const resolvedPhoto = lp.photoStorageId
      ? (await ctx.storage.getUrl(lp.photoStorageId)) ?? lp.photoUrl
      : lp.photoUrl;
    return {
      ...lp,
      photoUrl: resolvedPhoto,
      govIdUploaded: Boolean(lp.govIdStorageId),
      barCertificateUploaded: Boolean(lp.barCertificateStorageId),
      barIdCardUploaded: Boolean(lp.barIdCardStorageId),
      copUploaded: Boolean(lp.copStorageId),
    };
  },
});

// Admin/internal verification workflow — cannot be called directly from unverified client.
export const setLawyerVerification = internalMutation({
  args: {
    lawyerProfileId: v.id("lawyerProfiles"),
    verified: v.boolean(),
    status: v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected")),
  },
  handler: async (ctx, args) => {
    const profile = await ctx.db.get(args.lawyerProfileId);
    if (!profile) throw new Error("Lawyer profile not found");
    await ctx.db.patch(args.lawyerProfileId, {
      verified: args.verified,
      verificationStatus: args.status,
      verifiedAt: args.verified ? Date.now() : undefined,
    });
    await createNotification(ctx, {
      userId: profile.userId,
      title: args.verified ? "Bar Council Profile Verified" : "Profile Verification Update",
      message: args.verified
        ? "Your advocate profile has been verified and is now discoverable in the public directory."
        : `Your profile verification status was updated to: ${args.status}.`,
      type: "verification",
      link: "/dashboard",
    });
  },
});

// Public search — search/filter only, no ranking. Permissible verified particulars only.
export const searchDirectory = query({
  args: {
    searchQuery: v.optional(v.string()),
    practiceArea: v.optional(v.string()),
    language: v.optional(v.string()),
    state: v.optional(v.string()),
    city: v.optional(v.string()),
    court: v.optional(v.string()),
    enrolmentNo: v.optional(v.string()),
    availabilityStatus: v.optional(
      v.union(v.literal("available"), v.literal("limited"), v.literal("unavailable")),
    ),
    preferredCity: v.optional(v.string()),
    minExperience: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // STAGE A COMPATIBILITY BRIDGE: live 36b3436 /marketplace loads searchDirectory pre-login; locked in Stage C.
    let profiles = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_listed_verified", (q) => q.eq("listed", true).eq("verified", true))
      .collect();

    // Enforce explicit directory visibility consent, non-deleted status, and strict approved status
    const consentedProfiles = await Promise.all(
      profiles.map(async (p) => {
        if (p.verificationStatus && p.verificationStatus !== "approved") return null;
        const userProf = await getUserProfile(ctx, p.userId);
        if (userProf?.deletionRequestedAt) return null;
        if (userProf?.consentSettings?.lawyerDiscovery === false) return null;
        return p;
      }),
    );
    profiles = consentedProfiles.filter((p): p is NonNullable<typeof p> => Boolean(p));

    if (args.practiceArea) {
      const needle = args.practiceArea.toLowerCase();
      profiles = profiles.filter((p) =>
        p.practiceAreas.some((area) => area.toLowerCase().includes(needle)),
      );
    }
    if (args.language) {
      const langNeedle = args.language.toLowerCase();
      profiles = profiles.filter((p) =>
        p.languages.some((l) => l.toLowerCase() === langNeedle),
      );
    }
    if (args.state) {
      const stateNeedle = args.state.trim().toLowerCase();
      profiles = profiles.filter((p) =>
        `${p.state ?? ""} ${p.stateBarCouncil ?? ""} ${p.practiceLocation ?? ""}`
          .toLowerCase()
          .includes(stateNeedle),
      );
    }
    if (args.city) {
      const cityNeedle = args.city.trim().toLowerCase();
      profiles = profiles.filter((p) =>
        (p.city ?? "").toLowerCase().includes(cityNeedle),
      );
    }
    if (args.court) {
      const courtNeedle = args.court.trim().toLowerCase();
      profiles = profiles.filter((p) =>
        (p.courtAdmissions ?? []).some((c) => c.toLowerCase().includes(courtNeedle)),
      );
    }
    if (args.enrolmentNo) {
      const enrolNeedle = args.enrolmentNo.trim().toLowerCase();
      profiles = profiles.filter((p) =>
        (p.bciEnrolmentNo ?? "").toLowerCase().includes(enrolNeedle),
      );
    }
    if (args.availabilityStatus) {
      profiles = profiles.filter(
        (p) => (p.availabilityStatus ?? "available") === args.availabilityStatus,
      );
    }
    if (args.minExperience && args.minExperience > 0) {
      profiles = profiles.filter((p) => (p.yearsOfExperience ?? 0) >= args.minExperience!);
    }
    if (args.searchQuery?.trim()) {
      const q = args.searchQuery.trim().toLowerCase();
      profiles = profiles.filter((p) =>
        [
          p.displayName,
          p.professionalTitle,
          p.city,
          p.state,
          p.bciEnrolmentNo,
          p.stateBarCouncil,
          p.bio,
          ...(p.courtAdmissions ?? []),
          ...p.practiceAreas,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }

    const prefCity = args.preferredCity?.trim().toLowerCase();
    // Neutral ordering (location match if citizen provided city, else city + alphabetical — never engagement ranking).
    profiles.sort((a, b) => {
      if (prefCity) {
        const aHit = (a.city ?? "").toLowerCase().includes(prefCity) ? 0 : 1;
        const bHit = (b.city ?? "").toLowerCase().includes(prefCity) ? 0 : 1;
        if (aHit !== bHit) return aHit - bHit;
      }
      return (
        (a.city ?? "").localeCompare(b.city ?? "") ||
        a.displayName.localeCompare(b.displayName)
      );
    });

    return Promise.all(
      profiles.map(async (p) => {
        const reviews = await ctx.db
          .query("lawyerReviews")
          .withIndex("by_lawyer", (q) => q.eq("lawyerProfileId", p._id))
          .collect();
        const reviewCount = reviews.length;
        const ratingAvg =
          reviewCount > 0
            ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
            : null;

        return toPublicLawyerProjection(ctx, p, { ratingAvg, reviewCount });
      }),
    );
  },
});

export const getLawyerReviews = query({
  args: { lawyerProfileId: v.id("lawyerProfiles") },
  handler: async (ctx, { lawyerProfileId }) => {
    // STAGE A COMPATIBILITY BRIDGE: live 36b3436 /marketplace modal reads reviews pre-login; locked in Stage C.
    return ctx.db
      .query("lawyerReviews")
      .withIndex("by_lawyer", (q) => q.eq("lawyerProfileId", lawyerProfileId))
      .order("desc")
      .take(25);
  },
});

export const submitLawyerReview = mutation({
  args: {
    lawyerUserId: v.id("users"),
    rating: v.number(),
    comment: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId: citizenUserId, profile: caller } = await requireOnboardedUser(ctx);
    if (caller.accountType !== "citizen") {
      throw new Error("Only client accounts can submit advocate reviews.");
    }

    const cleanComment = args.comment.trim();
    if (!cleanComment) throw new Error("Review comment is required.");
    const clampedRating = Math.min(5, Math.max(1, Math.round(args.rating)));

    const lawyer = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", args.lawyerUserId))
      .unique();
    if (!lawyer || !lawyer.verified) {
      throw new Error("Verified lawyer profile not found.");
    }

    // Require at least one eligible accepted/completed interaction between citizen and verified advocate
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_citizen", (q) => q.eq("citizenUserId", citizenUserId))
      .collect();
    const hasConsulted = bookings.some(
      (b) =>
        b.lawyerUserId === args.lawyerUserId &&
        (b.status === "accepted" || b.status === "completed"),
    );
    if (!hasConsulted) {
      throw new Error(
        "Client reviews are permitted only after an accepted or completed consultation with this verified advocate.",
      );
    }

    const user = await ctx.db.get(citizenUserId);
    const citizenName = caller?.displayName || user?.name || "Verified Client";

    const existing = await ctx.db
      .query("lawyerReviews")
      .withIndex("by_citizen_lawyer", (q) =>
        q.eq("citizenUserId", citizenUserId).eq("lawyerProfileId", lawyer._id),
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        rating: clampedRating,
        comment: cleanComment,
        citizenName,
        createdAt: Date.now(),
      });
      return existing._id;
    }

    return ctx.db.insert("lawyerReviews", {
      lawyerProfileId: lawyer._id,
      lawyerUserId: args.lawyerUserId,
      citizenUserId,
      citizenName,
      rating: clampedRating,
      comment: cleanComment,
      createdAt: Date.now(),
    });
  },
});

export const getLawyerProfile = query({
  args: { lawyerProfileId: v.id("lawyerProfiles") },
  handler: async (ctx, { lawyerProfileId }) => {
    await requireOnboardedUser(ctx);
    const profile = await ctx.db.get(lawyerProfileId);
    if (!profile) return null;

    if (!profile.verified || !profile.listed) {
      return null;
    }
    if (profile.verificationStatus && profile.verificationStatus !== "approved") {
      return null;
    }

    const ownerProfile = await getUserProfile(ctx, profile.userId);
    if (ownerProfile?.deletionRequestedAt || ownerProfile?.consentSettings?.lawyerDiscovery === false) {
      return null;
    }

    const reviews = await ctx.db
      .query("lawyerReviews")
      .withIndex("by_lawyer", (q) => q.eq("lawyerProfileId", profile._id))
      .collect();
    const reviewCount = reviews.length;
    const ratingAvg =
      reviewCount > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount) * 10) / 10
        : null;

    return toPublicLawyerProjection(ctx, profile, { ratingAvg, reviewCount });
  },
});

// ── Saved Lawyers (User / Client Dashboard) ─────────────────────────────────
export const toggleSavedLawyer = mutation({
  args: { lawyerProfileId: v.id("lawyerProfiles") },
  handler: async (ctx, { lawyerProfileId }) => {
    const { userId: citizenUserId } = await requireOnboardedUser(ctx);
    const existing = await ctx.db
      .query("savedLawyers")
      .withIndex("by_citizen_lawyer", (q) =>
        q.eq("citizenUserId", citizenUserId).eq("lawyerProfileId", lawyerProfileId),
      )
      .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
      return { saved: false };
    }

    const lawyer = await ctx.db.get(lawyerProfileId);
    if (
      !lawyer ||
      !lawyer.verified ||
      !lawyer.listed ||
      (lawyer.verificationStatus && lawyer.verificationStatus !== "approved")
    ) {
      throw new Error("Only verified lawyer profiles can be saved.");
    }
    const ownerProfile = await getUserProfile(ctx, lawyer.userId);
    if (ownerProfile?.deletionRequestedAt || ownerProfile?.consentSettings?.lawyerDiscovery === false) {
      throw new Error("This advocate profile is currently unavailable.");
    }

    await ctx.db.insert("savedLawyers", {
      citizenUserId,
      lawyerProfileId,
      lawyerUserId: lawyer.userId,
      createdAt: Date.now(),
    });
    return { saved: true };
  },
});

export const listSavedLawyers = query({
  args: {},
  handler: async (ctx) => {
    const citizenUserId = await currentUserId(ctx);
    if (!citizenUserId) return [];
    const saved = await ctx.db
      .query("savedLawyers")
      .withIndex("by_citizen", (q) => q.eq("citizenUserId", citizenUserId))
      .order("desc")
      .collect();
    const results = await Promise.all(
      saved.map(async (s) => {
        const profile = await ctx.db.get(s.lawyerProfileId);
        if (
          !profile ||
          !profile.verified ||
          !profile.listed ||
          (profile.verificationStatus && profile.verificationStatus !== "approved")
        ) {
          return null;
        }
        const ownerProfile = await getUserProfile(ctx, profile.userId);
        if (ownerProfile?.deletionRequestedAt || ownerProfile?.consentSettings?.lawyerDiscovery === false) {
          return null;
        }
        const safeProjection = await toPublicLawyerProjection(ctx, profile);
        return {
          savedId: s._id,
          savedAt: s.createdAt,
          ...safeProjection,
        };
      }),
    );
    return results.filter(Boolean);
  },
});

// ── Consultation & Hiring Bookings ──────────────────────────────────────────
export const requestBooking = mutation({
  args: {
    lawyerUserId: v.id("users"),
    slot: v.string(),
    requestType: v.optional(v.union(v.literal("consultation"), v.literal("hiring"))),
    subject: v.optional(v.string()),
    message: v.optional(v.string()),
    intakePayload: v.any(),
  },
  handler: async (ctx, args) => {
    const { userId: citizenUserId, profile: callerProfile } = await requireOnboardedUser(ctx);
    if (callerProfile.accountType !== "citizen") {
      throw new Error("Only Client / Citizen accounts can initiate consultation or hiring requests.");
    }

    const lawyerProfile = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", args.lawyerUserId))
      .unique();
    if (
      !lawyerProfile ||
      !lawyerProfile.listed ||
      !lawyerProfile.verified ||
      (lawyerProfile.verificationStatus && lawyerProfile.verificationStatus !== "approved")
    ) {
      throw new Error("This lawyer profile is not currently available for verified bookings.");
    }
    const lawyerOwnerProfile = await getUserProfile(ctx, lawyerProfile.userId);
    if (
      lawyerOwnerProfile?.deletionRequestedAt ||
      lawyerOwnerProfile?.consentSettings?.lawyerDiscovery === false
    ) {
      throw new Error("This lawyer profile is not currently available for verified bookings.");
    }

    const now = Date.now();
    const bookingId = await ctx.db.insert("bookings", {
      citizenUserId,
      lawyerUserId: args.lawyerUserId,
      slot: args.slot,
      requestType: args.requestType ?? "consultation",
      subject: args.subject?.trim() || "Legal Consultation Request",
      message: args.message?.trim() || undefined,
      intakePayload: args.intakePayload,
      status: "requested",
      createdAt: now,
      updatedAt: now,
    });

    const requesterName =
      callerProfile?.displayName ||
      (typeof args.intakePayload?.name === "string" ? args.intakePayload.name : "A Client");

    await createNotification(ctx, {
      userId: args.lawyerUserId,
      title:
        args.requestType === "hiring"
          ? "New Hiring Request Received"
          : "New Consultation Request",
      message: `${requesterName} requested a ${args.requestType ?? "consultation"} slot on ${args.slot}.`,
      type: "booking",
      link: "/dashboard",
    });

    await createNotification(ctx, {
      userId: citizenUserId,
      title: "Request Sent to Advocate",
      message: `Your ${args.requestType ?? "consultation"} request for ${lawyerProfile.displayName} (${args.slot}) was submitted.`,
      type: "booking",
      link: "/user-dashboard",
    });

    return bookingId;
  },
});

export const myBookingsAsCitizen = query({
  args: {},
  handler: async (ctx) => {
    const citizenUserId = await currentUserId(ctx);
    if (!citizenUserId) return [];
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_citizen", (q) => q.eq("citizenUserId", citizenUserId))
      .order("desc")
      .collect();

    return Promise.all(
      bookings.map(async (b) => {
        const lawyer = await ctx.db
          .query("lawyerProfiles")
          .withIndex("by_user", (q) => q.eq("userId", b.lawyerUserId))
          .unique();
        return {
          ...b,
          lawyerName: lawyer?.displayName ?? "Verified Advocate",
          lawyerCity: lawyer?.city ?? "",
          lawyerPracticeAreas: lawyer?.practiceAreas ?? [],
          lawyerBci: lawyer?.bciEnrolmentNo ?? "",
        };
      }),
    );
  },
});

export const myBookingsAsLawyer = query({
  args: {},
  handler: async (ctx) => {
    const { userId } = await requireAdvocate(ctx);
    const bookings = await ctx.db
      .query("bookings")
      .withIndex("by_lawyer", (q) => q.eq("lawyerUserId", userId))
      .order("desc")
      .collect();

    return Promise.all(
      bookings.map(async (b) => {
        const citizenUser = await ctx.db.get(b.citizenUserId);
        const citizenProfile = await getUserProfile(ctx, b.citizenUserId);
        return {
          ...b,
          citizenName:
            citizenProfile?.displayName ||
            citizenUser?.name ||
            b.intakePayload?.name ||
            "Client",
          citizenEmail: citizenUser?.email || citizenProfile?.email || "",
          citizenPhone:
            citizenProfile?.phone ||
            citizenUser?.phone ||
            b.intakePayload?.contact ||
            "",
          citizenCity: citizenProfile?.city || "",
        };
      }),
    );
  },
});

export const respondToBooking = mutation({
  args: {
    bookingId: v.id("bookings"),
    status: v.union(v.literal("accepted"), v.literal("declined"), v.literal("completed")),
    lawyerNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireAdvocate(ctx);
    const booking = await ctx.db.get(args.bookingId);
    if (!booking) throw new Error("Booking request not found.");
    if (booking.lawyerUserId !== userId) {
      throw new Error("Forbidden: you can only manage your own consultation requests.");
    }

    await ctx.db.patch(args.bookingId, {
      status: args.status,
      lawyerNotes: args.lawyerNotes?.trim() || booking.lawyerNotes,
      updatedAt: Date.now(),
    });

    const lawyer = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    await createNotification(ctx, {
      userId: booking.citizenUserId,
      title: `Appointment ${args.status.charAt(0).toUpperCase() + args.status.slice(1)}`,
      message: `${lawyer?.displayName ?? "Your advocate"} marked your ${booking.requestType ?? "consultation"} request (${booking.slot}) as ${args.status}.`,
      type: "booking",
      link: "/user-dashboard",
    });

    return { ok: true };
  },
});

// Seed sample advocates strictly restricted to verified Administrators in non-strict environments.
export const seedSampleLawyers = mutation({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey, ["super_admin"]);
    if (process.env.PRODUCTION_STRICT === "true") {
      throw new Error("Sample advocate seeding is disabled in strict production mode.");
    }
    const samples = [
      {
        displayName: "Adv. A. Sample (demo)",
        professionalTitle: "Senior Litigating Advocate",
        bciEnrolmentNo: "DEMO/0001/2020",
        stateBarCouncil: "Bar Council of Delhi",
        yearsOfExperience: 9,
        qualifications: ["B.A. LL.B. (Hons.)", "LL.M. (Constitutional Law)"],
        casesHandledCount: 145,
        notableCaseHistory: [
          "Awarded INR 42 Lakh MACT compensation before Delhi High Court (2024)",
          "Successful quashing of wrongful FIR under BNSS Section 528",
        ],
        bio: "Focused on Motor Accident Claims Tribunal (MACT), third-party insurance disputes, and civil compensation litigation.",
        courtAdmissions: ["Delhi High Court", "Tis Hazari District Court"],
        availability: "Mon–Sat, 10:00 AM – 6:00 PM",
        practiceAreas: ["Motor Vehicle", "Insurance", "Civil Litigation"],
        languages: ["English", "Hindi"],
        city: "Delhi",
        feeRange: "₹2,000–₹5,000",
      },
      {
        displayName: "Adv. B. Example (demo)",
        professionalTitle: "Consumer & Commercial Counsel",
        bciEnrolmentNo: "DEMO/0002/2019",
        stateBarCouncil: "Bar Council of Maharashtra & Goa",
        yearsOfExperience: 7,
        qualifications: ["LL.B. (Mumbai Univ.)", "Diploma in Consumer Law"],
        casesHandledCount: 112,
        notableCaseHistory: [
          "Secured full builder refund + 10% interest before MahaRERA & SCDRC",
          "Enforced Order XXXVII summary commercial recovery suits",
        ],
        bio: "Represents consumers before District and State Consumer Commissions, e-commerce deficiency disputes, and NI Act Section 138 matters.",
        courtAdmissions: ["Bombay High Court", "State Consumer Commission"],
        availability: "Mon–Fri, 11:00 AM – 7:00 PM",
        practiceAreas: ["Consumer Dispute", "Commercial Litigation"],
        languages: ["English", "Marathi", "Hindi"],
        city: "Mumbai",
        feeRange: "₹1,500–₹4,000",
      },
      {
        displayName: "Adv. C. Placeholder (demo)",
        professionalTitle: "Property & Tenancy Specialist",
        bciEnrolmentNo: "DEMO/0003/2021",
        stateBarCouncil: "Bar Council of Tamil Nadu & Puducherry",
        yearsOfExperience: 6,
        qualifications: ["B.Com. LL.B.", "Certificate in Real Estate Law"],
        casesHandledCount: 84,
        notableCaseHistory: [
          "Drafted & enforced commercial lease recovery decrees in Chennai",
          "Resolved contested RERA possession delay claims",
        ],
        bio: "Handles Transfer of Property Act notices, lease agreements, title due diligence, and real estate RERA complaints.",
        courtAdmissions: ["Madras High Court", "City Civil Court Chennai"],
        availability: "Mon–Sat, 9:30 AM – 5:30 PM",
        practiceAreas: ["Property / Tenancy", "Family Law"],
        languages: ["English", "Tamil"],
        city: "Chennai",
        feeRange: "₹3,000–₹7,000",
      },
      {
        displayName: "Adv. D. Specimen (demo)",
        professionalTitle: "Cyber & Criminal Defense Counsel",
        bciEnrolmentNo: "DEMO/0004/2018",
        stateBarCouncil: "Karnataka State Bar Council",
        yearsOfExperience: 11,
        qualifications: ["B.Sc. LL.B.", "PG Diploma in Cyber Law"],
        casesHandledCount: 198,
        notableCaseHistory: [
          "Obtained anticipatory bail orders in multi-state IT Act proceedings",
          "Recovered frozen cyber-fraud bank balances under BNSS Sec 106",
        ],
        bio: "Advises on BNSS bail applications, cybercrime banking fraud recovery, and IT Act compliance matters.",
        courtAdmissions: ["Karnataka High Court", "CCH Bengaluru"],
        availability: "Tue–Sat, 10:00 AM – 6:30 PM",
        practiceAreas: ["Criminal Law", "Cyber Law", "Motor Vehicle", "Consumer Dispute"],
        languages: ["English", "Kannada", "Hindi"],
        city: "Bengaluru",
        feeRange: "₹2,500–₹6,000",
      },
    ];
    const existing = await ctx.db.query("lawyerProfiles").take(200);
    const seen = new Set(existing.map((p) => p.displayName));
    let inserted = 0;
    for (const s of samples) {
      if (seen.has(s.displayName)) continue;
      const userId = await ctx.db.insert("users", { name: s.displayName });
      await ctx.db.insert("lawyerProfiles", {
        userId,
        ...s,
        listed: true,
        verified: true,
        verificationStatus: "approved",
        verifiedAt: Date.now(),
      });
      inserted++;
    }
    return { inserted };
  },
});
