import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";
import baseConfig from "./vitest.config.mjs";

// Tests de contrat contre le vrai Xano. Charge les variables locales (non commitées).
// Lancement : pnpm test:contract
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// Reprend seulement les alias : les `projects` de la config de base relanceraient
// les tests unitaires.
export default defineConfig({
  resolve: baseConfig.resolve,
  test: {
    include: ["src/**/*.contract.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
