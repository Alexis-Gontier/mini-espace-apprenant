# Make : scénarios 1 (provisionnement) et 2 (remontée de progression)

Make relie le back-office Airtable à Xano. Next.js ne parle jamais à Make.

```
Airtable (bouton Provisionner) ──▶ Sc1 ──▶ Xano POST internal/enrollments ──▶ Airtable + email
Xano (module terminé)          ──▶ Sc2 ──▶ Airtable (Progression, Dernière activité)
```

Les deux scénarios sont **instantanés** : un Custom webhook les déclenche. Aucune
planification.

Le polling (`Watch records`) est écarté. Son intervalle minimum est de 15 min en free et il
consomme environ 2 900 opérations par mois, au-delà du quota.

Les deux scénarios ont été créés avec le serveur MCP Make (`scenario_create`). Ce guide
décrit chaque module, pour les relire ou les refaire à la main. On peut aussi les recréer
avec **Import blueprint**, puis reconnecter les connexions et recoller l'URL Xano.

Les blueprints exportés sont dans `blueprints/`. Les URL de webhook, l'URL Xano et la clé
interne y sont remplacées par `"<REDACTED>"` ou par un placeholder `<…>`.

---

## 0. Connexions (une fois)

Dans Make : **Credentials → Add**. Aucune valeur ne va dans Git.

| Connexion | Type | Valeur |
|---|---|---|
| `Airtable make` | Airtable, *Personal Access Token* | Le token `make` d'`airtable/README.md`, étape 6 |
| `Xano internal` | HTTP, *API key* | Clé : `INTERNAL_KEY` de Xano. Placement : **Header**. Nom : `X-Internal-Key` |
| `Gmail` | Gmail (OAuth Google) | Ton compte Gmail, qui envoie l'email de bienvenue. Sur l'écran Google, coche **les deux** accès (lire et envoyer). Avec « envoyer » seul, le module échoue : `[403] Request had insufficient authentication scopes.` |

La clé interne vit dans une **connexion**, pas dans le module HTTP. Elle n'apparaît donc pas
dans le blueprint exporté.

---

## Scénario 1 : `Sc1 Provisionnement`

Déclencheur : le bouton `Provisionner` d'Airtable ouvre
`<WEBHOOK_SC1>?record_id=<id du record>` dans le navigateur.

### 1. Webhooks → Custom webhook

- **Add** → nom `sc1-provisionnement`.
- Copie l'URL : c'est `<WEBHOOK_SC1>`.
- Pour que Make apprenne la structure des données : clique sur **Redetermine data
  structure**, puis ouvre `<WEBHOOK_SC1>?record_id=rec00000000000000` dans le navigateur.
  Make voit alors le champ `record_id`.

### 2. Webhooks → Webhook response

- Status : `200`.
- Body : `Provisionnement lancé`.
- Header : `Content-Type` = `text/plain; charset=utf-8`. Sans lui, le navigateur affiche
  `lancÃ©`.

L'ops voit cette page après son clic. Elle répond tout de suite, avant l'appel à Xano, donc
même quand le filtre arrête le scénario.

### 3. Airtable → Get a record

- Connexion : `Airtable make`.
- Base : `Back-office Academy`. Table : `Candidats`.
- Record ID : `{{1.record_id}}`.

### Filtre entre 3 et 4 : `À provisionner`

Sur le lien (clic sur la clé à molette → **Set up a filter**) :

- `Statut` *Equal to* `Inscrit` ;
- **AND** `Xano user id` *Does not exist*.

C'est la même règle que la vue `À provisionner`. Un second clic sur un candidat déjà
provisionné s'arrête ici : pas de doublon, pas de boucle.

### 4. HTTP → Make a request

