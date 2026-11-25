# Xano : backend du Mini Espace Apprenant

Xano est la **source de vérité** : users, formations, modules, inscriptions, progression,
authentification (JWT) et endpoints REST. Next.js l'appelle côté serveur uniquement.

Ce dossier contient :

| Chemin | Rôle |
|---|---|
| `README.md` | Ce guide : tout construire **à la main** dans l'interface Xano. |
| `tables/*.xs`, `functions/*.xs`, `api/**/*.xs` | La **solution de référence** en XanoScript, validée par le MCP Xano. Si un endpoint ne se comporte pas comme prévu, ouvre-le dans Xano, bascule en vue XanoScript et compare avec le fichier. |
| `seed/*.csv` | Les 2 formations et leurs 9 modules, à importer. |
| `requests.http` | Requêtes manuelles (extension VS Code « REST Client »). |

Durée estimée : 1 h 30 à 2 h la première fois.

---

## 0. Créer le workspace

1. Crée un compte sur xano.com (plan **Free**) et un workspace `mini-espace-apprenant`.
2. Le plan Free limite le débit de l'API. Si tu vois une erreur **429**, attends quelques
   secondes avant de relancer.

## 1. Les tables (menu **Database**)

Pour chaque table : **Add Table** → *Blank table*, puis **Add Field** pour chaque champ.
`id` et `created_at` sont créés automatiquement.

### `user` (existe déjà)

Xano crée une table `user` avec l'authentification activée. Garde `id`, `created_at`,
`email`, `password`. **Supprime** le champ `name`, puis ajoute :

| Champ | Type | Options |
|---|---|---|
| `first_name` | text | Filtre *trim* |
| `last_name` | text | Filtre *trim* |
| `activation_token` | text | Nullable |
| `activation_expires_at` | timestamp | Nullable |
| `airtable_record_id` | text | Nullable |

