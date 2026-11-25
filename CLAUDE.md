# Mini Espace Apprenant

Projet d'entraînement : clone réduit de l'Espace Apprenant d'Alegria.academy, sur leur stack
(Next.js, Xano, Make, Airtable, Vercel, PostHog).

- Spec : `docs/superpowers/specs/2026-11-25-mini-espace-apprenant-design.md`
- Plan lot 1 : `docs/superpowers/plans/2026-11-25-mini-espace-apprenant-lot1.md`

## Next.js 16 : lire la doc embarquée

Cette version de Next.js (16.4) diffère de tes données d'entraînement (ex. `proxy.ts` remplace
`middleware.ts`, `cookies()`/`headers()`/`params` sont async). Avant d'écrire du code Next.js,
lis le guide concerné dans `node_modules/next/dist/docs/` et respecte les avis de dépréciation.
Le serveur MCP `next-devtools` donne aussi les erreurs et routes du `next dev` en cours.

`agentRules: false` dans `next.config.ts` est voulu : la config agent est ce fichier, pas `AGENTS.md`.

## Commandes

```
pnpm dev          # serveur local :3000
pnpm build
pnpm lint         # biome check .
pnpm format       # biome check --write .
pnpm typecheck    # tsc --noEmit
pnpm test         # vitest run
pnpm knip         # code / deps inutilisés
```

Vérification complète avant toute PR :
`pnpm lint && pnpm typecheck && pnpm test && pnpm knip`

## Architecture

- **Xano** = source de vérité (users, formations, modules, inscriptions, progression, auth JWT,
  endpoints REST). API group `app` (Next) et `internal` (Make + tests, header `X-Internal-Key`).
- **Airtable** = back-office des ops (pipeline candidats, suivi de progression).
- **Make** = colle Airtable ↔ Xano + emails.
- **Next.js** = interface apprenant. **Next ne parle qu'à Xano, côté serveur. Jamais à Airtable
  ni à Make.**

## Règles de code

- TypeScript strict. pnpm. Biome uniquement (pas d'ESLint/Prettier).
- Appels Xano uniquement côté serveur (Server Components, Server Actions, Route Handlers), via
  `src/lib/xano` (`import "server-only"`). Toute réponse Xano est validée par zod.
- JWT dans le cookie httpOnly `ema_session` (sameSite lax, secure en prod, 7 jours).
- Pas de `"use client"` sans besoin réel d'interactivité.
- Textes d'interface en français, **copiés exactement** depuis le plan. Identifiants en anglais.
- Emails normalisés (trim + lowercase) avant tout envoi à Xano.
- Pas de nouvelle dépendance sans la mentionner dans la PR.
- Tests : TDD. Vitest pour la logique, Playwright pour le parcours e2e.

## Workflow

- Une tâche du plan = une issue GitHub = une branche `feat/<n°>-<slug>` = une PR.
- Utilise `/ticket <n°>` pour dérouler le cycle.
- Avant la PR : vérification complète, puis l'agent `pr-reviewer` sur le diff.
- **Jamais** de merge (le dev relit et merge), **jamais** `push --force`, **jamais** `--no-verify`.
- Commits en Conventional Commits.

## No-code (Xano, Make, Airtable)

Tu ne peux pas cliquer dans ces outils. Pour une tâche de config no-code : rédige le guide pas à
pas dans `xano/`, `make/` ou `airtable/`, puis **arrête-toi et attends que le dev confirme**
avant de vérifier. Les blueprints Make commités ne contiennent jamais d'URL de webhook ni de clé
(`"<REDACTED>"`).

### Serveurs MCP (`.mcp.json`)

- `xano` (`@xano/developer-mcp`, version épinglée) : doc XanoScript / Meta API et validation.
  N'accède pas au workspace. Sert à écrire des guides Xano exacts.
- `make` (`https://mcp.make.com/claude`, OAuth) : lire, lancer et déboguer les scénarios.
  Le dev construit les scénarios à la main : n'utilise create/patch/activate/run qu'à sa
  demande (ils demandent confirmation). `scenario_delete` est interdit.

## Secrets

Ne lis jamais `.env.local` ni aucun `.env` autre que `.env.example`. Si une valeur est
nécessaire, demande-la au dev. Aucun secret dans le code, les commits, les PR ou les logs.
