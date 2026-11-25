import Link from "next/link";
import type { ReactNode } from "react";
import { IdentifyUser } from "@/components/identify-user";
import { withAuth } from "@/lib/auth";
import { xano } from "@/lib/xano/client";
import { logoutAction } from "../logout/actions";

// Layout des pages connectées : /login et /activate n'en héritent pas.
export default async function LearnerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const me = await withAuth((token) => xano.me(token));

  return (
    <div className="flex min-h-full flex-1 flex-col bg-zinc-50">
      <IdentifyUser id={me.id} email={me.email} />
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" className="font-semibold text-zinc-900">
            Mini Espace Apprenant
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-zinc-700">{me.first_name}</span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="text-zinc-600 underline-offset-4 hover:text-zinc-900 hover:underline"
              >
                Se déconnecter
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  );
}
