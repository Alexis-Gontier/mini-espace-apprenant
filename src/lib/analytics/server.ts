import "server-only";
import { PostHog } from "posthog-node";

type ServerEvent = "login" | "module_completed";

// Envoie un event PostHog côté serveur. Sans effet si POSTHOG_KEY est absente.
// Ne throw jamais : l'analytics ne doit jamais casser le parcours de l'apprenant.
export async function captureServer(
  distinctId: string,
  event: ServerEvent,
  properties: Record<string, unknown> = {},
): Promise<void> {
  const key = process.env.POSTHOG_KEY;
  if (!key) return;

  try {
    // Fonctions serverless de courte durée : envoi immédiat, sans file d'attente.
    const client = new PostHog(key, {
      host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
      flushAt: 1,
      flushInterval: 0,
    });
    client.capture({ distinctId, event, properties });
    await client.shutdown();
  } catch (error) {
    console.error("PostHog capture failed", event, error);
  }
}
