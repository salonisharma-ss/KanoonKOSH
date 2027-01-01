import { invalidateSessions, modifyAccountCredentials } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { dispatchOtpMessage, isStrictOtpMode } from "./lib/otp";
import { consumeRateLimitBucket } from "./rateLimits";
import {
  audit,
  clearAllMfaApprovalsForUser,
  createNotification,
  currentUserId,
  getUserProfile,
  requireUser,
} from "./model/access";

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateSecureToken(bytesLen = 24): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

export const ensureProfile = mutation({
  args: {
    accountType: v.union(v.literal("citizen"), v.literal("advocate")),
  },
  handler: async (ctx, { accountType }) => {
    const userId = await requireUser(ctx);
    const existing = await getUserProfile(ctx, userId);

    if (existing) {
      if (existing.accountType !== accountType) {
        throw new Error(
          `This email is already registered as a ${
            existing.accountType === "advocate" ? "Lawyer / Advocate" : "Client / Citizen"
          }. Sign in using that portal.`,
        );
      }
      return existing;
    }

    const user = await ctx.db.get(userId);
    const profileId = await ctx.db.insert("userProfiles", {
      userId,
      accountType,
      displayName: user?.name ?? undefined,
      email: user?.email ?? undefined,
      phone: user?.phone ?? undefined,
      city: undefined,
      emailVerified: false,
      mobileVerified: false,
      onboardingComplete: false,
      createdAt: Date.now(),
    });

    if (accountType === "advocate") {
      const firmId = await ctx.db.insert("firms", {
        name: user?.name ? `Chambers of ${user.name}` : "My Legal Practice",
        ownerUserId: userId,
        plan: "basic",
      });
      await ctx.db.insert("memberships", { userId, firmId, role: "firm_admin" });
    }

    return await ctx.db.get(profileId);
  },
});

