# Mini Espace Apprenant (Lot 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** livrer le lot 1 démontrable. Un candidat passe « Inscrit » dans Airtable et
reçoit un email d'activation. Il se connecte, termine un module, et sa progression
remonte dans Airtable.

**Architecture :** Next.js (App Router), qui n'appelle que Xano et uniquement côté
serveur. Xano est la source de vérité (données, auth JWT, endpoints REST). Airtable sert
de back-office ops. Deux scénarios Make relient Airtable et Xano dans les deux sens.
PostHog sert d'analytics.

**Tech Stack :** Next.js 16.4 (App Router, `proxy.ts`, sans Cache Components), React 19, TypeScript strict,
Tailwind v4, zod, react-markdown, Vitest, Playwright, Biome, knip, lefthook, pnpm,
posthog-js, posthog-node, Xano, Make, Airtable, Vercel, GitHub Actions.

**Spec :** `docs/superpowers/specs/2026-11-25-mini-espace-apprenant-design.md`

**Légende :**
- 🤖 : le travail est fait par Claude Code.
- 🧑 : le travail se fait dans une interface web (Xano, Airtable, Make, Vercel,
  PostHog). Le dev le fait lui-même en suivant un guide que Claude rédige dans la
  même tâche.

Chaque tâche correspond à une issue GitHub, une branche et une PR. Le dev relit la PR
et merge lui-même. Claude ne merge jamais.

## Global Constraints

