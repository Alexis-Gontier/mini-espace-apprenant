// Crée la base Airtable « Back-office Academy » via l'API (tables, champs, exemples).
// Ce que l'API ne sait pas faire (bouton, vues, lien à valeur unique) est dans
// airtable/README.md, à faire en clics.
// Lit AIRTABLE_SETUP_TOKEN, AIRTABLE_WORKSPACE_ID, AIRTABLE_DEMO_EMAIL depuis le
// fichier d'env local. N'affiche jamais le token.
// Lancement : pnpm airtable:setup
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const required = [
  "AIRTABLE_SETUP_TOKEN",
  "AIRTABLE_WORKSPACE_ID",
  "AIRTABLE_DEMO_EMAIL",
];
const missing = required.filter((name) => !process.env[name]);
const workspaceId = process.env.AIRTABLE_WORKSPACE_ID ?? "";
if (workspaceId && !/^wsp[A-Za-z0-9]{14}$/.test(workspaceId)) {
  console.error(
    `AIRTABLE_WORKSPACE_ID invalide : attendu « wsp » + 14 caractères (17 au total), reçu ${workspaceId.length} caractères. Vérifie qu'il n'y a ni espace, ni guillemet, ni caractère en trop.`,
  );
  process.exit(1);
}
if (missing.length > 0) {
  console.error(`Variables manquantes : ${missing.join(", ")}`);
  process.exit(1);
}
if (process.env.AIRTABLE_BASE_ID) {
  console.error(
    "AIRTABLE_BASE_ID est déjà renseigné : la base existe. Supprime-la dans Airtable et vide la variable pour la recréer.",
  );
  process.exit(1);
}

const API = "https://api.airtable.com/v0";

async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.AIRTABLE_SETUP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = data?.error;
    console.error(
      `${method} ${path} → HTTP ${res.status}`,
      typeof error === "string"
        ? error
        : `${error?.type ?? ""} ${error?.message ?? ""}`,
    );
    throw new Error("Appel Airtable refusé (détail ci-dessus).");
  }
  return data;
}

// 1. Base + tables (les champs qui dépendent d'ids de tables viennent ensuite).
const base = await api("POST", "/meta/bases", {
  name: "Back-office Academy",
  workspaceId: process.env.AIRTABLE_WORKSPACE_ID,
  tables: [
    {
      name: "Formations",
      description:
        "Catalogue. Slug doit être identique à course.slug dans Xano.",
      fields: [
        { name: "Nom", type: "singleLineText" },
        { name: "Slug", type: "singleLineText" },
      ],
    },
    {
      name: "Candidats",
      description:
        "Pipeline candidats et suivi de progression (remontée par Make).",
      fields: [
        { name: "Email", type: "email" },
        { name: "Prénom", type: "singleLineText" },
        { name: "Nom", type: "singleLineText" },
        {
          name: "Statut",
          type: "singleSelect",
          options: {
            choices: [
              { name: "Lead", color: "grayLight2" },
              { name: "Dossier", color: "yellowLight2" },
              { name: "Inscrit", color: "greenLight2" },
            ],
          },
        },
        {
          name: "Xano user id",
          type: "number",
          description:
            "Écrit par Make (scénario 1). Vide = pas encore provisionné.",
          options: { precision: 0 },
        },
        {
          name: "Progression",
          type: "percent",
          description: "Écrite par Make (scénario 2) : progress / 100.",
          options: { precision: 0 },
        },
        {
          name: "Dernière activité",
          type: "dateTime",
          options: {
            timeZone: "Europe/Paris",
            dateFormat: { name: "european" },
            timeFormat: { name: "24hour" },
          },
        },
        {
          name: "Date d'inscription",
          type: "date",
          options: { dateFormat: { name: "european" } },
        },
        {
          name: "Erreur de synchro",
          type: "multilineText",
          description: "Remplie par Make si le provisionnement échoue.",
        },
      ],
    },
  ],
});

const formations = base.tables.find((t) => t.name === "Formations");
const candidats = base.tables.find((t) => t.name === "Candidats");
const slugField = formations.fields.find((f) => f.name === "Slug");
console.log(`Base créée : ${base.id}`);

try {
  // 2. Lien Candidats → Formations, puis lookup du slug.
  const link = await api(
    "POST",
    `/meta/bases/${base.id}/tables/${candidats.id}/fields`,
    {
      name: "Formation",
      type: "multipleRecordLinks",
      options: { linkedTableId: formations.id },
    },
  );
  await api("POST", `/meta/bases/${base.id}/tables/${candidats.id}/fields`, {
    name: "Slug",
    type: "multipleLookupValues",
    description: "Lu par Make pour l'appel Xano internal/enrollments.",
    options: { recordLinkFieldId: link.id, fieldIdInLinkedTable: slugField.id },
  });
  console.log("Champs Formation (lien) et Slug (lookup) créés.");

  // 3. Exemples.
  const createdFormations = await api("POST", `/${base.id}/${formations.id}`, {
    records: [
      {
        fields: { Nom: "Automatiser avec Make", Slug: "automatiser-avec-make" },
      },
      {
        fields: {
          Nom: "L'IA générative au travail",
          Slug: "ia-generative-au-travail",
        },
      },
    ],
  });
  const [make, ia] = createdFormations.records.map((r) => r.id);

  await api("POST", `/${base.id}/${candidats.id}`, {
    typecast: true,
    records: [
      {
        fields: {
          Email: "camille.martin@example.com",
          Prénom: "Camille",
          Nom: "Martin",
          Statut: "Lead",
          Formation: [ia],
        },
      },
      {
        fields: {
          Email: "yanis.benali@example.com",
          Prénom: "Yanis",
          Nom: "Benali",
          Statut: "Dossier",
          Formation: [make],
        },
      },
      {
        fields: {
          Email: process.env.AIRTABLE_DEMO_EMAIL.trim().toLowerCase(),
          Prénom: process.env.AIRTABLE_DEMO_FIRST_NAME || "Démo",
          Nom: process.env.AIRTABLE_DEMO_LAST_NAME || "Apprenant",
          Statut: "Inscrit",
          Formation: [make],
        },
      },
    ],
  });
  console.log(
    "2 formations et 3 candidats créés (dont le candidat de démo, Inscrit).",
  );
} catch (error) {
  console.error(
    `\nLa base ${base.id} existe mais est incomplète. Supprime-la dans Airtable avant de relancer.`,
  );
  throw error;
}
console.log(`\nAjoute dans .env.local : AIRTABLE_BASE_ID=${base.id}`);
console.log("Puis fais les étapes manuelles de airtable/README.md.");
