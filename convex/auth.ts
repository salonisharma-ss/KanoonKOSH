import Google from "@auth/core/providers/google";
import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import { DataModel, Id } from "./_generated/dataModel";
import { GenericMutationCtx } from "convex/server";
import {
  normalizeEmailAddress,
  resolveAllowedOAuthRedirect,
  resolveUserForAuthCallback,
} from "./lib/authPolicy";

const SESSION_TOTAL_DURATION_MS = 14 * 24 * 60 * 60 * 1000; // 14 days maximum session lifetime
const SESSION_INACTIVE_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days inactivity window

// Hybrid Password (Scrypt) + Google OIDC (Authorization Code + PKCE + State + Nonce).
// Automatic email merging across providers is disabled; explicit ownership verification is required.
export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      profile(params) {
        const email = normalizeEmailAddress(params.email);
        const name = typeof params.name === "string" ? params.name.trim() : undefined;
        const phone = typeof params.phone === "string" ? params.phone.trim() : undefined;
        return {
          email,
          ...(name ? { name } : {}),
          ...(phone ? { phone } : {}),
        };
      },
    }),
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      checks: ["pkce", "state", "nonce"],
      // Verified primary Google emails are explicitly checked in `resolveUserForAuthCallback`
      // (`args.profile.emailVerified === true`) before linking onto any matching user record.
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
          scope: "openid email profile",
          prompt: "select_account",
        },
      },
      profile(profile) {
        const email = normalizeEmailAddress(profile.email);
        return {
          id: String(profile.sub ?? ""),
          name: typeof profile.name === "string" ? profile.name.trim() : undefined,
          email,
          image: typeof profile.picture === "string" ? profile.picture.trim() : undefined,
          emailVerified: profile.email_verified === true,
        };
      },
    }),
  ],
  session: {
    totalDurationMs: SESSION_TOTAL_DURATION_MS,
    inactiveDurationMs: SESSION_INACTIVE_DURATION_MS,
  },
  signIn: {
    maxFailedAttempsPerHour: 10,
  },
  callbacks: {
    async redirect({ redirectTo }) {
      return resolveAllowedOAuthRedirect(redirectTo, process.env.SITE_URL);
    },
    async createOrUpdateUser(ctx, args) {
      return await resolveUserForAuthCallback(
        ctx as unknown as GenericMutationCtx<DataModel>,
        args as unknown as {
          existingUserId: Id<"users"> | null;
          type: "oauth" | "credentials" | "email" | "phone" | "verification";
          provider: { id: string; type: string };
          profile: Record<string, unknown>;
        },
      );
    },
  },
});
