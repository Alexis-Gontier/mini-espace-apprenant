"use server";

import { redirect } from "next/navigation";
import { clearSessionToken } from "@/lib/session";

// Bouton « Se déconnecter » : POST via Server Action (Next vérifie l'origine),
// pas de lien GET déclenchable par un prefetch ou un site tiers.
export async function logoutAction(): Promise<void> {
  await clearSessionToken();
  redirect("/login");
}
