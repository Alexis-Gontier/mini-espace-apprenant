// Le lien d'activation (/activate?token=…) donne le droit de choisir le mot de passe
// du compte : son token ne doit jamais partir chez PostHog, sous aucune propriété.
const TOKEN_PARAM = /([?&#]token=)[^&#\s"]*/gi;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function scrub(value: unknown): unknown {
  if (typeof value === "string")
    return value.replace(TOKEN_PARAM, "$1<MASKED>");
  if (Array.isArray(value)) return value.map(scrub);
  // Une URL est sérialisée en `href` par JSON.stringify : on masque ce texte.
  if (value instanceof URL) return scrub(value.href);
  // Seulement les objets simples : une Date (le `timestamp` de l'event) deviendrait `{}`,
  // et PostHog rejetterait tout le lot (HTTP 400).
  if (isPlainObject(value)) {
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