export const generateKycUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const completeRegistration = mutation({
  args: {
    accountType: v.union(v.literal("citizen"), v.literal("advocate")),
    roleCategory: v.optional(
      v.union(
        v.literal("citizen"),
        v.literal("advocate"),
        v.literal("law_firm"),
        v.literal("law_student"),
      ),
    ),
    displayName: v.string(),
    phone: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    preferredLanguage: v.optional(v.string()),
    legalTopic: v.optional(v.string()),
    // Role-specific Law Firm & Student/Researcher fields
    firmDetails: v.optional(
      v.object({
        firmName: v.string(),
        registrationNumber: v.optional(v.string()),
        authorizedRepName: v.string(),
        authorizedRepTitle: v.optional(v.string()),
        firmSize: v.optional(v.string()),
        officialWebsite: v.optional(v.string()),
      }),
    ),
    studentDetails: v.optional(
      v.object({
        institutionName: v.string(),
        degreeProgram: v.string(),
        enrolmentOrRollNo: v.optional(v.string()),
        graduationYear: v.optional(v.string()),
        researchArea: v.optional(v.string()),
      }),
    ),
    // Lawyer-specific fields
    bciEnrolmentNo: v.optional(v.string()),
    stateBarCouncil: v.optional(v.string()),
    enrolmentYear: v.optional(v.number()),
    dateOfBirth: v.optional(v.string()),
    practiceLocation: v.optional(v.string()),
    practiceAreas: v.optional(v.array(v.string())),
    yearsOfExperience: v.optional(v.number()),
    bio: v.optional(v.string()),
    feeRange: v.optional(v.string()),
    professionalTitle: v.optional(v.string()),
    languages: v.optional(v.array(v.string())),
    availability: v.optional(v.string()),
    qualifications: v.optional(v.array(v.string())),
    courtAdmissions: v.optional(v.array(v.string())),
    officeAddress: v.optional(v.string()),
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
  },
  handler: async (ctx, args) => {
    const resolvedCategory =
      args.roleCategory ?? (args.accountType === "advocate" ? "advocate" : "citizen");
    const effectiveAccountType: "citizen" | "advocate" =
      resolvedCategory === "advocate" || resolvedCategory === "law_firm"
        ? "advocate"
        : "citizen";

    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    const existing = await getUserProfile(ctx, userId);

    if (existing && existing.onboardingComplete && existing.accountType !== effectiveAccountType) {
      throw new Error(
        `This email is already registered as a ${
          existing.accountType === "advocate" ? "Lawyer / Advocate" : "Client / Citizen"
        }. Please sign in through the ${
          existing.accountType === "advocate" ? "Lawyer" : "Client"
        } login portal.`,
      );
    }

    const cleanName = args.displayName.trim();
    const cleanPhone = args.phone?.trim() || undefined;
    const cleanCity = args.city?.trim() || undefined;
    const cleanState = args.state?.trim() || undefined;

    if (!cleanName) throw new Error("Full name is required.");

    if (effectiveAccountType === "advocate") {
      if (!args.bciEnrolmentNo?.trim()) {
        throw new Error(
          resolvedCategory === "law_firm"
            ? "Lead Advocate / Partner Bar Council Enrollment Number is required."
            : "Bar Council Enrollment Number is required for lawyer accounts.",
        );
      }
      if (!args.stateBarCouncil?.trim()) {
        throw new Error("State Bar Council is required for advocate & firm accounts.");
      }
      if (resolvedCategory === "law_firm") {
        if (!args.firmDetails?.firmName?.trim() || !args.firmDetails?.authorizedRepName?.trim()) {
          throw new Error("Law Firm name and authorized representative name are required.");
        }
      }
    }

    if (resolvedCategory === "law_student") {
      if (
        !args.studentDetails?.institutionName?.trim() ||
        !args.studentDetails?.degreeProgram?.trim()
      ) {
        throw new Error("University / institution name and degree program are required for law students and researchers.");
      }
    }

    await ctx.db.patch(userId, {
      name: cleanName,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
    });

    const cleanFirmDetails =
      resolvedCategory === "law_firm" && args.firmDetails
        ? {
            firmName: args.firmDetails.firmName.trim(),
            registrationNumber: args.firmDetails.registrationNumber?.trim() || undefined,
            authorizedRepName: args.firmDetails.authorizedRepName.trim(),
            authorizedRepTitle: args.firmDetails.authorizedRepTitle?.trim() || undefined,
            firmSize: args.firmDetails.firmSize?.trim() || undefined,
            officialWebsite: args.firmDetails.officialWebsite?.trim() || undefined,
          }
        : undefined;

    const cleanStudentDetails =
      resolvedCategory === "law_student" && args.studentDetails
        ? {
            institutionName: args.studentDetails.institutionName.trim(),
            degreeProgram: args.studentDetails.degreeProgram.trim(),
            enrolmentOrRollNo: args.studentDetails.enrolmentOrRollNo?.trim() || undefined,
            graduationYear: args.studentDetails.graduationYear?.trim() || undefined,
            researchArea: args.studentDetails.researchArea?.trim() || undefined,
          }
        : undefined;

    let profileId: Id<"userProfiles">;
    if (existing) {
      await ctx.db.patch(existing._id, {
        accountType: effectiveAccountType,
        roleCategory: resolvedCategory,
        displayName: cleanName,
        email: user?.email ?? existing.email,
        phone: cleanPhone,
        city: cleanCity,
        state: cleanState,
        preferredLanguage: args.preferredLanguage?.trim() || existing.preferredLanguage || "English",
        legalTopic: args.legalTopic?.trim() || existing.legalTopic,
        ...(cleanFirmDetails ? { firmDetails: cleanFirmDetails } : {}),
        ...(cleanStudentDetails ? { studentDetails: cleanStudentDetails } : {}),
        onboardingComplete: true,
      });
      profileId = existing._id;
    } else {
      profileId = await ctx.db.insert("userProfiles", {
        userId,
        accountType: effectiveAccountType,
        roleCategory: resolvedCategory,
        displayName: cleanName,
        email: user?.email ?? undefined,
        phone: cleanPhone,
        city: cleanCity,
        state: cleanState,
        preferredLanguage: args.preferredLanguage?.trim() || "English",
        legalTopic: args.legalTopic?.trim() || undefined,
        ...(cleanFirmDetails ? { firmDetails: cleanFirmDetails } : {}),
        ...(cleanStudentDetails ? { studentDetails: cleanStudentDetails } : {}),
        emailVerified: Boolean(user?.emailVerificationTime),
        ...(user?.emailVerificationTime ? { emailVerifiedAt: user.emailVerificationTime } : {}),
        mobileVerified: false,
        notificationPrefs: {
          emailAlerts: true,
          appointmentAlerts: true,
          caseUpdates: true,
        },
        onboardingComplete: true,
        createdAt: Date.now(),
      });
    }

    if (effectiveAccountType === "advocate") {
      const existingMembership = await ctx.db
        .query("memberships")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();

      if (!existingMembership) {
        const firmId = await ctx.db.insert("firms", {
          name: cleanFirmDetails?.firmName || `Chambers of ${cleanName}`,
          ownerUserId: userId,
          plan: "basic",
        });
        await ctx.db.insert("memberships", { userId, firmId, role: "firm_admin" });
      } else if (cleanFirmDetails?.firmName) {
        await ctx.db.patch(existingMembership.firmId, { name: cleanFirmDetails.firmName });
      }

      const existingLawyer = await ctx.db
        .query("lawyerProfiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique();

      const lawyerFields = {
        userId,
        displayName: cleanName,
        professionalTitle: args.professionalTitle?.trim() || "Advocate",
        bciEnrolmentNo: args.bciEnrolmentNo?.trim().toUpperCase(),
        stateBarCouncil: args.stateBarCouncil?.trim(),
        enrolmentYear: args.enrolmentYear ?? existingLawyer?.enrolmentYear,
        dateOfBirth: args.dateOfBirth?.trim() || existingLawyer?.dateOfBirth,
        practiceLocation: args.practiceLocation?.trim() || cleanCity || existingLawyer?.practiceLocation,
        yearsOfExperience: args.yearsOfExperience ?? 0,
        bio: args.bio?.trim() || undefined,
        qualifications: args.qualifications?.length ? args.qualifications : ["LL.B."],
        courtAdmissions: args.courtAdmissions?.length ? args.courtAdmissions : undefined,
        officeAddress: args.officeAddress?.trim() || undefined,
        aibeCertificateNumber:
          args.aibeCertificateNumber?.trim().toUpperCase() || existingLawyer?.aibeCertificateNumber,
        aibeYear: args.aibeYear ?? existingLawyer?.aibeYear,
        aibeQualifyingStatus:
          args.aibeQualifyingStatus ?? existingLawyer?.aibeQualifyingStatus,
        copExpiryDate: args.copExpiryDate?.trim() || existingLawyer?.copExpiryDate,
        barIdExpiryDate: args.barIdExpiryDate?.trim() || existingLawyer?.barIdExpiryDate,
        govIdExpiry: args.govIdExpiry?.trim() || existingLawyer?.govIdExpiry,
        barCertExpiry: args.barCertExpiry?.trim() || existingLawyer?.barCertExpiry,
        photoStorageId: args.photoStorageId ?? existingLawyer?.photoStorageId,
        govIdType: args.govIdType?.trim() || existingLawyer?.govIdType,
        govIdLast4: args.govIdLast4?.trim().slice(-4) || existingLawyer?.govIdLast4,
        govIdStorageId: args.govIdStorageId ?? existingLawyer?.govIdStorageId,
        barCertificateStorageId:
          args.barCertificateStorageId ?? existingLawyer?.barCertificateStorageId,
        barIdCardStorageId: args.barIdCardStorageId ?? existingLawyer?.barIdCardStorageId,
        copStorageId: args.copStorageId ?? existingLawyer?.copStorageId,
        govIdFileHash: args.govIdFileHash ?? existingLawyer?.govIdFileHash,
        barCertFileHash: args.barCertFileHash ?? existingLawyer?.barCertFileHash,
        barIdCardFileHash: args.barIdCardFileHash ?? existingLawyer?.barIdCardFileHash,
        copFileHash: args.copFileHash ?? existingLawyer?.copFileHash,
        govIdExtractedText:
          args.govIdExtractedText?.slice(0, 6000) ?? existingLawyer?.govIdExtractedText,
        barCertExtractedText:
          args.barCertExtractedText?.slice(0, 6000) ?? existingLawyer?.barCertExtractedText,
        barIdCardExtractedText:
          args.barIdCardExtractedText?.slice(0, 6000) ?? existingLawyer?.barIdCardExtractedText,
        copExtractedText:
          args.copExtractedText?.slice(0, 6000) ?? existingLawyer?.copExtractedText,
        availability: args.availability?.trim() || "Mon–Sat, 10:00 AM – 6:00 PM",
        phone: cleanPhone,
        practiceAreas:
          args.practiceAreas && args.practiceAreas.length > 0
            ? args.practiceAreas
            : ["General Legal Practice"],
        languages:
          args.languages && args.languages.length > 0 ? args.languages : ["English", "Hindi"],
        city: cleanCity,
        feeRange: args.feeRange?.trim() || "Discretionary / On Request",
        listed: true,
        // Verification is ALWAYS reviewed/approved externally — never self-verified.
        verified: existingLawyer?.verified ?? false,
        verificationStatus: existingLawyer?.verificationStatus ?? ("pending" as const),
        aiVerificationStatus: existingLawyer?.aiVerificationStatus ?? ("pending" as const),
      };

      if (existingLawyer) {
        await ctx.db.patch(existingLawyer._id, lawyerFields);
      } else {
        await ctx.db.insert("lawyerProfiles", lawyerFields);
      }

      await createNotification(ctx, {
        userId,
        title: "Advocate Account Registered (Verification Pending)",
        message:
          "Your chambers workspace is active. Your Bar Council credentials are queued for verification before appearing in the verified public directory.",
        type: "verification",
        link: "/dashboard",
      });
    } else {
      await createNotification(ctx, {
        userId,
        title: "Welcome to KanoonKOSH",
        message:
          "Your client account is ready. Use the AI Legal Assistant, Document Summarizer, or Find a Verified Lawyer.",
        type: "system",
        link: "/user-dashboard",
      });
    }

    await audit(ctx, "account.register", `userProfiles/${profileId}`, undefined, {
      accountType: effectiveAccountType,
      roleCategory: resolvedCategory,
    });

    return {
      profileId,
      accountType: effectiveAccountType,
      roleCategory: resolvedCategory,
    };
  },
});

export const getAuthCapabilities = query({
  args: {},
  handler: async () => {
    return {
      passwordEnabled: true,
      googleOAuthEnabled: Boolean(
        process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim(),
      ),
    };
  },
});

/** Verify after sign-in that the user's accountType matches the portal, or indicate onboarding needed. */
export const verifyPortalLogin = mutation({
  args: {
    expectedRole: v.optional(v.union(v.literal("citizen"), v.literal("advocate"))),
  },
  handler: async (ctx, { expectedRole }) => {
    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    const profile = await getUserProfile(ctx, userId);

    if (!profile || !profile.onboardingComplete) {
      return {
        needsOnboarding: true as const,
        accountType: profile?.accountType ?? null,
        roleCategory: profile?.roleCategory ?? null,
        redirectTo: expectedRole ? `/onboarding?role=${expectedRole}` : "/onboarding",
        mfaRequired: false,
        mfaChannel: "email" as const,
        suggestedName: profile?.displayName ?? user?.name ?? "",
        suggestedEmail: profile?.email ?? user?.email ?? "",
      };
    }

    if (expectedRole && profile.accountType !== expectedRole) {
      const registeredLabel =
        profile.accountType === "advocate" ? "Lawyer / Advocate" : "Client / Citizen";
      const targetLabel = expectedRole === "advocate" ? "Lawyer" : "Client";
      throw new Error(
        `Role mismatch: This email is registered as a ${registeredLabel}, not a ${targetLabel} account. Please switch to the ${registeredLabel} Login tab.`,
      );
    }

    return {
      needsOnboarding: false as const,
      accountType: profile.accountType,
      roleCategory: profile.roleCategory ?? profile.accountType,
      redirectTo: profile.accountType === "advocate" ? "/dashboard" : "/user-dashboard",
      mfaRequired: false,
      mfaChannel: (profile.mfaChannel ?? "email") as "email" | "phone",
      suggestedName: profile.displayName ?? user?.name ?? "",
      suggestedEmail: profile.email ?? user?.email ?? "",
    };
  },
});

export const getPendingOnboardingContext = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;
    const [user, profile, authAccounts] = await Promise.all([
      ctx.db.get(userId),
      getUserProfile(ctx, userId),
      ctx.db
        .query("authAccounts")
        .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
        .collect(),
    ]);
    return {
      userId,
      hasProfile: Boolean(profile),
      accountType: profile?.accountType ?? null,
      roleCategory: profile?.roleCategory ?? null,
      onboardingComplete: Boolean(profile?.onboardingComplete),
      name: profile?.displayName ?? user?.name ?? "",
      email: profile?.email ?? user?.email ?? "",
      image: user?.image ?? undefined,
      emailVerified: Boolean(profile?.emailVerified || user?.emailVerificationTime),
      providers: authAccounts.map((a) => a.provider),
    };
  },
});

