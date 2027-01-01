import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { action, internalQuery, mutation, query } from "./_generated/server";
import { fnv1a } from "./lib/hash";
import { classifyReliability, parseApprovedSourcePayload } from "./lib/publicDiscovery";
import {
  audit,
  clearAllMfaApprovalsForUser,
  createNotification,
  currentUserId,
  getUserProfile,
  requireUser,
} from "./model/access";
import { ingestNormalizedRecordsHelper } from "./publicDiscovery";
import { consumeRateLimitBucket } from "./rateLimits";

type AdminRole = "super_admin" | "verification_officer" | "compliance_auditor";

export async function assertAdminAccess(
  ctx: any,
  adminKey?: string,
  requiredRoles?: AdminRole[],
): Promise<{ via: "email" | "key"; actorId?: any; adminRole: AdminRole; adminEmail?: string }> {
  const userId = await currentUserId(ctx);
  const configuredEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (userId) {
    const user = await ctx.db.get(userId);
    const email = (user?.email || "").toLowerCase();
    if (email && configuredEmails.includes(email)) {
      return { via: "email" as const, actorId: userId, adminRole: "super_admin", adminEmail: email };
    }
    if (email) {
      const adminRow = await ctx.db
        .query("adminAccounts")
        .withIndex("by_email", (q: any) => q.eq("email", email))
        .unique();
      if (adminRow && adminRow.active) {
        if (requiredRoles && !requiredRoles.includes(adminRow.role)) {
          throw new Error(`Forbidden: Requires ${requiredRoles.join(" or ")} permissions.`);
        }
        return {
          via: "email" as const,
          actorId: userId,
          adminRole: adminRow.role,
          adminEmail: email,
        };
      }
    }
  }

  if (process.env.DISABLE_LEGACY_ADMIN_KEY === "true") {
    throw new Error(
      "Shared admin security key is disabled. Sign in with an authorized Administrator account.",
    );
  }

  const configuredKey = process.env.ADMIN_ACCESS_KEY;
  if (!configuredKey) {
    throw new Error(
      "ADMIN_ACCESS_KEY is not configured in Convex environment variables. Run `npx convex env set ADMIN_ACCESS_KEY <secret>`.",
    );
  }
  if (!adminKey || adminKey !== configuredKey) {
    throw new Error("Invalid Admin Verification Key.");
  }
  return { via: "key" as const, actorId: userId ?? undefined, adminRole: "super_admin" };
}

export const assertAdminAccessInternal = internalQuery({
  args: {
    adminKey: v.optional(v.string()),
    requiredRoles: v.optional(
      v.array(
        v.union(
          v.literal("super_admin"),
          v.literal("verification_officer"),
          v.literal("compliance_auditor"),
        ),
      ),
    ),
  },
  handler: async (ctx, args) => {
    return assertAdminAccess(ctx, args.adminKey, args.requiredRoles);
  },
});

export const getAdminOverview = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    const [lawyers, profiles, bookings, contactMessages, audits, verifications, rolls, impersonations, citizenCases, legalUpdates] =
      await Promise.all([
        ctx.db.query("lawyerProfiles").collect(),
        ctx.db.query("userProfiles").collect(),
        ctx.db.query("bookings").collect(),
        ctx.db.query("contactMessages").order("desc").take(100),
        ctx.db.query("auditLogs").order("desc").take(40),
        ctx.db.query("advocateVerifications").collect(),
        ctx.db.query("barCouncilRolls").collect(),
        ctx.db.query("impersonationReports").collect(),
        ctx.db.query("citizenCases").collect(),
        ctx.db.query("legalUpdates").collect(),
      ]);

    const seenBci: Record<string, number> = {};
    for (const l of lawyers) {
      const k = l.bciEnrolmentNo?.trim().toUpperCase();
      if (k) seenBci[k] = (seenBci[k] ?? 0) + 1;
    }
    const duplicateEnrolments = Object.values(seenBci).filter((c) => c > 1).length;

    const latestByLawyer = new Map<string, any>();
    for (const vRow of verifications) {
      const prev = latestByLawyer.get(vRow.lawyerProfileId);
      if (!prev || vRow.createdAt > prev.createdAt) {
        latestByLawyer.set(vRow.lawyerProfileId, vRow);
      }
    }
    const latestReports = Array.from(latestByLawyer.values());

    return {
      lawyersTotal: lawyers.length,
      lawyersPending: lawyers.filter(
        (l) => (l.verificationStatus ?? (l.verified ? "approved" : "pending")) === "pending",
      ).length,
      lawyersApproved: lawyers.filter((l) => l.verified).length,
      lawyersRejected: lawyers.filter((l) => l.verificationStatus === "rejected").length,
      lawyersRevoked: lawyers.filter((l) => l.verificationStatus === "revoked").length,
      aiVerifiedCount: lawyers.filter((l) => l.aiVerificationStatus === "verified").length,
      aiNeedsReviewCount: lawyers.filter((l) => l.aiVerificationStatus === "needs_review").length,
      aiFailedCount: lawyers.filter((l) => l.aiVerificationStatus === "verification_failed").length,
      aiUnableToVerifyCount: lawyers.filter((l) => l.aiVerificationStatus === "unable_to_verify").length,
      duplicateEnrolments,
      suspiciousDocsCount: latestReports.filter(
        (r) => r.authenticityIndicators?.suspiciousFlags?.length > 0,
      ).length,
      reverificationRequestsCount: lawyers.filter((l) => Boolean(l.reverificationRequestedAt)).length,
      openImpersonationReportsCount: impersonations.filter((i) => i.status === "open").length,
      rollsCount: rolls.length,
      clientsTotal: profiles.filter((p) => p.accountType === "citizen").length,
      advocatesTotal: profiles.filter((p) => p.accountType === "advocate").length,
      casesTotal: citizenCases.length,
      updatesTotal: legalUpdates.length,
      bookingsTotal: bookings.length,
      contactsNew: contactMessages.filter((c) => (c.status ?? "new") === "new").length,
      contactsTotal: contactMessages.length,
      recentAudits: audits,
    };
  },
});

