// Le lien d'activation (/activate?token=…) donne le droit de choisir le mot de passe
// du compte : son token ne doit jamais partir chez PostHog, sous aucune propriété.
const TOKEN_PARAM = /([?&#]token=)[^&#\s"]*/gi;

function scrub(value: unknown): unknown {
  if (typeof value === "string")
    return value.replace(TOKEN_PARAM, "$1<MASKED>");
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [key, scrub(inner)]),
    );
  }
  return value;
}

// `before_send` de posthog-js : complète `mask_personal_data_properties`, qui ne
// couvre que les propriétés d'URL connues.
export function scrubEvent<T>(event: T | null): T | null {
  if (event === null) return null;
  return scrub(event) as T;
}
