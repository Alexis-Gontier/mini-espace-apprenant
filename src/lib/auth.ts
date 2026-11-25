import "server-only";
import { redirect } from "next/navigation";
import { clearSessionToken, getSessionToken } from "./session";
import { XanoError } from "./xano/client";

async function runAuthenticated<T>(
  fn: (authToken: string) => Promise<T>,
  onExpired: () => Promise<never>,
): Promise<T> {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  try {
    return await fn(token);
  } catch (error) {
    if (error instanceof XanoError && error.status === 401) {
      await onExpired();
    }
    throw error;
  }
}

// Depuis un Server Component : il ne peut pas supprimer de cookie, un token refusé
// passe donc par /logout (navigation document), qui le supprime puis renvoie vers
// /login?expired=1.
export function withAuth<T>(fn: (authToken: string) => Promise<T>): Promise<T> {
  return runAuthenticated(fn, async () => redirect("/logout?expired=1"));
}

// Depuis une Server Action : le router client suit un redirect vers /logout en
// requête RSC, et la suppression du cookie par le Route Handler ne s'applique pas
// (vérifié dans le navigateur). On supprime donc le cookie ici.
export function withAuthAction<T>(
  fn: (authToken: string) => Promise<T>,
): Promise<T> {
  return runAuthenticated(fn, async () => {
    await clearSessionToken();
    redirect("/login?expired=1");
  });
}
