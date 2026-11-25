import posthog from "posthog-js";
import { scrubEvent } from "@/lib/analytics/scrub";

// Initialise PostHog avant que l'app soit interactive. Sans clé, rien n'est envoyé
// (les composants analytics vérifient `posthog.__loaded`).
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

if (key) {
  posthog.init(key, {
    // `||` : une variable vide sur Vercel ne doit pas basculer vers l'hôte US.
    api_host:
      process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
    defaults: "2026-08-30",
    // Le token du lien d'activation ne doit jamais partir chez PostHog.
    mask_personal_data_properties: true,
    custom_personal_data_properties: ["token"],
    before_send: scrubEvent,
  });
}
