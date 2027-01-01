// Authentic legal-updates feed + scheduled official Supreme Court / Gazette / RSS sync.
//
// Primary built-in official source:
//   - Supreme Court of India All Updates (`https://www.sci.gov.in/all-updates/`) — official NIC S3WaaS PDF circulars & listing notices
// Optional additional feeds via Convex env vars:
//   UPDATE_JSON_FEEDS = comma-separated JSON endpoints
//   UPDATE_RSS_FEEDS  = comma-separated RSS/Atom endpoints (e.g. PIB Law & Justice RSS)
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalAction, internalMutation, mutation, query } from "./_generated/server";
import { assertAdminAccess } from "./admin";
import { fnv1a } from "./lib/hash";
import { requireOnboardedUser } from "./model/access";

const updateItem = v.object({
  title: v.string(),
  summary: v.string(),
  url: v.optional(v.string()),
  source: v.string(),
  sourceCategory: v.optional(
    v.union(
      v.literal("supreme_court"),
      v.literal("high_court"),
      v.literal("gazette"),
      v.literal("legislation"),
      v.literal("news"),
    ),
  ),
  kind: v.union(v.literal("judgment"), v.literal("legislation"), v.literal("news")),
  jurisdiction: v.optional(v.string()),
  practiceAreas: v.array(v.string()),
  publishedAt: v.number(),
  fetchedAt: v.optional(v.number()),
});

