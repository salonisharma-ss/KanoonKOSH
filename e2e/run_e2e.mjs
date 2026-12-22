import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

// Load optional isolated E2E test env file (.env.e2e) without exposing secrets
const envE2ePath = path.resolve(process.cwd(), ".env.e2e");
const extraEnv = {};
if (fs.existsSync(envE2ePath)) {
  const raw = fs.readFileSync(envE2ePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!(key in process.env)) extraEnv[key] = val;
  }
}

const PORT = Number(extraEnv.E2E_PORT || process.env.E2E_PORT || 3100);
const BASE_URL = extraEnv.E2E_BASE_URL || process.env.E2E_BASE_URL || `http://127.0.0.1:${PORT}`;
const USE_REMOTE_URL = Boolean(extraEnv.E2E_BASE_URL || process.env.E2E_BASE_URL);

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
