import posthog from "posthog-js";

// Initialise PostHog avant que l'app soit interactive. Sans clé, rien n'est envoyé
// (les composants analytics vérifient `posthog.__loaded`).
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

if (key) {
  posthog.init(key, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    defaults: "2026-08-30",
  });
}
