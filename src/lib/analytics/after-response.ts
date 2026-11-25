import "server-only";
import { after } from "next/server";
import { xano } from "@/lib/xano/client";
import { captureServer } from "./server";

// Capture un event pour l'apprenant du token, après l'envoi de la réponse :
// ni l'appel `xano.me` (pour l'id) ni PostHog ne ralentissent l'apprenant.
export function captureAfterResponse(
  authToken: string,
  event: Parameters<typeof captureServer>[1],
  properties: Record<string, unknown> = {},
): void {
  after(async () => {
    try {
      const me = await xano.me(authToken);
      await captureServer(String(me.id), event, properties);
    } catch (error) {
      console.error("Analytics skipped", event, error);
    }
  });
}
