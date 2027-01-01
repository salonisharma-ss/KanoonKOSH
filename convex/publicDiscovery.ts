// Strict functional & data separation from NyayaSetu Verified Advocates (`lawyerProfiles`).
// Publicly discovered advocate records are READ-ONLY external directory references:
//   - No NyayaSetu verification badge or endorsement
//   - No consultation booking, hiring, or in-app chat
//   - No fabricated ratings or reviews
//   - Clear source attribution, reliability score, last-updated date, and removal/correction workflow

import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { assertAdminAccess } from "./admin";
import { fnv1a } from "./lib/hash";
import { sha256Hex } from "./lib/otp";
import { requireOnboardedUser } from "./model/access";
import { consumeRateLimitBucket } from "./rateLimits";
import {
  classifyReliability,
  detectDuplicatePublicListing,
  isRecordOutdated,
  normalizePublicAdvocateRecord,
  parseApprovedSourcePayload,
  type RawPublicAdvocateInput,
} from "./lib/publicDiscovery";

export const searchPublicDirectory = query({
  args: {
    searchQuery: v.optional(v.string()),
    state: v.optional(v.string()),
    city: v.optional(v.string()),
    court: v.optional(v.string()),
    practiceArea: v.optional(v.string()),
    enrolmentNo: v.optional(v.string()),
    includeOutdated: v.optional(v.boolean()),
    preferredCity: v.optional(v.string()),
    preferredState: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // STAGE A COMPATIBILITY BRIDGE: live 36b3436 /marketplace queries public directory pre-login; locked in Stage C.
    const active = await ctx.db
      .query("publicAdvocateDirectory")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();

    const outdated =
      args.includeOutdated !== false
        ? await ctx.db
            .query("publicAdvocateDirectory")
            .withIndex("by_status", (q) => q.eq("status", "outdated"))
            .collect()
        : [];

    let listings = [...active, ...outdated];

    if (args.state?.trim()) {
      const sNeedle = args.state.trim().toLowerCase();
      listings = listings.filter((r) => r.state.toLowerCase().includes(sNeedle));
    }
    if (args.city?.trim()) {
      const cNeedle = args.city.trim().toLowerCase();
      listings = listings.filter((r) => r.city.toLowerCase().includes(cNeedle));
    }
    if (args.court?.trim()) {
      const courtNeedle = args.court.trim().toLowerCase();
      listings = listings.filter((r) =>
        r.courts.some((c) => c.toLowerCase().includes(courtNeedle)),
      );
    }
    if (args.practiceArea?.trim()) {
      const areaNeedle = args.practiceArea.trim().toLowerCase();
      listings = listings.filter((r) =>
        r.practiceAreas.some((p) => p.toLowerCase().includes(areaNeedle)),
      );
    }
    if (args.enrolmentNo?.trim()) {
      const enrNeedle = args.enrolmentNo.trim().toLowerCase();
      listings = listings.filter((r) =>
        (r.enrolmentNo ?? "").toLowerCase().includes(enrNeedle),
      );
    }
    if (args.searchQuery?.trim()) {
      const q = args.searchQuery.trim().toLowerCase();
      listings = listings.filter((r) =>
        [
          r.fullName,
          r.city,
          r.state,
          r.enrolmentNo,
          r.sourceName,
          r.publicAddress,
          ...r.courts,
          ...r.practiceAreas,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q),
      );
    }

    const prefCity = args.preferredCity?.trim().toLowerCase();
    const prefState = args.preferredState?.trim().toLowerCase();

    listings.sort((a, b) => {
      if (prefCity) {
        const aMatch = a.city.toLowerCase().includes(prefCity) ? 0 : 1;
        const bMatch = b.city.toLowerCase().includes(prefCity) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
      }
      if (prefState) {
        const aMatch = a.state.toLowerCase().includes(prefState) ? 0 : 1;
        const bMatch = b.state.toLowerCase().includes(prefState) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
      }
      return (
        a.state.localeCompare(b.state) ||
        a.city.localeCompare(b.city) ||
        a.fullName.localeCompare(b.fullName)
      );
    });

    return listings.slice(0, 120).map((r) => ({
      _id: r._id,
      fullName: r.fullName,
      state: r.state,
      city: r.city,
      courts: r.courts,
      practiceAreas: r.practiceAreas,
      enrolmentNo: r.enrolmentNo,
      publicAddress: r.publicAddress,
      publicPhone: r.publicPhone,
      publicEmail: r.publicEmail,
      sourceName: r.sourceName,
      sourceUrl: r.sourceUrl,
      originalListingUrl: r.originalListingUrl,
      reliabilityTier: r.reliabilityTier,
      reliabilityScore: r.reliabilityScore,
      isOutdated: r.isOutdated || isRecordOutdated(r.lastUpdatedAt),
      lastUpdatedAt: r.lastUpdatedAt,
      status: r.status,
      // Explicit architectural flag ensuring zero confusion with registered NyayaSetu advocates
      isExternalPublicListing: true as const,
    }));
  },
});

