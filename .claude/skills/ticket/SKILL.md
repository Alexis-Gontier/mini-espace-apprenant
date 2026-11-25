---
name: ticket
description: Déroule une tâche du plan de bout en bout (issue GitHub → branche → TDD → vérifs → relecture → PR), sans jamais merger.
argument-hint: <numéro d'issue>
disable-model-invocation: true
---

Issue à traiter : #$ARGUMENTS

1. `gh issue view $ARGUMENTS` : identifie la « Task N » du plan
   `docs/superpowers/plans/2026-11-25-mini-espace-apprenant-lot1.md` et lis-la en entier
   (Files, Interfaces, textes exacts, steps).
2. `git switch main && git pull`, puis `git switch -c feat/$ARGUMENTS-<slug-court>`.
3. Si la tâche est marquée 🧑 (config Xano / Make / Airtable / Vercel / PostHog) :
   rédige le guide demandé, commit, puis **arrête-toi** et demande au dev de faire la config
   et de confirmer. Reprends à l'étape 4 seulement après sa confirmation.
4. Implémente les steps dans l'ordre, en TDD : écris le test, vérifie qu'il échoue, implémente,
   vérifie qu'il passe. Commits en Conventional Commits.
5. Lance `pnpm lint && pnpm typecheck && pnpm test && pnpm knip`. Tout doit passer.
6. Lance l'agent `pr-reviewer`. Corrige les points « bloquant » et « à corriger » (avec un test
   quand c'est un bug), relance l'étape 5.
7. `git push -u origin HEAD`, puis `gh pr create` avec ce corps :

   ```
   ## Quoi
   ## Pourquoi
   ## Comment tester
   ## Points d'attention pour la relecture
   (choix faits, écarts au plan, points mineurs du pr-reviewer non traités)

   Closes #$ARGUMENTS
   ```

8. Donne l'URL de la PR et arrête-toi. **Ne merge jamais.**
