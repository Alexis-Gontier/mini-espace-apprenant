import { XanoError } from "./xano/client";

export type FormState = { error: string | null };

const UNAVAILABLE = "Service indisponible, réessayez dans un instant.";

// Traduit une erreur Xano en message de formulaire.
// `messages` donne le texte par statut ; 429 et ≥ 500 donnent « Service indisponible ».
// Toute autre erreur est relancée (elle remonte à error.tsx).
export function formError(
  error: unknown,
  messages: Partial<Record<number, string>>,
): FormState {
  if (error instanceof XanoError) {
    const message = messages[error.status];
    if (message) return { error: message };
    if (error.status === 429 || error.status >= 500) {
      return { error: UNAVAILABLE };
    }
  }
  throw error;
}
