# PostHog : analytics produit

Trois events, tous rattachés à l'id Xano de l'apprenant :

| Event | Envoyé par | Quand | Propriétés |
|---|---|---|---|
| `login` | serveur (`posthog-node`) | après un login ou une activation réussis | — |
| `course_viewed` | navigateur (`posthog-js`) | ouverture d'une page formation | `slug` |
| `module_completed` | serveur (`posthog-node`) | module terminé | `module_id`, `slug`, `progress`, `course_completed` |

- **Navigateur :** `posthog.identify(<id Xano>, { email })` dans le layout des pages connectées.
- **Serveur :** les events utilisent le même id comme `distinctId`.
- **Sans clé :** rien n'est envoyé, et l'app fonctionne normalement.
- **Sur `/login` :** `posthog.reset()` sépare deux apprenants qui partagent un navigateur.

## Données protégées

- Le token du lien d'activation (`/activate?token=…`) n'est jamais envoyé à PostHog. Deux protections le garantissent : `mask_personal_data_properties` avec `custom_personal_data_properties: ["token"]`, et un `before_send` (`src/lib/analytics/scrub.ts`) qui masque `token=` dans toutes les propriétés.
- `module_completed` n'est envoyé que si Xano a réellement créé la completion (`created: true`). Un double clic ou un second onglet ne compte donc qu'une fois.
- Si une page formation est la toute première page connectée (lien direct), `course_viewed` peut partir avant l'`identify`. Il est alors rattaché à l'apprenant par la fusion `$identify` de PostHog.

## Mise en place (une seule fois)

1. Crée un compte sur posthog.com et choisis la région **EU** (`eu.posthog.com`).
2. Crée un projet `Mini Espace Apprenant`.
3. Récupère la clé du projet : **Settings → Project → General → Project API key**. Elle commence par `phc_`. Cette clé est publique : elle peut sortir dans le navigateur.
4. Dans `.env.local`, mets la **même** clé dans les deux variables :

   ```
   NEXT_PUBLIC_POSTHOG_KEY=phc_...
   NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com
   POSTHOG_KEY=phc_...
   ```

5. Relance `pnpm dev`. Les variables `NEXT_PUBLIC_*` sont lues au démarrage.

## Vérifier

1. Connecte-toi avec le user de test.
2. Ouvre « Automatiser avec Make ».
3. Termine un module.
4. Dans PostHog, ouvre **Activity** (ou **Events**). Les 3 events `login`, `course_viewed` et `module_completed` doivent apparaître en moins d'une minute.
5. Ouvre la personne qui a l'email `test@example.com`. Ses 3 events doivent y être, sur une seule personne.

Les events serveur partent **après** la réponse (`after()` de Next). Ils peuvent donc arriver quelques secondes après les events navigateur.