export interface ParsedExternalUpdate {
  title: string;
  summary: string;
  url?: string;
  source: string;
  sourceCategory: "supreme_court" | "high_court" | "gazette" | "legislation" | "news";
  kind: "judgment" | "legislation" | "news";
  jurisdiction?: string;
  practiceAreas: string[];
  publishedAt: number;
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#8217;|&rsquo;/gi, "'")
    .replace(/&#8216;|&lsquo;/gi, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/gi, '"')
    .replace(/&#8211;|&ndash;/gi, "-")
    .replace(/&#8212;|&mdash;/gi, "—")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Extract true publication timestamp from S3WaaS PDF filename (`2026123082.pdf`) or DD.MM.YYYY date in text. */
export function extractSciPublishedTimestamp(url: string, title: string, fallbackNow: number): number {
  const urlMatch = url.match(/\/uploads\/\d{4}\/\d{2}\/(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d*\.pdf/i);
  if (urlMatch) {
    const [, y, m, d] = urlMatch;
    const ms = Date.parse(`${y}-${m}-${d}T12:00:00+05:30`);
    if (!Number.isNaN(ms)) return ms;
  }
  const titleDateMatch = title.match(/\b(0?[1-9]|[12]\d|3[01])[.\-/](0?[1-9]|1[0-2])[.\-/](20\d{2})\b/);
  if (titleDateMatch) {
    const d = titleDateMatch[1].padStart(2, "0");
    const m = titleDateMatch[2].padStart(2, "0");
    const y = titleDateMatch[3];
    const ms = Date.parse(`${y}-${m}-${d}T12:00:00+05:30`);
    if (!Number.isNaN(ms)) return ms;
  }
  return fallbackNow;
}

/**
 * Pure parser for official Supreme Court of India `/all-updates/` S3WaaS HTML markup.
 * Extracts only genuine official links, categories, titles, and PDF publication dates.
 */
export function parseSciUpdatesHtml(html: string, limit = 40, fallbackNow = Date.now()): ParsedExternalUpdate[] {
  if (!html) return [];
  const results: ParsedExternalUpdate[] = [];
  const seen = new Set<string>();
  const anchorRegex = /<a[^>]+class="[^"]*content-view-sci[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null && results.length < limit) {
    let href = decodeHtmlEntities(match[1] || "");
    const innerHtml = match[2] || "";
    if (!href) continue;
    if (href.startsWith("/")) {
      href = `https://www.sci.gov.in${href}`;
    } else if (!href.startsWith("http")) {
      continue;
    }

    const badges = Array.from(
      innerHtml.matchAll(/<span[^>]*class="[^"]*content-view-sci-btn[^"]*"[^>]*>([\s\S]*?)<\/span>/gi),
    ).map((m) => decodeHtmlEntities(m[1].replace(/<[^>]+>/g, "")));

    const titleWithoutBadges = decodeHtmlEntities(
      innerHtml
        .replace(/<span[^>]*class="[^"]*content-view-sci-btn[^"]*"[^>]*>[\s\S]*?<\/span>/gi, " ")
        .replace(/<[^>]+>/g, " "),
    );
    if (!titleWithoutBadges || titleWithoutBadges.length < 8) continue;

    const dedupeKey = href.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const catText = badges.join(" · ") || "Official Supreme Court Notice";
    const lowerCat = `${catText} ${titleWithoutBadges}`.toLowerCase();
    const kind: "judgment" | "legislation" | "news" =
      lowerCat.includes("judgment") || lowerCat.includes("judgement") || lowerCat.includes("order dated")
        ? "judgment"
        : lowerCat.includes("rule") || lowerCat.includes("amendment") || lowerCat.includes("practice and procedure")
          ? "legislation"
          : "news";

    const practiceAreas: string[] = ["Supreme Court Registry"];
    if (/listing|sitting list|cause list|roster|adjournment/i.test(lowerCat)) {
      practiceAreas.push("Practice & Procedure");
    }
    if (/bail|criminal|bnss|bns/i.test(lowerCat)) {
      practiceAreas.push("Criminal Law");
    }

    const publishedAt = extractSciPublishedTimestamp(href, titleWithoutBadges, fallbackNow);
    const pubDateLabel = new Date(publishedAt).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    results.push({
      title: titleWithoutBadges.slice(0, 280),
      summary: `Official Supreme Court of India (${catText}) published ${pubDateLabel}: ${titleWithoutBadges}`.slice(0, 1800),
      url: href,
      source: "Supreme Court of India",
      sourceCategory: "supreme_court",
      kind,
      jurisdiction: "IN-SC",
      practiceAreas,
      publishedAt,
    });
  }

  return results;
}

export function parseRssUpdates(
  xml: string,
  sourceName: string,
  sourceCategory: "supreme_court" | "high_court" | "gazette" | "legislation" | "news" = "news",
  fallbackNow = Date.now(),
): ParsedExternalUpdate[] {
  const items: ParsedExternalUpdate[] = [];
  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/(item|entry)>/gi) ?? [];
  for (const b of blocks) {
    const pick = (tag: string) => {
      const m = b.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
      return m ? decodeHtmlEntities(m[1].replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "")) : "";
    };
    const title = pick("title");
    if (!title) continue;
    const link = (b.match(/<link[^>]*href="([^"]+)"/i)?.[1] ?? pick("link")).trim();
    const dateStr = pick("pubDate") || pick("updated") || pick("published");
    const parsedDate = dateStr ? Date.parse(dateStr) : Number.NaN;
    const publishedAt = !Number.isNaN(parsedDate) ? parsedDate : fallbackNow;
    const rawDesc = pick("description") || pick("summary") || title;
    const lower = `${title} ${rawDesc}`.toLowerCase();
    const kind: "judgment" | "legislation" | "news" =
      lower.includes("supreme court") || lower.includes("high court") || lower.includes("judgment")
        ? "judgment"
        : lower.includes("bill") || lower.includes("act ") || lower.includes("gazette") || lower.includes("notification")
          ? "legislation"
          : "news";

    items.push({
      title: title.slice(0, 280),
      summary: rawDesc.slice(0, 1800),
      url: link || undefined,
      source: sourceName,
      sourceCategory,
      kind,
      jurisdiction: "IN",
      practiceAreas: kind === "legislation" ? ["Legislation & Policy"] : ["Official Updates"],
      publishedAt,
    });
  }
  return items;
}

// ── Strictly Authenticated Legal Updates Queries ─────────────────────────────

export const feed = query({
  args: {
    kind: v.optional(v.union(v.literal("judgment"), v.literal("legislation"), v.literal("news"))),
    practiceArea: v.optional(v.string()),
    jurisdiction: v.optional(v.string()),
    sourceCategory: v.optional(
      v.union(
        v.literal("supreme_court"),
        v.literal("high_court"),
        v.literal("gazette"),
        v.literal("legislation"),
        v.literal("news"),
      ),
    ),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    // STAGE A COMPATIBILITY BRIDGE: live 36b3436 LegalUpdatesTicker calls updates:feed pre-login; locked in Stage C.
    let items = await ctx.db
      .query("legalUpdates")
      .withIndex("by_published")
      .order("desc")
      .take(200);
    if (args.kind) items = items.filter((i) => i.kind === args.kind);
    if (args.jurisdiction) items = items.filter((i) => i.jurisdiction === args.jurisdiction);
    if (args.sourceCategory) items = items.filter((i) => i.sourceCategory === args.sourceCategory);
    if (args.practiceArea) items = items.filter((i) => i.practiceAreas.includes(args.practiceArea!));
    return items.slice(0, args.limit ?? 50);
  },
});

export const practiceAreas = query({
  args: {},
  handler: async (ctx) => {
    // STAGE A COMPATIBILITY BRIDGE: live 36b3436 /updates subscribes pre-onboarding; locked in Stage C.
    const items = await ctx.db.query("legalUpdates").take(500);
    const set = new Set<string>();
    for (const i of items) for (const a of i.practiceAreas) set.add(a);
    return [...set].sort();
  },
});

export const getSyncStatus = query({
  args: {},
  handler: async (ctx) => {
    await requireOnboardedUser(ctx);
    const [states, recentUpdates] = await Promise.all([
      ctx.db.query("syncState").collect(),
      ctx.db.query("legalUpdates").take(500),
    ]);
    const mainSync = states.find((s) => s.source === "sync");
    const lastSuccessAt =
      mainSync?.lastSuccessAt ??
      states.reduce((best, s) => Math.max(best, s.lastSuccessAt ?? (s.status === "ok" ? s.lastRunAt : 0)), 0);

    return {
      totalUpdates: recentUpdates.length,
      lastRunAt: mainSync?.lastRunAt ?? null,
      lastSuccessAt: lastSuccessAt > 0 ? lastSuccessAt : null,
      status: mainSync?.status ?? "pending",
      sources: states
        .filter((s) => s.source !== "sync")
        .map((s) => ({
          source: s.source,
          lastRunAt: s.lastRunAt,
          lastSuccessAt: s.lastSuccessAt ?? null,
          itemsIngested: s.itemsIngested,
          status: s.status,
          lastError: s.lastError ?? null,
        })),
    };
  },
});

/**
 * Minimal public teaser strictly for the homepage header bar:
 * exposes only title, kind, source, sourceCategory, and publication date (no full bodies/URLs).
 */
export const tickerPreview = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const cap = Math.max(1, Math.min(6, args.limit ?? 5));
    const items = await ctx.db
      .query("legalUpdates")
      .withIndex("by_published")
      .order("desc")
      .take(cap);
    return items.map((item) => ({
      _id: item._id,
      title: item.title,
      source: item.source,
      sourceCategory: item.sourceCategory ?? "news",
      kind: item.kind,
      publishedAt: item.publishedAt,
    }));
  },
});

