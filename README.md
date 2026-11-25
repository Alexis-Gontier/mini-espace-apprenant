# Mini Espace Apprenant

Espace apprenant de formation en ligne : Next.js + no-code (Xano, Airtable, Make, PostHog).
Dans Airtable, un clic des ops provisionne l'apprenant dans Xano et lui envoie son lien.
Sa progression remonte ensuite toute seule dans Airtable.

## Architecture

```
 Ops ──▶ Airtable ──(Make sc.1)──▶ Xano ◀──REST── Next.js (Vercel) ◀── Apprenant
            ▲                        │                    │
            └──────(Make sc.2)───────┘ webhook            └──▶ PostHog
```

| Brique | Rôle |
|---|---|
| **Xano** | Source de vérité : apprenants, formations, modules, inscriptions, progression. Auth JWT. Endpoints REST : group `app` pour Next, group `internal` pour Make et les tests, protégé par le header `X-Internal-Key`. |
| **Airtable** | Back-office des ops : pipeline candidats, suivi de progression. Les ops n'accèdent jamais à Xano. |
| **Make** | Colle entre Airtable et Xano, plus les emails. Sc1 : provisionnement. Sc2 : remontée de progression. |
| **Next.js** | Interface apprenant : activation, login, dashboard, page formation. Ne parle **qu'à Xano**, côté serveur. Jamais à Airtable ni à Make. |
| **PostHog** | Analytics produit : `login`, `course_viewed`, `module_completed`. |

## Setup local

Prérequis : Node 20.12+ (les scripts utilisent `process.loadEnvFile`), pnpm.

```
cp .env.example .env.local      # puis remplir les valeurs
pnpm i
pnpm dev                        # http://localhost:3000
```

`.env.example` décrit chaque variable. `.env.local` n'est jamais commité. Pour l'e2e, lance
une fois `pnpm exec playwright install chromium`.

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm dev` | Serveur local sur le port 3000 |
| `pnpm build` | Build de prod |
| `pnpm lint` / `pnpm format` | Biome : vérification / correction |
| `pnpm typecheck` | `next typegen` + `tsc --noEmit` |
| `pnpm test` | Tests unitaires (Vitest) |
| `pnpm test:contract` | Tests de contrat contre le vrai Xano |
| `pnpm e2e` | Parcours apprenant (Playwright, local uniquement, ~1 min) |
| `pnpm knip` | Code et dépendances inutilisés |
| `pnpm xano:push` | Pousse le backend XanoScript (`xano/`) |
| `pnpm xano:test-user` | Crée le user de test Xano (tests de contrat et e2e) |
| `pnpm airtable:setup` / `pnpm airtable:check` | Crée / vérifie la base Airtable |

Avant toute PR : `pnpm lint && pnpm typecheck && pnpm test && pnpm knip`.

## Versionner du no-code

Xano, Make et Airtable ne vivent pas dans Git. Le repo garde de quoi les relire et les
reconstruire :

- [`xano/`](xano/) : tables, endpoints et fonctions en XanoScript, poussés avec la CLI Xano.
- [`airtable/`](airtable/) : structure de la base. Le script `scripts/airtable-setup.mjs` la
  crée via l'API, et `scripts/airtable-check.mjs` la vérifie.
- [`make/`](make/) : guide module par module des deux scénarios, et blueprints exportés.
  Les URL de webhook et les clés sont remplacées par `<REDACTED>`.
- [`posthog/`](posthog/) : events suivis et données protégées.

## Script de démo

Prérequis : un candidat dans Airtable avec ton email, et les deux scénarios Make actifs.

1. **Airtable.** Dans la table `Candidats`, le candidat est au statut `Inscrit`, avec une
   formation. Il apparaît dans la vue `À provisionner`.
2. **Provisionner.** Clic sur le bouton `Provisionner`. La page affiche « Provisionnement
   lancé ». Dans Airtable, `Xano user id` se remplit et le candidat sort de la vue.
3. **Email.** L'email « Bienvenue sur votre Espace Apprenant » arrive, avec le lien
   d'activation.
4. **Activation.** Le lien ouvre `/activate`. On choisit un mot de passe et on arrive sur
   « Mes formations », la formation à 0 %.
5. **Module terminé.** On ouvre la formation, puis « Marquer comme terminé » : la
   progression passe à 20 %.
6. **Retour dans les outils.** Dans Airtable, vue `Suivi progression` : `Progression` et
   `Dernière activité` sont à jour en quelques secondes. Dans PostHog, **Activity** montre
   les events `login`, `course_viewed` et `module_completed` de l'apprenant.

Bonus : re-cliquer `Provisionner` (depuis `Grid view` ou `Suivi progression`, puisque le
candidat a quitté `À provisionner`) ne fait rien. Le filtre de Make arrête le run : pas de
doublon, pas de second email.

## Limites connues

- **Free tiers partout.**
  - Xano renvoie 429 au-delà d'environ 10 requêtes / 20 s. Des clics très rapprochés
    affichent alors « Service indisponible, réessayez dans un instant. ».
  - Make est limité à environ 1 000 opérations par mois, et Airtable à 1 000 records par
    base et 5 requêtes / s.
  - Vercel est en plan Hobby.
- **Pas de renvoi automatique de lien.** Le lien d'activation expire au bout de 7 jours.
  Tant que le compte n'est pas activé, un ops peut en renvoyer un : il vide `Xano user id`
  dans `Grid view`, puis re-clique `Provisionner`. Une fois le compte activé, Xano n'en
  génère plus.
- **Une ligne `Candidats` = une personne × une formation.** Pour inscrire quelqu'un à une
  seconde formation, il faut une seconde ligne.
- **L'e2e tourne en local uniquement**, contre le vrai Xano, avec des pauses pour le rate
  limit. La CI lance lint, typecheck, tests unitaires et knip.
