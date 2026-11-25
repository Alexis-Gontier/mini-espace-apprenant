// Vérifie la base Airtable : la vue « À provisionner » doit contenir exactement le
// candidat de démo. N'affiche ni le token ni l'email.
// Lancement : pnpm airtable:check
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const token = process.env.AIRTABLE_TOKEN || process.env.AIRTABLE_SETUP_TOKEN;
const baseId = process.env.AIRTABLE_BASE_ID;
const demoEmail = process.env.AIRTABLE_DEMO_EMAIL?.trim().toLowerCase();
if (!token || !baseId || !demoEmail) {
  console.error(
    "Variables manquantes : AIRTABLE_TOKEN (ou AIRTABLE_SETUP_TOKEN), AIRTABLE_BASE_ID, AIRTABLE_DEMO_EMAIL",
  );
  process.exit(1);
}

async function get(path) {
  const res = await fetch(`https://api.airtable.com/v0${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    console.error(`GET ${path} → HTTP ${res.status}`, data?.error ?? "");
    throw new Error("Appel Airtable refusé (détail ci-dessus).");
  }
  return data;
}

const schema = await get(`/meta/bases/${baseId}/tables`);
const candidats = schema.tables.find((t) => t.name === "Candidats");
if (!candidats) {
  console.error(
    "KO  Table « Candidats » introuvable : vérifie AIRTABLE_BASE_ID et le nom de la table.",
  );
  process.exit(1);
}
const views = candidats.views.map((v) => v.name);
const formation = candidats.fields.find((f) => f.name === "Formation");

const checks = [
  ["Vue « À provisionner »", views.includes("À provisionner")],
  ["Vue « Suivi progression »", views.includes("Suivi progression")],
  [
    "Formation : une seule valeur",
    formation?.options?.prefersSingleRecordLink === true,
  ],
  [
    "Slug : lookup de Formation",
    candidats.fields.some(
      (f) => f.name === "Slug" && f.type === "multipleLookupValues",
    ),
  ],
  [
    "Bouton « Provisionner »",
    candidats.fields.some(
      (f) => f.name === "Provisionner" && f.type === "button",
    ),
  ],
];

if (views.includes("À provisionner")) {
  const view = encodeURIComponent("À provisionner");
  const { records } = await get(`/${baseId}/${candidats.id}?view=${view}`);
  const emails = records.map((r) => String(r.fields.Email ?? "").toLowerCase());
  checks.push([
    `« À provisionner » contient exactement le candidat de démo (${records.length} record)`,
    records.length === 1 && emails[0] === demoEmail,
  ]);
}

for (const [label, ok] of checks) console.log(`${ok ? "OK " : "KO "} ${label}`);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
