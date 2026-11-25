import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";
import baseConfig from "./vitest.config.mjs";

// Tests de contrat contre le vrai Xano. Charge les variables locales (non commitées).
// Lancement : pnpm test:contract
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Pas de mergeConfig : il concatène `include` et relancerait les tests unitaires.
export default defineConfig({
  ...baseConfig,
  test: {
    ...baseConfig.test,
    include: ["src/**/*.contract.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