- Authentication type : **API key** → connexion `Xano internal`.
- URL : `<XANO_INTERNAL_BASE_URL>/enrollments` (la même valeur que dans `.env.local`).
- Method : `POST`.
- Body content type : `application/json`.
- Body input method : **Data structure**. Crée la structure `xano-enrollment`, avec 5 champs
  *Text* : `email`, `first_name`, `last_name`, `course_slug`, `airtable_record_id`.
  Make échappe alors les guillemets et accents tout seul.
- Valeurs :

  | Champ | Valeur |
  |---|---|
  | `email` | `{{lower(trim(3.Email))}}` |
  | `first_name` | ``{{3.`Prénom`}}`` (mappe le champ depuis le panneau : Make ajoute les backticks) |
  | `last_name` | `{{3.Nom}}` |
  | `course_slug` | `{{first(3.Slug)}}` |
  | `airtable_record_id` | `{{3.id}}` |

- Parse response : **Yes**.

Réponse attendue de Xano : `{ user_id, enrollment_id, activation_url }`. `activation_url`
vaut `null` si le compte est déjà activé.

### Gestion d'erreur du module 4

Clic droit sur le module 4 → **Add error handler** :

1. **Airtable → Update a record**, avec la connexion `Airtable make` :
   - table `Candidats`, Record ID `{{3.id}}` ;
   - `Erreur de synchro` : `{{formatDate(now; "DD/MM/YYYY HH:mm")}} : {{4.error.message}}`.
2. **Commit** : le run s'arrête proprement, et ce qui a été fait est gardé.

Cas couverts : slug absent (400) ou inconnu dans Xano (404), clé interne refusée (401),
`FRONT_URL` non réglé dans Xano (500), Xano injoignable.

### Autres gestions d'erreur

- **Module 3 (Get a record)** → error handler **Ignore**. Un `record_id` invalide arrête
  le run sans erreur. Il n'y a pas de record où écrire l'erreur.
- **Module 6 (Gmail)** → error handler :
  1. **Airtable → Update a record**, Record ID `{{3.id}}`, `Erreur de synchro` :
     `{{formatDate(now; "DD/MM/YYYY HH:mm")}} : email de bienvenue non envoyé : {{6.error.message}}`.
  2. **Commit**.

  Le candidat a alors son `Xano user id`, mais pas d'email. Pour renvoyer le lien, vide
  `Xano user id` et re-clique **Provisionner**.

### 5. Airtable → Update a record

- Table `Candidats`, Record ID `{{3.id}}`.
- `Xano user id` : `{{4.data.user_id}}`.
- `Date d'inscription` : `{{formatDate(now; "YYYY-MM-DD")}}`.
- `Erreur de synchro` : `{{emptystring}}`, pour effacer une erreur précédente.

Le record **sort** de la vue `À provisionner`.

### Filtre entre 5 et 6 : `Nouveau compte`

- `{{4.data.activation_url}}` *Exists*.

Si le compte est déjà activé, aucun email n'est envoyé. Le plan prévoyait un Router. Avec une
seule branche, un filtre suffit et fait la même chose.

### 6. Gmail → Send an email

- Connexion : `Gmail`.
- To : `{{lower(trim(3.Email))}}`.
- Subject : `Bienvenue sur votre Espace Apprenant`.
- Body type : **Raw HTML**. Content :

  ```html
  <p>Bonjour {{3.`Prénom`}},</p>
  <p>Votre inscription est confirmée. Activez votre accès en choisissant votre mot de passe :</p>
  <p><a href="{{4.data.activation_url}}">Activer mon compte</a></p>
  <p>Ce lien est valable 7 jours.</p>
  ```

### Réglages du scénario

- **Scheduling** : *Immediately as data arrives*.
- **Scenario settings → Sequential processing** : **Yes**. Un double clic sur
  `Provisionner` lancerait sinon 2 runs en parallèle. Les deux passeraient le filtre, et les
  deux appelleraient Xano : 2 emails, et le premier lien d'activation deviendrait invalide.
  En séquentiel, le second run voit `Xano user id` rempli et s'arrête au filtre.