export const submitCorrectionOrRemovalRequest = mutation({
  args: {
    listingId: v.optional(v.id("publicAdvocateDirectory")),
    advocateName: v.string(),
    requestType: v.union(v.literal("correction"), v.literal("removal")),
    requesterEmail: v.string(),
    requesterPhone: v.optional(v.string()),
    enrolmentNo: v.optional(v.string()),
    requestedChanges: v.string(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId } = await requireOnboardedUser(ctx);

    const advocateName = args.advocateName.trim();
    const requesterEmail = args.requesterEmail.trim().toLowerCase();
    const reason = args.reason.trim();
    const requestedChanges = args.requestedChanges.trim();
    const requesterPhone = args.requesterPhone?.trim() || undefined;
    const enrolmentNo = args.enrolmentNo?.trim().toUpperCase() || undefined;

    if (
      advocateName.length < 2 ||
      advocateName.length > 120 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requesterEmail) ||
      requesterEmail.length > 160 ||
      reason.length < 5 ||
      reason.length > 1000 ||
      requestedChanges.length < 5 ||
      requestedChanges.length > 1500
    ) {
      throw new Error(
        "Valid advocate name (2-120 chars), contact email, requested changes (5-1500 chars), and reason (5-1000 chars) are required.",
      );
    }
    if (requesterPhone && !/^[+\d\s()-]{7,20}$/.test(requesterPhone)) {
      throw new Error("Please provide a valid contact phone number.");
    }
    if (enrolmentNo && enrolmentNo.length > 40) {
      throw new Error("Bar enrolment number must be 40 characters or fewer.");
    }

    if (args.listingId) {
      const listing = await ctx.db.get(args.listingId);
      if (!listing) {
        throw new Error("Referenced public directory listing was not found.");
      }
    }

    const emailHash = await sha256Hex(requesterEmail);
    const [userRate, emailRate] = await Promise.all([
      consumeRateLimitBucket(ctx, {
        key: `pub_corr_user:${String(userId)}`,
        limit: 3,
        windowMs: 15 * 60_000,
        blockDurationMs: 15 * 60_000,
      }),
      consumeRateLimitBucket(ctx, {
        key: `pub_corr_email:${emailHash}`,
        limit: 3,
        windowMs: 60 * 60_000,
        blockDurationMs: 60 * 60_000,
      }),
    ]);
    if (!userRate.allowed || !emailRate.allowed) {
      const wait = Math.max(userRate.retryAfterSeconds, emailRate.retryAfterSeconds);
      throw new Error(
        `Too many correction or removal requests submitted. Please retry after ${wait}s.`,
      );
    }

    const recentOpen = await ctx.db
      .query("publicCorrectionRequests")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .order("desc")
      .take(100);
    const duplicate = recentOpen.find(
      (r) =>
        r.requesterEmail === requesterEmail &&
        r.requestType === args.requestType &&
        (args.listingId
          ? r.listingId === args.listingId
          : r.advocateName.toLowerCase() === advocateName.toLowerCase()),
    );
    if (duplicate) {
      throw new Error(
        "An open request for this listing and contact email is already under review.",
      );
    }

    const id = await ctx.db.insert("publicCorrectionRequests", {
      listingId: args.listingId,
      advocateName,
      requestType: args.requestType,
      requesterEmail,
      requesterPhone,
      enrolmentNo,
      requestedChanges,
      reason,
      status: "open",
      createdAt: Date.now(),
    });

    return { ok: true, requestId: id };
  },
});

