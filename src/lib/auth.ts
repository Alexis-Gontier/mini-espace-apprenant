import "server-only";
import { redirect } from "next/navigation";
import { getSessionToken } from "./session";
import { XanoError } from "./xano/client";

// Exécute un appel Xano authentifié depuis un Server Component.
// Un Server Component ne peut pas supprimer de cookie : un token refusé passe donc
// par /logout, qui le supprime puis renvoie vers /login?expired=1.
// Depuis une Server Action (Task 5), vérifier ce redirect vers un Route Handler.
export async function withAuth<T>(
  fn: (authToken: string) => Promise<T>,
): Promise<T> {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  try {
    return await fn(token);
  } catch (error) {
    if (error instanceof XanoError && error.status === 401) {
      redirect("/logout?expired=1");
    }
    throw error;
  }
}
