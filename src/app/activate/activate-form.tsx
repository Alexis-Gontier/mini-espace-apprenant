"use client";

import { useActionState } from "react";
import {
  buttonClass,
  FormError,
  inputClass,
  labelClass,
} from "@/components/auth-card";
import { activateAction } from "./actions";

export function ActivateForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(activateAction, {
    error: null,
  });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className={labelClass}>
          Mot de passe
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="confirm" className={labelClass}>
          Confirmer le mot de passe
        </label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          className={inputClass}
        />
      </div>
      <FormError message={state.error} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Activation…" : "Activer mon compte"}
      </button>
    </form>
  );
}
