import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:3100",
    ...(process.env.CI || process.env.PLAYWRIGHT_BROWSER === "chromium"
      ? {}
      : { channel: "chrome" }),
    headless: true,
    trace: "off",
  },
  ...(process.env.E2E_MANAGED_SERVER
    ? {}
    : {
        webServer: {
          command: "node node_modules/next/dist/bin/next start -p 3100",
          url: "http://127.0.0.1:3100",
          reuseExistingServer: !process.env.CI,
          timeout: 60_000,
        },
      }),
});
