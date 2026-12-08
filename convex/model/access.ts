// Access-control helpers — tenant isolation (§9.4) and Role-Based Access Control (RBAC).
// Convex has no RLS; EVERY read/write of a firm-scoped or role-scoped table goes through
// these guards, verifying authentication, accountType role, and firm membership.
import { getAuthUserId } from "@convex-dev/auth/server";
import { Doc, Id } from "../_generated/dataModel";
import { MutationCtx, QueryCtx } from "../_generated/server";

export type AccountRole = "citizen" | "advocate";

export async function requireUser(ctx: QueryCtx | MutationCtx): Promise<Id<"users">> {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Not authenticated");
  return userId;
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

/** Assert the caller is authenticated and holds the required platform accountType. */
export async function requireRole(
  ctx: QueryCtx | MutationCtx,
  expectedRole: AccountRole,
): Promise<{ userId: Id<"users">; profile: Doc<"userProfiles"> }> {
  const userId = await requireUser(ctx);
  const profile = await getUserProfile(ctx, userId);
  if (!profile) {
    throw new Error("Account setup incomplete. Please complete registration first.");
  }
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
  const userId = await requireUser(ctx);
  const profile = await getUserProfile(ctx, userId);
  if (profile && profile.accountType !== "advocate") {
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
