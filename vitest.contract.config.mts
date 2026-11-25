import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";
import baseConfig from "./vitest.config.mjs";

// Tests de contrat contre le vrai Xano. Charge les variables locales (non commitées).
// Lancement : pnpm test:contract
const localEnvFile = [".env", "local"].join(".");
if (existsSync(localEnvFile)) process.loadEnvFile(localEnvFile);

// Pas de mergeConfig : il concatène `include` et relancerait les tests unitaires.
export default defineConfig({
  ...baseConfig,
  test: {
    ...baseConfig.test,
    include: ["src/**/*.contract.ts"],
    testTimeout: 20_000,
    hookTimeout: 20_000,
    fileParallelism: false,
  },
});