export const listLawyersForReview = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    const profiles = await ctx.db.query("lawyerProfiles").order("desc").collect();
    return Promise.all(
      profiles.map(async (p) => {
        const [
          user,
          photoUrl,
          govIdUrl,
          barCertificateUrl,
          barIdCardUrl,
          copUrl,
          reports,
          events,
        ] = await Promise.all([
          ctx.db.get(p.userId),
          p.photoStorageId ? ctx.storage.getUrl(p.photoStorageId) : Promise.resolve(p.photoUrl ?? null),
          p.govIdStorageId ? ctx.storage.getUrl(p.govIdStorageId) : Promise.resolve(null),
          p.barCertificateStorageId
            ? ctx.storage.getUrl(p.barCertificateStorageId)
            : Promise.resolve(null),
          p.barIdCardStorageId ? ctx.storage.getUrl(p.barIdCardStorageId) : Promise.resolve(null),
          p.copStorageId ? ctx.storage.getUrl(p.copStorageId) : Promise.resolve(null),
          ctx.db
            .query("advocateVerifications")
            .withIndex("by_lawyer", (q) => q.eq("lawyerProfileId", p._id))
            .order("desc")
            .take(3),
          ctx.db
            .query("advocateVerificationEvents")
            .withIndex("by_lawyer", (q) => q.eq("lawyerProfileId", p._id))
            .order("desc")
            .take(10),
        ]);
        return {
          ...p,
          email: user?.email ?? "",
          phone: p.phone ?? user?.phone ?? "",
          photoUrl: photoUrl ?? undefined,
          govIdUrl: govIdUrl ?? undefined,
          barCertificateUrl: barCertificateUrl ?? undefined,
          barIdCardUrl: barIdCardUrl ?? undefined,
          copUrl: copUrl ?? undefined,
          latestReport: reports[0] ?? null,
          verificationHistory: events,
        };
      }),
    );
  },
});

export const reviewLawyerProfile = mutation({
  args: {
    adminKey: v.optional(v.string()),
    lawyerProfileId: v.id("lawyerProfiles"),
    decision: v.union(
      v.literal("pending"),
      v.literal("under_review"),
      v.literal("approved"),
      v.literal("rejected"),
      v.literal("revoked"),
      v.literal("more_info_required"),
    ),
    remarks: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const profile = await ctx.db.get(args.lawyerProfileId);
    if (!profile) throw new Error("Lawyer profile not found.");

    const verified = args.decision === "approved";
    const wasRevokedOrRejected =
      profile.verificationStatus === "revoked" ||
      profile.verificationStatus === "rejected" ||
      profile.verificationStatus === "more_info_required";
    const cleanRemarks = args.remarks?.trim() || undefined;
    const now = Date.now();

    await ctx.db.patch(args.lawyerProfileId, {
      verified,
      verificationStatus: args.decision,
      verificationRemarks: cleanRemarks,
      verifiedAt: verified ? now : undefined,
      reverificationRequestedAt: undefined,
      ...(args.decision === "revoked"
        ? { suspensionOrRemovalReason: cleanRemarks || "Verification revoked by Administrator." }
        : verified
          ? { suspensionOrRemovalReason: undefined }
          : {}),
    });

    const latestReport = await ctx.db
      .query("advocateVerifications")
      .withIndex("by_lawyer", (q) => q.eq("lawyerProfileId", args.lawyerProfileId))
      .order("desc")
      .first();
    if (latestReport) {
      await ctx.db.patch(latestReport._id, {
        reviewedByAdminAt: now,
        adminOutcome: args.decision,
        adminNotes: cleanRemarks,
      });
    }

    const eventType =
      args.decision === "revoked"
        ? ("revoked" as const)
        : args.decision === "under_review"
          ? ("under_review" as const)
          : args.decision === "more_info_required"
            ? ("more_info_required" as const)
            : verified && wasRevokedOrRejected
              ? ("reinstated" as const)
              : verified
                ? ("approved" as const)
                : ("rejected" as const);

    await ctx.db.insert("advocateVerificationEvents", {
      lawyerProfileId: args.lawyerProfileId,
      userId: profile.userId,
      eventType,
      title: `Administrator Decision: ${eventType.replace(/_/g, " ").toUpperCase()}`,
      detail: cleanRemarks || `Final status set to ${args.decision} by authorized Administrator.`,
      actor: `Administrator (${auth.via})`,
      createdAt: now,
    });

    await createNotification(ctx, {
      userId: profile.userId,
      title: verified
        ? wasRevokedOrRejected
          ? "Advocate Verification Reinstated"
          : "Bar Council Profile Verified"
        : args.decision === "under_review"
          ? "Bar Council Profile Under Review"
          : args.decision === "more_info_required"
            ? "Additional Verification Info Required"
            : args.decision === "revoked"
              ? "Advocate Verification Revoked"
              : "Verification Needs Attention",
      message: verified
        ? "Your Bar Council credentials have been approved by the Administrator. Your chambers are now live in KanoonKOSH Lawyer Chamber."
        : cleanRemarks
          ? `Verification status updated (${args.decision.replace(/_/g, " ")}): ${cleanRemarks}`
          : `Your Bar Council verification status was updated to ${args.decision.replace(/_/g, " ")}. Please review your Profile & KYC.`,
      type: "verification",
      link: "/dashboard?tab=profile",
    });

    await audit(ctx, `admin.lawyer.${args.decision}`, `lawyerProfiles/${args.lawyerProfileId}`, undefined, {
      via: auth.via,
      bciEnrolmentNo: profile.bciEnrolmentNo,
      remarks: cleanRemarks,
    });

    return { ok: true, verified, verificationStatus: args.decision };
  },
});

