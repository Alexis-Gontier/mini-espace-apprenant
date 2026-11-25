import { AuthCard, FormError } from "@/components/auth-card";
import { ActivateForm } from "./activate-form";
import { INVALID_LINK } from "./messages";

export default async function ActivatePage({
  searchParams,
}: PageProps<"/activate">) {
  const { token } = await searchParams;

  // Sans token, inutile de faire saisir un mot de passe : le lien est invalide.
  if (typeof token !== "string" || token === "") {
    return (
      <AuthCard title="Activer mon compte">
        <FormError message={INVALID_LINK} />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Activer mon compte">
      <p className="mb-4 text-sm text-zinc-600">
        Choisissez votre mot de passe (8 caractères minimum).
      </p>
      <ActivateForm token={token} />
    </AuthCard>
  );
}