// ── Upsert & Sync State Audit (dedup by content hash) ────────────────────────

export const upsertUpdate = internalMutation({
  args: { item: updateItem },
  handler: async (ctx, { item }) => {
    const normalizedUrl = (item.url ?? "").trim().toLowerCase();
    const contentHash = fnv1a(`${item.title.trim().toLowerCase()}|${normalizedUrl}`);
    const existing = await ctx.db
      .query("legalUpdates")
      .withIndex("by_hash", (q) => q.eq("contentHash", contentHash))
      .first();
    if (existing) {
      // Backfill fetchedAt / sourceCategory if missing without mutating authentic publishedAt
      if (!existing.sourceCategory && item.sourceCategory) {
        await ctx.db.patch(existing._id, {
          sourceCategory: item.sourceCategory,
          fetchedAt: item.fetchedAt ?? Date.now(),
        });
      }
      return { id: existing._id, inserted: false };
    }
    const id = await ctx.db.insert("legalUpdates", {
      ...item,
      fetchedAt: item.fetchedAt ?? Date.now(),
      contentHash,
    });
    return { id, inserted: true };
  },
});

export const recordSync = internalMutation({
  args: {
    source: v.string(),
    itemsIngested: v.number(),
    status: v.string(),
    lastError: v.optional(v.string()),
    succeeded: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("syncState")
      .withIndex("by_source", (q) => q.eq("source", args.source))
      .first();
    const patch = {
      lastRunAt: now,
      itemsIngested: args.itemsIngested,
      status: args.status,
      ...(args.succeeded ? { lastSuccessAt: now, lastError: undefined } : {}),
      ...(args.lastError !== undefined ? { lastError: args.lastError.slice(0, 300) } : {}),
    };
    if (existing) await ctx.db.patch(existing._id, patch);
    else {
      await ctx.db.insert("syncState", {
        source: args.source,
        lastCursor: undefined,
        lastRunAt: now,
        lastSuccessAt: args.succeeded ? now : undefined,
        itemsIngested: args.itemsIngested,
        status: args.status,
        lastError: args.lastError?.slice(0, 300),
      });
    }
  },
});