export const verifySessionToken = query({
  args: {},
  handler: async (ctx) => {
    return currentUserId(ctx);
  },
});

export const assertOnboardedUserInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    const profile = await getUserProfile(ctx, userId);
    if (!profile || !profile.onboardingComplete) {
      throw new Error("Account setup incomplete. Please complete registration first.");
    }
    return {
      userId,
      accountType: profile.accountType,
      roleCategory: profile.roleCategory ?? profile.accountType,
    };
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    const profile = await getUserProfile(ctx, userId);
    if (!profile) return null;

    const membership = await ctx.db
      .query("memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();

    const lawyerProfile = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const avatarStorageId = profile.photoStorageId ?? lawyerProfile?.photoStorageId;
    const photoUrl = avatarStorageId
      ? await ctx.storage.getUrl(avatarStorageId)
      : lawyerProfile?.photoUrl ?? user?.image ?? null;

    return {
      userId,
      email: user?.email ?? profile.email ?? null,
      name: user?.name ?? profile.displayName ?? null,
      phone: user?.phone ?? profile.phone ?? null,
      city: profile.city ?? null,
      state: profile.state ?? null,
      address: profile.address ?? null,
      photoUrl: photoUrl ?? undefined,
      preferredLanguage: profile.preferredLanguage ?? "English",
      legalTopic: profile.legalTopic ?? null,
      emailVerified: Boolean(profile.emailVerified || user?.emailVerificationTime),
      mobileVerified: profile.mobileVerified ?? false,
      mfaEnabled: false,
      mfaChannel: (profile.mfaChannel ?? "email") as "email" | "phone",
      mfaRequiredForSession: false,
      consentSettings: profile.consentSettings ?? {
        aiProcessing: true,
        lawyerDiscovery: true,
        analytics: true,
        updatedAt: profile.createdAt,
      },
      deletionRequestedAt: profile.deletionRequestedAt ?? undefined,
      notificationPrefs: profile.notificationPrefs ?? {
        emailAlerts: true,
        appointmentAlerts: true,
        caseUpdates: true,
      },
      accountType: profile.accountType,
      roleCategory: profile.roleCategory ?? profile.accountType,
      firmDetails: profile.firmDetails ?? null,
      studentDetails: profile.studentDetails ?? null,
      onboardingComplete: profile.onboardingComplete,
      firmId: membership?.firmId ?? null,
      role: membership?.role ?? null,
      lawyerProfileId: lawyerProfile?._id ?? null,
      lawyerProfile: lawyerProfile ?? null,
    };
  },
});