export const bulkApproveVerifiedLawyers = mutation({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    const auth = await assertAdminAccess(ctx, adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const profiles = await ctx.db.query("lawyerProfiles").collect();
    const candidates = profiles.filter(
      (p) =>
        !p.verified &&
        (p.verificationStatus ?? "pending") === "pending" &&
        p.aiVerificationStatus === "verified",
    );
    const now = Date.now();
    for (const p of candidates) {
      await ctx.db.patch(p._id, {
        verified: true,
        verificationStatus: "approved",
        verifiedAt: now,
        verificationRemarks: "Approved via Administrator High-Confidence Verification Queue.",
      });
      await ctx.db.insert("advocateVerificationEvents", {
        lawyerProfileId: p._id,
        userId: p.userId,
        eventType: "approved",
        title: "Fast-Track Approved by Administrator",
        detail: "Official Bar Council match & identity checks passed high confidence; final approval granted by Administrator.",
        actor: `Administrator (${auth.via})`,
        createdAt: now,
      });
      await createNotification(ctx, {
        userId: p.userId,
        title: "Bar Council Profile Verified",
        message: "Your verified advocate profile is now live in the KanoonKOSH Lawyer Chamber.",
        type: "verification",
        link: "/dashboard?tab=profile",
      });
    }
    await audit(ctx, "admin.lawyer.bulk_approve", "lawyerProfiles", undefined, {
      count: candidates.length,
    });
    return { approvedCount: candidates.length };
  },
});

export const adminTriggerVerification = action({
  args: {
    adminKey: v.optional(v.string()),
    lawyerProfileId: v.id("lawyerProfiles"),
  },
  handler: async (ctx, { adminKey, lawyerProfileId }): Promise<any> => {
    // Verify caller has admin access before executing verification pipeline
    await ctx.runQuery(api.admin.getAdminOverview, { adminKey });
    return ctx.runAction(api.barVerification.runAdvocateVerificationPipeline, {
      adminKey,
      lawyerProfileId,
      runType: "reverification",
    });
  },
});

export const listBarCouncilRolls = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    return ctx.db.query("barCouncilRolls").order("desc").take(100);
  },
});

export const addBarCouncilRollEntry = mutation({
  args: {
    adminKey: v.optional(v.string()),
    stateBarCouncil: v.string(),
    enrolmentNo: v.string(),
    advocateName: v.string(),
    enrolmentYear: v.number(),
    status: v.union(
      v.literal("active"),
      v.literal("suspended"),
      v.literal("removed"),
      v.literal("inactive"),
    ),
    aibePassed: v.optional(v.boolean()),
    copNumber: v.optional(v.string()),
    sourceUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminAccess(ctx, args.adminKey, ["super_admin", "verification_officer"]);
    const normEnrol = args.enrolmentNo.trim().toUpperCase();
    const existing = await ctx.db
      .query("barCouncilRolls")
      .withIndex("by_state_enrolment", (q) =>
        q.eq("stateBarCouncil", args.stateBarCouncil.trim()).eq("enrolmentNo", normEnrol),
      )
      .first();
    const payload = {
      stateBarCouncil: args.stateBarCouncil.trim(),
      enrolmentNo: normEnrol,
      advocateName: args.advocateName.trim(),
      enrolmentYear: args.enrolmentYear,
      status: args.status,
      aibePassed: args.aibePassed ?? true,
      copNumber: args.copNumber?.trim() || undefined,
      sourceType: "imported_roll" as const,
      sourceName: `${args.stateBarCouncil.trim()} Permitted Roll Record`,
      sourceUrl: args.sourceUrl?.trim() || undefined,
      lastSyncedAt: Date.now(),
    };
    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return existing._id;
    }
    return ctx.db.insert("barCouncilRolls", payload);
  },
});