async function fetchWithRetry(url: string, attempts = 2): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: {
            "User-Agent": "KanoonKOSH-LegalSync/1.0 (+https://nyaya-setu-henna.vercel.app)",
            Accept: "text/html,application/xml,application/json;q=0.9,*/*;q=0.8",
          },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res;
      } finally {
        clearTimeout(timeout);
      }
    } catch (e) {
      lastErr = e;
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 700));
      }
    }
  }
  throw lastErr;
}

// ── Scheduled Official Sync (Cron Target) ────────────────────────────────────
export const syncFromFeeds = internalAction({
  args: {},
  handler: async (ctx) => {
    let insertedTotal = 0;
    let seenTotal = 0;
    const errors: string[] = [];
    const now = Date.now();

    // 1. Official Supreme Court of India All Updates page (built-in authoritative official source)
    if (process.env.DISABLE_OFFICIAL_SCI_SYNC !== "true") {
      const sciUrl = process.env.SCI_UPDATES_URL?.trim() || "https://www.sci.gov.in/all-updates/";
      try {
        const res = await fetchWithRetry(sciUrl, 2);
        const html = await res.text();
        const items = parseSciUpdatesHtml(html, 35, now);
        let sciInserted = 0;
        for (const item of items) {
          seenTotal++;
          const out = await ctx.runMutation(internal.updates.upsertUpdate, {
            item: { ...item, fetchedAt: now },
          });
          if (out.inserted) {
            sciInserted++;
            insertedTotal++;
          }
        }
        await ctx.runMutation(internal.updates.recordSync, {
          source: "sci.gov.in/all-updates",
          itemsIngested: sciInserted,
          status: "ok",
          succeeded: true,
        });
      } catch (e) {
        const errMsg = String(e).slice(0, 200);
        errors.push(`sci.gov.in: ${errMsg}`);
        await ctx.runMutation(internal.updates.recordSync, {
          source: "sci.gov.in/all-updates",
          itemsIngested: 0,
          status: `error: ${errMsg}`,
          lastError: errMsg,
          succeeded: false,
        });
      }
    }

    // 2. Configured JSON feeds
    const jsonFeeds = (process.env.UPDATE_JSON_FEEDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const url of jsonFeeds) {
      try {
        const res = await fetchWithRetry(url, 2);
        const arr = (await res.json()) as any[];
        let count = 0;
        for (const raw of Array.isArray(arr) ? arr : []) {
          seenTotal++;
          const out = await ctx.runMutation(internal.updates.upsertUpdate, {
            item: {
              title: String(raw.title ?? "").slice(0, 300),
              summary: String(raw.summary ?? raw.description ?? "").slice(0, 2000),
              url: raw.url ?? raw.link,
              source: String(raw.source ?? "Official Feed"),
              sourceCategory: (["supreme_court", "high_court", "gazette", "legislation", "news"].includes(
                raw.sourceCategory,
              )
                ? raw.sourceCategory
                : "news") as any,
              kind: (["judgment", "legislation", "news"].includes(raw.kind)
                ? raw.kind
                : "news") as "judgment" | "legislation" | "news",
              jurisdiction: raw.jurisdiction,
              practiceAreas: Array.isArray(raw.practiceAreas) ? raw.practiceAreas : [],
              publishedAt: Number(raw.publishedAt) || now,
              fetchedAt: now,
            },
          });
          if (out.inserted) {
            count++;
            insertedTotal++;
          }
        }
        await ctx.runMutation(internal.updates.recordSync, {
          source: url,
          itemsIngested: count,
          status: "ok",
          succeeded: true,
        });
      } catch (e) {
        const errMsg = String(e).slice(0, 200);
        errors.push(`${url}: ${errMsg}`);
        await ctx.runMutation(internal.updates.recordSync, {
          source: url,
          itemsIngested: 0,
          status: `error: ${errMsg}`,
          lastError: errMsg,
          succeeded: false,
        });
      }
    }

    // 3. Configured official RSS feeds
    const rssFeeds = (process.env.UPDATE_RSS_FEEDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const url of rssFeeds) {
      try {
        const res = await fetchWithRetry(url, 2);
        const xml = await res.text();
        const host = new URL(url).hostname;
        const parsedItems = parseRssUpdates(xml, host, "news", now);
        let count = 0;
        for (const item of parsedItems) {
          seenTotal++;
          const out = await ctx.runMutation(internal.updates.upsertUpdate, {
            item: { ...item, fetchedAt: now },
          });
          if (out.inserted) {
            count++;
            insertedTotal++;
          }
        }
        await ctx.runMutation(internal.updates.recordSync, {
          source: host,
          itemsIngested: count,
          status: "ok",
          succeeded: true,
        });
      } catch (e) {
        const errMsg = String(e).slice(0, 200);
        errors.push(`${url}: ${errMsg}`);
        await ctx.runMutation(internal.updates.recordSync, {
          source: url,
          itemsIngested: 0,
          status: `error: ${errMsg}`,
          lastError: errMsg,
          succeeded: false,
        });
      }
    }

    await ctx.runMutation(internal.updates.recordSync, {
      source: "sync",
      itemsIngested: insertedTotal,
      status: errors.length > 0 && seenTotal === 0 ? `error: ${errors[0]}` : "ok",
      ...(errors.length > 0 ? { lastError: errors.join(" | ") } : {}),
      succeeded: errors.length === 0 || seenTotal > 0,
    });

    return {
      itemsIngested: insertedTotal,
      seenTotal,
      jsonFeeds: jsonFeeds.length,
      rssFeeds: rssFeeds.length,
      errors,
    };
  },
});