- Active le scénario (**ON**).

---

## Scénario 2 : `Sc2 Progression`

Déclencheur : Xano, à chaque **nouveau** module terminé d'une inscription liée à Airtable
(`modules/{id}/complete`). Payload :

```json
{
  "enrollment_airtable_record_id": "rec…",
  "progress": 40,
  "course_completed": false,
  "completed_at": 1764086400000
}
```

### 1. Webhooks → Custom webhook

- **Add** → nom `sc2-progression`.
- Copie l'URL : c'est `<WEBHOOK_SC2>`.
- Structure : **Redetermine data structure**, puis envoie le payload ci-dessus :

  ```
  curl -X POST "<WEBHOOK_SC2>" -H "Content-Type: application/json" \
    -d '{"enrollment_airtable_record_id":"rec00000000000000","progress":40,"course_completed":false,"completed_at":1764086400000}'
  ```

### 2. Airtable → Update a record

- Connexion `Airtable make`, table `Candidats`.
- Record ID : `{{1.enrollment_airtable_record_id}}`.
- `Progression` : `{{1.progress / 100}}`. C'est un champ pourcentage : 0,4 s'affiche 40 %.
- `Dernière activité` : `{{now}}`.
- Error handler : **Ignore**. Si le record est supprimé, ou si Airtable répond 429, le run
  s'arrête sans erreur. La progression reste juste dans Xano, la source de vérité.

### Réglages du scénario

- **Scheduling** : *Immediately as data arrives*. Active le scénario.

---

## Brancher les URL

| URL | Où la coller |
|---|---|
| `<WEBHOOK_SC1>` | Formule du bouton `Provisionner` dans Airtable, à la place de `<WEBHOOK_SC1>` : `"https://hook…?record_id=" & RECORD_ID()` |
| `<WEBHOOK_SC2>` | Variable d'environnement Xano `MAKE_PROGRESS_WEBHOOK_URL` |

Dans Xano, règle aussi `FRONT_URL`. En local, c'est `http://localhost:3000`. L'URL Vercel
viendra en Task 10. Xano construit le lien d'activation à partir de cette variable.

---

## Vérification de bout en bout

1. Dans Airtable, clique **Provisionner** sur le candidat de démo.
   - Attendu : la page affiche `Provisionnement lancé`.
   - Attendu : `Xano user id` et `Date d'inscription` sont remplis, et le record sort de
     `À provisionner`.
   - Attendu : l'email arrive, et le lien `/activate` permet de choisir un mot de passe.
2. Connecte-toi, puis termine un module.
   - Attendu : `Progression` et `Dernière activité` sont mises à jour en moins de 10 s.
3. Re-clique **Provisionner**.
   - Attendu : le filtre `À provisionner` arrête le run. Rien n'est dupliqué, aucun email ne
     part.
4. Chemin d'erreur : sur un candidat de test (`Inscrit`, `Xano user id` vide), choisis une
   `Formation` dont le `Slug` n'existe pas dans Xano, puis clique **Provisionner**.
   - Attendu : `Erreur de synchro` contient la date et le message d'erreur de Xano.
   - Attendu : `Xano user id` reste vide.

Pour renvoyer un lien d'activation, vide `Xano user id` dans `Grid view`, puis re-clique
**Provisionner**. Tant que le compte n'est pas activé, Xano génère un nouveau lien.

## Exporter les blueprints

Pour chaque scénario : ouvre l'éditeur (**Edit**), puis **⋮** en haut à droite →
**Export blueprint**. Enregistre le fichier dans `make/blueprints/`. Ensuite :

1. Remplace toute URL de webhook Make, l'URL Xano et toute clé par `"<REDACTED>"`.
2. Vérifie :

   ```
   git grep -n "hook\.\|X-Internal-Key.*[a-f0-9]\{16\}" make/
   ```

   La commande ne doit rien renvoyer.