export const seedSampleBarCouncilRolls = mutation({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey, ["super_admin", "verification_officer"]);
    if (process.env.PRODUCTION_STRICT === "true") {
      throw new Error("Sample Bar Council roll seeding is disabled in strict production mode.");
    }
    const samples = [
      {
        stateBarCouncil: "Bar Council of Rajasthan",
        enrolmentNo: "R/2045/2018",
        advocateName: "Arvind Singh Rathore",
        enrolmentYear: 2018,
        status: "active" as const,
        aibePassed: true,
        copNumber: "COP/RAJ/2019/4412",
        sourceUrl: "https://barcouncilofrajasthan.org/",
      },
      {
        stateBarCouncil: "Bar Council of Delhi",
        enrolmentNo: "D/1842/2016",
        advocateName: "Meera Nair",
        enrolmentYear: 2016,
        status: "active" as const,
        aibePassed: true,
        copNumber: "COP/DEL/2017/1190",
        sourceUrl: "https://delhibarcouncil.com/",
      },
      {
        stateBarCouncil: "Bar Council of Maharashtra & Goa",
        enrolmentNo: "MAH/4512/2015",
        advocateName: "Rohan Deshmukh",
        enrolmentYear: 2015,
        status: "active" as const,
        aibePassed: true,
        copNumber: "COP/MAH/2016/8802",
        sourceUrl: "https://barcouncilmahgoa.org/",
      },
      {
        stateBarCouncil: "Bar Council of Rajasthan",
        enrolmentNo: "R/9999/2012",
        advocateName: "Suspended Sample Counsel",
        enrolmentYear: 2012,
        status: "suspended" as const,
        aibePassed: true,
        sourceUrl: "https://barcouncilofrajasthan.org/",
      },
    ];

    let inserted = 0;
    for (const s of samples) {
      const exists = await ctx.db
        .query("barCouncilRolls")
        .withIndex("by_state_enrolment", (q) =>
          q.eq("stateBarCouncil", s.stateBarCouncil).eq("enrolmentNo", s.enrolmentNo),
        )
        .first();
      if (!exists) {
        await ctx.db.insert("barCouncilRolls", {
          ...s,
          sourceType: "imported_roll",
          sourceName: `${s.stateBarCouncil} Official Roll Record`,
          lastSyncedAt: Date.now(),
        });
        inserted++;
      }
    }
    return { inserted };
  },
});

export const listImpersonationReports = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    const rows = await ctx.db.query("impersonationReports").order("desc").take(50);
    return Promise.all(
      rows.map(async (r) => ({
        ...r,
        lawyerName: (await ctx.db.get(r.lawyerProfileId))?.displayName ?? "Advocate",
      })),
    );
  },
});

export const resolveImpersonationReport = mutation({
  args: {
    adminKey: v.optional(v.string()),
    reportId: v.id("impersonationReports"),
    status: v.union(v.literal("investigating"), v.literal("resolved"), v.literal("dismissed")),
    adminNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await assertAdminAccess(ctx, args.adminKey, ["super_admin", "verification_officer"]);
    const report = await ctx.db.get(args.reportId);
    if (!report) throw new Error("Report not found.");
    await ctx.db.patch(args.reportId, {
      status: args.status,
      adminNotes: args.adminNotes?.trim() || undefined,
    });
    if (args.status === "dismissed" || args.status === "resolved") {
      await ctx.db.patch(report.lawyerProfileId, { impersonationFlagged: false });
    }
    return { ok: true };
  },
});

export const publishLegalUpdate = mutation({
  args: {
    adminKey: v.optional(v.string()),
    title: v.string(),
    summary: v.string(),
    source: v.string(),
    kind: v.union(v.literal("judgment"), v.literal("legislation"), v.literal("news")),
    jurisdiction: v.optional(v.string()),
    practiceAreas: v.array(v.string()),
    url: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const title = args.title.trim();
    const summary = args.summary.trim();
    if (!title || !summary) throw new Error("Title and summary are required.");
    const contentHash = fnv1a(`${title}|${args.url ?? ""}`);
    const id = await ctx.db.insert("legalUpdates", {
      title,
      summary,
      source: args.source.trim() || "Official Gazette",
      kind: args.kind,
      jurisdiction: args.jurisdiction?.trim() || "IN",
      practiceAreas: args.practiceAreas.length ? args.practiceAreas : ["General Law"],
      url: args.url?.trim() || undefined,
      publishedAt: Date.now(),
      contentHash,
    });
    await audit(ctx, "admin.update.publish", `legalUpdates/${id}`, undefined, { via: auth.via });
    return id;
  },
});

export const listContactMessages = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    return ctx.db.query("contactMessages").order("desc").take(100);
  },
});

export const updateContactMessageStatus = mutation({
  args: {
    adminKey: v.optional(v.string()),
    messageId: v.id("contactMessages"),
    status: v.union(v.literal("new"), v.literal("reviewed"), v.literal("resolved")),
    adminNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const msg = await ctx.db.get(args.messageId);
    if (!msg) throw new Error("Contact message not found.");

    await ctx.db.patch(args.messageId, {
      status: args.status,
      ...(args.adminNotes !== undefined ? { adminNotes: args.adminNotes.trim() || undefined } : {}),
    });

    await audit(ctx, `admin.contact.${args.status}`, `contactMessages/${args.messageId}`, undefined, {
      via: auth.via,
    });

    return { ok: true };
  },
});

