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
import {
  compareAdvocateNames,
  computeVerificationDecision,
  extractDocumentIntelligenceSignals,
  getBarCouncilSourceInfo,
} from "./lib/barCheck";
import { complete } from "./lib/llm";
import { createNotification, currentUserId, requireAdvocate, requireUser } from "./model/access";

// ── Internal Data Loaders & Writers ──────────────────────────────────────────

export const loadProfileForVerificationInternal = internalQuery({
  args: { lawyerProfileId: v.id("lawyerProfiles") },
  handler: async (ctx, { lawyerProfileId }) => {
    const profile = await ctx.db.get(lawyerProfileId);
    if (!profile) throw new Error("Advocate profile not found.");
    const user = await ctx.db.get(profile.userId);
    const allProfiles = await ctx.db.query("lawyerProfiles").collect();

    const bciNorm = profile.bciEnrolmentNo?.trim().toUpperCase();
    const duplicateBci = bciNorm
      ? allProfiles.filter(
          (p) => p._id !== profile._id && p.bciEnrolmentNo?.trim().toUpperCase() === bciNorm,
        )
      : [];

    const duplicateCertHashes = allProfiles.filter((p) => {
      if (p._id === profile._id) return false;
      if (profile.barCertFileHash && p.barCertFileHash === profile.barCertFileHash) return true;
      if (profile.govIdFileHash && p.govIdFileHash === profile.govIdFileHash) return true;
      if (profile.barIdCardFileHash && p.barIdCardFileHash === profile.barIdCardFileHash) return true;
      if (profile.copFileHash && p.copFileHash === profile.copFileHash) return true;
      return false;
    });

    // Official / Authorized Bar Council Roll Lookup
    let officialRoll = null;
    if (bciNorm && profile.stateBarCouncil) {
      officialRoll = await ctx.db
        .query("barCouncilRolls")
        .withIndex("by_state_enrolment", (q) =>
          q.eq("stateBarCouncil", profile.stateBarCouncil!).eq("enrolmentNo", bciNorm),
        )
        .first();
    }
    if (!officialRoll && bciNorm) {
      officialRoll = await ctx.db
        .query("barCouncilRolls")
        .withIndex("by_enrolment", (q) => q.eq("enrolmentNo", bciNorm))
        .first();
    }

    const councilRollsCount = bciNorm
      ? (await ctx.db.query("barCouncilRolls").take(1)).length
      : 0;

    return {
      profile,
      userEmail: user?.email ?? "",
      duplicateBciNames: duplicateBci.map((d) => d.displayName),
      duplicateHashNames: duplicateCertHashes.map((d) => d.displayName),
      officialRoll,
      hasAnySyncedRolls: councilRollsCount > 0,
    };
  },
});

