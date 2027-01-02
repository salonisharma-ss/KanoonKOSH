import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import {
  extractConvexUrlsFromBundleText,
  parseEnvFileContent,
  validateStagingTarget,
} from "../lib/stagingIsolation.mjs";

// Load optional isolated E2E test env file (.env.e2e) without exposing secrets
const skipDotenvE2e = process.env.E2E_PUBLIC_ONLY === "1";
const envE2ePath = path.resolve(process.cwd(), ".env.e2e");
const envLocalPath = path.resolve(process.cwd(), ".env.local");
const extraEnv =
  !skipDotenvE2e && fs.existsSync(envE2ePath)
    ? parseEnvFileContent(fs.readFileSync(envE2ePath, "utf8"))
    : {};
const localEnv = fs.existsSync(envLocalPath)
  ? parseEnvFileContent(fs.readFileSync(envLocalPath, "utf8"))
  : {};

for (const key of Object.keys(extraEnv)) {
  if (key in process.env) delete extraEnv[key];
}

const resolvedEnv = { ...extraEnv, ...process.env };
const PORT = Number(resolvedEnv.E2E_PORT || 3100);
const BASE_URL = resolvedEnv.E2E_BASE_URL || `http://127.0.0.1:${PORT}`;
const USE_REMOTE_URL = Boolean(resolvedEnv.E2E_BASE_URL);

const hasAuthenticatedIntent = Boolean(
  (resolvedEnv.E2E_CITIZEN_EMAIL && resolvedEnv.E2E_CITIZEN_PASSWORD) ||
    (resolvedEnv.E2E_ADVOCATE_EMAIL && resolvedEnv.E2E_ADVOCATE_PASSWORD) ||
    (resolvedEnv.E2E_ADMIN_KEY && resolvedEnv.E2E_ALLOW_ADMIN_TEST === "1"),
);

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

if (hasAuthenticatedIntent) {
  const builtBundleUrls = USE_REMOTE_URL ? [] : scanBuiltNextBundleUrls();
  const check = validateStagingTarget({
    e2eConvexUrl: resolvedEnv.E2E_CONVEX_URL || "",
    e2eDeployment: resolvedEnv.E2E_CONVEX_DEPLOYMENT || "",
    nextPublicConvexUrl: resolvedEnv.NEXT_PUBLIC_CONVEX_URL || localEnv.NEXT_PUBLIC_CONVEX_URL || "",
    nextPublicConvexSiteUrl:
      resolvedEnv.NEXT_PUBLIC_CONVEX_SITE_URL || localEnv.NEXT_PUBLIC_CONVEX_SITE_URL || "",
    localDeployment: resolvedEnv.CONVEX_DEPLOYMENT || localEnv.CONVEX_DEPLOYMENT || "",
    builtBundleUrls,
    e2eBaseUrl: USE_REMOTE_URL ? BASE_URL : "",
    protectedProductionUrls: [resolvedEnv.PRODUCTION_CONVEX_URL || ""],
    protectedProductionDeployments: [resolvedEnv.PRODUCTION_CONVEX_DEPLOYMENT || ""],
    requireBuiltBundleCheck: !USE_REMOTE_URL,
  });

  if (!check.ok) {
    console.error(`AUTHENTICATED E2E SAFETY BLOCK (${check.code}): ${check.reason}`);
    process.exit(1);
  }
}

async function waitForServer(url, timeoutMs = 45000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const server = USE_REMOTE_URL
  ? null
  : spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
      stdio: "ignore",
      detached: false,
    });

let exitCode = 1;
try {
  await waitForServer(BASE_URL);
  const res = spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], {
    stdio: "inherit",
    env: { ...process.env, ...extraEnv, E2E_MANAGED_SERVER: "1", E2E_BASE_URL: BASE_URL },
  });
  exitCode = res.status ?? 1;
} finally {
  if (server) {
    try {
      server.kill("SIGKILL");
    } catch {
      // ignore
    }
  }
}

process.exit(exitCode);
