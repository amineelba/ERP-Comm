import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Some sandboxed environments pre-cache a Chromium binary outside
// Playwright's normal managed-browser path and forbid `playwright install`.
// Use it when present; otherwise fall back to Playwright's own resolution
// (the path a normal dev machine or CI runner will have after
// `playwright install`).
const sandboxChromiumPath = "/opt/pw-browsers/chromium";
const executablePath = existsSync(sandboxChromiumPath) ? sandboxChromiumPath : undefined;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  webServer: {
    command: "pnpm start",
    url: "http://localhost:3000/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(executablePath && { launchOptions: { executablePath } }),
      },
    },
  ],
});