- Gestionnaire de paquets : pnpm. Node LTS. TypeScript `strict: true`.
- Lint et format : Biome uniquement (pas d'ESLint ni de Prettier), avec les domaines
  `react` et `next` activés.
- Les appels à Xano se font côté serveur uniquement (Server Components, Server Actions,
  Route Handlers). Le navigateur n'appelle jamais Xano.
- Le JWT Xano est stocké dans le cookie httpOnly `ema_session` (sameSite `lax`,
  `secure` en prod, maxAge 7 jours). La durée de vie du token côté Xano est de
  604800 s.
- Toute réponse de Xano est validée par zod dans `src/lib/xano`.
- Aucun secret n'est commité : ni `.env*` (sauf `.env.example`), ni URL de webhook Make,
  ni `INTERNAL_KEY`.
- L'interface est en français. Les identifiants de code sont en anglais.
- Free tiers uniquement. Le scénario Make 1 est déclenché par bouton : pas de polling.
- Les emails sont normalisés en minuscules (trim + lowercase) à chaque entrée dans Xano.

## Review Focus

1. **Token d'activation expiré ou déjà utilisé** : l'apprenant voit le message
   d'erreur prévu, pas une erreur 500 (Task 4).
2. **JWT expiré pendant la navigation** : la page renvoie vers
   `/login?expired=1`, le cookie est supprimé et aucune erreur 500 n'apparaît (Task 4).
3. **Accès à `/courses/<slug>` sans inscription, ou avec un slug inconnu** : la page
   affiche un 404, sans afficher de contenu (Task 5).
4. **Double clic sur « Marquer comme terminé »** : une seule completion est créée et
   un seul webhook Make part. Le bouton est désactivé pendant la requête (Tasks 3, 5).
5. **Email saisi avec une casse ou des espaces différents** (`" Alice@X.com"`) : il
   correspond au même compte (Tasks 3, 4).

---

### Task 1 🤖 : Bootstrap du repo, outillage et config Claude Code

**Faits vérifiés (create-next-app 16.4.6, 2026-11-25) :**
- `--biome` génère un `biome.json` (Biome 2.4.2) avec les domaines `next` et `react`
  déjà en `recommended`, ainsi que les scripts `lint` (`biome check`) et `format`.
- `--agents-md` (activé par défaut) génère **`AGENTS.md`** uniquement, **pas de
  `CLAUDE.md`**. Ce fichier contient le bloc `nextjs-agent-rules`, que `next dev`
  réécrit : « lis `node_modules/next/dist/docs/` avant de coder ». Claude Code lit
  `CLAUDE.md` : c'est donc lui qui importera `@AGENTS.md`.
- `cacheComponents: true` et `partialPrefetching: true` sont activés par défaut.
  *(Choix du concepteur)* On utilise **`--no-cache-components`**. Toutes les pages
  lisent le cookie de session, donc tout est dynamique. Cache Components imposerait des
  frontières `<Suspense>` autour de chaque accès à `cookies()`, sans aucun gain ici.
- create-next-app refuse de s'installer dans un dossier qui contient déjà `docs/`. Il
  faut donc générer le projet dans `.scaffold/`, puis remonter son contenu à la racine.
- pnpm 11 génère un `pnpm-workspace.yaml`. On le garde.

**Files :**
- Create : le projet généré par create-next-app (voir la commande au Step 2), dont
  `AGENTS.md` et `biome.json`.
- Create : `knip.json`, `lefthook.yml`, `vitest.config.ts`, `.env.example`, `.github/workflows/ci.yml`
- Create (config Claude Code) :
  - `CLAUDE.md`
  - `.claude/settings.json`
  - `.claude/hooks/format.mjs`, `.claude/hooks/guard-secrets.mjs`
  - `.claude/commands/ticket.md`
  - `.claude/agents/pr-reviewer.md`
  - `.mcp.json`
- Create : `src/lib/smoke.test.ts` (supprimé à la Task 2)
- Modify : `package.json` (scripts), `.gitignore` (ajouter `.claude/settings.local.json`,
  `.env*.local`, `!.env.example`, `.scaffold`)

**Interfaces :**
- Produces : les scripts `pnpm dev`, `pnpm build`, `pnpm lint` (= `biome check .`),
  `pnpm format` (= `biome check --write .`), `pnpm typecheck` (= `tsc --noEmit`),
  `pnpm test` (= `vitest run`), `pnpm test:contract`, `pnpm e2e` (= `playwright test`),
  `pnpm knip`.

- [ ] **Step 1 :** `git init -b main`, puis commit du spec et de ce plan seuls
      (`docs: add design spec and lot 1 plan`).
- [ ] **Step 2 :** générer le projet.
      ```
      npx create-next-app@16.4.6 .scaffold --ts --tailwind --biome --app --src-dir \
        --no-cache-components --no-react-compiler --import-alias "@/*" --use-pnpm \
        --agents-md --no-agent-feedback --disable-git --yes
      ```
      Déplacer le contenu de `.scaffold/` à la racine (fichiers cachés compris), puis
      supprimer `.scaffold/`. Lancer `pnpm install`. Vérifier que `next.config.ts` ne
      contient ni `cacheComponents` ni `partialPrefetching`.
- [ ] **Step 3 :** ajouter les devDeps `vitest`, `knip`, `lefthook`, `cross-env` et les
      deps `zod`, `react-markdown`, `server-only`. Dans `biome.json`, ajouter
      `"!make/blueprints"` à `files.includes`. Le reste du fichier généré ne change pas.
- [ ] **Step 4 :** configurer `lefthook.yml`.
      - `pre-commit` : `pnpm biome check --write --no-errors-on-unmatched {staged_files}`,
        avec `stage_fixed: true`.
      - `pre-push` : `pnpm typecheck`, `pnpm test`, `pnpm knip`.
      - Lancer `pnpm lefthook install`.
- [ ] **Step 5 :** écrire `.github/workflows/ci.yml`.
      - Déclencheurs : `pull_request` et `push` sur `main`.
      - Étapes : `pnpm/action-setup`, `actions/setup-node` (LTS, cache pnpm),
        `pnpm install --frozen-lockfile`, `pnpm biome ci .`, `pnpm typecheck`,
        `pnpm test`, `pnpm knip`.
- [ ] **Step 6 :** écrire `.env.example` avec `XANO_BASE_URL=`,
      `XANO_INTERNAL_BASE_URL=`, `INTERNAL_KEY=`, `E2E_EMAIL=test@example.com`,
      `E2E_PASSWORD=`, `NEXT_PUBLIC_POSTHOG_KEY=`,
      `NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com`, `POSTHOG_KEY=`.
- [ ] **Step 7 : écrire `CLAUDE.md`** (moins de 120 lignes), dans cet ordre :
  1. `@AGENTS.md` en première ligne. On ne modifie jamais `AGENTS.md`, parce que
     `next dev` le réécrit.
  2. Le projet en 3 lignes, avec un lien vers le spec et le plan.
  3. Les commandes `pnpm …` (voir Interfaces).
  4. L'architecture : la répartition des rôles de la section 5.1 du spec.
     « Next ne parle qu'à Xano. Jamais à Airtable ni à Make. »
  5. Les règles de code :
     - les Global Constraints de ce plan ;
     - « pas de `"use client"` sans besoin d'interactivité » ;
     - « les textes d'interface sont en français et repris exactement du plan » ;
     - « pas de nouvelle dépendance sans le dire dans la PR ».
  6. Le workflow :
     - une issue donne une branche `feat/<n°>-<slug>` et une PR ;
     - TDD ;
     - avant la PR, `pnpm lint && pnpm typecheck && pnpm test && pnpm knip`, puis
       l'agent `pr-reviewer` ;
     - **jamais de merge, jamais de `push --force`, jamais de `--no-verify`**.
  7. Le no-code : Claude ne peut pas cliquer dans Xano, Make ou Airtable. Il écrit
     des guides dans `xano/`, `make/`, `airtable/` et attend que le dev confirme.
  8. Secrets : ne jamais lire `.env.local`. Demander une valeur au dev si elle est
     nécessaire.
- [ ] **Step 8 : écrire `.claude/settings.json`** (commité).
  - `permissions.allow` :
    - `Bash(pnpm install:*)`, `Bash(pnpm add:*)`, `Bash(pnpm dev:*)`,
      `Bash(pnpm build:*)`, `Bash(pnpm lint:*)`, `Bash(pnpm format:*)`,
      `Bash(pnpm typecheck:*)`, `Bash(pnpm test:*)`, `Bash(pnpm e2e:*)`,
      `Bash(pnpm knip:*)`, `Bash(pnpm biome:*)` ;
    - `Bash(git status:*)`, `Bash(git diff:*)`, `Bash(git log:*)`, `Bash(git add:*)`,
      `Bash(git commit:*)`, `Bash(git switch:*)`, `Bash(git checkout -b:*)`,
      `Bash(git branch:*)`, `Bash(git pull:*)`, `Bash(git push -u origin:*)` ;
    - `Bash(gh issue view:*)`, `Bash(gh issue list:*)`, `Bash(gh pr create:*)`,
      `Bash(gh pr view:*)`, `Bash(gh pr diff:*)`, `Bash(gh pr checks:*)`.
  - `permissions.deny` :
    - `Bash(git push --force:*)`, `Bash(git push -f:*)`, `Bash(git reset --hard:*)`,
      `Bash(gh pr merge:*)`, `Bash(gh repo delete:*)`, `Bash(rm -rf:*)` ;
    - `Read(./.env)`, `Read(./.env.local)`, `Read(./.env.*.local)`,
      `Edit(./.env*)`, `Write(./.env*)`.
  - `hooks` :
    - `PostToolUse`, matcher `Edit|Write|MultiEdit` :
      `node "$CLAUDE_PROJECT_DIR/.claude/hooks/format.mjs"` ;
    - `PreToolUse`, matcher `Bash` :
      `node "$CLAUDE_PROJECT_DIR/.claude/hooks/guard-secrets.mjs"`.
- [ ] **Step 9 : écrire les hooks** (Node, portables sous Windows, sans dépendance).
  - **`format.mjs`** lit le JSON reçu sur stdin. Si `tool_input.file_path` finit par
    `.ts`, `.tsx`, `.js`, `.mjs`, `.json` ou `.css`, il lance
    `pnpm biome check --write --no-errors-on-unmatched <file>`. Il sort toujours avec
    le code 0 : un hook de format ne bloque jamais.
  - **`guard-secrets.mjs`** lit `tool_input.command`. Il sort avec le code 2, en
    affichant un message sur stderr, si la commande contient
    `.env.local`, `--no-verify`, `INTERNAL_KEY=` suivi d'une valeur, ou `hook.` suivi
    d'un domaine `make.com`. Sinon, il sort avec le code 0.
  - Vérifier les deux hooks à la main :
    ```
    echo '{"tool_input":{"command":"cat .env.local"}}' | node .claude/hooks/guard-secrets.mjs; echo $?
    ```
    Attendu : 2. Avec `{"command":"pnpm test"}`, attendu : 0.
- [ ] **Step 10 : écrire `.claude/agents/pr-reviewer.md`.**
  - Frontmatter : `name: pr-reviewer`, une description, outils `Read, Grep, Glob, Bash`
    en lecture seule.
  - Mission : relire `git diff main...HEAD` et le comparer au spec, à la tâche du plan,
    à la section « Review Focus » et aux règles de `CLAUDE.md`.
  - Sortie : une ligne par problème, au format `fichier:ligne — problème — correction`,
    classée bloquant / à corriger / mineur. Ni éloge, ni hors-scope.
- [ ] **Step 11 : écrire `.claude/commands/ticket.md`** (`/ticket <n°>`).
  1. `gh issue view $ARGUMENTS`.
  2. `git switch main && git pull`, puis créer la branche `feat/<n°>-<slug>`.
  3. Implémenter la tâche du plan qui correspond, en TDD.
  4. Lancer `pnpm lint && pnpm typecheck && pnpm test && pnpm knip`.
  5. Lancer l'agent `pr-reviewer` et corriger les problèmes bloquants et à corriger.
  6. `git push -u origin`, puis `gh pr create`. Le corps de la PR contient Quoi,
     Pourquoi, Comment tester, Points d'attention pour le relecteur, et
     `Closes #<n°>`.
  7. S'arrêter et donner l'URL de la PR. Ne pas merger.
  - Pour une tâche 🧑, la commande s'arrête après le guide et attend la confirmation
    du dev.
- [ ] **Step 12 : écrire `.mcp.json`**, avec le serveur `next-devtools` :
      `npx -y next-devtools-mcp@latest`. Il donne l'accès aux erreurs et aux routes
      du serveur `next dev`, ainsi qu'à la doc de la version installée.
- [ ] **Step 13 :** écrire `src/lib/smoke.test.ts` (`expect(1 + 1).toBe(2)`) et lancer
      `pnpm lint && pnpm typecheck && pnpm test && pnpm knip`. Attendu : tout passe,
      avec un exit code 0.
- [ ] **Step 14 : demander confirmation au dev avant toute action sortante.** Ensuite,
      créer le repo GitHub **privé** avec `gh repo create --private --source . --push`.
      Créer une issue par tâche 2 à 10 de ce plan.
- [ ] **Step 15 🧑 :** importer le repo dans Vercel (Hobby), sans variables d'env pour
      l'instant. Vérifier que le déploiement de `main` est vert et que la page par
      défaut s'affiche.
- [ ] **Step 16 :** commit `chore: bootstrap next app, tooling and claude config`.
      Pour cette tâche seulement, push direct sur `main`, puisque le repo vient d'être
      créé.

---

### Task 2 🤖 : Client Xano typé

**Files :**
- Create : `src/lib/xano/schemas.ts`, `src/lib/xano/client.ts`, `src/lib/xano/client.test.ts`
- Delete : `src/lib/smoke.test.ts`

**Interfaces :**
- Produces (`schemas.ts`), avec les types inférés exportés (`type Me = z.infer<...>`, etc.) :
  ```ts
  MeSchema = z.object({ id: z.number(), email: z.string(), first_name: z.string(), last_name: z.string() })
  CourseSummarySchema = z.object({ id: z.number(), slug: z.string(), title: z.string(), description: z.string(),
    progress: z.number().min(0).max(100), status: z.enum(["active", "completed"]) })
  ModuleSchema = z.object({ id: z.number(), position: z.number(), title: z.string(), content: z.string(), completed: z.boolean() })
  CourseDetailSchema = CourseSummarySchema.extend({ modules: z.array(ModuleSchema) })
  CompleteResultSchema = z.object({ progress: z.number(), course_completed: z.boolean() })
  ```
- Produces (`client.ts`) :
  ```ts
  class XanoError extends Error { constructor(public status: number, message: string) }
  xano.login(email: string, password: string): Promise<string>        // POST /auth/login → authToken
  xano.activate(token: string, password: string): Promise<string>     // POST /auth/activate → authToken
  xano.me(authToken: string): Promise<Me>                             // GET /auth/me
  xano.myCourses(authToken: string): Promise<CourseSummary[]>         // GET /me/courses
  xano.course(authToken: string, slug: string): Promise<CourseDetail> // GET /courses/{slug}
  xano.completeModule(authToken: string, moduleId: number): Promise<CompleteResult> // POST /modules/{id}/complete
  ```
  Tous ces appels utilisent `process.env.XANO_BASE_URL`. Le header est
  `Authorization: Bearer <authToken>` quand un token est fourni. `login` normalise
  l'email (trim + lowercase). Le fichier commence par `import "server-only"`.

- [ ] **Step 1 : écrire les tests qui échouent** dans `client.test.ts`, avec `fetch`
      mocké via `vi.stubGlobal` :
  - `login returns authToken on 200` : réponse `{ authToken: "t" }`, on attend `"t"`.
  - `login normalizes email` : on appelle `login(" Alice@X.com ", "pw")`, et le body
    envoyé contient `email: "alice@x.com"`.
  - `sends bearer header` : `me("t")`. Le header `Authorization` vaut `"Bearer t"`.
  - `maps HTTP errors to XanoError` : une réponse 401 rejette avec
    `XanoError { status: 401 }`.
  - `rejects invalid payload as 502` : `myCourses` reçoit `[{ id: "x" }]` et rejette
    avec `XanoError { status: 502, message: "Invalid Xano response" }`.
  - `maps network failure to 503` : si `fetch` throw, l'appel rejette avec
    `XanoError { status: 503 }`.
- [ ] **Step 2 :** `pnpm test src/lib/xano`. Attendu : FAIL (module introuvable).
- [ ] **Step 3 :** implémenter `schemas.ts`, puis `client.ts` avec une fonction privée
      `request<T>(path, schema, { method, body, authToken })`. Ajouter les deps
      `server-only`.
- [ ] **Step 4 :** `pnpm test src/lib/xano`. Attendu : PASS (6 tests).
- [ ] **Step 5 :** commit `feat(xano): typed server-side client with zod validation`,
      puis ouvrir la PR.

---

### Task 3 🧑 : Configuration de Xano (guide rédigé par Claude, clics faits par le dev)

**Files :**
- Create : `xano/README.md` (schéma, endpoints et guide pas à pas), `xano/requests.http`
- Create : `src/lib/xano/contract.test.ts`
- Modify : `package.json` (`test:contract`)

**Interfaces :**
- Consumes : les schémas de la Task 2. Les réponses de Xano doivent les respecter
  exactement.
- Produces :
  - deux API groups dans Xano : `app` (URL dans `XANO_BASE_URL`) et `internal` (URL
    dans `XANO_INTERNAL_BASE_URL`) ;
  - `POST {internal}/test/reset` ;
  - le user de test `test@example.com`, inscrit à `automatiser-avec-make`, sans
    `airtable_record_id`.

- [ ] **Step 1 🤖 :** rédiger `xano/README.md`, qui reprend la section 5.2 et la
      section 5.3 du spec en ajoutant les points suivants.
  - **Tables :** les champs exacts des tables du spec. Index unique sur
    `enrollment(user_id, course_id)` et sur `module_completion(user_id, module_id)`.
  - **Variables d'environnement Xano :** `INTERNAL_KEY`, `MAKE_PROGRESS_WEBHOOK_URL`
    (vide jusqu'à la Task 8).
  - **Durée du token d'auth :** 604800 s.
  - **Codes d'erreur :**
    - 401 : auth invalide ;
    - 400 : `activate` reçoit un token invalide ou expiré, ou un mot de passe de moins
      de 8 caractères ;
    - 403 : l'apprenant n'est pas inscrit à la formation ;
    - 404 : slug ou module inconnu ;
    - 401 : header `X-Internal-Key` absent ou faux sur le groupe `internal`.
  - **`GET /me/courses` et `GET /courses/{slug}` :** `progress` vaut
    `round(nb completions / nb modules × 100)`.
  - **`POST /modules/{id}/complete` :**
    - vérifier que l'apprenant est inscrit à la formation du module (sinon 403) ;
    - créer la completion **seulement si elle est absente** ;
    - passer `enrollment.status` à `completed` et remplir `completed_at` quand la
      progression atteint 100 ;
    - envoyer le webhook **uniquement si** la completion vient d'être créée **et**
      que `enrollment.airtable_record_id` est non nul **et** que
      `MAKE_PROGRESS_WEBHOOK_URL` est non vide. L'envoi est fait dans un bloc
      Try/Catch qui ignore l'erreur. Payload : `{ enrollment_airtable_record_id,
      progress, course_completed, completed_at }`.
    - Réponse : `{ progress, course_completed }`.
  - **`POST /internal/enrollments` :**
    - normaliser l'email ;
    - créer ou retrouver l'user, puis créer ou retrouver l'inscription, en écrivant
      `airtable_record_id` sur l'inscription et sur l'user ;
    - si l'user n'a pas de mot de passe, générer un nouveau `activation_token` (UUID)
      expirant dans 7 jours ;
    - répondre `{ user_id, enrollment_id, activation_url }`, où `activation_url`
      vaut `{FRONT_URL}/activate?token=…` ou `null` si l'user est déjà activé.
      Ajouter une variable d'env Xano `FRONT_URL`.
  - **`POST /auth/activate` :** hasher le mot de passe via le type `password` de Xano,
    puis vider `activation_token` et renvoyer `{ authToken }`. L'apprenant est ainsi
    connecté directement après l'activation.
  - **`POST /internal/test/reset` :** supprimer les `module_completion` du user dont
    l'email est `test@example.com`, et seulement de lui. Remettre son inscription à
    `active`.
  - **Seed :**
    - `automatiser-avec-make` (titre « Automatiser avec Make », 5 modules) ;
    - `ia-generative-au-travail` (« L'IA générative au travail », 4 modules) ;
    - un contenu Markdown fictif de 3 à 5 paragraphes par module, rédigé par Claude
      dans `xano/seed.md` ;
    - le user de test avec le mot de passe de `E2E_PASSWORD`.
- [ ] **Step 2 🤖 :** écrire `xano/requests.http` (REST Client de VS Code), avec une
      requête par endpoint et des variables `{{base}}`, `{{internal}}`, `{{token}}`.
- [ ] **Step 3 🤖 : écrire les tests de contrat** dans `contract.test.ts`. Ils sont
      sautés si `XANO_CONTRACT` n'est pas défini (`describe.skipIf`). Ils lisent
      `.env.local` via `loadEnv` de Vite.
  - `beforeAll` appelle `/test/reset` avec `X-Internal-Key`.
  - `login(E2E_EMAIL, E2E_PASSWORD)` renvoie une string non vide.
  - `login("  TEST@example.com ", E2E_PASSWORD)` réussit aussi.
  - `myCourses` contient `automatiser-avec-make` avec `progress === 0`.
  - `course(token, "ia-generative-au-travail")` rejette avec un status 403.
  - `course(token, "inexistant")` rejette avec un status 404.
  - Appeler deux fois `completeModule` sur le 1er module renvoie `progress === 20` les
    deux fois.
  - `me("bad")` rejette avec un status 401.
  - Script : `"test:contract": "XANO_CONTRACT=1 vitest run src/lib/xano/contract.test.ts"`.
    Utiliser `cross-env` pour Windows.
- [ ] **Step 4 🧑 :** suivre `xano/README.md` dans l'interface Xano, puis remplir
      `.env.local`.
- [ ] **Step 5 :** `pnpm test:contract`. Attendu : PASS (7 tests). Si un test échoue,
      corriger dans Xano, pas dans les schémas, sauf si c'est le spec qui est faux.
- [ ] **Step 6 :** commit `feat(xano): backend setup guide and contract tests`, puis
      ouvrir la PR.

---

### Task 4 🤖 : Session, protection des routes, login, activation, logout

**Files :**
- Create : `src/lib/session.ts`, `src/lib/auth.ts`, `src/proxy.ts`
- Create : `src/app/login/page.tsx`, `src/app/login/actions.ts`, `src/app/login/actions.test.ts`
- Create : `src/app/activate/page.tsx`, `src/app/activate/actions.ts`, `src/app/activate/actions.test.ts`
- Create : `src/app/logout/route.ts`
- Test : `src/proxy.test.ts`

**Interfaces :**
- Consumes : `xano.login`, `xano.activate`, `XanoError` (Task 2).
- Produces :
  ```ts
  // session.ts ("server-only")
  SESSION_COOKIE = "ema_session"
  getSessionToken(): Promise<string | null>
  setSessionToken(token: string): Promise<void>
  // auth.ts ("server-only")
  withAuth<T>(fn: (authToken: string) => Promise<T>): Promise<T>
  // sans cookie : redirect("/login")
  // XanoError 401 : redirect("/logout?expired=1")
  // tout autre cas : l'erreur est relancée
  // actions
  type FormState = { error: string | null }
  loginAction(prev: FormState, formData: FormData): Promise<FormState>
  activateAction(prev: FormState, formData: FormData): Promise<FormState>
  ```
  Routes publiques : `/login`, `/activate`, `/logout`. Toutes les autres routes exigent
  le cookie (vérifié dans `proxy.ts`).

- **Textes exacts de l'interface :**
  - `"Email ou mot de passe incorrect."` (login 401 ou 400)
  - `"Service indisponible, réessayez dans un instant."` (XanoError ≥ 500)
  - `"Ce lien d'activation est invalide ou a expiré. Contactez l'équipe pédagogique."`
    (activate 400)
  - `"Le mot de passe doit contenir au moins 8 caractères."` (validé avant l'appel à
    Xano)
  - `"Les mots de passe ne correspondent pas."`
  - `"Votre session a expiré, reconnectez-vous."` (sur `/login?expired=1`)

- [ ] **Step 1 : écrire les tests qui échouent.** Mocker `@/lib/xano/client`,
      `@/lib/session` et `next/navigation` (`redirect` throw une erreur marquée).
  - `actions.test.ts` (login) :
    - en cas de succès, `setSessionToken("t")` est appelé, puis `redirect("/")` ;
    - un XanoError 401 renvoie l'erreur « Email ou mot de passe incorrect. » ;
    - un XanoError 503 renvoie l'erreur « Service indisponible… ».
  - `actions.test.ts` (activate) :
    - un mot de passe de 7 caractères renvoie l'erreur « au moins 8 » sans appel à
      Xano ;
    - une confirmation différente renvoie « ne correspondent pas » ;
    - un XanoError 400 renvoie le message « lien invalide… » ;
    - en cas de succès, `xano.activate(token, password)` renvoie `"t"`, puis
      `setSessionToken("t")`, puis `redirect("/")`. Le formulaire envoie `token`
      (champ caché), `password` et `confirm`.
  - `proxy.test.ts` :
    - `/` sans cookie donne une redirection 307 vers `/login` ;
    - `/` avec le cookie `ema_session` donne `NextResponse.next()` ;
    - `/login` sans cookie passe.
- [ ] **Step 2 :** `pnpm test src/app src/proxy.test.ts`. Attendu : FAIL.
- [ ] **Step 3 :** implémenter `session.ts`, `auth.ts`, `proxy.ts` (export `proxy` et
      `config.matcher` qui exclut `_next`, les assets et les routes publiques), les deux
      actions, puis les pages. Les pages sont des formulaires Tailwind sobres, avec
      `useActionState` et le bouton désactivé pendant `pending`. `/activate` lit
      `token` dans `searchParams` et le place dans un champ caché.
      `logout/route.ts` (GET) supprime le cookie, puis redirige vers `/login`, en
      ajoutant `?expired=1` s'il est présent dans l'URL.
- [ ] **Step 4 :** `pnpm test`. Attendu : PASS. Ensuite, `pnpm dev`, puis login manuel
      avec le user de test : redirection vers `/`.
- [ ] **Step 5 :** commit `feat(auth): session cookie, route protection, login and activation`,
      puis ouvrir la PR.

---

### Task 5 🤖 : Dashboard, page formation, module terminé

**Files :**
- Create : `src/app/page.tsx` (remplace la page par défaut), `src/app/courses/[slug]/page.tsx`,
  `src/app/courses/[slug]/actions.ts`, `src/app/courses/[slug]/actions.test.ts`
- Create : `src/components/progress-bar.tsx`, `src/components/complete-button.tsx`,
  `src/components/progress-bar.test.tsx`
- Modify : `src/app/layout.tsx` (header avec le prénom et un lien « Se déconnecter »
  vers `/logout`)

**Interfaces :**
- Consumes : `withAuth`, `xano.me`, `xano.myCourses`, `xano.course`, `xano.completeModule`.
- Produces :
  ```ts
  completeModuleAction(moduleId: number, slug: string): Promise<CompleteResult>
  // appelle xano.completeModule via withAuth, puis revalidatePath("/") et revalidatePath(`/courses/${slug}`)
  ProgressBar({ value }: { value: number }) // affiche `${value} %`, role="progressbar", aria-valuenow
  CompleteButton({ moduleId, slug, completed }: { moduleId: number; slug: string; completed: boolean })
  ```

- **Textes exacts de l'interface :** `"Mes formations"`, `"Marquer comme terminé"`,
  `"Terminé"`, `"Formation terminée 🎉"` (quand `status === "completed"`),
  `"Aucune formation pour le moment."`

- [ ] **Step 1 : écrire les tests qui échouent.** Ajouter les devDeps
      `@testing-library/react` et `jsdom`, avec l'environnement jsdom pour `*.test.tsx`.
  - `progress-bar.test.tsx` : `value={20}` affiche « 20 % » avec `aria-valuenow="20"`.
  - `actions.test.ts` : un succès appelle `xano.completeModule("t", 3)` et les deux
    `revalidatePath`. Un XanoError 403 est relancé.
- [ ] **Step 2 :** `pnpm test`. Attendu : FAIL.
- [ ] **Step 3 :** implémenter les pages.
  - **Dashboard :** une liste de cartes (titre, description, ProgressBar) qui mènent à
    `/courses/{slug}`.
  - **Page formation :** une XanoError 403 ou 404 appelle `notFound()`. Les modules
    sont affichés dans l'ordre de `position`, avec leur contenu rendu par
    `react-markdown`. Chaque module a un `CompleteButton`.
  - **`CompleteButton` :** client component avec `useTransition`, désactivé pendant
    `isPending` ou si `completed` est vrai. Il affiche « Terminé » quand le module est
    complété.
- [ ] **Step 4 :** `pnpm test && pnpm typecheck`. Attendu : PASS. Ensuite, test manuel :
      terminer un module, puis vérifier que la progression change sur la page et sur le
      dashboard. Aller sur `/courses/ia-generative-au-travail` : la page 404 s'affiche.
- [ ] **Step 5 :** commit `feat(learner): dashboard, course page and module completion`,
      puis ouvrir la PR.

---

### Task 6 🤖🧑 : PostHog

**Files :**
- Create : `src/instrumentation-client.ts`, `src/lib/analytics/server.ts`,
  `src/lib/analytics/server.test.ts`, `src/components/identify-user.tsx`,
  `src/components/track-course-view.tsx`
- Modify : `src/app/login/actions.ts`, `src/app/activate/actions.ts`,
  `src/app/courses/[slug]/actions.ts`, `src/app/layout.tsx`, `src/app/courses/[slug]/page.tsx`

**Interfaces :**
- Produces :
  ```ts
  captureServer(distinctId: string, event: "login" | "module_completed", properties?: Record<string, unknown>): Promise<void>
  // posthog-node, flushAt: 1. Sans effet si POSTHOG_KEY est absent. Ne throw jamais.
  IdentifyUser({ id, email }: { id: number; email: string })  // posthog.identify(String(id), { email })
  TrackCourseView({ slug }: { slug: string })                  // capture "course_viewed" { slug } une seule fois au montage
  ```
  `login` est capturé après le login, avec les propriétés `{}`. `xano.me` est appelé
  pour obtenir l'id. `module_completed` est capturé avec
  `{ module_id, slug, progress, course_completed }`.

- [ ] **Step 1 : écrire les tests qui échouent** dans `server.test.ts`, avec
      `posthog-node` mocké :
  - sans `POSTHOG_KEY`, aucun client n'est créé et l'appel se résout ;
  - si le client throw, `captureServer` se résout quand même ;
  - le cas nominal appelle `capture({ distinctId, event, properties })`.
- [ ] **Step 2 :** `pnpm test src/lib/analytics`. Attendu : FAIL.
- [ ] **Step 3 :** implémenter le code, puis brancher les captures dans les actions
      (après le succès Xano, avant `redirect`).
- [ ] **Step 4 🧑 :** créer le projet PostHog (région EU) et remplir les clés dans
      `.env.local`. Ensuite, login, ouverture d'une formation et module terminé.
      Vérifier que les 3 events apparaissent dans PostHog Activity, rattachés au même
      user.
- [ ] **Step 5 :** commit `feat(analytics): posthog events login, course_viewed, module_completed`,
      puis ouvrir la PR.

---

### Task 7 🧑 : Base Airtable « Back-office Academy »

**Files :**
- Create : `airtable/README.md`

- [ ] **Step 1 🤖 :** rédiger le guide, qui reprend la section 5.4 du spec.
  - Les types de champs exacts :
    - Email : type Email ;
    - Statut : single select `Lead` / `Dossier` / `Inscrit` ;
    - Progression : Percent, 0 décimale (Make écrit `progress / 100`) ;
    - Dernière activité : Date avec heure ;
    - Formation : lien vers `Formations`, une seule valeur ;
    - Slug (lookup depuis Formation).
  - Le champ bouton « Provisionner », action Open URL, avec la formule
    `"<WEBHOOK_SC1>?record_id=" & RECORD_ID()`. L'URL est collée à la Task 8.
  - Les vues `À provisionner` et `Suivi progression`.
  - 3 candidats d'exemple, dont un au statut `Inscrit` avec ton propre email pour la
    démo.
  - La création d'un personal access token (scopes `data.records:read`,
    `data.records:write`, `schema.bases:read`, limité à cette base) pour Make.
- [ ] **Step 2 🧑 :** construire la base en suivant le guide.
- [ ] **Step 3 :** vérification : la vue `À provisionner` contient exactement le
      candidat de démo.
- [ ] **Step 4 :** commit `docs(airtable): back-office base guide`, puis ouvrir la PR.

---

### Task 8 🧑 : Scénarios Make 1 (provisionnement) et 2 (remontée de progression)

**Files :**
- Create : `make/README.md`, `make/blueprints/sc1-provisionnement.json`,
  `make/blueprints/sc2-progression.json`

**Interfaces :**
- Consumes : `POST {internal}/enrollments` et le payload du webhook de progression
  (Task 3), les champs Airtable (Task 7).

- [ ] **Step 1 🤖 :** rédiger le guide module par module.
  - **Sc1 :**
    1. Custom Webhook (`record_id`).
    2. Airtable Get a Record.
    3. Filtre : Statut = Inscrit **et** Xano user id vide. Sinon, arrêt.
    4. HTTP Make a Request : POST internal enrollments, header `X-Internal-Key`, body
       JSON depuis le record, parse response activé.
    5. Airtable Update Record : Xano user id, Date d'inscription.
    6. Router : si `activation_url` est non nul, envoyer l'email de bienvenue
       (module Email ou Gmail, au choix du dev), avec le lien.
    7. Gestion d'erreur : un error handler sur le module HTTP écrit `Erreur de synchro`
       dans le record (directive Resume ou Commit).
    8. Le Webhook Response renvoie un texte simple : « Provisionnement lancé », parce
       que l'utilisateur voit cette page après le clic sur le bouton.
  - **Sc2 :**
    1. Custom Webhook.
    2. Airtable Update Record (id = `enrollment_airtable_record_id`) : Progression
       `= progress / 100`, Dernière activité `= now`.
  - Les deux scénarios sont en mode instantané (webhook), sans planification.
  - **Export des blueprints :** avant tout commit, remplacer les URL de webhook et les
    clés par `"<REDACTED>"`.
- [ ] **Step 2 🧑 :** construire les scénarios. Coller l'URL du webhook Sc1 dans la
      formule du bouton Airtable. Coller l'URL du webhook Sc2 dans
      `MAKE_PROGRESS_WEBHOOK_URL` (Xano). Régler `FRONT_URL` dans Xano.
- [ ] **Step 3 : vérification de bout en bout.**
  - Cliquer « Provisionner » sur le candidat de démo.
  - Attendu : Xano user id est rempli dans Airtable, l'email arrive, le lien
    `/activate` fonctionne.
  - Après activation, terminer un module. Attendu : Progression et Dernière activité
    sont mises à jour dans Airtable en moins de 10 s.
  - Re-cliquer « Provisionner » : le filtre arrête le scénario, rien n'est dupliqué.
- [ ] **Step 4 :** vérifier qu'aucune URL `hook.` ni aucune clé n'apparaît dans les
      blueprints (`git grep -n "hook\.\|X-Internal-Key.*[a-f0-9]\{16\}" make/` ne
      renvoie rien). Ensuite, commit `feat(make): provisioning and progress scenarios`,
      puis ouvrir la PR.

---

### Task 9 🤖 : Test e2e Playwright

**Files :**
- Create : `playwright.config.ts`, `e2e/global-setup.ts`, `e2e/learner.spec.ts`
- Modify : `knip.json` (entrées Playwright). La CI ne lance pas l'e2e : il tourne en
  local uniquement.

**Interfaces :**
- Consumes : `POST {internal}/test/reset`, `E2E_EMAIL`, `E2E_PASSWORD`,
  `INTERNAL_KEY`, `XANO_INTERNAL_BASE_URL` (`.env.local`).

- [ ] **Step 1 :** écrire la config. `webServer: pnpm dev` sur le port 3000,
      `globalSetup` appelle reset avec `X-Internal-Key`, Chromium uniquement.
- [ ] **Step 2 : écrire `learner.spec.ts`.**
  - `wrong password shows error` : un mauvais mot de passe affiche
    « Email ou mot de passe incorrect. ».
  - `learner completes a module` :
    - login, puis « Mes formations » s'affiche, et la carte « Automatiser avec Make »
      affiche « 0 % » ;
    - ouvrir la carte, puis cliquer sur le 1er « Marquer comme terminé » : il devient
      « Terminé » et la progression affiche « 20 % » ;
    - revenir au dashboard : la carte affiche « 20 % ».
  - `not enrolled course is 404` : `/courses/ia-generative-au-travail` affiche la page
    404.
  - `protected route redirects` : une nouvelle session sur `/` renvoie vers `/login`.
- [ ] **Step 3 :** `pnpm e2e`. Attendu : 4 passed. Relancer une 2e fois. Attendu :
      4 passed (le reset fonctionne).
- [ ] **Step 4 :** commit `test(e2e): learner journey with playwright`, puis ouvrir la PR.

---

### Task 10 🤖🧑 : Mise en prod et README de démo

**Files :**
- Create : `README.md` (remplace celui de create-next-app)

- [ ] **Step 1 🤖 : rédiger le `README.md`.**
  - Le pitch en 3 lignes.
  - Le schéma d'architecture de la section 5.1 du spec.
  - La répartition des rôles.
  - Le setup local (`.env.example`, `pnpm i`, `pnpm dev`).
  - Les commandes.
  - Une section « Versionner du no-code » qui renvoie vers `xano/`, `make/`, `airtable/`.
  - Le **script de démo** en 6 étapes :
    1. Airtable : candidat au statut Inscrit.
    2. Clic sur Provisionner.
    3. Email reçu.
    4. Activation.
    5. Module terminé.
    6. Airtable mis à jour, et event visible dans PostHog.
  - Les limites connues (free tiers, pas de renvoi automatique de lien).
- [ ] **Step 2 🧑 :** dans Vercel, ajouter `XANO_BASE_URL`, `NEXT_PUBLIC_POSTHOG_KEY`,
      `NEXT_PUBLIC_POSTHOG_HOST` et `POSTHOG_KEY` (**pas** `INTERNAL_KEY`). Dans Xano,
      mettre `FRONT_URL` à l'URL Vercel de prod. Redéployer.
- [ ] **Step 3 : vérification.** Dérouler le script de démo complet sur l'URL de prod.
      Attendu : les 6 étapes passent.
- [ ] **Step 4 :** commit `docs: readme with architecture and demo script`, puis ouvrir
      la PR.

---

## Hors de ce plan (lot 2)

Scénario 3 (formation terminée et certificat), scénario 4 (relance des inactifs à
J+7), doc dans Notion. Ces points feront l'objet d'un plan séparé une fois le lot 1
mergé.

## Ordre de coupe en cas de retard (spec, section 6)

Couper d'abord Task 9 (e2e), puis la CI de la Task 1 (Step 5), puis Task 6
(PostHog). Les Tasks 2 à 5, 7, 8 et 10 ne sont jamais coupées.