export const saveVerificationResultInternal = internalMutation({
  args: {
    lawyerProfileId: v.id("lawyerProfiles"),
    userId: v.id("users"),
    runType: v.union(
      v.literal("initial"),
      v.literal("reverification"),
      v.literal("scheduled"),
      v.literal("appeal"),
    ),
    decision: v.union(
      v.literal("verified"),
      v.literal("needs_review"),
      v.literal("verification_failed"),
      v.literal("unable_to_verify"),
    ),
    confidenceScore: v.number(),
    extractedFields: v.object({
      enrolmentNo: v.optional(v.string()),
      advocateName: v.optional(v.string()),
      barCouncilName: v.optional(v.string()),
      certificateNo: v.optional(v.string()),
      enrolmentDate: v.optional(v.string()),
      issueDate: v.optional(v.string()),
      dob: v.optional(v.string()),
      documentTypesDetected: v.array(v.string()),
      missingFields: v.array(v.string()),
    }),
    authenticityIndicators: v.object({
      nameMatchScore: v.number(),
      nameVariationNote: v.string(),
      photoComparisonNote: v.string(),
      tamperingSignals: v.array(v.string()),
      suspiciousFlags: v.array(v.string()),
      expiredDocuments: v.array(v.string()),
    }),
    officialRecordMatch: v.object({
      sourceName: v.string(),
      sourceUrl: v.optional(v.string()),
      sourceAvailable: v.boolean(),
      enrolmentExists: v.optional(v.boolean()),
      officialName: v.optional(v.string()),
      nameMatches: v.optional(v.boolean()),
      councilMatches: v.optional(v.boolean()),
      yearMatches: v.optional(v.boolean()),
      officialStatus: v.optional(v.string()),
      aibeCopConfirmed: v.optional(v.boolean()),
    }),
    discrepancies: v.array(v.string()),
    duplicateSignals: v.array(v.string()),
    aiSummary: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const id = await ctx.db.insert("advocateVerifications", {
      lawyerProfileId: args.lawyerProfileId,
      userId: args.userId,
      runType: args.runType,
      decision: args.decision,
      confidenceScore: args.confidenceScore,
      extractedFields: args.extractedFields,
      authenticityIndicators: args.authenticityIndicators,
      officialRecordMatch: args.officialRecordMatch,
      discrepancies: args.discrepancies,
      duplicateSignals: args.duplicateSignals,
      aiSummary: args.aiSummary,
      createdAt: now,
    });

    // Next periodic re-verification in 180 days
    const nextReverify = now + 180 * 86400000;
    await ctx.db.patch(args.lawyerProfileId, {
      aiVerificationStatus: args.decision,
      aiConfidenceScore: args.confidenceScore,
      lastVerifiedAt: now,
      nextReverificationAt: nextReverify,
      reverificationRequestedAt: undefined,
    });

    await ctx.db.insert("advocateVerificationEvents", {
      lawyerProfileId: args.lawyerProfileId,
      userId: args.userId,
      eventType: "ai_run",
      title: `Automated Verification Decision: ${args.decision.replace("_", " ").toUpperCase()}`,
      detail: `${args.aiSummary} (Supporting confidence indicator: ${args.confidenceScore}%)`,
      actor: "KanoonKOSH AI Verification Engine",
      createdAt: now,
    });

    const msgMap: Record<string, string> = {
      verified:
        "Your Bar Council credentials passed automated cross-checks with high confidence and are queued for final Administrator approval.",
      needs_review:
        "Minor credential discrepancies or incomplete fields require human Administrator review.",
      verification_failed:
        "Material credential discrepancies or status issues were detected during verification. Please review remarks in Profile & Verification.",
      unable_to_verify:
        "Official Bar Council machine-readable source is currently unavailable for automated check; your application is queued for documented manual verification.",
    };

    await createNotification(ctx, {
      userId: args.userId,
      title: `Verification Check: ${args.decision.replace("_", " ").toUpperCase()}`,
      message: msgMap[args.decision] || "Verification screening completed.",
      type: "verification",
      link: "/dashboard?tab=profile",
    });

    return id;
  },
});

// ── Automated AI + Official Bar Council Verification Pipeline ────────────────