// Phase 3: Public Discovery Governance, Source Registry, Dedup & Correction Workflows
export const getPublicDiscoveryOverview = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    const [sources, listings, requests, runs] = await Promise.all([
      ctx.db.query("publicDiscoverySources").order("desc").take(100),
      ctx.db.query("publicAdvocateDirectory").order("desc").take(200),
      ctx.db.query("publicCorrectionRequests").order("desc").take(100),
      ctx.db.query("publicCollectionRuns").order("desc").take(60),
    ]);

    return {
      sources,
      listings,
      requests,
      runs,
      stats: {
        totalSources: sources.length,
        enabledSources: sources.filter((s) => s.enabled).length,
        sourcesWithErrors: sources.filter((s) => Boolean(s.lastError)).length,
        activeListings: listings.filter((l) => l.status === "active").length,
        outdatedListings: listings.filter((l) => l.status === "outdated" || l.isOutdated).length,
        duplicateListings: listings.filter((l) => l.status === "duplicate" || l.isDuplicate).length,
        removedListings: listings.filter((l) => l.status === "removed").length,
        openRequests: requests.filter((r) => r.status === "open").length,
      },
    };
  },
});

export const upsertPublicDiscoverySource = mutation({
  args: {
    adminKey: v.optional(v.string()),
    sourceId: v.optional(v.id("publicDiscoverySources")),
    sourceName: v.string(),
    jurisdictionState: v.string(),
    courtScope: v.optional(v.string()),
    sourceUrl: v.string(),
    collectionPolicy: v.string(),
    collectionMethod: v.union(
      v.literal("approved_feed"),
      v.literal("api_endpoint"),
      v.literal("manual_import"),
    ),
    reliabilityScore: v.number(),
    refreshIntervalHours: v.number(),
    enabled: v.boolean(),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const score = Math.min(100, Math.max(0, Math.round(args.reliabilityScore)));
    const payload = {
      sourceName: args.sourceName.trim(),
      jurisdictionState: args.jurisdictionState.trim(),
      courtScope: args.courtScope?.trim() || undefined,
      sourceUrl: args.sourceUrl.trim(),
      collectionPolicy: args.collectionPolicy.trim(),
      collectionMethod: args.collectionMethod,
      reliabilityScore: score,
      reliabilityTier: classifyReliability(score),
      refreshIntervalHours: Math.max(1, Math.round(args.refreshIntervalHours)),
      enabled: args.enabled,
    };

    if (args.sourceId) {
      await ctx.db.patch(args.sourceId, payload);
      await audit(ctx, "admin.public_source.update", `publicDiscoverySources/${args.sourceId}`, undefined, {
        via: auth.via,
      });
      return args.sourceId;
    }

    const id = await ctx.db.insert("publicDiscoverySources", {
      ...payload,
      recordsCount: 0,
      createdAt: Date.now(),
    });
    await audit(ctx, "admin.public_source.create", `publicDiscoverySources/${id}`, undefined, {
      via: auth.via,
    });
    return id;
  },
});

export const importRecordsToPublicSource = mutation({
  args: {
    adminKey: v.optional(v.string()),
    sourceId: v.id("publicDiscoverySources"),
    payloadText: v.string(),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const source = await ctx.db.get(args.sourceId);
    if (!source) throw new Error("Discovery source not found.");

    const parsed = parseApprovedSourcePayload(args.payloadText, {
      state: source.jurisdictionState,
    });
    if (parsed.records.length === 0) {
      throw new Error(parsed.errors[0] || "No valid advocate records found in payload.");
    }

    const payloadHash = fnv1a(args.payloadText);
    const res = await ingestNormalizedRecordsHelper(ctx, {
      sourceId: args.sourceId,
      payloadHash,
      records: parsed.records,
    });

    await audit(ctx, "admin.public_source.import", `publicDiscoverySources/${args.sourceId}`, undefined, {
      via: auth.via,
      ...res,
      parseWarnings: parsed.errors.length,
    });

    return { ...res, parseWarnings: parsed.errors };
  },
});

export const triggerApprovedPublicRefresh = action({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }): Promise<{ refreshed: number }> => {
    // Gate via query check so adminKey/email is verified inside DB context before running action.
    await ctx.runQuery(api.admin.getAdminOverview, { adminKey });
    return await ctx.runAction(internal.publicDiscovery.runScheduledPublicCollection, {});
  },
});

export const moderatePublicListing = mutation({
  args: {
    adminKey: v.optional(v.string()),
    listingId: v.id("publicAdvocateDirectory"),
    action: v.union(
      v.literal("activate"),
      v.literal("mark_outdated"),
      v.literal("mark_duplicate"),
      v.literal("remove"),
    ),
    duplicateOfId: v.optional(v.id("publicAdvocateDirectory")),
    removalReason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const rec = await ctx.db.get(args.listingId);
    if (!rec) throw new Error("Public listing not found.");

    if (args.action === "activate") {
      await ctx.db.patch(args.listingId, {
        status: "active",
        isOutdated: false,
        isDuplicate: false,
        duplicateOfId: undefined,
        lastUpdatedAt: Date.now(),
      });
    } else if (args.action === "mark_outdated") {
      await ctx.db.patch(args.listingId, {
        status: "outdated",
        isOutdated: true,
      });
    } else if (args.action === "mark_duplicate") {
      await ctx.db.patch(args.listingId, {
        status: "duplicate",
        isDuplicate: true,
        duplicateOfId: args.duplicateOfId,
      });
    } else if (args.action === "remove") {
      await ctx.db.patch(args.listingId, {
        status: "removed",
        removedAt: Date.now(),
        removalReason: args.removalReason?.trim() || "Removed by administrator under data governance policy.",
      });
    }

    await audit(ctx, `admin.public_listing.${args.action}`, `publicAdvocateDirectory/${args.listingId}`, undefined, {
      via: auth.via,
    });
    return { ok: true };
  },
});

