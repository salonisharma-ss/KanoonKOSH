import Google from "@auth/core/providers/google";
import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { convexAuth, createAccount, retrieveAccount } from "@convex-dev/auth/server";
import { DataModel, Id } from "./_generated/dataModel";
import { GenericMutationCtx } from "convex/server";
import {
  normalizeEmailAddress,
  resolveAllowedOAuthRedirect,
  resolveUserForAuthCallback,
} from "./lib/authPolicy";
import { verifyPasswordAccountInAction } from "./lib/passwordActionVerify";
import { hashPasswordFast, verifyFastPasswordHash } from "./lib/passwordCrypto";

const SESSION_TOTAL_DURATION_MS = 14 * 24 * 60 * 60 * 1000; // 14 days maximum session lifetime
const SESSION_INACTIVE_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days inactivity window

// Hybrid Password (fast Web Crypto PBKDF2-SHA256 + transparent legacy Scrypt upgrade) + Google OIDC.
export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    ConvexCredentials<DataModel>({
      id: "password",
      crypto: {
        hashSecret: hashPasswordFast,
        verifySecret: verifyFastPasswordHash,
      },
      authorize: async (params, ctx) => {
        const flow = params.flow;
        const email = normalizeEmailAddress(params.email);
        if (!email) {
          throw new Error("Please enter a valid email address.");
        }
        const secret = typeof params.password === "string" ? params.password : undefined;

        if (flow === "signUp") {
          if (!secret || secret.length < 8) {
            throw new Error("Invalid password");
          }
          const existing = await retrieveAccount(ctx, {
            provider: "password",
            account: { id: email },
          }).catch(() => null);

          if (existing) {
            try {
              const matched = await verifyPasswordAccountInAction(ctx, email, secret);
              return { userId: matched.user._id };
            } catch {
              throw new Error(`Account ${email} already exists`);
            }
          }

          const name =
            typeof params.name === "string" && params.name.trim() ? params.name.trim() : undefined;
          const phone =
            typeof params.phone === "string" && params.phone.trim()
              ? params.phone.trim()
              : undefined;

          const created = await createAccount(ctx, {
            provider: "password",
            account: { id: email, secret },
            profile: {
              email,
              ...(name ? { name } : {}),
              ...(phone ? { phone } : {}),
            },
            shouldLinkViaEmail: false,
            shouldLinkViaPhone: false,
          });
          return { userId: created.user._id };
        }

        if (flow === "signIn") {
          if (!secret) {
            throw new Error("Missing `password` param for `signIn` flow");
          }
          const verified = await verifyPasswordAccountInAction(ctx, email, secret);
          return { userId: verified.user._id };
        }

        throw new Error(`Unsupported flow "${String(flow ?? "")}" for password authentication.`);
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