export const runAdvocateVerificationPipeline = action({
  args: {
    lawyerProfileId: v.optional(v.id("lawyerProfiles")),
    runType: v.optional(
      v.union(
        v.literal("initial"),
        v.literal("reverification"),
        v.literal("scheduled"),
        v.literal("appeal"),
      ),
    ),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    verificationId: Id<"advocateVerifications">;
    decision: string;
    confidenceScore: number;
  }> => {
    let targetProfileId = args.lawyerProfileId;
    if (!targetProfileId) {
      const meProfileId = await ctx.runQuery(
        internal.barVerification.getCurrentUserLawyerProfileIdInternal,
        {},
      );
      if (!meProfileId) throw new Error("Advocate profile not found.");
      targetProfileId = meProfileId;
    }

    const loaded = await ctx.runQuery(
      internal.barVerification.loadProfileForVerificationInternal,
      { lawyerProfileId: targetProfileId },
    );
    const lp = loaded.profile;

    // 1. Check missing required credentials / documents
    const missingFields: string[] = [];
    if (!lp.displayName?.trim()) missingFields.push("Full legal name");
    if (!lp.stateBarCouncil?.trim()) missingFields.push("State Bar Council");
    if (!lp.bciEnrolmentNo?.trim()) missingFields.push("Enrolment number");
    if (!lp.enrolmentYear) missingFields.push("Enrolment year");
    if (!lp.dateOfBirth) missingFields.push("Date of birth");
    if (!lp.photoStorageId && !lp.photoUrl) missingFields.push("Professional photograph");
    if (!lp.govIdStorageId) missingFields.push("Government identity document");
    if (!lp.barCertificateStorageId) missingFields.push("Bar Enrolment certificate");

    // 2. Duplicate detection
    const duplicateSignals: string[] = [];
    if (loaded.duplicateBciNames.length > 0) {
      duplicateSignals.push(
        `Duplicate Bar Council enrolment number (${lp.bciEnrolmentNo}) already registered on another profile (${loaded.duplicateBciNames.join(", ")}).`,
      );
    }
    if (loaded.duplicateHashNames.length > 0) {
      duplicateSignals.push(
        `Duplicate uploaded certificate / ID document detected matching existing account(s): ${loaded.duplicateHashNames.join(", ")}.`,
      );
    }

    // 3. AI Document Intelligence (deterministic + LLM synthesis)
    const signals = extractDocumentIntelligenceSignals({
      barCertText: lp.barCertExtractedText,
      barIdText: lp.barIdCardExtractedText,
      copText: lp.copExtractedText,
      govIdText: lp.govIdExtractedText,
      applicantName: lp.displayName,
      enrolmentNo: lp.bciEnrolmentNo,
      stateBarCouncil: lp.stateBarCouncil,
      dateOfBirth: lp.dateOfBirth,
      copExpiryDate: lp.copExpiryDate,
      barIdExpiryDate: lp.barIdExpiryDate,
      govIdExpiry: lp.govIdExpiry,
    });

    // Optional AI text check over uploaded document snippets if available
    let aiNoteSummary = "";
    const hasExtractedTexts = Boolean(
      lp.barCertExtractedText || lp.barIdCardExtractedText || lp.copExtractedText || lp.govIdExtractedText,
    );
    if (hasExtractedTexts) {
      try {
        const prompt =
          `Applicant Name: ${lp.displayName} | DOB: ${lp.dateOfBirth || "N/A"}\n` +
          `State Bar Council: ${lp.stateBarCouncil || "N/A"} | Enrolment No: ${lp.bciEnrolmentNo || "N/A"} | Year: ${lp.enrolmentYear || "N/A"}\n` +
          `AIBE Cert: ${lp.aibeCertificateNumber || "N/A"} (${lp.aibeQualifyingStatus || "N/A"})\n\n` +
          `Document Snippets:\n` +
          `[Enrolment Cert]: ${(lp.barCertExtractedText || "").slice(0, 1200)}\n` +
          `[Bar ID]: ${(lp.barIdCardExtractedText || "").slice(0, 800)}\n` +
          `[COP]: ${(lp.copExtractedText || "").slice(0, 800)}\n` +
          `[Govt ID]: ${(lp.govIdExtractedText || "").slice(0, 800)}`;
        const llm = await complete(
          "privileged",
          "You are KanoonKOSH's Bar Verification Document Analyst. Provide a concise 2-sentence verification observation checking name, enrolment number, council consistency, and any red flags without claiming absolute legal proof.",
          prompt,
          { maxTokens: 300 },
        );
        if (llm.provider !== "echo" && llm.text.trim()) {
          aiNoteSummary = llm.text.trim();
        }
      } catch {
        // Offline/deterministic mode handles cleanly
      }
    }

    // 4. Official State Bar Council Verification (Permitted rolls / configured adapters only; never bypasses restricted portals)
    const sourceInfo = getBarCouncilSourceInfo(lp.stateBarCouncil);
    const roll = loaded.officialRoll;
    const sourceAvailable = Boolean(roll || loaded.hasAnySyncedRolls);
    const officialEnrolmentExists = Boolean(roll);
    const nameComparison = roll
      ? compareAdvocateNames(lp.displayName, roll.advocateName)
      : compareAdvocateNames(lp.displayName, lp.displayName);

    const councilMatches = roll
      ? roll.stateBarCouncil.toLowerCase() === (lp.stateBarCouncil || "").trim().toLowerCase()
      : false;
    const yearMatches = roll && lp.enrolmentYear ? roll.enrolmentYear === lp.enrolmentYear : Boolean(roll && !lp.enrolmentYear);
    const aibeCopConfirmed = roll
      ? Boolean(roll.aibePassed && (roll.copNumber || lp.aibeQualifyingStatus === "exempted_pre_2010"))
      : false;

    const decisionEval = computeVerificationDecision({
      missingFields,
      duplicateSignals,
      tamperingSignals: signals.tamperingSignals,
      expiredDocuments: signals.expiredDocuments,
      nameComparison,
      officialRecord: roll
        ? {
            sourceAvailable: true,
            enrolmentExists: true,
            officialName: roll.advocateName,
            officialStatus: roll.status,
            councilMatches,
            yearMatches,
            aibeCopConfirmed,
          }
        : sourceAvailable && lp.bciEnrolmentNo
          ? {
              sourceAvailable: true,
              enrolmentExists: false,
              councilMatches: false,
              yearMatches: false,
            }
          : {
              sourceAvailable: false,
              enrolmentExists: false,
              councilMatches: false,
              yearMatches: false,
            },
    });

    const summaryText =
      aiNoteSummary ||
      (decisionEval.decision === "verified"
        ? `Authoritative roll match confirmed for ${lp.displayName} (${lp.bciEnrolmentNo}) under ${sourceInfo.council} with active status.`
        : decisionEval.decision === "verification_failed"
          ? `Verification failed due to: ${decisionEval.discrepancies.slice(0, 2).join(" ") || "material credential mismatch."}`
          : decisionEval.decision === "unable_to_verify"
            ? `Authoritative machine-readable source unavailable for ${sourceInfo.council}. Verify manually at ${sourceInfo.sourceUrl} (no portal bypass attempted).`
            : `Manual review recommended: ${decisionEval.discrepancies.slice(0, 2).join(" ") || "check spelling/supporting docs."}`);

    const photoNote =
      lp.photoStorageId && lp.govIdStorageId
        ? "Professional photograph & Government ID uploaded; visual facial cross-check ready as supporting indicator for Admin."
        : "Photograph or Government ID missing for visual comparison.";

    const verificationId = await ctx.runMutation(
      internal.barVerification.saveVerificationResultInternal,
      {
        lawyerProfileId: lp._id,
        userId: lp.userId,
        runType: args.runType ?? "initial",
        decision: decisionEval.decision,
        confidenceScore: decisionEval.confidenceScore,
        extractedFields: {
          enrolmentNo: signals.extractedEnrolmentNo || lp.bciEnrolmentNo,
          advocateName: lp.displayName,
          barCouncilName: signals.extractedBarCouncilName || lp.stateBarCouncil,
          certificateNo: signals.extractedCertificateNo || lp.aibeCertificateNumber,
          enrolmentDate: signals.extractedDates[0] || (lp.enrolmentYear ? String(lp.enrolmentYear) : undefined),
          issueDate: signals.extractedDates[1],
          dob: lp.dateOfBirth,
          documentTypesDetected: signals.detectedTypes,
          missingFields,
        },
        authenticityIndicators: {
          nameMatchScore: nameComparison.score,
          nameVariationNote: nameComparison.note,
          photoComparisonNote: photoNote,
          tamperingSignals: signals.tamperingSignals,
          suspiciousFlags: [
            ...signals.tamperingSignals,
            ...(duplicateSignals.length > 0 ? ["Duplicate certificate/enrolment detected"] : []),
          ],
          expiredDocuments: signals.expiredDocuments,
        },
        officialRecordMatch: {
          sourceName: roll?.sourceName || sourceInfo.sourceName,
          sourceUrl: roll?.sourceUrl || sourceInfo.sourceUrl,
          sourceAvailable,
          enrolmentExists: sourceAvailable ? officialEnrolmentExists : undefined,
          officialName: roll?.advocateName,
          nameMatches: roll ? nameComparison.classification !== "mismatch" : undefined,
          councilMatches: roll ? councilMatches : undefined,
          yearMatches: roll ? yearMatches : undefined,
          officialStatus: roll?.status,
          aibeCopConfirmed: roll ? aibeCopConfirmed : undefined,
        },
        discrepancies: decisionEval.discrepancies,
        duplicateSignals,
        aiSummary: summaryText,
      },
    );

    return {
      verificationId,
      decision: decisionEval.decision,
      confidenceScore: decisionEval.confidenceScore,
    };
  },
});

export const getCurrentUserLawyerProfileIdInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;
    const lp = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return lp?._id ?? null;
  },
});

// ── Advocate Self-Service Verification Status, History & Re-verification ─────

export const getMyVerificationReport = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (!userId) return null;
    const lp = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!lp) return null;
    const [reports, events] = await Promise.all([
      ctx.db
        .query("advocateVerifications")
        .withIndex("by_lawyer", (q) => q.eq("lawyerProfileId", lp._id))
        .order("desc")
        .take(5),
      ctx.db
        .query("advocateVerificationEvents")
        .withIndex("by_lawyer", (q) => q.eq("lawyerProfileId", lp._id))
        .order("desc")
        .take(15),
    ]);
    return {
      latestReport: reports[0] ?? null,
      history: events,
    };
  },
});

export const requestMyReverification = mutation({
  args: { reason: v.string() },
  handler: async (ctx, { reason }) => {
    const { userId } = await requireAdvocate(ctx);
    const lp = await ctx.db
      .query("lawyerProfiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!lp) throw new Error("Lawyer profile not found.");
    const now = Date.now();
    await ctx.db.patch(lp._id, {
      reverificationRequestedAt: now,
      reverificationReason: reason.trim() || "Advocate requested credential re-verification",
    });
    await ctx.db.insert("advocateVerificationEvents", {
      lawyerProfileId: lp._id,
      userId,
      eventType: "reverification_requested",
      title: "Re-verification Requested",
      detail: reason.trim() || "Updated credentials submitted for verification review.",
      actor: lp.displayName,
      createdAt: now,
    });
    return { ok: true };
  },
});

// ── Citizen / Public Impersonation Reporting ─────────────────────────────────

export const reportImpersonation = mutation({
  args: {
    lawyerProfileId: v.id("lawyerProfiles"),
    reason: v.string(),
    details: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const user = await ctx.db.get(userId);
    const lp = await ctx.db.get(args.lawyerProfileId);
    if (!lp) throw new Error("Advocate profile not found.");

    const now = Date.now();
    await ctx.db.insert("impersonationReports", {
      lawyerProfileId: args.lawyerProfileId,
      lawyerUserId: lp.userId,
      reporterUserId: userId,
      reporterName: user?.name || "Platform User",
      reason: args.reason.trim(),
      details: args.details.trim(),
      status: "open",
      createdAt: now,
    });

    await ctx.db.patch(args.lawyerProfileId, {
      impersonationFlagged: true,
      impersonationReportsCount: (lp.impersonationReportsCount ?? 0) + 1,
    });

    await ctx.db.insert("advocateVerificationEvents", {
      lawyerProfileId: lp._id,
      userId: lp.userId,
      eventType: "impersonation_report",
      title: "Credential / Impersonation Concern Reported",
      detail: `${args.reason.trim()}: ${args.details.trim()}`,
      actor: "Platform Trust & Safety",
      createdAt: now,
    });

    return { ok: true };
  },
});

// ── Continuous Monitoring Daily Sweep (Cron Job) ─────────────────────────────

export const runContinuousMonitoringSweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const todayIso = new Date(now).toISOString().slice(0, 10);
    const thirtyDaysLaterIso = new Date(now + 30 * 86400000).toISOString().slice(0, 10);
    const profiles = await ctx.db.query("lawyerProfiles").collect();

    let expiryAlerts = 0;
    let statusAlerts = 0;

    for (const lp of profiles) {
      // 1. Check Document Expiry (COP, Bar ID, Govt ID)
      const expiring: string[] = [];
      if (lp.copExpiryDate && lp.copExpiryDate <= thirtyDaysLaterIso) {
        expiring.push(`Certificate of Practice (${lp.copExpiryDate <= todayIso ? "expired" : "expiring"} ${lp.copExpiryDate})`);
      }
      if (lp.barIdExpiryDate && lp.barIdExpiryDate <= thirtyDaysLaterIso) {
        expiring.push(`Bar Council ID (${lp.barIdExpiryDate <= todayIso ? "expired" : "expiring"} ${lp.barIdExpiryDate})`);
      }
      if (lp.govIdExpiry && lp.govIdExpiry <= thirtyDaysLaterIso) {
        expiring.push(`Government ID (${lp.govIdExpiry <= todayIso ? "expired" : "expiring"} ${lp.govIdExpiry})`);
      }

      if (expiring.length > 0) {
        expiryAlerts++;
        await createNotification(ctx, {
          userId: lp.userId,
          title: "Verification Document Renewal Reminder",
          message: `Please renew & upload updated records: ${expiring.join(", ")}.`,
          type: "verification",
          link: "/dashboard?tab=profile",
        });
      }

      // 2. Check Official Bar Roll status changes (suspended / removed)
      if (lp.bciEnrolmentNo) {
        const bciNorm = lp.bciEnrolmentNo.trim().toUpperCase();
        const roll = await ctx.db
          .query("barCouncilRolls")
          .withIndex("by_enrolment", (q) => q.eq("enrolmentNo", bciNorm))
          .first();
        if (roll && (roll.status === "suspended" || roll.status === "removed") && lp.verified) {
          statusAlerts++;
          await ctx.db.patch(lp._id, {
            aiVerificationStatus: "verification_failed",
            suspensionOrRemovalReason: `Authoritative Bar Council status marked "${roll.status}"`,
          });
          await ctx.db.insert("advocateVerificationEvents", {
            lawyerProfileId: lp._id,
            userId: lp.userId,
            eventType: "status_change",
            title: `Authoritative Status Alert: ${roll.status.toUpperCase()}`,
            detail: `${roll.sourceName} reflects status "${roll.status}" for ${bciNorm}. Immediate Admin review required.`,
            actor: "Continuous Verification Monitor",
            createdAt: now,
          });
        }
      }
    }

    return { expiryAlerts, statusAlerts, checked: profiles.length };
  },
});
