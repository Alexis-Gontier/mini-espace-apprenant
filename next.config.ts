import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Config agent gérée à la main dans CLAUDE.md : empêche `next dev` de (re)créer AGENTS.md.
  agentRules: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
