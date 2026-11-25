# Mini Espace Apprenant — Design

Date : 2026-11-25

## 1. Intention

Projet d'entraînement personnel pour préparer le 3e entretien chez Alegria.group
(poste : Next Gen Full-Stack Developer, alternance, équipe TechOps).

Objectif : prendre en main **tout leur stack** en construisant une version réduite
de leur produit réel, l'Espace Apprenant d'Alegria.academy :

- Next.js + React + TypeScript + Tailwind, déployé sur Vercel
- Xano (backend no-code : modèle relationnel, auth, endpoints REST)
- Make (workflows / automatisations)
- Airtable (back-office des équipes ops)
- PostHog (analytics produit)
- Méthode : tickets, une PR par ticket, tests automatisés, code assisté par Claude Code
  et relu par un humain avant merge

Point de départ du dev : notions de Next.js. Jamais utilisé Make, Airtable, Xano.

Délai : plusieurs jours avant l'entretien. D'où un découpage en deux lots (section 6).

## 2. Succès

- Une démo de bout en bout en entretien : un candidat passe « Inscrit » dans Airtable,
  reçoit un email, se connecte, termine un module, et la progression remonte dans Airtable.
- Le dev sait expliquer chaque brique, chaque choix et chaque limite (notamment :
  comment on versionne du no-code, comment on évite les boucles Make).
- Le repo montre la méthode : issues, PR, tests verts, README clair.

## 3. Non-goals et anti-goals

Non-goals :
- Paiement, facturation, CRM complet.
- Interface admin dans Next.js (l'admin, c'est Airtable).
- Contenu pédagogique riche (vidéo, quiz). Les modules sont du texte Markdown.
- Mobile natif, multi-tenant, i18n.

Anti-goals (échec même si ça marche) :
- Du code généré par l'IA que le dev ne sait pas expliquer.
- Cacher la logique dans Make alors qu'elle appartient à Xano (et inversement).
- Sur-construire : le lot 1 doit être fini et démontrable avant d'attaquer le lot 2.

## 4. Approches considérées

