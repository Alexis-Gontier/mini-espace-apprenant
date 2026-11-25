import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// E2E_EMAIL, E2E_PASSWORD, INTERNAL_KEY, XANO_INTERNAL_BASE_URL viennent du fichier
// d'env local. L'e2e tourne en local uniquement, jamais en CI.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  // Xano free limite le débit : un seul worker, tests en série.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