export const resolvePublicCorrectionRequest = mutation({
  args: {
    adminKey: v.optional(v.string()),
    requestId: v.id("publicCorrectionRequests"),
    decision: v.union(v.literal("approved"), v.literal("rejected")),
    adminNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const req = await ctx.db.get(args.requestId);
    if (!req) throw new Error("Correction/removal request not found.");

    const now = Date.now();
    await ctx.db.patch(args.requestId, {
      status: args.decision,
      adminNotes: args.adminNotes?.trim() || undefined,
      resolvedAt: now,
    });

    if (args.decision === "approved" && req.requestType === "removal" && req.listingId) {
      const target = await ctx.db.get(req.listingId);
      if (target) {
        await ctx.db.patch(req.listingId, {
          status: "removed",
          removedAt: now,
          removalReason: `Approved removal request: ${req.reason}`,
        });
      }
    }

    await audit(
      ctx,
      `admin.public_correction.${args.decision}`,
      `publicCorrectionRequests/${args.requestId}`,
      undefined,
      { via: auth.via },
    );
    return { ok: true };
  },
});

export const listPlatformUsers = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    const profiles = await ctx.db.query("userProfiles").order("desc").take(200);
    return Promise.all(
      profiles.map(async (p) => {
        const [lp, mem] = await Promise.all([
          p.accountType === "advocate"
            ? ctx.db.query("lawyerProfiles").withIndex("by_user", (q) => q.eq("userId", p.userId)).unique()
            : Promise.resolve(null),
          ctx.db.query("memberships").withIndex("by_user", (q) => q.eq("userId", p.userId)).first(),
        ]);
        return {
          _id: p._id,
          userId: p.userId,
          displayName: p.displayName || "KanoonKOSH User",
          email: p.email || "",
          phone: p.phone || "",
          city: p.city || "",
          state: p.state || "",
          accountType: p.accountType,
          onboardingComplete: p.onboardingComplete,
          deletionRequestedAt: p.deletionRequestedAt,
          createdAt: p.createdAt,
          verificationStatus: lp?.verificationStatus ?? (lp?.verified ? "approved" : undefined),
          bciEnrolmentNo: lp?.bciEnrolmentNo,
          firmRole: mem?.role,
          emailVerified: Boolean(p.emailVerified),
          mobileVerified: Boolean(p.mobileVerified),
          mfaEnabled: Boolean(p.mfaEnabled),
          lastLoginAt: p.lastLoginAt,
        };
      }),
    );
  },
});

export const getAdminSecurityGovernance = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    const auth = await assertAdminAccess(ctx, adminKey);
    const [adminRows, suspiciousEvents, allAudits] = await Promise.all([
      ctx.db.query("adminAccounts").order("desc").collect(),
      ctx.db.query("loginEvents").withIndex("by_created").order("desc").take(60),
      ctx.db.query("auditLogs").order("desc").take(80),
    ]);

    return {
      currentRole: auth.adminRole,
      currentVia: auth.via,
      adminAccounts: adminRows,
      securityEvents: suspiciousEvents,
      blockedEventsCount: suspiciousEvents.filter(
        (e) => e.status === "failed" || e.status === "blocked",
      ).length,
      adminAudits: allAudits,
    };
  },
});

export const upsertAdminAccount = mutation({
  args: {
    adminKey: v.optional(v.string()),
    email: v.string(),
    name: v.string(),
    role: v.union(
      v.literal("super_admin"),
      v.literal("verification_officer"),
      v.literal("compliance_auditor"),
    ),
    mfaRequired: v.boolean(),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, ["super_admin"]);
    const cleanEmail = args.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Valid administrator email is required.");
    }
    const existing = await ctx.db
      .query("adminAccounts")
      .withIndex("by_email", (q) => q.eq("email", cleanEmail))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: args.name.trim() || existing.name,
        role: args.role,
        mfaRequired: args.mfaRequired,
        active: true,
      });
      await audit(ctx, "admin.account_update", `adminAccounts/${existing._id}`, undefined, {
        email: cleanEmail,
        role: args.role,
        via: auth.via,
      });
      return existing._id;
    }

    const id = await ctx.db.insert("adminAccounts", {
      email: cleanEmail,
      name: args.name.trim() || cleanEmail,
      role: args.role,
      mfaRequired: args.mfaRequired,
      active: true,
      createdBy: auth.adminEmail || auth.via,
      createdAt: Date.now(),
    });
    await audit(ctx, "admin.account_create", `adminAccounts/${id}`, undefined, {
      email: cleanEmail,
      role: args.role,
      via: auth.via,
    });
    return id;
  },
});