export const generateProfilePhotoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return ctx.storage.generateUploadUrl();
  },
});

export const updateProfile = mutation({
  args: {
    displayName: v.string(),
    phone: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    address: v.optional(v.string()),
    photoStorageId: v.optional(v.id("_storage")),
    preferredLanguage: v.optional(v.string()),
    legalTopic: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const profile = await getUserProfile(ctx, userId);
    if (!profile) throw new Error("Complete account setup before editing your profile.");

    const cleanName = args.displayName.trim();
    if (!cleanName) throw new Error("Full name cannot be empty.");

    await ctx.db.patch(profile._id, {
      displayName: cleanName,
      phone: args.phone?.trim() || undefined,
      city: args.city?.trim() || undefined,
      state: args.state?.trim() || undefined,
      address: args.address?.trim() || undefined,
      ...(args.photoStorageId ? { photoStorageId: args.photoStorageId } : {}),
      preferredLanguage: args.preferredLanguage?.trim() || profile.preferredLanguage,
      legalTopic: args.legalTopic?.trim() || profile.legalTopic,
      onboardingComplete: true,
    });
    if (args.photoStorageId && profile.accountType === "advocate") {
      const lp = await ctx.db
        .query("lawyerProfiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique();
      if (lp) {
        await ctx.db.patch(lp._id, { photoStorageId: args.photoStorageId });
      }
    }
    await ctx.db.patch(userId, {
      name: cleanName,
      phone: args.phone?.trim() || undefined,
    });
    return profile._id;
  },
});

export const updateNotificationPrefs = mutation({
  args: {
    emailAlerts: v.boolean(),
    appointmentAlerts: v.boolean(),
    caseUpdates: v.boolean(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const profile = await getUserProfile(ctx, userId);
    if (!profile) throw new Error("Profile not found.");
    await ctx.db.patch(profile._id, { notificationPrefs: args });
    return { ok: true };
  },
});

/** Persist user's live EN / HI interface preference across reloads and sessions. */
export const setPreferredLanguage = mutation({
  args: {
    language: v.union(v.literal("EN"), v.literal("HI")),
  },
  handler: async (ctx, { language }) => {
    const userId = await currentUserId(ctx);
    if (!userId) return { ok: false };
    const profile = await getUserProfile(ctx, userId);
    if (!profile) return { ok: false };
    await ctx.db.patch(profile._id, {
      preferredLanguage: language === "HI" ? "Hindi" : "English",
    });
    return { ok: true, preferredLanguage: language === "HI" ? "Hindi" : "English" };
  },
});

// ── Forgot Password / Reset Password (OTP-Ready Architecture) ────────────────

export const findPasswordAccountByEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", email),
      )
      .unique();
    if (!account) return null;
    const profile = await getUserProfile(ctx, account.userId);
    return {
      userId: account.userId,
      accountType: profile?.accountType ?? "citizen",
    };
  },
});

