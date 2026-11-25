import { AuthCard } from "@/components/auth-card";
import { ActivateForm } from "./activate-form";

export default async function ActivatePage({
  searchParams,
}: PageProps<"/activate">) {
  const { token } = await searchParams;

  return (
    <AuthCard title="Activer mon compte">
      <p className="mb-4 text-sm text-zinc-600">
        Choisissez votre mot de passe (8 caractères minimum).
      </p>
      <ActivateForm token={typeof token === "string" ? token : ""} />
    </AuthCard>
  );
}
