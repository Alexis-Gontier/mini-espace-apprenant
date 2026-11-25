"use client";

import { useTransition } from "react";
import { completeModuleAction } from "@/app/(learner)/courses/[slug]/actions";

export function CompleteButton({
  moduleId,
  slug,
  completed,
}: {
  moduleId: number;
  slug: string;
  completed: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    // Désactivé pendant l'envoi : un double clic n'envoie qu'une requête.
    // Xano reste idempotent si une seconde requête passe quand même.
    startTransition(async () => {
      await completeModuleAction(moduleId, slug);
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isPending || completed}
      className={
        completed
          ? "rounded-md bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700"
          : "rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
      }
    >
      {completed ? "Terminé" : "Marquer comme terminé"}
    </button>
  );
}
