// Access-control helpers — tenant isolation (§9.4) and Role-Based Access Control (RBAC).
// Convex has no RLS; EVERY read/write of a firm-scoped or role-scoped table goes through
// these guards, verifying authentication, accountType role, and firm membership.
import { getAuthSessionId, getAuthUserId } from "@convex-dev/auth/server";
import { Doc, Id } from "../_generated/dataModel";
import { ActionCtx, MutationCtx, QueryCtx } from "../_generated/server";

export type AccountRole = "citizen" | "advocate";

export function isStrictProductionEnv(): boolean {
  return (
    process.env.PRODUCTION_STRICT === "true" ||
    process.env.NEXT_PUBLIC_PRODUCTION_STRICT === "true"
  );
}

export function assertNotStrictProduction(featureLabel: string): void {
  if (isStrictProductionEnv()) {
    throw new Error(`${featureLabel} is disabled in strict production mode.`);
  }
}

export async function requireUser(ctx: QueryCtx | MutationCtx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Not authenticated");
  return userId;
}

export async function getCurrentSessionKey(
  ctx: QueryCtx | MutationCtx | ActionCtx,
): Promise<string | null> {
  const sessionId = await getAuthSessionId(ctx);
  if (sessionId) return String(sessionId);
  const identity = await ctx.auth.getUserIdentity();
  if (!identity?.subject) return null;
  const parts = identity.subject.split("|");
  return parts.length > 1 && parts[1] ? parts[1] : identity.subject;
}

export async function hasSessionMfaApproval(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
): Promise<boolean> {
  const sessionKey = await getCurrentSessionKey(ctx);
  if (!sessionKey) return false;
  const now = Date.now();
  const rows = await ctx.db
    .query("mfaSessionApprovals")
    .withIndex("by_user_session", (q) =>
      q.eq("userId", userId).eq("sessionKey", sessionKey),
    )
    .collect();
  return rows.some((row) => row.expiresAt > now);
}

export async function isSessionMfaSatisfied(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
  preloadedProfile?: Doc<"userProfiles"> | null,
): Promise<boolean> {
  const profile = preloadedProfile !== undefined ? preloadedProfile : await getUserProfile(ctx, userId);
  if (!profile?.mfaEnabled) return true;
  return hasSessionMfaApproval(ctx, userId);
}

export async function markSessionMfaVerified(
  ctx: MutationCtx,
  userId: Id<"users">,
  ttlMs = 24 * 60 * 60 * 1000,
): Promise<void> {
  const sessionKey = await getCurrentSessionKey(ctx);
  if (!sessionKey) return;
  const existing = await ctx.db
    .query("mfaSessionApprovals")
    .withIndex("by_user_session", (q) =>
      q.eq("userId", userId).eq("sessionKey", sessionKey),
    )
    .collect();
  for (const row of existing) {
    await ctx.db.delete(row._id);
  }
  const now = Date.now();
  await ctx.db.insert("mfaSessionApprovals", {
    userId,
    sessionKey,
    verifiedAt: now,
    expiresAt: now + ttlMs,
  });
}

export async function clearAllMfaApprovalsForUser(
  ctx: MutationCtx,
  userId: Id<"users">,
): Promise<void> {
  const rows = await ctx.db
    .query("mfaSessionApprovals")
    .withIndex("by_user_session", (q) => q.eq("userId", userId))
    .collect();
  for (const row of rows) {
    await ctx.db.delete(row._id);
  }
}

export async function currentUserId(
  ctx: QueryCtx | MutationCtx,
): Promise<Id<"users"> | null> {
  return getAuthUserId(ctx);
}

export async function getUserProfile(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
): Promise<Doc<"userProfiles"> | null> {
  return ctx.db
    .query("userProfiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

/** Assert caller is authenticated AND has completed role onboarding. */
export async function requireOnboardedUser(
  ctx: QueryCtx | MutationCtx,
): Promise<{ userId: Id<"users">; profile: Doc<"userProfiles"> }> {
  const userId = await requireUser(ctx);
  const profile = await getUserProfile(ctx, userId);
  if (!profile || !profile.onboardingComplete) {
    throw new Error("Account setup incomplete. Please complete registration first.");
  }
  return { userId, profile };
}

/** Assert the caller is authenticated, onboarded, and holds the required platform accountType. */
export async function requireRole(
  ctx: QueryCtx | MutationCtx,
  expectedRole: AccountRole,
): Promise<{ userId: Id<"users">; profile: Doc<"userProfiles"> }> {
  const { userId, profile } = await requireOnboardedUser(ctx);
  if (profile.accountType !== expectedRole) {
    const label = expectedRole === "advocate" ? "Lawyer / Advocate" : "Client / Citizen";
    throw new Error(`Forbidden: ${label} access required.`);
  }
  return { userId, profile };
}

export async function requireAdvocate(ctx: QueryCtx | MutationCtx) {
  return requireRole(ctx, "advocate");
}

export async function requireCitizen(ctx: QueryCtx | MutationCtx) {
  return requireRole(ctx, "citizen");
}

/** Assert the caller belongs to `firmId` and is an advocate/firm member; returns their role. */
export async function requireFirmMember(
  ctx: QueryCtx | MutationCtx,
  firmId: Id<"firms">,
): Promise<{ userId: Id<"users">; role: string }> {
  const { userId, profile } = await requireOnboardedUser(ctx);
  if (profile.accountType !== "advocate") {
    throw new Error("Forbidden: advocate account required to access chambers.");
  }
  const membership = await ctx.db
    .query("memberships")
    .withIndex("by_user_firm", (q) => q.eq("userId", userId).eq("firmId", firmId))
    .unique();
  if (!membership) throw new Error("Forbidden: not a member of this firm");
  return { userId, role: membership.role };
}

/** The caller's primary firm (first membership). */
export async function primaryFirm(
  ctx: QueryCtx | MutationCtx,
): Promise<Id<"firms"> | null> {
  const userId = await currentUserId(ctx);
  if (!userId) return null;
  const membership = await ctx.db
    .query("memberships")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
  return membership?.firmId ?? null;
}

export async function createNotification(
  ctx: MutationCtx,
  args: {
    userId: Id<"users">;
    title: string;
    message: string;
    type: "booking" | "case" | "verification" | "system";
    link?: string;
  },
): Promise<Id<"notifications">> {
  return ctx.db.insert("notifications", {
    userId: args.userId,
    title: args.title,
    message: args.message,
    type: args.type,
    link: args.link,
    read: false,
    createdAt: Date.now(),
  });
}

export async function audit(
  ctx: MutationCtx,
  action: string,
  resource: string,
  firmId?: Id<"firms">,
  metadata: unknown = {},
): Promise<void> {
  const actorId = await currentUserId(ctx);
  await ctx.db.insert("auditLogs", {
    firmId,
    actorId: actorId ?? undefined,
    action,
    resource,
    metadata,
  });
}
