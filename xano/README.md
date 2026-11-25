# Xano : backend du Mini Espace Apprenant

Xano est la **source de vérité** : users, formations, modules, inscriptions, progression,
authentification (JWT) et endpoints REST. Next.js l'appelle côté serveur uniquement.

Le backend est écrit en **XanoScript** dans ce dossier, versionné dans Git, et poussé vers
Xano avec le CLI officiel (`@xano/cli`, en devDependency). On ne clique pas dans Xano pour
construire : on y vérifie le résultat.

| Chemin | Rôle |
|---|---|
| `table/*.xs` | Les 5 tables (`user`, `course`, `module`, `enrollment`, `module_completion`). |
| `function/enrollment_progress.xs` | Calcul de la progression (0 à 100). |
| `function/require_internal_key.xs` | Vérifie le header `X-Internal-Key` de l'API `internal`. |
| `api/app/*.xs` | API appelée par Next.js. |
| `api/internal/*.xs` | API appelée par Make et les tests (header `X-Internal-Key`). |
| `seed/*.csv` | Les 2 formations et leurs 9 modules, à importer. |
| `requests.http` | Requêtes manuelles (extension VS Code « REST Client »). |

Éditeur : l'extension VS Code **XanoScript** (`xano.xanoscript`, éditeur vérifié Xano) donne
la coloration et la validation des `.xs`. Elle est recommandée dans `.vscode/extensions.json`.

---

## Mise en place (une seule fois)

### 1. Compte et workspace

Crée un compte sur xano.com (plan **Free**) et un workspace `mini-espace-apprenant`.
Le plan Free limite le débit de l'API : en cas d'erreur **429**, attends quelques secondes.

### 2. Connecter le CLI (dans ton terminal, pas via Claude)

```
pnpm exec xano auth
```

Le navigateur s'ouvre : connecte-toi, puis choisis ton instance et le workspace
`mini-espace-apprenant`. Le token est stocké dans `~/.xano/credentials.yaml`, hors du repo.
Vérifie avec `pnpm exec xano profile me`.

### 3. Pousser le backend

```
pnpm xano:push --dry-run    # aperçu des changements
pnpm xano:push              # applique (demande confirmation)
```

Le push est **additif** : il crée et met à jour, il ne supprime jamais. La table `user`
créée par défaut par Xano garde son champ `name`, qui est simplement inutilisé.

### 4. Variables d'environnement (dans Xano : **Settings → Environment Variables**)

Elles restent dans Xano, jamais dans Git.

| Nom | Valeur |
|---|---|
| `INTERNAL_KEY` | Valeur longue et aléatoire : `node -e "console.log(crypto.randomUUID())"`. La même dans `.env.local`. |
| `FRONT_URL` | `http://localhost:3000` (URL Vercel en Task 10) |
| `MAKE_PROGRESS_WEBHOOK_URL` | **Vide** pour l'instant (Task 8) |

### 5. Importer le contenu

1. Table `course` → **Import** → `seed/course.csv`. Les `id` doivent être 1 et 2.
2. Table `module` → **Import** → `seed/module.csv`.
3. Ouvre un module : `content` doit contenir plusieurs paragraphes.

### 6. Remplir `.env.local`

Copie `.env.example` en `.env.local`. Les URL des API groups sont affichées en haut de
chaque groupe dans Xano (`https://xxxx.xano.io/api:XXXX`).

```
XANO_BASE_URL=<URL du groupe app>
XANO_INTERNAL_BASE_URL=<URL du groupe internal>
INTERNAL_KEY=<la même valeur que dans Xano>
E2E_EMAIL=test@example.com
E2E_PASSWORD=<un mot de passe de test, 8 caractères minimum>
```

### 7. Créer le user de test et vérifier

```
pnpm xano:test-user     # enrollments + activate, avec E2E_PASSWORD
pnpm test:contract      # 16 tests contre le vrai Xano
```

---

## Ce que fait chaque endpoint

### API `app` (Next.js)

| Endpoint | Auth | Comportement |
|---|---|---|
| `POST auth/login` | — | Email normalisé. Email mal formé, mauvais email, mauvais mot de passe ou compte non activé → **401** (on ne révèle pas si l'email existe). Token valable 7 jours. |
| `POST auth/activate` | — | Mot de passe < 8 caractères, token inconnu ou expiré → **400**. Vide le token et renvoie un `authToken` : l'apprenant est connecté dès l'activation. |
| `GET auth/me` | user | `{ id, email, first_name, last_name }` uniquement. |
| `GET me/courses` | user | Formations de l'apprenant avec `progress` et `status`. |
| `GET courses/{slug}` | user | Slug inconnu → **404**, non inscrit → **403**. Modules triés par `position`, avec `completed`. |
| `POST modules/{id}/complete` | user | Idempotent. Double clic : l'index unique rejette le 2e insert, attrapé par un `try_catch` qui vérifie que la completion existe bien (sinon erreur). Passe l'inscription à `completed` à 100 %. Webhook Make seulement si la completion vient d'être créée, que l'inscription a un `airtable_record_id` et que l'URL est configurée ; un échec du webhook n'affecte jamais l'apprenant. |

### API `internal` (Make, tests)

Chaque endpoint commence par la fonction `require_internal_key` : header `X-Internal-Key` absent ou faux → **401**. Si `INTERNAL_KEY` n'est pas configurée dans Xano, tout est refusé.

| Endpoint | Comportement |
|---|---|
| `POST enrollments` | Refuse (500) si `FRONT_URL` n'est pas configurée. Crée ou retrouve l'user et l'inscription (idempotent). Tant que le compte n'est pas activé, génère un nouveau lien d'activation valable 7 jours (`activation_url`), sinon `null`. |
| `POST test/reset` | Remet à zéro **uniquement** `test@example.com` (email en dur, volontairement non paramétrable). |

## Modifier le backend

1. Modifie le `.xs` concerné.
2. Valide-le (extension VS Code, ou demande à Claude : MCP `xano_validate_xanoscript`).
3. `pnpm xano:push --dry-run`, puis `pnpm xano:push`.
4. `pnpm test:contract`.

Ne modifie pas un endpoint directement dans l'interface Xano : le prochain push l'écraserait.

## Dépannage

| Symptôme | Cause probable |
|---|---|
| `test:contract` échoue dès le `beforeAll` (401) | `INTERNAL_KEY` différente entre Xano et `.env.local`. |
| `Invalid Xano response` (502) | Une réponse n'a pas exactement les champs attendus par `src/lib/xano/schemas.ts`. |
| Push refusé | Vérifie `pnpm exec xano profile me` (bon workspace ?) et que le push CLI est autorisé sur le workspace. |
| `position` ≠ `[1,2,3,4,5]` | Import CSV des modules incomplet. |
