const PBKDF2_PREFIX = "pbkdf2_sha256$";
const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_KEY_BITS = 256;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

async function derivePbkdf2Bits(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const passwordBytes = new TextEncoder().encode(password.normalize("NFKC"));
  const baseKey = await crypto.subtle.importKey(
    "raw",
    passwordBytes,
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const saltBuffer = new Uint8Array(salt);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: saltBuffer,
      iterations,
    },
    baseKey,
    PBKDF2_KEY_BITS,
  );
  return new Uint8Array(bits);
}

export function isFastPasswordHash(storedHash?: string | null): boolean {
  return Boolean(storedHash && storedHash.startsWith(PBKDF2_PREFIX));
}

/**
 * Hashes a user password using native Web Crypto PBKDF2-HMAC-SHA256 (~3 ms in V8 isolates,
 * safely well under Convex's 1-second mutation limit).
 */
export async function hashPasswordFast(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derivePbkdf2Bits(password, salt, PBKDF2_ITERATIONS);
  return `${PBKDF2_PREFIX}${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(derived)}`;
}

/**
 * Verifies PBKDF2-HMAC-SHA256 hashes inside mutations or actions in ~3 ms.
 * Legacy Scrypt hashes are handled by `verifyPasswordAccountInAction` inside Convex Actions
 * so 1-second mutation CPU limits are never hit.
 */
export async function verifyFastPasswordHash(
  password: string,
  storedHash: string,
): Promise<boolean> {
  if (!isFastPasswordHash(storedHash)) {
    return false;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 4) {
    return false;
  }
  const iterations = Number.parseInt(parts[1] ?? "", 10);
  const saltBytes = hexToBytes(parts[2] ?? "");
  const expectedBytes = hexToBytes(parts[3] ?? "");
  if (
    !Number.isFinite(iterations) ||
    iterations < 10_000 ||
    iterations > 1_000_000 ||
    !saltBytes ||
    !expectedBytes
  ) {
    return false;
  }

  const candidate = await derivePbkdf2Bits(password, saltBytes, iterations);
  return constantTimeBytesEqual(candidate, expectedBytes);
}
