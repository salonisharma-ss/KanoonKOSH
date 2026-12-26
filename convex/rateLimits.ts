import { v } from "convex/values";
import { MutationCtx, mutation } from "./_generated/server";
import { sha256Hex } from "./lib/otp";
import { currentUserId } from "./model/access";

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Shared persistent sliding/fixed-window rate limiter stored inside Convex `rateLimits`
 * so throttling survives cold starts and distributes across multiple serverless Next.js instances.
 */
export async function consumeRateLimitBucket(
  ctx: MutationCtx,
  args: {
    key: string;
    limit: number;
    windowMs: number;
    blockDurationMs?: number;
    now?: number;
  },
): Promise<RateLimitCheckResult> {
  const now = args.now ?? Date.now();
  const row = await ctx.db
    .query("rateLimits")
    .withIndex("by_key", (q) => q.eq("key", args.key))
    .unique();

  if (row?.blockedUntil && row.blockedUntil > now) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((row.blockedUntil - now) / 1000)),
    };
  }

  if (!row || now - row.windowStart >= args.windowMs) {
    if (row) {
      await ctx.db.patch(row._id, {
        count: 1,
        windowStart: now,
        blockedUntil: undefined,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("rateLimits", {
        key: args.key,
        count: 1,
        windowStart: now,
        updatedAt: now,
      });
    }
    return {
      allowed: true,
      remaining: Math.max(0, args.limit - 1),
      retryAfterSeconds: 0,
    };
  }

  if (row.count >= args.limit) {
    const blockedUntil = args.blockDurationMs ? now + args.blockDurationMs : undefined;
    if (blockedUntil) {
      await ctx.db.patch(row._id, { blockedUntil, updatedAt: now });
    }
    const expiresAt = Math.max(row.windowStart + args.windowMs, blockedUntil ?? 0);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((expiresAt - now) / 1000)),
    };
  }

  const nextCount = row.count + 1;
  await ctx.db.patch(row._id, {
    count: nextCount,
    updatedAt: now,
  });

  return {
    allowed: true,
    remaining: Math.max(0, args.limit - nextCount),
    retryAfterSeconds: 0,
  };
}

/**
 * Distributed rate-limit check invoked by `/api/extract-document` via `fetchMutation`.
 * Validates per-IP (20 req / 60s) and optional per-user (25 req / 60s) buckets using
 * SHA-256 hashed identifiers so raw client IPs are not stored in plaintext.
 */
export const consumeExtractUploadRateLimit = mutation({
  args: {
    clientIp: v.string(),
    userHint: v.optional(v.string()),
    sharedSecret: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<RateLimitCheckResult> => {
    const expectedSecret = process.env.RATE_LIMIT_SHARED_SECRET?.trim();
    const secretValid = Boolean(expectedSecret && args.sharedSecret === expectedSecret);
    if (expectedSecret && !secretValid) {
      throw new Error("Unauthorized rate-limit verification request.");
    }

    const callerUserId = await currentUserId(ctx);
    const cleanUser = args.userHint?.trim();
    if (!secretValid) {
      if (!callerUserId) {
        throw new Error("Authentication required for document extraction rate-limit verification.");
      }
      if (cleanUser && cleanUser !== String(callerUserId)) {
        throw new Error("Forbidden: Rate-limit user identity mismatch.");
      }
    }

    const effectiveUserKey = callerUserId ? String(callerUserId) : cleanUser;
    if (effectiveUserKey) {
      const userHash = await sha256Hex(`user:${effectiveUserKey}`);
      const userRes = await consumeRateLimitBucket(ctx, {
        key: `extract:user:${userHash}`,
        limit: 20,
        windowMs: 60_000,
        blockDurationMs: 60_000,
      });
      if (!userRes.allowed) {
        return userRes;
      }
    }

    const ipHash = await sha256Hex(`ip:${args.clientIp.trim() || "local-client"}`);
    return consumeRateLimitBucket(ctx, {
      key: `extract:ip:${ipHash}`,
      limit: 20,
      windowMs: 60_000,
      blockDurationMs: 60_000,
    });
  },
});
