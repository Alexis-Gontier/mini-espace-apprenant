"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

// Rattache les events du navigateur à l'id Xano, comme les events serveur.
export function IdentifyUser({ id, email }: { id: number; email: string }) {
  useEffect(() => {
    // Déjà identifié (navigation entre pages) : pas de nouvel identify, donc pas de
    // $set envoyé à chaque page.
    if (!posthog.__loaded || posthog.get_distinct_id() === String(id)) return;
    posthog.identify(String(id), { email });
  }, [id, email]);

  return null;
}
