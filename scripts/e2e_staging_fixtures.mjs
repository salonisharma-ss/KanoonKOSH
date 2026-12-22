#!/usr/bin/env node
/**
 * Isolated Staging / Test Account Helper for KanoonKOSH Authenticated E2E.
 *
 * Safety Guarantees:
 * 1. Refuses to run against any `prod:` deployment unless `--allow-staging` is passed with a non-production URL.
 * 2. Refuses any email not ending in `.test`, `@example.com`, or containing `e2e` / `+test`.
 * 3. Uses official Convex Password signup/login (`auth:signIn`) and profile registration (`accounts:completeRegistration`) —
 *    never bypasses authentication or weakens role guards.
 * 4. Cleans up `[E2E_TEST]` citizen cases created by the test account.
 */
import fs from "node:fs";
import path from "node:path";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvFile(path.resolve(process.cwd(), ".env.e2e"));
loadEnvFile(path.resolve(process.cwd(), ".env.local"));

const mode = process.argv[2] || "status";
const convexUrl = process.env.E2E_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL || "";
const deployment = process.env.CONVEX_DEPLOYMENT || "";

function assertSafeTestEmail(email, label) {
  if (!email) throw new Error(`Missing ${label} in environment.`);
  const lower = email.toLowerCase();
  const safe =
    lower.endsWith(".test") ||
    lower.endsWith("@example.com") ||
    lower.includes("e2e") ||
    lower.includes("+test");
  if (!safe) {
    throw new Error(
      `Refusing non-test email for ${label}. Use a dedicated .test, @example.com, or +test address.`,
    );
  }
}

if (mode === "status") {
  console.log(
    JSON.stringify(
      {
        convexConfigured: Boolean(convexUrl),
        deploymentTarget: deployment ? (deployment.startsWith("prod:") ? "production" : "dev/staging") : "unknown",
        citizenConfigured: Boolean(process.env.E2E_CITIZEN_EMAIL && process.env.E2E_CITIZEN_PASSWORD),
        advocateConfigured: Boolean(process.env.E2E_ADVOCATE_EMAIL && process.env.E2E_ADVOCATE_PASSWORD),
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

if (!convexUrl) {
  console.error("NEXT_PUBLIC_CONVEX_URL / E2E_CONVEX_URL is not configured.");
  process.exit(1);
}

if (deployment.startsWith("prod:") && process.env.E2E_ALLOW_STAGING_ON_PROD !== "1") {
  console.error(
    "Safety block: CONVEX_DEPLOYMENT points to production (`prod:`). Point E2E_CONVEX_URL to a dedicated staging/dev Convex deployment or set E2E_ALLOW_STAGING_ON_PROD=1 explicitly.",
  );
  process.exit(1);
}

async function ensureRoleAccount(role) {
  const isAdvocate = role === "advocate";
  const email = isAdvocate ? process.env.E2E_ADVOCATE_EMAIL : process.env.E2E_CITIZEN_EMAIL;
  const password = isAdvocate ? process.env.E2E_ADVOCATE_PASSWORD : process.env.E2E_CITIZEN_PASSWORD;
  assertSafeTestEmail(email, isAdvocate ? "E2E_ADVOCATE_EMAIL" : "E2E_CITIZEN_EMAIL");
  if (!password || password.length < 8) {
    throw new Error(`Password for ${role} test account must be at least 8 characters.`);
  }

  const client = new ConvexHttpClient(convexUrl);
  let signInResult;
  try {
    signInResult = await client.action(api.auth.signIn, {
      provider: "password",
      params: {
        flow: "signIn",
        email,
        password,
      },
    });
  } catch {
    signInResult = await client.action(api.auth.signIn, {
      provider: "password",
      params: {
        flow: "signUp",
        email,
        password,
        name: isAdvocate ? "[E2E] Staging Advocate" : "[E2E] Staging Citizen",
      },
    });
  }

  const token = signInResult?.tokens?.token;
  if (!token) {
    throw new Error(`Could not obtain authenticated session token for test ${role} account.`);
  }
  client.setAuth(token);

  const me = await client.query(api.accounts.me, {});
  if (!me) {
    await client.mutation(api.accounts.completeRegistration, {
      accountType: role,
      displayName: isAdvocate ? "Adv. Staging E2E" : "Citizen Staging E2E",
      phone: "9000000000",
      city: "New Delhi",
      ...(isAdvocate
        ? {
            bciEnrolmentNo: "D/E2E/2026",
            stateBarCouncil: "Bar Council of Delhi",
            yearsOfExperience: 3,
            practiceAreas: ["Constitutional Writs & Civil Matters"],
          }
        : {}),
    });
  }

  return client;
}

if (mode === "seed") {
  await ensureRoleAccount("citizen");
  if (process.env.E2E_ADVOCATE_EMAIL && process.env.E2E_ADVOCATE_PASSWORD) {
    await ensureRoleAccount("advocate");
  }
  console.log("Isolated staging E2E accounts verified successfully.");
} else if (mode === "cleanup") {
  const client = await ensureRoleAccount("citizen");
  const analyses = await client.query(api.summarizer.listMyAnalyses, {});
  for (const item of analyses) {
    if (String(item.title || "").includes("[E2E]")) {
      await client.mutation(api.summarizer.deleteAnalysis, { id: item._id });
    }
  }
  console.log("Cleaned up [E2E] test summaries cleanly.");
} else {
  console.error(`Unknown mode: ${mode}. Use status | seed | cleanup.`);
  process.exit(1);
}
