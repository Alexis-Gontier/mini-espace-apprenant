// Crée (ou réactive) le user de test dans Xano via les vrais endpoints :
// internal/enrollments → auth/activate. Idempotent.
// Lit XANO_BASE_URL, XANO_INTERNAL_BASE_URL, INTERNAL_KEY, E2E_EMAIL, E2E_PASSWORD
// depuis le fichier d'env local. N'affiche jamais de secret.
// Lancement : pnpm xano:test-user
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const required = [
  "XANO_BASE_URL",
  "XANO_INTERNAL_BASE_URL",
  "INTERNAL_KEY",
  "E2E_EMAIL",
  "E2E_PASSWORD",
];
const missing = required.filter((name) => !process.env[name]);
if (missing.length > 0) {
  console.error(`Variables manquantes : ${missing.join(", ")}`);
  process.exit(1);
}

// internal/test/reset ne remet à zéro que test@example.com (en dur dans Xano).
if (process.env.E2E_EMAIL !== "test@example.com") {
  console.error("E2E_EMAIL doit valoir test@example.com.");
  process.exit(1);
}

const base = process.env.XANO_BASE_URL.replace(/\/$/, "");
const internal = process.env.XANO_INTERNAL_BASE_URL.replace(/\/$/, "");

async function post(url, body, headers = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    console.error(`${url} → HTTP ${res.status}`, data?.message ?? "");
    process.exit(1);
  }
  return data;
}

const enrollment = await post(
  `${internal}/enrollments`,
  {
    email: process.env.E2E_EMAIL,
    first_name: "Test",
    last_name: "E2E",
    course_slug: "automatiser-avec-make",
  },
  { "X-Internal-Key": process.env.INTERNAL_KEY },
);
console.log(
  `Inscription OK (user ${enrollment.user_id}, inscription ${enrollment.enrollment_id}).`,
);

if (enrollment.activation_url === null) {
  console.log("Compte déjà activé : rien d'autre à faire.");
  process.exit(0);
}

const token = new URL(enrollment.activation_url).searchParams.get("token");
await post(`${base}/auth/activate`, {
  token,
  password: process.env.E2E_PASSWORD,
});
console.log("Compte de test activé avec E2E_PASSWORD.");
