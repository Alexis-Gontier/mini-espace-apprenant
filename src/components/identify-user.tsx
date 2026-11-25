"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

// Rattache les events du navigateur à l'id Xano, comme les events serveur.
export function IdentifyUser({ id, email }: { id: number; email: string }) {
  useEffect(() => {
    if (!posthog.__loaded) return;
    posthog.identify(String(id), { email });
  }, [id, email]);

  return null;
}
