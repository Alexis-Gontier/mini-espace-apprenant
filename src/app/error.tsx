"use client";

// Erreur inattendue dans une page connectée (Xano indisponible, rate limit 429…).
// Les détails restent dans les logs serveur : on n'affiche qu'un message générique.
export default function LearnerError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center">
      <p className="mb-4 text-zinc-700">
        Service indisponible, réessayez dans un instant.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
      >
        Réessayer
      </button>
    </div>
  );
}