| | Approche | Verdict |
|---|---|---|
| A | Airtable comme base de l'app, Make pour les automatisations | Plus simple, mais ignore Xano, leur vrai backend. |
| **B** | **Xano backend, Airtable back-office, Make pour relier** | **Choisie** : fidèle à leur stack réel, couvre les trois outils no-code. |
| C | Make comme API (Next n'appelle que des webhooks Make) | Écartée : lent, difficile à débuguer, anti-pattern. |

Le dev a choisi B pour prendre en main l'ensemble du stack.

## 5. Architecture

### 5.1 Répartition des rôles

- **Xano = source de vérité applicative.** Apprenants, formations, modules,
  inscriptions, progression. Gère l'auth (JWT). Expose les endpoints REST.
- **Airtable = back-office ops.** Pipeline candidats et vue de suivi de progression.
  Les ops n'accèdent jamais à Xano.
- **Make = colle entre Airtable et Xano**, plus emails.
- **Next.js = interface apprenant.** Ne parle qu'à Xano. Ne parle jamais à Airtable
  ni à Make directement.

```
 Ops ──▶ Airtable ──(Make sc.1)──▶ Xano ◀──REST── Next.js (Vercel) ◀── Apprenant
            ▲                        │                    │
            └──────(Make sc.2)───────┘ webhook            └──▶ PostHog
```

### 5.2 Modèle de données Xano

- `user` : id, email (unique), first_name, last_name, password (nullable tant que
  non activé), activation_token, activation_expires_at, airtable_record_id, created_at
- `course` : id, slug (unique), title, description
- `module` : id, course_id → course, position, title, content (Markdown)
- `enrollment` : id, user_id → user, course_id → course, status (`active` | `completed`),
  enrolled_at, completed_at, airtable_record_id. Unique (user_id, course_id).
- `module_completion` : id, user_id → user, module_id → module, completed_at.
  Unique (user_id, module_id).

La progression (%) est calculée, pas stockée : modules terminés / modules de la formation.

### 5.3 Endpoints Xano

Publics (appelés par Next.js) :
- `POST /auth/activate` : { token, password }. Définit le mot de passe, invalide le token.
- `POST /auth/login` : { email, password } → { authToken }
- `GET /auth/me` (auth)
- `GET /me/courses` (auth) → formations de l'apprenant avec % de progression
- `GET /courses/{slug}` (auth) → formation + modules + flag `completed` par module.
  403 si l'apprenant n'est pas inscrit.
- `POST /modules/{id}/complete` (auth) → idempotent. Crée la completion si absente,
  recalcule la progression, passe l'inscription à `completed` si 100 %, puis envoie
  un webhook à Make (sc.2, et sc.3 au lot 2). Un échec du webhook ne doit **pas**
  faire échouer la requête de l'apprenant.

Internes (appelés par Make, protégés par un header `X-Internal-Key` secret) :
- `POST /internal/enrollments` : { email, first_name, last_name, course_slug,
  airtable_record_id } → crée l'user s'il n'existe pas (avec activation_token) et
  l'inscription. Idempotent. Renvoie { user_id, enrollment_id, activation_url | null }.
  *(Choix du concepteur)* Si l'user existe mais n'a pas encore de mot de passe, un
  nouveau token est généré et `activation_url` est renvoyé. `activation_url` vaut `null`
  seulement si l'user est déjà activé. Le token expire au bout de 7 jours. Pour renvoyer
  un lien, les ops vident « Xano user id » et relancent le provisionnement.
- `POST /internal/test/reset` : remet à zéro les completions du user de test
  (`test@example.com` uniquement). Utilisé par le setup Playwright.

*(Choix du concepteur)* Xano n'envoie le webhook Make que si
`enrollment.airtable_record_id` est renseigné. Le user de test n'en a pas : les runs e2e
ne consomment donc aucune opération Make et n'écrivent rien dans Airtable.

### 5.4 Base Airtable « Back-office Academy »

- Table `Formations` : Nom, Slug (doit matcher `course.slug` dans Xano).
- Table `Candidats` : Prénom, Nom, Email, Formation (lien), Statut (single select :
  Lead / Dossier / Inscrit), Xano user id, Progression (%), Dernière activité,
  Date d'inscription, Erreur de synchro (texte).
- Vue `À provisionner` : Statut = Inscrit ET Xano user id vide.
- Vue `Suivi progression` : Statut = Inscrit, triée par Dernière activité.

### 5.5 Scénarios Make

1. **Provisionnement (lot 1).** Déclencheur : Custom Webhook Make, appelé par un champ
   bouton Airtable « Provisionner » (action Open URL : `<webhook>?record_id={RECORD_ID()}`).
   *(Choix du concepteur)* Le polling `Watch Records` est écarté : intervalle minimum de
   15 min en free et environ 2 900 opérations/mois, au-delà du quota. Le bouton déclenche
   instantanément, ce qui convient à une démo live. Make relit ensuite le record par son id
   et vérifie qu'il est bien dans la vue `À provisionner`.
   → `POST /internal/enrollments` → écrit Xano user id dans Airtable (le record sort de
   la vue, pas de boucle) → email de bienvenue avec le lien d'activation si nouvel user.
   En cas d'erreur : remplir « Erreur de synchro » dans Airtable.
2. **Remontée de progression (lot 1).** Déclencheur : Custom Webhook appelé par Xano
   { enrollment_airtable_record_id, progress, completed_at }. → met à jour Progression
   et Dernière activité du record Airtable.
3. **Formation terminée (lot 2).** Même webhook, filtre progress = 100 → email de
   félicitations avec certificat (PDF ou page) + notification à l'équipe.
4. **Relance inactivité (lot 2).** Planifié quotidien. Cherche dans Airtable les
   inscrits non terminés avec Dernière activité > 7 jours → email de relance.

### 5.6 Front Next.js

- App Router, TypeScript strict, Tailwind.
- Pages : `/activate?token=…`, `/login`, `/` (dashboard : mes formations + barre de
  progression), `/courses/[slug]` (liste des modules, contenu Markdown, bouton
  « Marquer comme terminé »).
- Appels à Xano **côté serveur uniquement** (Server Components et Server Actions).
  Le JWT Xano est stocké dans un cookie httpOnly. Un middleware protège les routes
  connectées.
- Les réponses Xano sont validées avec zod dans un client unique (`lib/xano`).
- PostHog : `posthog-js` côté client, `identify` avec l'id Xano, events `login`,
  `course_viewed`, `module_completed`.

### 5.7 Tests et qualité

- Vitest : client Xano (parsing, erreurs), calculs et helpers.
- Playwright : un parcours e2e avec un user de test seedé dans Xano :
  login → ouvrir une formation → terminer un module → progression mise à jour.
- CI GitHub Actions : lint, typecheck, Vitest sur chaque PR. Playwright en local ou
  sur preview Vercel.

### 5.8 Outillage dev

*(Choix du concepteur)* pnpm. Le dev a choisi **Biome** pour le lint et le format, à la
place d'ESLint et Prettier. Domaines `react` et `next` activés.

- **lefthook** (git hooks) :
  - `pre-commit` : `biome check --write` sur les fichiers stagés.
  - `pre-push` : `tsc --noEmit`, Vitest, knip.
- **knip** : fichiers, exports et dépendances inutilisés. Il tourne au pre-push et en CI.
- **La CI** reprend les mêmes vérifications : `biome ci`, typecheck, Vitest, knip.

### 5.9 Mode d'exécution et config Claude Code

Le dev a choisi ce mode d'exécution :
- Claude Code écrit le code, ticket par ticket : une issue, une branche, une PR.
- Le dev relit chaque PR et merge lui-même. Claude ne merge jamais.
- Xano, Make et Airtable se configurent dans leurs interfaces. Le dev les configure
  lui-même, guidé pas à pas. Claude rédige les instructions et la doc dans `xano/`,
  `make/` et `airtable/`.

Config Claude Code versionnée dans le repo. Le détail exact est dans le plan, Task 1 :
un `CLAUDE.md` qui importe l'`AGENTS.md` généré par create-next-app, des permissions
allow/deny, des hooks de format et de garde-secrets, un agent `pr-reviewer`, la commande
`/ticket` et le serveur MCP `next-devtools`. Version initiale :
- **`CLAUDE.md`** :
  - le stack et les commandes (`pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm knip`) ;
  - les conventions : appels à Xano côté serveur uniquement, validation zod, pas de
    secrets dans le code ;
  - le workflow : issue, branche, PR, tests obligatoires, aucun merge par Claude ;
  - la répartition des rôles Xano / Airtable / Make (section 5.1).
- **`.claude/settings.json`** :
  - permissions allow : `pnpm`, `git` (sauf push --force), `gh issue|pr` ;
  - permissions deny : lecture de `.env*`.
- **`.claude/commands/ticket.md`** : la commande `/ticket <n°>` lit l'issue, crée la
  branche, implémente, lance les tests et knip, puis ouvre la PR avec un résumé
  « quoi / pourquoi / comment tester ».

### 5.10 Versionnement du no-code

Xano, Make et Airtable ne vivent pas dans Git. Dans le repo :
- `xano/` : description du schéma et des endpoints (Markdown), exports si dispo.
- `make/` : blueprints JSON exportés de chaque scénario, **sans** URL de webhook ni clé.
- `airtable/` : description de la base (tables, champs, vues).

### 5.11 Secrets

Variables d'env (Vercel + `.env.local`, jamais commitées) : `XANO_BASE_URL`,
`NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`. Côté Xano : `MAKE_WEBHOOK_URL`,
`INTERNAL_KEY`. Côté Make : la même `INTERNAL_KEY`.

## 6. Découpage

**Lot 1 (avant l'entretien, démontrable) :**
1. Repo Git + GitHub + projet Next.js + outillage (lefthook, knip) + config Claude Code
   + CI + déploiement Vercel.
2. Xano : tables, seed (2 formations, 4-5 modules chacune, 1 user de test), endpoints.
3. Front : activation, login, dashboard, page formation, module terminé.
4. Airtable : base, tables, vues.
5. Make : scénarios 1 et 2.
6. PostHog : les 3 events.
7. Tests Vitest + Playwright, README avec le schéma d'archi et le script de démo.

*(Choix du concepteur)* Une ligne `Candidats` correspond à un couple personne × formation.
En cas de retard, couper dans cet ordre : Playwright sur preview Vercel, puis la CI
GitHub Actions, puis PostHog. Le noyau de la démo n'est jamais coupé : Xano, front,
Airtable, scénarios 1 et 2.

**Lot 2 (après, si le temps le permet) :** scénarios 3 et 4, certificat, doc dans Notion.

Chaque étape = une issue GitHub + une PR relue avant merge.

## 7. Contraintes

- Free tiers partout (Xano, Make ~1000 opérations/mois, Airtable 1000 records/base
  et 5 req/s, Vercel Hobby, PostHog free). Vérifier les limites du free tier Xano
  au moment de l'installation.
- Poste Windows.
- Quelques jours de dev.

## 8. Laissé au builder

- Le module email de Make (module Email intégré ou Gmail).
- Le format du certificat (lot 2).
- La structure exacte des dossiers Next.js et les composants UI.
- Le contenu des formations seedées (texte fictif sur l'IA et le no-code).