export const storeResetToken = internalMutation({
  args: {
    userId: v.id("users"),
    email: v.string(),
    tokenHash: v.string(),
    otpCodeHash: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const recent = await ctx.db
      .query("passwordResetTokens")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .order("desc")
      .take(10);
    const recentCount = recent.filter((r) => now - r.createdAt < 15 * 60 * 1000).length;
    if (recentCount >= 5) {
      throw new Error("Too many password reset requests. Please wait 15 minutes before trying again.");
    }

    return ctx.db.insert("passwordResetTokens", {
      userId: args.userId,
      email: args.email,
      tokenHash: args.tokenHash,
      otpCodeHash: args.otpCodeHash,
      channel: "token",
      expiresAt: args.expiresAt,
      attempts: 0,
      createdAt: now,
    });
  },
});

export const consumeResetThrottleInternal = internalMutation({
  args: { emailHash: v.string() },
  handler: async (ctx, { emailHash }) => {
    const res = await consumeRateLimitBucket(ctx, {
      key: `pw_reset:req:${emailHash}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!res.allowed) {
      throw new Error("Too many password reset requests. Please wait 15 minutes before trying again.");
    }
  },
});

export const verifyAndConsumeResetToken = internalMutation({
  args: {
    email: v.string(),
    tokenHash: v.optional(v.string()),
    otpCodeHash: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{ ok: true; userId: Id<"users"> } | { ok: false; error: string }> => {
    const now = Date.now();
    const candidates = await ctx.db
      .query("passwordResetTokens")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .order("desc")
      .take(10);

    const match = candidates.find((row) => {
      if (row.usedAt !== undefined) return false;
      if (row.expiresAt < now) return false;
      if ((row.attempts ?? 0) >= 5) return false;
      if (args.tokenHash && row.tokenHash === args.tokenHash) return true;
      if (args.otpCodeHash && row.otpCodeHash === args.otpCodeHash) return true;
      return false;
    });

    if (!match) {
      const emailHash = await sha256Hex(args.email.toLowerCase());
      const failBucket = await consumeRateLimitBucket(ctx, {
        key: `pw_reset:verify_fail:${emailHash}`,
        limit: 10,
        windowMs: 15 * 60 * 1000,
        blockDurationMs: 15 * 60 * 1000,
        now,
      });
      if (!failBucket.allowed) {
        return {
          ok: false,
          error: "Too many failed reset verification attempts. Wait 15 minutes before retrying.",
        };
      }
      const latestActive = candidates.find(
        (row) => row.usedAt === undefined && row.expiresAt >= now,
      );
      if (latestActive) {
        const nextAttempts = (latestActive.attempts ?? 0) + 1;
        await ctx.db.patch(latestActive._id, { attempts: nextAttempts });
        if (nextAttempts >= 5) {
          return {
            ok: false,
            error: "Too many failed reset attempts. Please request a fresh reset code.",
          };
        }
      }
      return {
        ok: false,
        error: "Invalid or expired password reset token/code. Please request a new reset.",
      };
    }

    await ctx.db.patch(match._id, { usedAt: now });
    await clearAllMfaApprovalsForUser(ctx, match.userId);
    await ctx.db.insert("loginEvents", {
      userId: match.userId,
      email: args.email,
      eventType: "password_reset",
      status: "success",
      detail: "Password reset verified and prior sessions invalidated",
      createdAt: now,
    });
    await createNotification(ctx, {
      userId: match.userId,
      title: "Password Reset Completed",
      message: "Your KanoonKOSH account password was successfully updated and prior sessions invalidated.",
      type: "system",
    });

    return { ok: true, userId: match.userId };
  },
});

export const requestPasswordReset = action({
  args: {
    email: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    ok: boolean;
    message: string;
    resetToken?: string;
    otpCode?: string;
    expiresInMinutes: number;
  }> => {
    const email = args.email.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      throw new Error("Please enter a valid registered email address.");
    }

    const emailHash = await sha256Hex(email);
    await ctx.runMutation(internal.accounts.consumeResetThrottleInternal, { emailHash });

    const found = await ctx.runQuery(internal.accounts.findPasswordAccountByEmail, {
      email,
    });

    // Always respond cleanly without leaking account existence in production mode.
    if (!found) {
      return {
        ok: true,
        message:
          "If an account exists for this email, a password reset link and verification code have been generated.",
        expiresInMinutes: 15,
      };
    }

    const rawToken = generateSecureToken(24);
    const otpCode = generateSixDigitOtp();
    const tokenHash = await sha256Hex(rawToken);
    const otpCodeHash = await sha256Hex(otpCode);
    const expiresAt = Date.now() + 15 * 60 * 1000;

    await ctx.runMutation(internal.accounts.storeResetToken, {
      userId: found.userId,
      email,
      tokenHash,
      otpCodeHash,
      expiresAt,
    });

    const dispatched = await dispatchOtpMessage({
      channel: "email",
      target: email,
      code: otpCode,
      purposeLabel: "Password Reset",
    });

    const hideCodeFromClient = isStrictOtpMode() || dispatched.deliveredExternal;

    return {
      ok: true,
      message: dispatched.deliveredExternal
        ? "Password reset instructions have been emailed to your registered address."
        : isStrictOtpMode()
          ? "Password reset instructions have been sent to your registered email."
          : "Password reset link generated below.",
      ...(hideCodeFromClient ? {} : { resetToken: rawToken }),
      expiresInMinutes: 15,
    };
  },
});

export const resetPassword = action({
  args: {
    email: v.string(),
    tokenOrCode: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, args): Promise<{ ok: boolean }> => {
    const email = args.email.trim().toLowerCase();
    const tokenOrCode = args.tokenOrCode.trim();
    const newPassword = args.newPassword;

    if (!email || !tokenOrCode) {
      throw new Error("Email and reset token/code are required.");
    }
    if (newPassword.length < 8) {
      throw new Error("New password must be at least 8 characters long.");
    }

    const hash = await sha256Hex(tokenOrCode);
    const verifiedReset = await ctx.runMutation(
      internal.accounts.verifyAndConsumeResetToken,
      {
        email,
        tokenHash: hash,
        otpCodeHash: hash,
      },
    );
    if (!verifiedReset.ok) {
      throw new Error(verifiedReset.error);
    }

    await modifyAccountCredentials(ctx, {
      provider: "password",
      account: { id: email, secret: newPassword },
    });

    await invalidateSessions(ctx, { userId: verifiedReset.userId });

    return { ok: true };
  },
});