export async function ingestNormalizedRecordsHelper(
  ctx: MutationCtx,
  args: {
    sourceId: Id<"publicDiscoverySources">;
    payloadHash?: string;
    records: RawPublicAdvocateInput[];
  },
) {
  const source = await ctx.db.get(args.sourceId);
  if (!source) throw new Error("Approved discovery source not found.");

  const now = Date.now();
  const existingAll = await ctx.db.query("publicAdvocateDirectory").take(500);
  let insertedOrUpdated = 0;
  let duplicatesSkipped = 0;
  let outdatedFlagged = 0;

  for (const raw of args.records) {
    const normalized = normalizePublicAdvocateRecord(raw, now);
    const outdated = isRecordOutdated(normalized.lastUpdatedAt, now);
    if (outdated) outdatedFlagged++;

    const match = detectDuplicatePublicListing(normalized, existingAll);
    if (match) {
      if (match.sourceId === args.sourceId) {
        if (match.contentHash !== normalized.contentHash || match.isOutdated !== outdated) {
          await ctx.db.patch(match._id, {
            fullName: normalized.fullName,
            normalizedName: normalized.normalizedName,
            state: normalized.state,
            city: normalized.city,
            courts: normalized.courts,
            practiceAreas: normalized.practiceAreas,
            enrolmentNo: normalized.enrolmentNo,
            publicAddress: normalized.publicAddress,
            publicPhone: normalized.publicPhone,
            publicEmail: normalized.publicEmail,
            originalListingUrl: normalized.originalListingUrl,
            contentHash: normalized.contentHash,
            isOutdated: outdated,
            lastUpdatedAt: normalized.lastUpdatedAt,
            status: outdated ? "outdated" : "active",
          });
          insertedOrUpdated++;
        } else {
          await ctx.db.patch(match._id, {
            lastUpdatedAt: normalized.lastUpdatedAt,
            isOutdated: outdated,
            status: outdated ? "outdated" : "active",
          });
        }
      } else {
        duplicatesSkipped++;
      }
      continue;
    }

    const newId = await ctx.db.insert("publicAdvocateDirectory", {
      ...normalized,
      sourceId: args.sourceId,
      sourceName: source.sourceName,
      sourceUrl: source.sourceUrl,
      reliabilityTier: source.reliabilityTier,
      reliabilityScore: source.reliabilityScore,
      isDuplicate: false,
      isOutdated: outdated,
      status: outdated ? "outdated" : "active",
    });

    existingAll.push({
      _id: newId,
      _creationTime: now,
      ...normalized,
      sourceId: args.sourceId,
      sourceName: source.sourceName,
      sourceUrl: source.sourceUrl,
      reliabilityTier: source.reliabilityTier,
      reliabilityScore: source.reliabilityScore,
      isDuplicate: false,
      isOutdated: outdated,
      status: outdated ? "outdated" : "active",
    });
    insertedOrUpdated++;
  }

  const totalForSource = existingAll.filter(
    (r) => r.sourceId === args.sourceId && r.status !== "removed",
  ).length;

  await ctx.db.patch(args.sourceId, {
    lastRunAt: now,
    lastContentHash: args.payloadHash ?? source.lastContentHash,
    changeDetected: insertedOrUpdated > 0,
    lastError: undefined,
    recordsCount: totalForSource,
  });

  await ctx.db.insert("publicCollectionRuns", {
    sourceId: args.sourceId,
    sourceName: source.sourceName,
    status: "completed",
    itemsExtracted: insertedOrUpdated,
    duplicatesSkipped,
    outdatedFlagged,
    ranAt: now,
  });

  return { insertedOrUpdated, duplicatesSkipped, outdatedFlagged };
}

