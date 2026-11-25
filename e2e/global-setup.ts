// Remet à zéro la progression du user de test avant chaque run (POST internal/test/reset).
export default async function globalSetup() {
  const baseUrl = process.env.XANO_INTERNAL_BASE_URL;
  const key = process.env.INTERNAL_KEY;
  if (!baseUrl || !key) {
    throw new Error(
      "Variables manquantes pour l'e2e : XANO_INTERNAL_BASE_URL, INTERNAL_KEY",
    );
  }

  const res = await fetch(`${baseUrl}/test/reset`, {
    method: "POST",
    headers: { "X-Internal-Key": key, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) {
    throw new Error(`Reset du user de test refusé : HTTP ${res.status}`);
  }
}
