import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

// GET : withAuth y redirige depuis un Server Component quand Xano refuse le token.
// Un GET peut être déclenché par un prefetch ou un site tiers : le bouton
// « Se déconnecter » (Task 5) doit passer par un <form> POST / Server Action,
// pas par un <Link href="/logout">.
export async function GET(request: NextRequest) {
  const store = await cookies();
  store.delete(SESSION_COOKIE);

  const target = new URL("/login", request.url);
  if (request.nextUrl.searchParams.has("expired")) {
    target.searchParams.set("expired", "1");
  }
  return NextResponse.redirect(target);
}