export const ingestRecordsIntoPublicDirectory = internalMutation({
  args: {
    sourceId: v.id("publicDiscoverySources"),
    payloadHash: v.optional(v.string()),
    records: v.array(
      v.object({
        fullName: v.string(),
        state: v.string(),
        city: v.string(),
        courts: v.optional(v.array(v.string())),
        practiceAreas: v.optional(v.array(v.string())),
        enrolmentNo: v.optional(v.string()),
        publicAddress: v.optional(v.string()),
        publicPhone: v.optional(v.string()),
        publicEmail: v.optional(v.string()),
        originalListingUrl: v.optional(v.string()),
        lastUpdatedAt: v.optional(v.number()),
      }),
    ),
  },
  handler: async (ctx, args) => ingestNormalizedRecordsHelper(ctx, args),
});

export const recordCollectionRunResult = internalMutation({
  args: {
    sourceId: v.id("publicDiscoverySources"),
    status: v.union(v.literal("no_change"), v.literal("error")),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db.get(args.sourceId);
    if (!source) return;
    const now = Date.now();
    await ctx.db.patch(args.sourceId, {
      lastRunAt: now,
      changeDetected: false,
      lastError: args.status === "error" ? args.errorMessage : undefined,
    });
    await ctx.db.insert("publicCollectionRuns", {
      sourceId: args.sourceId,
      sourceName: source.sourceName,
      status: args.status,
      itemsExtracted: 0,
      duplicatesSkipped: 0,
      outdatedFlagged: 0,
      errorMessage: args.errorMessage,
      ranAt: now,
    });
  },
});

export const sweepOutdatedPublicListings = internalMutation({
  args: {},
  handler: async (ctx) => {
    const active = await ctx.db
      .query("publicAdvocateDirectory")
      .withIndex("by_status", (q) => q.eq("status", "active"))
      .collect();
    const now = Date.now();
    let flagged = 0;
    for (const rec of active) {
      if (isRecordOutdated(rec.lastUpdatedAt, now)) {
        await ctx.db.patch(rec._id, {
          isOutdated: true,
          status: "outdated",
        });
        flagged++;
      }
    }
    return { flagged };
  },
});

export const listEnabledSourcesInternal = internalQuery({
  args: {},
  handler: async (ctx) => {
    return ctx.db
      .query("publicDiscoverySources")
      .withIndex("by_enabled", (q) => q.eq("enabled", true))
      .collect();
  },
});