- `email` : ajoute les filtres *trim* et *lower*.
- `password` : coche **Nullable** (un apprenant provisionné n'a pas encore de mot de passe).
- Onglet **Indexes** : `email` en *unique* (souvent déjà présent), `activation_token` en *btree*.

### `course`

| Champ | Type | Options |
|---|---|---|
| `slug` | text | Filtres *trim*, *lower* ; index *unique* |
| `title` | text | |
| `description` | text | |

### `module`

| Champ | Type | Options |
|---|---|---|
| `course_id` | Table Reference → `course` | |
| `position` | integer | |
| `title` | text | |
| `content` | text | Markdown |

Index *btree* sur (`course_id`, `position`).

### `enrollment`

| Champ | Type | Options |
|---|---|---|
| `user_id` | Table Reference → `user` | |
| `course_id` | Table Reference → `course` | |
| `status` | enum (`active`, `completed`) | Défaut `active` |
| `enrolled_at` | timestamp | Défaut *now* |
| `completed_at` | timestamp | Nullable |
| `airtable_record_id` | text | Nullable |

Index **unique** sur (`user_id`, `course_id`) : un apprenant n'est inscrit qu'une fois à une
formation.

### `module_completion`

| Champ | Type | Options |
|---|---|---|
| `user_id` | Table Reference → `user` | |
| `module_id` | Table Reference → `module` | |
| `completed_at` | timestamp | Défaut *now* |

Index **unique** sur (`user_id`, `module_id`). C'est lui qui garantit qu'un double clic
ne crée pas deux completions.

## 2. Importer le contenu (seed)

1. Table `course` → **Import** → `seed/course.csv`. Vérifie que les `id` sont bien 1 et 2.
2. Table `module` → **Import** → `seed/module.csv`. `course_id` vaut 1 ou 2.
3. Ouvre un module : le champ `content` doit contenir plusieurs paragraphes (sauts de ligne
   conservés).

## 3. Variables d'environnement (**Settings → Environment Variables**)

| Nom | Valeur |
|---|---|
| `INTERNAL_KEY` | Une valeur longue et aléatoire. Génère-la avec `node -e "console.log(crypto.randomUUID())"`. Garde-la pour `.env.local`. |
| `FRONT_URL` | `http://localhost:3000` (on passera à l'URL Vercel en Task 10) |
| `MAKE_PROGRESS_WEBHOOK_URL` | Laisser **vide** pour l'instant (rempli en Task 8) |

## 4. La fonction `enrollment_progress` (**Library → Functions → Add Function**)

Elle calcule la progression (0 à 100, entier) d'un apprenant sur une formation. Trois
endpoints l'utilisent. Référence : `functions/enrollment_progress.xs`.

- **Inputs** : `user_id` (integer), `course_id` (integer).
- **Function Stack** :
  1. *Query All Records* `module`, filtre `course_id = input.course_id`, retour **Count** → `total`.
  2. *Query All Records* `module_completion`, avec un **Join** *inner* sur `module`
     (`module_completion.module_id = module.id`), filtres `module_completion.user_id =
     input.user_id` ET `module.course_id = input.course_id`, retour **Count** → `done`.
  3. *Create Variable* `progress` = `total > 0 ? round(done × 100 / total) : 0` (en entier).
- **Response** : `progress`.

## 5. API group `app` (**API → Add API Group**, nom `app`)

C'est l'API appelée par Next.js. Pour chaque endpoint : **Add API Endpoint** → *Custom
endpoint*, choisis le verbe et le chemin. « Auth : user » = active **Authentication** sur la
table `user`.

### `POST auth/login` (Auth : aucune) — `api/app/auth_login_post.xs`

- Inputs : `email` (email, filtres *trim*, *lower*), `password` (text).
1. *Get Record* `user` par `email` → `user`.
2. *Precondition* `user != null` ET `user.password != null`, type **Unauthorized** (401).
3. *Validate Password* (`input.password` contre `user.password`) → `is_valid`.
4. *Precondition* `is_valid`, type **Unauthorized**.
5. *Create Authentication Token* : table `user`, id `user.id`, expiration **604800** s (7 jours).
- Response : `{ authToken: token }`.

### `POST auth/activate` (Auth : aucune) — `api/app/auth_activate_post.xs`

- Inputs : `token` (text, *trim*), `password` (text).
1. *Precondition* longueur de `password` ≥ 8, type **Input Error** (400).
2. *Get Record* `user` par `activation_token` → `user`.
3. *Precondition* `user != null` ET `user.activation_expires_at > now`, type **Input Error**.
4. *Edit Record* `user` : `password` = input, `activation_token` = null,
   `activation_expires_at` = null.
5. *Create Authentication Token* (604800 s).
- Response : `{ authToken: token }`. L'apprenant est connecté dès l'activation.

### `GET auth/me` (Auth : user) — `api/app/auth_me_get.xs`

1. *Get Record* `user` par `id = auth.id`.
- Response : `{ id, email, first_name, last_name }` uniquement. **Ne renvoie jamais
  `password` ni `activation_token`.**

### `GET me/courses` (Auth : user) — `api/app/me_courses_get.xs`

1. *Query All Records* `enrollment` où `user_id = auth.id`, tri `enrolled_at` asc.
2. *Create Variable* `courses` = `[]`.
3. *For Each Loop* sur les inscriptions :
   - *Get Record* `course` par `id = enrollment.course_id`.
   - *Run function* `enrollment_progress` → `progress`.
   - *Update Variable* `courses` : ajoute `{ id, slug, title, description, progress, status }`
     (`status` vient de l'inscription).
- Response : `courses`.

### `GET courses/{slug}` (Auth : user) — `api/app/courses_slug_get.xs`

- Input : `slug` (text, *trim*, *lower*).
1. *Get Record* `course` par `slug`. *Precondition* non null, type **Not Found** (404).
2. *Query All Records* `enrollment` (user = auth.id, course = course.id), retour **Single**.
   *Precondition* non null, type **Access Denied** (403).
3. *Query All Records* `module` de la formation, tri `position` asc.
4. *Query All Records* `module_completion` où `user_id = auth.id`.
5. Boucle sur les modules : construis `{ id, position, title, content, completed }`, où
   `completed` = une completion existe pour ce module.
6. *Run function* `enrollment_progress`.
- Response : `{ id, slug, title, description, progress, status, modules }`.

### `POST modules/{module_id}/complete` (Auth : user) — `api/app/modules_complete_post.xs`

Le cœur du produit. Lis le fichier de référence en entier avant de commencer.

- Input : `module_id` (integer).
1. *Get Record* `module` → **Not Found** si absent.
2. Inscription de l'apprenant à la formation du module (retour **Single**) → **Access
   Denied** si absente.
3. Une completion existe-t-elle déjà ? (*Query All Records*, retour **Exists**) → `already_done`.
4. `created` = false. Si `!already_done` : dans un **Try / Catch**, *Add Record*
   `module_completion` puis `created` = true. Le *catch* ne fait rien : c'est le double clic
   rejeté par l'index unique.
5. *Run function* `enrollment_progress` → `progress`. `course_completed` = `progress >= 100`.
6. Si `course_completed` et inscription pas encore `completed` : *Edit Record*
   `enrollment` → `status = completed`, `completed_at = now`.
7. **Webhook Make**, seulement si `created` ET `enrollment.airtable_record_id != null` ET
   `MAKE_PROGRESS_WEBHOOK_URL` non vide : dans un **Try / Catch**, *API Request* POST vers
   `env.MAKE_PROGRESS_WEBHOOK_URL`, timeout 5 s, body
   `{ enrollment_airtable_record_id, progress, course_completed, completed_at: now }`.
   Le *catch* ne fait rien : **un échec de Make ne doit jamais faire échouer la requête de
   l'apprenant.**
- Response : `{ progress, course_completed }`.

## 6. API group `internal` (nom `internal`)

Appelée par Make et par les tests, jamais par le navigateur. Pas d'authentification Xano :
chaque endpoint vérifie le header `X-Internal-Key`.

En tête de **chaque** endpoint de ce groupe :

1. *Create Variable* `internal_key` = header `x-internal-key` de `env.$http_headers`
   (essaie aussi `X-Internal-Key` si null : la casse dépend du client).
2. *Precondition* `internal_key != null` ET `internal_key == env.INTERNAL_KEY`, type
   **Unauthorized** (401).

### `POST enrollments` — `api/internal/enrollments_post.xs`

- Inputs : `email` (email, *trim*, *lower*), `first_name`, `last_name`, `course_slug`
  (*trim*, *lower*), `airtable_record_id` (text, **optionnel**, nullable).
1. Clé interne (ci-dessus).
2. *Get Record* `course` par `slug` → **Not Found** si absent.
3. *Get Record* `user` par `email`. S'il est null : *Add Record* `user` (sans mot de passe).
4. Inscription existante (user + course, retour **Single**). Si null : *Add Record*
   `enrollment` (`status = active`, `airtable_record_id`). Sinon, si `airtable_record_id`
   est fourni : *Edit Record* pour le mettre à jour.
5. Si `airtable_record_id` est fourni : *Edit Record* `user` pour l'y écrire aussi.
6. Si `user.password` est null (compte pas encore activé) : *Create UUID* → token,
   *Edit Record* `user` (`activation_token`, `activation_expires_at = now + 7 days`), et
   `activation_url = env.FRONT_URL ~ "/activate?token=" ~ token`. Sinon `activation_url` = null.
- Response : `{ user_id, enrollment_id, activation_url }`.

Idempotent : rappeler l'endpoint ne crée ni user ni inscription en double. Il régénère
seulement le lien tant que le compte n'est pas activé.

### `POST test/reset` — `api/internal/test_reset_post.xs`

1. Clé interne.
2. *Get Record* `user` par email **`test@example.com` en dur** → **Not Found** si absent.
   Ne jamais rendre cet email paramétrable : l'endpoint ne doit toucher que le user de test.
3. Supprime toutes ses `module_completion` (boucle + *Delete Record*).
4. Remet ses inscriptions à `status = active`, `completed_at = null`.
- Response : `{ reset: true, deleted_completions: <nombre> }`.

## 7. Créer le user de test

Dans `requests.http`, remplis `@base` et `@internal` avec les URL des deux API groups
(visibles en haut de chaque groupe, de la forme `https://xxxx.xano.io/api:XXXX`) et
`@internalKey`. Puis :

1. Requête **1** (`enrollments`) → copie le token de l'`activation_url` renvoyée.
2. Requête **2** (`activate`) avec ce token et ton mot de passe de test (≥ 8 caractères).
3. Requête **3** (`login`) → tu reçois un `authToken`.

Ne commite pas `requests.http` une fois rempli (remets les `REMPLACER` avant tout commit).

## 8. Remplir `.env.local`

Copie `.env.example` en `.env.local` à la racine et remplis :

```
XANO_BASE_URL=<URL du groupe app>
XANO_INTERNAL_BASE_URL=<URL du groupe internal>
INTERNAL_KEY=<la même valeur que dans Xano>
E2E_EMAIL=test@example.com
E2E_PASSWORD=<le mot de passe choisi à l'étape 7>
```

## 9. Vérifier

```
pnpm test:contract
```

Attendu : **11 tests passent**. Le test remet le user de test à zéro avant et après.

Si un test échoue, corrige **dans Xano**, pas dans le code, sauf si c'est le spec qui est faux.
Les échecs les plus probables :

| Test en échec | Cause probable |
|---|---|
| Tous, dès le `beforeAll` (401) | `INTERNAL_KEY` différente entre Xano et `.env.local`, ou header mal lu. |
| « mauvais mot de passe → 401 » renvoie 403 | Precondition en *Access Denied* au lieu de *Unauthorized*. |
| « Invalid Xano response » (502) | La réponse n'a pas exactement les champs attendus (ex. `progress` absent, `status` manquant). |
| « idempotent » renvoie 500 au 2e appel | Le *Add Record* n'est pas dans un *Try / Catch*, ou la vérification « existe déjà » manque. |
| `position` ≠ `[1,2,3,4,5]` | Tri manquant ou import CSV incomplet. |
