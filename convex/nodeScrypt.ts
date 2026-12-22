"use node";

import { scrypt, timingSafeEqual } from "node:crypto";
import { v } from "convex/values";
import { internalAction } from "./_generated/server";

function scryptAsync(
  password: string,
  salt: string,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

/**
 * Verifies legacy Lucia Scrypt hashes (`<salt>:<hex>` with r=16 or r=8, and `s2:<salt>:<hex>`)
 * using native OpenSSL C++ `node:crypto.scrypt` (~10 ms instead of >1,000 ms pure-JS Scrypt).
 */
export const verifyLegacyScrypt = internalAction({
  args: {
    password: v.string(),
    storedHash: v.string(),
  },
  handler: async (_ctx, { password, storedHash }): Promise<boolean> => {
    const parts = storedHash.split(":");
    const normalizedPassword = password.normalize("NFKC");

    let salt = "";
    let expectedHex = "";
    let blockSizes: number[] = [16];

    if (parts.length === 2) {
      salt = parts[0] ?? "";
      expectedHex = parts[1] ?? "";
      blockSizes = [16, 8];
    } else if (parts.length === 3 && parts[0] === "s2") {
      salt = parts[1] ?? "";
      expectedHex = parts[2] ?? "";
      blockSizes = [16];
    } else {
      return false;
    }

    if (!salt || !expectedHex || expectedHex.length % 2 !== 0) {
      return false;
    }

    let expectedBuf: Buffer;
    try {
      expectedBuf = Buffer.from(expectedHex, "hex");
    } catch {
      return false;
    }
    if (expectedBuf.length === 0) return false;

    for (const r of blockSizes) {
      try {
        const derived = await scryptAsync(normalizedPassword, salt, expectedBuf.length, {
          N: 16384,
          r,
          p: 1,
          maxmem: 64 * 1024 * 1024,
        });
        if (derived.length === expectedBuf.length && timingSafeEqual(derived, expectedBuf)) {
          return true;
        }
      } catch {
        // try next blockSize if applicable
      }
    }
    return false;
  },
});
