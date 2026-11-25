"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

// Sur /login (déconnexion ou session expirée) : oublie l'apprenant précédent, pour
// qu'un navigateur partagé ne mélange pas les events de deux apprenants.
export function ResetAnalytics() {
  useEffect(() => {
    if (!posthog.__loaded) return;
    posthog.reset();
  }, []);

  return null;
}
