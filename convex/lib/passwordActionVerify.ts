import {
  GenericActionCtxWithAuthConfig,
  modifyAccountCredentials,
  retrieveAccount,
} from "@convex-dev/auth/server";
import { internal } from "../_generated/api";
import { DataModel } from "../_generated/dataModel";
import { isFastPasswordHash } from "./passwordCrypto";

/**
 * Verifies a password account safely from a Convex Action without risking 1-second mutation timeouts:
 * - Fast PBKDF2 accounts verify via `@convex-dev/auth`'s native rate-limited `retrieveAccount`.
 * - Legacy Lucia Scrypt accounts verify in OpenSSL C++ (`nodeScrypt:verifyLegacyScrypt`, ~10 ms)
 *   and transparently upgrade to PBKDF2-HMAC-SHA256 on success.
 */
export async function verifyPasswordAccountInAction(
  ctx: GenericActionCtxWithAuthConfig<DataModel>,
  email: string,
  secret: string,
) {
  let lookedUp: Awaited<ReturnType<typeof retrieveAccount<DataModel>>>;
  try {
    lookedUp = await retrieveAccount(ctx, {
      provider: "password",
      account: { id: email },
    });
  } catch {
    throw new Error("Invalid credentials");
  }

  if (!lookedUp) {
    throw new Error("Invalid credentials");
  }

  if (isFastPasswordHash(lookedUp.account.secret)) {
    const verified = await retrieveAccount(ctx, {
      provider: "password",
      account: { id: email, secret },
    });
    if (!verified) {
      throw new Error("Invalid credentials");
    }
    return verified;
  }

  // Legacy Scrypt account: verify via fast native Node crypto outside the 1s mutation runtime
  const legacyValid = await ctx.runAction(internal.nodeScrypt.verifyLegacyScrypt, {
    password: secret,
    storedHash: lookedUp.account.secret ?? "",
  });

  if (!legacyValid) {
    throw new Error("Invalid credentials");
  }

  // Silently rehash legacy Scrypt -> PBKDF2-HMAC-SHA256 (~3 ms) so all future checks stay instant
  await modifyAccountCredentials(ctx, {
    provider: "password",
    account: { id: email, secret },
  });

  return lookedUp;
}
