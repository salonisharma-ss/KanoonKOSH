#!/usr/bin/env node
/**
 * Isolated Staging / Test Account Helper for KanoonKOSH Authenticated E2E.
 *
 * Safety Guarantees:
 * 1. Validates deployment identity via `lib/stagingIsolation.mjs` before any
 *    network request, seed, or cleanup (refuses `confident-tiger-448`, any
 *    `prod:` target, missing `E2E_CONVEX_URL`, or mismatched `.next` builds).
 * 2. Never falls back to `.env.local` to target Convex for seeding.
 * 3. Refuses any email not ending in `.test`, `@example.com`, or containing
 *    `e2e` / `+test`.
 * 4. Uses official Convex Password signup/login (`auth:signIn`) and profile
 *    registration (`accounts:completeRegistration`) — never weakens auth.
 */
import fs from "node:fs";
import path from "node:path";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";
import {
  extractConvexSlug,
  extractConvexUrlsFromBundleText,
  parseEnvFileContent,
  validateStagingTarget,
} from "../lib/stagingIsolation.mjs";

const envE2ePath = path.resolve(process.cwd(), ".env.e2e");
const envLocalPath = path.resolve(process.cwd(), ".env.local");

const e2eFileExists = fs.existsSync(envE2ePath);
const e2eEnv = e2eFileExists ? parseEnvFileContent(fs.readFileSync(envE2ePath, "utf8")) : {};
const localEnv = fs.existsSync(envLocalPath)
  ? parseEnvFileContent(fs.readFileSync(envLocalPath, "utf8"))
  : {};

function getEnv(key) {
  if (process.env[key] !== undefined && String(process.env[key]).trim() !== "") {
    return String(process.env[key]).trim();
  }
  if (e2eEnv[key] !== undefined && String(e2eEnv[key]).trim() !== "") {
    return String(e2eEnv[key]).trim();
  }
  return "";
}

function scanBuiltNextBundleUrls() {
  const layoutChunksDir = path.resolve(process.cwd(), ".next/static/chunks/app");
  if (!fs.existsSync(layoutChunksDir)) return [];
  const files = fs.readdirSync(layoutChunksDir).filter((f) => /^layout-.*\.js$/.test(f));
  const urls = new Set();
  for (const file of files) {
    const raw = fs.readFileSync(path.join(layoutChunksDir, file), "utf8");
    for (const u of extractConvexUrlsFromBundleText(raw)) urls.add(u);
  }
  return Array.from(urls);
}

const e2eConvexUrl = getEnv("E2E_CONVEX_URL");
const e2eDeployment = getEnv("E2E_CONVEX_DEPLOYMENT");
const citizenEmail = getEnv("E2E_CITIZEN_EMAIL");
const citizenPassword = getEnv("E2E_CITIZEN_PASSWORD");
const advocateEmail = getEnv("E2E_ADVOCATE_EMAIL");
const advocatePassword = getEnv("E2E_ADVOCATE_PASSWORD");
const adminKey = getEnv("E2E_ADMIN_KEY");
const allowAdminTest = getEnv("E2E_ALLOW_ADMIN_TEST") === "1";

const builtBundleUrls = scanBuiltNextBundleUrls();

const isolationCheck = validateStagingTarget({
  e2eConvexUrl,
  e2eDeployment,
  nextPublicConvexUrl: e2eEnv.NEXT_PUBLIC_CONVEX_URL || localEnv.NEXT_PUBLIC_CONVEX_URL || "",
  nextPublicConvexSiteUrl:
    e2eEnv.NEXT_PUBLIC_CONVEX_SITE_URL || localEnv.NEXT_PUBLIC_CONVEX_SITE_URL || "",
  localDeployment: e2eEnv.CONVEX_DEPLOYMENT || localEnv.CONVEX_DEPLOYMENT || "",
  builtBundleUrls,
  e2eBaseUrl: getEnv("E2E_BASE_URL"),
  protectedProductionUrls: [getEnv("PRODUCTION_CONVEX_URL")],
  protectedProductionDeployments: [getEnv("PRODUCTION_CONVEX_DEPLOYMENT")],
});

function assertSafeTestEmail(email, label) {
  if (!email) throw new Error(`Missing ${label} in environment / .env.e2e.`);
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

const mode = process.argv[2] || "status";

if (mode === "status") {
  const localSlug =
    extractConvexSlug(localEnv.CONVEX_DEPLOYMENT || "") ||
    extractConvexSlug(localEnv.NEXT_PUBLIC_CONVEX_URL || "");
  console.log(
    JSON.stringify(
      {
        e2eEnvFilePresent: e2eFileExists,
        convexConfigured: Boolean(e2eConvexUrl),
        stagingSlug: isolationCheck.stagingSlug,
        localEnvSlug: localSlug,
        deploymentTarget: e2eDeployment
          ? e2eDeployment.startsWith("prod:")
            ? "production"
            : "dev/staging"
          : e2eConvexUrl
            ? "custom-staging-url"
            : "unconfigured",
        isolatedFromProduction: isolationCheck.ok,
        isolationCode: isolationCheck.code,
        isolationReason: isolationCheck.reason,
        builtBundleSlugs: builtBundleUrls.map((u) => extractConvexSlug(u)).filter(Boolean),
        citizenConfigured: Boolean(citizenEmail && citizenPassword),
        advocateConfigured: Boolean(advocateEmail && advocatePassword),
        adminTestConfigured: Boolean(adminKey && allowAdminTest),
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

// Strict pre-flight block before ANY seed or cleanup operation
if (!isolationCheck.ok) {
  console.error(`SAFETY BLOCK (${isolationCheck.code}): ${isolationCheck.reason}`);
  process.exit(1);
}

async function ensureRoleAccount(role) {
  const isAdvocate = role === "advocate";
  const email = isAdvocate ? advocateEmail : citizenEmail;
  const password = isAdvocate ? advocatePassword : citizenPassword;
  assertSafeTestEmail(email, isAdvocate ? "E2E_ADVOCATE_EMAIL" : "E2E_CITIZEN_EMAIL");
  if (!password || password.length < 8) {
    throw new Error(`Password for ${role} test account must be at least 8 characters.`);
  }

  const client = new ConvexHttpClient(e2eConvexUrl);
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
  if (advocateEmail && advocatePassword) {
    await ensureRoleAccount("advocate");
  }
  console.log(
    `Isolated staging E2E accounts verified successfully on "${isolationCheck.stagingSlug}".`,
  );
} else if (mode === "cleanup") {
  const client = await ensureRoleAccount("citizen");
  const analyses = await client.query(api.summarizer.listMyAnalyses, {});
  for (const item of analyses) {
    if (String(item.title || "").includes("[E2E]")) {
      await client.mutation(api.summarizer.deleteAnalysis, { analysisId: item._id });
    }
  }
  console.log(`Cleaned up [E2E] test summaries cleanly on "${isolationCheck.stagingSlug}".`);
} else {
  console.error(`Unknown mode: ${mode}. Use status | seed | cleanup.`);
  process.exit(1);
}
