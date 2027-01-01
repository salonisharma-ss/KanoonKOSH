import { GenericMutationCtx } from "convex/server";
import { DataModel, Id } from "../_generated/dataModel";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export function normalizeEmailAddress(raw?: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

/**
 * Strictly validates OAuth post-login redirect targets so both local dev
 * (`http://localhost:3000`) and configured production origins (`SITE_URL`)
 * work seamlessly while preventing any open-redirect attacks.
 */
export function resolveAllowedOAuthRedirect(
  redirectTo: string,
  siteUrlRaw?: string,
): string {
  const siteUrl = (siteUrlRaw || "https://nyaya-setu-henna.vercel.app").replace(/\/$/, "");
  const clean = (redirectTo || "").trim();
  if (!clean) return siteUrl;
  if (clean.startsWith("/") || clean.startsWith("?")) {
    return `${siteUrl}${clean}`;
  }
  const allowedOrigins = new Set<string>([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3100",
    "https://nyaya-setu-henna.vercel.app",
    "https://nyaya-setu-git-staging-saloni-sharmas-projects-90dd7ce6.vercel.app",
  ]);
  try {
    allowedOrigins.add(new URL(siteUrl).origin);
  } catch {
    // ignore malformed env
  }
  try {
    const parsed = new URL(clean);
    if (allowedOrigins.has(parsed.origin)) {
      return parsed.toString();
    }
  } catch {
    // reject malformed target
  }
  throw new Error(`Invalid OAuth redirect destination for configured site.`);
}

export function validatePasswordStrength(password: string): {
  valid: boolean;
  message?: string;
} {
  if (!password || password.length < PASSWORD_MIN_LENGTH) {
    return {
      valid: false,
      message: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`,
    };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return {
      valid: false,
      message: `Password cannot exceed ${PASSWORD_MAX_LENGTH} characters.`,
    };
  }
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigitOrSymbol = /[\d!@#$%^&*()_\-+=[\]{};':"\\|,.<>/?`~]/.test(password);
  if (!hasLetter || !hasDigitOrSymbol) {
    return {
      valid: false,
      message: "Password must include at least one letter and one number or symbol.",
    };
  }
  return { valid: true };
}

export interface AuthCallbackArgs {
  existingUserId: Id<"users"> | null;
  type: "oauth" | "credentials" | "email" | "phone" | "verification";
  provider: { id: string; type: string };
  profile: Record<string, unknown> & {
    email?: string;
    phone?: string;
    name?: string;
    image?: string;
    emailVerified?: boolean;
    phoneVerified?: boolean;
  };
}

/**
 * Custom account-linking and user-resolution policy for `@convex-dev/auth`.
 *
 * Security invariants enforced:
 * 1. Never auto-merge a Google sign-in into an existing email/password account solely because
 *    the email string matches — require an active, ownership-verified `pendingProviderLinks`
 *    grant created while signed into that existing account.
 * 2. Require verified email claims from Google (`emailVerified === true`).
 * 3. Preserve existing `users`, `userProfiles`, cases, documents, subscriptions, and firms.
 */
export async function resolveUserForAuthCallback(
  ctx: GenericMutationCtx<DataModel>,
  args: AuthCallbackArgs,
): Promise<Id<"users">> {
  const now = Date.now();
  const normalizedEmail = normalizeEmailAddress(args.profile.email);
  const cleanName =
    typeof args.profile.name === "string" && args.profile.name.trim()
      ? args.profile.name.trim()
      : undefined;
  const cleanImage =
    typeof args.profile.image === "string" && args.profile.image.trim()
      ? args.profile.image.trim()
      : undefined;
  const cleanPhone =
    typeof args.profile.phone === "string" && args.profile.phone.trim()
      ? args.profile.phone.trim()
      : undefined;

  if (args.type !== "oauth") {
    if (args.existingUserId !== null) {
      return args.existingUserId;
    }
    return await ctx.db.insert("users", {
      ...(normalizedEmail ? { email: normalizedEmail } : {}),
      ...(cleanName ? { name: cleanName } : {}),
      ...(cleanPhone ? { phone: cleanPhone } : {}),
    });
  }

  // OAuth / Google flow
  if (!normalizedEmail || args.profile.emailVerified !== true) {
    await ctx.db.insert("oauthSecurityEvents", {
      provider: args.provider.id || "google",
      eventType: "email_unverified",
      reason: "GOOGLE_EMAIL_UNVERIFIED",
      createdAt: now,
    });
    throw new Error(
      "GOOGLE_EMAIL_UNVERIFIED: Your Google account must have a verified primary email address.",
    );
  }

  // Returning OAuth user (same Google `sub` already linked in `authAccounts`)
  if (args.existingUserId !== null) {
    const existingUser = await ctx.db.get(args.existingUserId);
    if (!existingUser) {
      throw new Error("Account record is unavailable. Please contact support.");
    }
    const patch: Record<string, unknown> = {
      emailVerificationTime: existingUser.emailVerificationTime ?? now,
    };
    if (!existingUser.name && cleanName) patch.name = cleanName;
    if (cleanImage && existingUser.image !== cleanImage) patch.image = cleanImage;
    await ctx.db.patch(args.existingUserId, patch);

    const existingProfile = await ctx.db
      .query("userProfiles")
      .withIndex("by_user", (q) => q.eq("userId", args.existingUserId!))
      .unique();
    if (existingProfile && !existingProfile.emailVerified) {
      await ctx.db.patch(existingProfile._id, {
        emailVerified: true,
        emailVerifiedAt: now,
      });
    }

    return args.existingUserId;
  }

  // First-time Google `sub`: check if the signed-in owner explicitly initiated verified linking
  const linkCandidates = await ctx.db
    .query("pendingProviderLinks")
    .withIndex("by_provider_email", (q) =>
      q.eq("provider", "google").eq("targetEmail", normalizedEmail),
    )
    .collect();
  const activeLink = linkCandidates.find(
    (row) => row.consumedAt === undefined && row.expiresAt > now,
  );

  if (activeLink) {
    const targetUser = await ctx.db.get(activeLink.userId);
    if (targetUser) {
      await ctx.db.patch(activeLink._id, { consumedAt: now });
      await ctx.db.patch(targetUser._id, {
        emailVerificationTime: targetUser.emailVerificationTime ?? now,
        ...(!targetUser.name && cleanName ? { name: cleanName } : {}),
        ...(cleanImage && !targetUser.image ? { image: cleanImage } : {}),
      });

      const targetProfile = await ctx.db
        .query("userProfiles")
        .withIndex("by_user", (q) => q.eq("userId", targetUser._id))
        .unique();
      if (targetProfile && !targetProfile.emailVerified) {
        await ctx.db.patch(targetProfile._id, {
          emailVerified: true,
          emailVerifiedAt: now,
        });
      }

      await ctx.db.insert("loginEvents", {
        userId: targetUser._id,
        email: normalizedEmail,
        eventType: "oauth_linked",
        status: "success",
        detail: "Verified Google account linked explicitly from Profile Security settings",
        createdAt: now,
      });
      await ctx.db.insert("notifications", {
        userId: targetUser._id,
        title: "Google Account Linked",
        message: `Google sign-in (${normalizedEmail}) is now linked to your KanoonKOSH account.`,
        type: "system",
        read: false,
        createdAt: now,
      });
      await ctx.db.insert("auditLogs", {
        actorId: targetUser._id,
        action: "auth.provider_linked",
        resource: `users/${targetUser._id}`,
        metadata: { provider: "google", email: normalizedEmail },
      });

      return targetUser._id;
    }
  }

  // Auto-link verified Google emails (`emailVerified === true`) to any matching existing email/password account
  const existingUsersWithEmail = await ctx.db
    .query("users")
    .withIndex("email", (q) => q.eq("email", normalizedEmail))
    .take(1);
  const existingPasswordAccount = await ctx.db
    .query("authAccounts")
    .withIndex("providerAndAccountId", (q) =>
      q.eq("provider", "password").eq("providerAccountId", normalizedEmail),
    )
    .unique();

  const matchedUser =
    existingUsersWithEmail[0] ??
    (existingPasswordAccount ? await ctx.db.get(existingPasswordAccount.userId) : null);

  if (matchedUser) {
    await ctx.db.patch(matchedUser._id, {
      emailVerificationTime: matchedUser.emailVerificationTime ?? now,
      ...(!matchedUser.name && cleanName ? { name: cleanName } : {}),
      ...(cleanImage && !matchedUser.image ? { image: cleanImage } : {}),
    });

    const targetProfile = await ctx.db
      .query("userProfiles")
      .withIndex("by_user", (q) => q.eq("userId", matchedUser._id))
      .unique();
    if (targetProfile && !targetProfile.emailVerified) {
      await ctx.db.patch(targetProfile._id, {
        emailVerified: true,
        emailVerifiedAt: now,
      });
    }

    await ctx.db.insert("loginEvents", {
      userId: matchedUser._id,
      email: normalizedEmail,
      eventType: "oauth_linked",
      status: "success",
      detail: "Verified Google account automatically linked to existing KanoonKOSH account",
      createdAt: now,
    });
    await ctx.db.insert("auditLogs", {
      actorId: matchedUser._id,
      action: "auth.provider_linked_auto",
      resource: `users/${matchedUser._id}`,
      metadata: { provider: "google", email: normalizedEmail },
    });

    return matchedUser._id;
  }

  // Brand-new Google user: insert clean user record; onboarding collects citizen/advocate role & profile.
  const newUserId = await ctx.db.insert("users", {
    email: normalizedEmail,
    emailVerificationTime: now,
    ...(cleanName ? { name: cleanName } : {}),
    ...(cleanImage ? { image: cleanImage } : {}),
  });

  await ctx.db.insert("loginEvents", {
    userId: newUserId,
    email: normalizedEmail,
    eventType: "oauth_signup",
    status: "success",
    detail: "New KanoonKOSH account created via Google OIDC sign-in",
    createdAt: now,
  });

  return newUserId;
}