export const toggleAdminAccountStatus = mutation({
  args: {
    adminKey: v.optional(v.string()),
    adminAccountId: v.id("adminAccounts"),
    active: v.boolean(),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, ["super_admin"]);
    const row = await ctx.db.get(args.adminAccountId);
    if (!row) throw new Error("Administrator record not found.");
    if (auth.adminEmail && row.email === auth.adminEmail && !args.active) {
      throw new Error("You cannot deactivate your own active administrator account.");
    }
    await ctx.db.patch(args.adminAccountId, { active: args.active });
    await audit(ctx, "admin.account_status", `adminAccounts/${args.adminAccountId}`, undefined, {
      email: row.email,
      active: args.active,
    });
    return { ok: true };
  },
});

export const recordAdminAccessAttempt = mutation({
  args: {
    adminKey: v.optional(v.string()),
    status: v.union(v.literal("success"), v.literal("blocked")),
    detail: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    const cleanDetail = args.detail.trim().slice(0, 200) || "Admin access attempt";

    if (args.status === "success") {
      // Never allow non-admin callers to log forged admin_unlock events
      await assertAdminAccess(ctx, args.adminKey);
    } else {
      const throttle = await consumeRateLimitBucket(ctx, {
        key: `admin_denied:${String(userId)}`,
        limit: 5,
        windowMs: 10 * 60_000,
        blockDurationMs: 10 * 60_000,
      });
      if (!throttle.allowed) {
        throw new Error(
          `Too many blocked admin access logs. Please retry after ${throttle.retryAfterSeconds}s.`,
        );
      }
    }

    await ctx.db.insert("loginEvents", {
      userId,
      email: user?.email,
      eventType: args.status === "success" ? "admin_unlock" : "admin_access_denied",
      status: args.status,
      detail: cleanDetail,
      createdAt: Date.now(),
    });
    return { ok: true };
  },
});

export const getMyAdminStatus = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return { signedIn: false, isAdmin: false, mfaRequired: false, mfaVerified: true };
    const user = await ctx.db.get(userId);
    const email = (user?.email || "").trim().toLowerCase();
    const configuredEmails = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (email && configuredEmails.includes(email)) {
      return {
        signedIn: true,
        isAdmin: true,
        email,
        role: "super_admin" as const,
        mfaRequired: false,
        mfaVerified: true,
      };
    }
    if (!email) {
      return { signedIn: true, isAdmin: false, mfaRequired: false, mfaVerified: true };
    }
    const row = await ctx.db
      .query("adminAccounts")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (!row || !row.active) {
      return { signedIn: true, isAdmin: false, email, mfaRequired: false, mfaVerified: true };
    }
    return {
      signedIn: true,
      isAdmin: true,
      email,
      role: row.role,
      mfaRequired: false,
      mfaVerified: true,
    };
  },
});

export const listPrivacyRequests = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey);
    const rows = await ctx.db
      .query("privacyRequests")
      .withIndex("by_created")
      .order("desc")
      .take(150);

    return Promise.all(
      rows.map(async (r) => {
        const [user, profile] = await Promise.all([
          ctx.db.get(r.userId),
          getUserProfile(ctx, r.userId),
        ]);
        return {
          ...r,
          userName: profile?.displayName || user?.name || "KanoonKOSH User",
          userEmail: profile?.email || user?.email || "—",
          accountType: profile?.accountType || "citizen",
          deletionRequestedAt: profile?.deletionRequestedAt,
        };
      }),
    );
  },
});