// Scheduled 24h refresh: processes only approved public feeds (never bypasses CAPTCHAs or restricted portals).
export const runScheduledPublicCollection = internalAction({
  args: {},
  handler: async (ctx) => {
    const sources: any[] = await ctx.runQuery(
      internal.publicDiscovery.listEnabledSourcesInternal,
      {},
    );
    const now = Date.now();
    let refreshed = 0;

    for (const src of sources) {
      const intervalMs = Math.max(1, src.refreshIntervalHours) * 60 * 60 * 1000;
      if (src.lastRunAt && now - src.lastRunAt < intervalMs) continue;
      if (src.collectionMethod === "manual_import") continue;
      if (!src.sourceUrl?.startsWith("https://")) continue;

      try {
        const res = await fetch(src.sourceUrl, {
          method: "GET",
          headers: { Accept: "application/json, text/plain" },
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) {
          await ctx.runMutation(internal.publicDiscovery.recordCollectionRunResult, {
            sourceId: src._id,
            status: "error",
            errorMessage: `Source HTTP ${res.status} (${res.statusText || "unavailable"})`,
          });
          continue;
        }
        const rawText = await res.text();
        const payloadHash = fnv1a(rawText);
        if (src.lastContentHash && src.lastContentHash === payloadHash) {
          await ctx.runMutation(internal.publicDiscovery.recordCollectionRunResult, {
            sourceId: src._id,
            status: "no_change",
          });
          continue;
        }
        const parsed = parseApprovedSourcePayload(rawText, { state: src.jurisdictionState });
        if (parsed.records.length === 0) {
          await ctx.runMutation(internal.publicDiscovery.recordCollectionRunResult, {
            sourceId: src._id,
            status: "error",
            errorMessage: parsed.errors[0] || "No valid normalized advocate records parsed.",
          });
          continue;
        }
        await ctx.runMutation(internal.publicDiscovery.ingestRecordsIntoPublicDirectory, {
          sourceId: src._id,
          payloadHash,
          records: parsed.records,
        });
        refreshed++;
      } catch (err) {
        await ctx.runMutation(internal.publicDiscovery.recordCollectionRunResult, {
          sourceId: src._id,
          status: "error",
          errorMessage: err instanceof Error ? err.message : "Collection network/parse failure",
        });
      }
    }

    await ctx.runMutation(internal.publicDiscovery.sweepOutdatedPublicListings, {});
    return { refreshed };
  },
});

// Idempotent demo seed restricted strictly to Administrators in non-strict environments.
export const seedDemoPublicSourcesAndListings = mutation({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey, ["super_admin", "compliance_auditor"]);
    if (process.env.PRODUCTION_STRICT === "true") {
      throw new Error("Public discovery demo seeding is disabled in strict production mode.");
    }
    const existingSources = await ctx.db.query("publicDiscoverySources").take(50);
    const existingListings = await ctx.db.query("publicAdvocateDirectory").take(50);
    if (existingSources.length > 0 && existingListings.length > 0) {
      return { seededSources: 0, seededListings: 0 };
    }

    const now = Date.now();
    const sourcesToCreate = [
      {
        sourceName: "Bar Council of Rajasthan — Public Advocate Directory (Sample Roll)",
        jurisdictionState: "Rajasthan",
        courtScope: "Rajasthan High Court & District Courts",
        sourceUrl: "https://barcouncilofrajasthan.org/",
        collectionPolicy:
          "Permitted public advocate roll lookup only; no restricted login scraping; includes explicit attribution and removal opt-out.",
        collectionMethod: "manual_import" as const,
        reliabilityScore: 94,
        refreshIntervalHours: 168,
      },
      {
        sourceName: "Delhi District Courts Public Bar Roster (Sample Extract)",
        jurisdictionState: "Delhi",
        courtScope: "Tis Hazari, Saket, Patiala House & Delhi High Court",
        sourceUrl: "https://delhidistrictcourts.nic.in/",
        collectionPolicy:
          "Approved public roster extract aligned with court-published chamber directory particulars.",
        collectionMethod: "manual_import" as const,
        reliabilityScore: 88,
        refreshIntervalHours: 168,
      },
      {
        sourceName: "Maharashtra & Goa Public Legal Aid & Bar Directory (Sample)",
        jurisdictionState: "Maharashtra",
        courtScope: "Bombay High Court & Pune District Court",
        sourceUrl: "https://barcouncilmahgoa.org/",
        collectionPolicy:
          "Public chamber address & enrolment particulars only; outdated records (>180 days) flagged for refresh.",
        collectionMethod: "manual_import" as const,
        reliabilityScore: 76,
        refreshIntervalHours: 336,
      },
    ];

    const sourceIds: any[] = [];
    for (const s of sourcesToCreate) {
      const id = await ctx.db.insert("publicDiscoverySources", {
        ...s,
        reliabilityTier: classifyReliability(s.reliabilityScore),
        enabled: true,
        lastRunAt: now,
        changeDetected: true,
        recordsCount: 2,
        createdAt: now,
      });
      sourceIds.push({ id, ...s });
    }

    const sampleListings = [
      {
        srcIdx: 0,
        fullName: "Adv. Mahendra Singh Rathore (Public Roll Sample)",
        state: "Rajasthan",
        city: "Jaipur",
        courts: ["Rajasthan High Court (Jaipur Bench)", "Jaipur District Court"],
        practiceAreas: ["Civil Litigation", "Property / Tenancy", "Constitutional Law"],
        enrolmentNo: "R/1842/2014",
        publicAddress: "Chamber 14, Rajasthan High Court Bar Block, Jaipur 302005",
        publicPhone: "+91-141-2380000 (Public Chamber)",
        originalListingUrl: "https://barcouncilofrajasthan.org/",
        lastUpdatedAt: now - 15 * 24 * 60 * 60 * 1000,
      },
      {
        srcIdx: 0,
        fullName: "Adv. Kavita Choudhary (Public Roll Sample)",
        state: "Rajasthan",
        city: "Jodhpur",
        courts: ["Rajasthan High Court (Principal Seat, Jodhpur)"],
        practiceAreas: ["Family Law", "Service Law", "Criminal Law"],
        enrolmentNo: "R/2319/2017",
        publicAddress: "Chamber 29, New High Court Campus, Jhalamand, Jodhpur",
        originalListingUrl: "https://barcouncilofrajasthan.org/",
        lastUpdatedAt: now - 28 * 24 * 60 * 60 * 1000,
      },
      {
        srcIdx: 1,
        fullName: "Adv. Harishankar Verma (Public Roll Sample)",
        state: "Delhi",
        city: "New Delhi",
        courts: ["Delhi High Court", "Patiala House Courts"],
        practiceAreas: ["Criminal Law", "Consumer Dispute", "Arbitration"],
        enrolmentNo: "D/4012/2011",
        publicAddress: "Lawyers Chambers Block II, Room 218, Delhi High Court",
        publicPhone: "+91-11-23380000 (Public Chamber)",
        originalListingUrl: "https://delhidistrictcourts.nic.in/",
        lastUpdatedAt: now - 10 * 24 * 60 * 60 * 1000,
      },
      {
        srcIdx: 1,
        fullName: "Adv. Nivedita Sen (Public Roll Sample)",
        state: "Delhi",
        city: "Delhi",
        courts: ["Saket District Court", "Tis Hazari Courts"],
        practiceAreas: ["Family Law", "Motor Vehicle", "Labour & Employment"],
        enrolmentNo: "D/5518/2019",
        publicAddress: "Chamber 406, Lawyers Chamber Block, Saket Court Complex",
        originalListingUrl: "https://delhidistrictcourts.nic.in/",
        lastUpdatedAt: now - 40 * 24 * 60 * 60 * 1000,
      },
      {
        srcIdx: 2,
        fullName: "Adv. Suresh Kulkarni (Public Roll Sample)",
        state: "Maharashtra",
        city: "Pune",
        courts: ["Pune District & Sessions Court", "Bombay High Court"],
        practiceAreas: ["Property / Tenancy", "Cooperative Societies", "Civil Litigation"],
        enrolmentNo: "MAH/2910/2013",
        publicAddress: "Shivajinagar District Court Bar Room, Pune 411005",
        originalListingUrl: "https://barcouncilmahgoa.org/",
        lastUpdatedAt: now - 220 * 24 * 60 * 60 * 1000, // Intentionally >180d to demonstrate outdated-record indicator
      },
      {
        srcIdx: 2,
        fullName: "Adv. Farah Merchant (Public Roll Sample)",
        state: "Maharashtra",
        city: "Mumbai",
        courts: ["Bombay High Court", "City Civil Court Mumbai"],
        practiceAreas: ["Commercial Litigation", "Consumer Dispute", "Cyber Law"],
        enrolmentNo: "MAH/6120/2016",
        publicAddress: "Fort Chamber Annex, Kala Ghoda, Mumbai 400001",
        originalListingUrl: "https://barcouncilmahgoa.org/",
        lastUpdatedAt: now - 22 * 24 * 60 * 60 * 1000,
      },
    ];

    let seededListings = 0;
    for (const item of sampleListings) {
      const src = sourceIds[item.srcIdx];
      const norm = normalizePublicAdvocateRecord(item, item.lastUpdatedAt);
      const outdated = isRecordOutdated(norm.lastUpdatedAt, now);
      await ctx.db.insert("publicAdvocateDirectory", {
        ...norm,
        sourceId: src.id,
        sourceName: src.sourceName,
        sourceUrl: src.sourceUrl,
        reliabilityTier: classifyReliability(src.reliabilityScore),
        reliabilityScore: src.reliabilityScore,
        isDuplicate: false,
        isOutdated: outdated,
        status: outdated ? "outdated" : "active",
      });
      seededListings++;
    }

    for (const src of sourceIds) {
      await ctx.db.insert("publicCollectionRuns", {
        sourceId: src.id,
        sourceName: src.sourceName,
        status: "completed",
        itemsExtracted: 2,
        duplicatesSkipped: 0,
        outdatedFlagged: src.jurisdictionState === "Maharashtra" ? 1 : 0,
        ranAt: now,
      });
    }

    return { seededSources: sourceIds.length, seededListings };
  },
});
