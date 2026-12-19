import { spawn, spawnSync } from "node:child_process";

const PORT = 3100;
const BASE_URL = `http://127.0.0.1:${PORT}`;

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

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
  stdio: "ignore",
  detached: false,
});

let exitCode = 1;
try {
  await waitForServer(BASE_URL);
  const res = spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], {
    stdio: "inherit",
    env: { ...process.env, E2E_MANAGED_SERVER: "1" },
  });
  exitCode = res.status ?? 1;
} finally {
  try {
    server.kill("SIGKILL");
  } catch {
    // ignore
  }
}

process.exit(exitCode);