export const processPrivacyRequest = mutation({
  args: {
    adminKey: v.optional(v.string()),
    requestId: v.id("privacyRequests"),
    decision: v.union(v.literal("approved"), v.literal("rejected")),
    adminNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const auth = await assertAdminAccess(ctx, args.adminKey, [
      "super_admin",
      "verification_officer",
    ]);
    const req = await ctx.db.get(args.requestId);
    if (!req) throw new Error("Privacy request not found.");

    if (req.status === "completed" || req.status === "rejected") {
      return {
        ok: true,
        alreadyProcessed: true,
        status: req.status,
        executionSummary: req.executionSummary ?? "Request already finalized.",
      };
    }

    const now = Date.now();
    const actorLabel = auth.adminEmail ? `Admin (${auth.adminEmail})` : `Admin (${auth.via})`;
    const cleanNotes = args.adminNotes?.trim() || undefined;

    if (args.decision === "rejected") {
      const summary = cleanNotes || "Privacy request rejected following compliance verification.";
      await ctx.db.patch(args.requestId, {
        status: "rejected",
        notes: cleanNotes ?? req.notes,
        resolvedAt: now,
        resolvedBy: actorLabel,
        executionSummary: summary,
      });
      await createNotification(ctx, {
        userId: req.userId,
        title: "Privacy Request Reviewed",
        message: `Your ${req.requestType.replace(/_/g, " ")} request could not be processed: ${summary}`,
        type: "system",
      });
      await audit(ctx, "privacy.request.rejected", `privacyRequests/${args.requestId}`, undefined, {
        requestType: req.requestType,
        via: auth.via,
      });
      return { ok: true, alreadyProcessed: false, status: "rejected", executionSummary: summary };
    }

    let executionSummary = `Approved and completed ${req.requestType.replace(/_/g, " ")}.`;

    if (req.requestType === "account_deletion") {
      const profile = await getUserProfile(ctx, req.userId);
      if (profile) {
        await ctx.db.patch(profile._id, {
          displayName: "Erased User (DPDP)",
          email: undefined,
          phone: undefined,
          address: undefined,
          city: undefined,
          state: undefined,
          photoStorageId: undefined,
          mfaEnabled: false,
          emailVerified: false,
          mobileVerified: false,
          deletionRequestedAt: profile.deletionRequestedAt ?? now,
        });
      }

      const userDoc = await ctx.db.get(req.userId);
      if (userDoc) {
        await ctx.db.patch(req.userId, {
          name: "Erased User",
          email: undefined,
          phone: undefined,
        });
      }

      const lawyerProfile = await ctx.db
        .query("lawyerProfiles")
        .withIndex("by_user", (q) => q.eq("userId", req.userId))
        .unique();
      if (lawyerProfile) {
        await ctx.db.patch(lawyerProfile._id, {
          verified: false,
          verificationStatus: "revoked",
          suspensionOrRemovalReason: "Profile de-listed per approved DPDP erasure request.",
          phone: undefined,
          photoStorageId: undefined,
          photoUrl: undefined,
        });
      }

      const [savedLawyers, chatSessions, otps, loginEvs, notifs] = await Promise.all([
        ctx.db.query("savedLawyers").withIndex("by_citizen", (q) => q.eq("citizenUserId", req.userId)).collect(),
        ctx.db.query("chatSessions").withIndex("by_user", (q) => q.eq("userId", req.userId)).collect(),
        ctx.db.query("otpVerifications").withIndex("by_user", (q) => q.eq("userId", req.userId)).collect(),
        ctx.db.query("loginEvents").withIndex("by_user", (q) => q.eq("userId", req.userId)).collect(),
        ctx.db.query("notifications").withIndex("by_user", (q) => q.eq("userId", req.userId)).collect(),
      ]);

      for (const s of savedLawyers) await ctx.db.delete(s._id);
      for (const c of chatSessions) await ctx.db.delete(c._id);
      for (const o of otps) await ctx.db.delete(o._id);
      for (const l of loginEvs) await ctx.db.delete(l._id);
      for (const n of notifs) await ctx.db.delete(n._id);

      await clearAllMfaApprovalsForUser(ctx, req.userId);

      executionSummary =
        "DPDP erasure executed safely: personal PII scrubbed, marketplace listing de-activated, ephemeral chats/OTP/MFA tokens purged. Statutory matters, invoices, and compliance audit trails preserved.";
    } else {
      await createNotification(ctx, {
        userId: req.userId,
        title: "Privacy Request Completed",
        message: `Your ${req.requestType.replace(/_/g, " ")} request has been completed by KanoonKOSH Compliance.`,
        type: "system",
      });
    }

    await ctx.db.patch(args.requestId, {
      status: "completed",
      notes: cleanNotes ?? req.notes,
      resolvedAt: now,
      resolvedBy: actorLabel,
      executionSummary,
    });

    await audit(ctx, "privacy.request.approved", `privacyRequests/${args.requestId}`, undefined, {
      requestType: req.requestType,
      via: auth.via,
      executionSummary,
    });

    return {
      ok: true,
      alreadyProcessed: false,
      status: "completed",
      executionSummary,
    };
  },
});

export const adminGetBillingMonitoring = query({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await assertAdminAccess(ctx, args.adminKey, ["super_admin", "compliance_auditor"]);

    const [
      planConfigs,
      subscriptions,
      payments,
      invoices,
      webhookLogs,
      usageMeters,
      ocrJobs,
      backupRuns,
    ] = await Promise.all([
      ctx.db.query("planCatalogueConfigs").collect(),
      ctx.db.query("subscriptions").order("desc").take(60),
      ctx.db.query("billingPayments").order("desc").take(60),
      ctx.db.query("billingInvoices").order("desc").take(60),
      ctx.db.query("billingWebhookLogs").order("desc").take(60),
      ctx.db.query("usageMeters").order("desc").take(60),
      ctx.db.query("ocrJobs").order("desc").take(40),
      ctx.db.query("backupRuns").order("desc").take(25),
    ]);

    const capturedRevenuePaise = payments
      .filter((p) => p.status === "captured")
      .reduce((sum, p) => sum + p.totalPaise, 0);
    const failedPaymentsCount = payments.filter((p) => p.status === "failed").length;
    const refundedPaymentsCount = payments.filter(
      (p) => p.status === "refunded",
    ).length;

    return {
      summary: {
        activeSubscriptions: subscriptions.filter(
          (s) => s.status === "active" || s.status === "trialing",
        ).length,
        pastDueSubscriptions: subscriptions.filter((s) => s.status === "past_due").length,
        capturedRevenuePaise,
        failedPaymentsCount,
        refundedPaymentsCount,
        invoicesIssued: invoices.length,
        webhooksLogged: webhookLogs.length,
        ocrQueuedOrActive: ocrJobs.filter(
          (j) => j.status === "queued" || j.status === "processing",
        ).length,
        ocrFailed: ocrJobs.filter((j) => j.status === "failed").length,
        latestBackupStatus: backupRuns[0]?.status ?? "none",
      },
      planConfigs,
      subscriptions,
      payments,
      invoices,
      webhookLogs,
      usageMeters,
      ocrJobs,
      backupRuns,
    };
  },
});
