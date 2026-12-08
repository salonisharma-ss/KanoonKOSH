// Verified advocate directory + consultation/hiring booking + saved lawyers.
// Compliance-safe (BCI Rule 36):
//   - Only VERIFIED + LISTED profiles are returned in public discovery.
//   - Neutral ordering (city, then name) — NO ranking by engagement/quality.
//   - Unverified profiles are NEVER presented as verified professionals.
import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import {
  createNotification,
  currentUserId,
  getUserProfile,
  requireAdvocate,
  requireUser,
} from "./model/access";

export const upsertLawyerProfile = mutation({
  args: {
    displayName: v.string(),
    professionalTitle: v.optional(v.string()),
    bciEnrolmentNo: v.optional(v.string()),
    stateBarCouncil: v.optional(v.string()),
    yearsOfExperience: v.optional(v.number()),
    bio: v.optional(v.string()),
    courtAdmissions: v.optional(v.array(v.string())),
    availability: v.optional(v.string()),
    phone: v.optional(v.string()),
    officeAddress: v.optional(v.string()),
    practiceAreas: v.array(v.string()),
    languages: v.array(v.string()),
    city: v.optional(v.string()),
    feeRange: v.optional(v.string()),
    listed: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireAdvocate(ctx);
    const existing = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    const fields = {
      userId,
      displayName: args.displayName.trim(),
      professionalTitle: args.professionalTitle?.trim() || existing?.professionalTitle || "Advocate",
      bciEnrolmentNo: args.bciEnrolmentNo?.trim().toUpperCase() || existing?.bciEnrolmentNo,
      stateBarCouncil: args.stateBarCouncil?.trim() || existing?.stateBarCouncil,
      yearsOfExperience: args.yearsOfExperience ?? existing?.yearsOfExperience ?? 0,
      bio: args.bio?.trim() || existing?.bio,
      courtAdmissions: args.courtAdmissions ?? existing?.courtAdmissions,
      availability: args.availability?.trim() || existing?.availability || "Mon–Sat, 10:00 AM – 6:00 PM",
      phone: args.phone?.trim() || existing?.phone,
      officeAddress: args.officeAddress?.trim() || existing?.officeAddress,
      practiceAreas: args.practiceAreas,
      languages: args.languages,
      city: args.city?.trim() || undefined,
      feeRange: args.feeRange?.trim() || undefined,
      listed: args.listed,
      // Verification is NEVER self-serve — preserved from admin approval state.
      verified: existing?.verified ?? false,
      verificationStatus: existing?.verificationStatus ?? ("pending" as const),
      verifiedAt: existing?.verifiedAt,
    };
    if (existing) {
      await ctx.db.patch(existing._id, fields);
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
    return ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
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
    city: v.optional(v.string()),
    minExperience: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let profiles = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_listed_verified", (q) => q.eq("listed", true).eq("verified", true))
      .collect();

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
    if (args.city) {
      const cityNeedle = args.city.trim().toLowerCase();
      profiles = profiles.filter((p) =>
        (p.city ?? "").toLowerCase().includes(cityNeedle),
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
          p.stateBarCouncil,
          p.bio,
          ...p.practiceAreas,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }

    // Neutral ordering (never a quality/engagement score).
    profiles.sort(
      (a, b) =>
        (a.city ?? "").localeCompare(b.city ?? "") ||
        a.displayName.localeCompare(b.displayName),
    );

    return profiles.map((p) => ({
      _id: p._id,
      userId: p.userId,
      displayName: p.displayName,
      professionalTitle: p.professionalTitle ?? "Advocate",
      bciEnrolmentNo: p.bciEnrolmentNo,
      stateBarCouncil: p.stateBarCouncil,
      yearsOfExperience: p.yearsOfExperience ?? 0,
      bio: p.bio,
      courtAdmissions: p.courtAdmissions ?? [],
      availability: p.availability ?? "By Appointment",
      photoUrl: p.photoUrl,
      practiceAreas: p.practiceAreas,
      languages: p.languages,
      city: p.city,
      feeRange: p.feeRange,
      verified: p.verified,
    }));
  },
});

export const getLawyerProfile = query({
  args: { lawyerProfileId: v.id("lawyerProfiles") },
  handler: async (ctx, { lawyerProfileId }) => {
    const profile = await ctx.db.get(lawyerProfileId);
    if (!profile) return null;
    const callerId = await currentUserId(ctx);
    // Do not expose unverified profiles publicly except to the profile owner.
    if (!profile.verified && profile.userId !== callerId) {
      return null;
    }
    return profile;
  },
});

// ── Saved Lawyers (User / Client Dashboard) ─────────────────────────────────
export const toggleSavedLawyer = mutation({
  args: { lawyerProfileId: v.id("lawyerProfiles") },
  handler: async (ctx, { lawyerProfileId }) => {
    const citizenUserId = await requireUser(ctx);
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
    if (!lawyer || !lawyer.verified) {
      throw new Error("Only verified lawyer profiles can be saved.");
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
        if (!profile || !profile.verified) return null;
        return {
          savedId: s._id,
          savedAt: s.createdAt,
          ...profile,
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
    const citizenUserId = await requireUser(ctx);
    const callerProfile = await getUserProfile(ctx, citizenUserId);
    if (callerProfile && callerProfile.accountType !== "citizen") {
      throw new Error("Only Client / Citizen accounts can initiate consultation or hiring requests.");
    }

    const lawyerProfile = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", args.lawyerUserId))
      .unique();
    if (!lawyerProfile || !lawyerProfile.listed || !lawyerProfile.verified) {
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

// Seed fictional sample advocates so the directory demonstrates immediately before real
// lawyers are approved by an admin.
export const seedSampleLawyers = mutation({
  args: {},
  handler: async (ctx) => {
    const samples = [
      {
        displayName: "Adv. A. Sample (demo)",
        professionalTitle: "Senior Litigating Advocate",
        bciEnrolmentNo: "DEMO/0001/2020",
        stateBarCouncil: "Bar Council of Delhi",
        yearsOfExperience: 9,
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