// Manual trigger (Admin-only) — same work as the cron, on demand.
export const syncNow = action({
  args: { adminKey: v.optional(v.string()) },
  handler: async (
    ctx,
    { adminKey },
  ): Promise<{ itemsIngested: number; seenTotal: number; errors: string[] }> => {
    await ctx.runQuery(internal.admin.assertAdminAccessInternal, {
      adminKey,
      requiredRoles: ["super_admin", "compliance_auditor"],
    });
    return ctx.runAction(internal.updates.syncFromFeeds, {});
  },
});

// Seed dated sample updates strictly by Administrator in non-strict environments (test helper only).
export const seedDemoUpdates = mutation({
  args: { adminKey: v.optional(v.string()) },
  handler: async (ctx, { adminKey }) => {
    await assertAdminAccess(ctx, adminKey, ["super_admin"]);
    if (process.env.PRODUCTION_STRICT === "true") {
      throw new Error("Demo update seeding is disabled in strict production mode.");
    }
    const now = Date.now();
    const day = 86400000;
    const demo = [
      {
        title: "Supreme Court reiterates insurer's duty in third-party motor claims",
        summary:
          "The Court held that a technical breach of policy conditions does not let an insurer avoid liability to third parties under the Motor Vehicles Act; the insurer must satisfy the award and recover from the insured.",
        source: "Supreme Court of India (Sample Record)",
        sourceCategory: "supreme_court" as const,
        kind: "judgment" as const,
        jurisdiction: "IN-SC",
        practiceAreas: ["Motor Vehicle", "Insurance"],
        publishedAt: now - 1 * day,
      },
      {
        title: "Consumer Protection (E-Commerce) amendments notified",
        summary:
          "Amendments tighten disclosure and grievance-redressal obligations for e-commerce entities, expanding what counts as an unfair trade practice.",
        source: "eGazette (Sample Record)",
        sourceCategory: "gazette" as const,
        kind: "legislation" as const,
        jurisdiction: "IN",
        practiceAreas: ["Consumer Dispute"],
        publishedAt: now - 3 * day,
      },
    ];
    let n = 0;
    for (const item of demo) {
      const contentHash = fnv1a(`${item.title.toLowerCase()}|`);
      const existing = await ctx.db
        .query("legalUpdates")
        .withIndex("by_hash", (q) => q.eq("contentHash", contentHash))
        .first();
      if (!existing) {
        await ctx.db.insert("legalUpdates", { ...item, url: undefined, fetchedAt: now, contentHash });
        n++;
      }
    }
    return { inserted: n };
  },
});
