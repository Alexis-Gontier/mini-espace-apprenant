# Airtable : base « Back-office Academy »

Airtable sert de **back-office aux équipes ops** : le pipeline des candidats et le suivi
de leur progression. Les ops n'accèdent jamais à Xano. Make relie les deux (Task 8).

La base est créée **par script**, avec l'API Airtable : tables, champs et exemples.
Trois réglages ne sont pas disponibles dans l'API : le bouton, les vues et le lien à
valeur unique. Ils se font en clics (étape 4).

## Structure

### Table `Formations`

| Champ | Type | Note |
|---|---|---|
| Nom | Texte (champ principal) | |
| Slug | Texte | **Identique** à `course.slug` dans Xano. |

### Table `Candidats`

| Champ | Type | Qui l'écrit |
|---|---|---|
| Email | Email (champ principal) | ops |
| Prénom, Nom | Texte | ops |
| Formation | Lien vers `Formations`, **une seule valeur** | ops |
| Slug | Lookup de `Formation → Slug` | automatique |
| Statut | Sélection : `Lead` / `Dossier` / `Inscrit` | ops |
| Xano user id | Nombre entier | Make, scénario 1 |
| Progression | Pourcentage, 0 décimale | Make, scénario 2 (`progress / 100`) |
| Dernière activité | Date avec heure (Europe/Paris, 24 h) | Make, scénario 2 |
| Date d'inscription | Date | Make, scénario 1 |
| Erreur de synchro | Texte long | Make, en cas d'échec |
| Provisionner | Bouton → Open URL | ops (clic) |

### Vues de `Candidats`

| Vue | Filtre | Tri |
|---|---|---|
| `À provisionner` | Statut = `Inscrit` **et** Xano user id vide | — |
| `Suivi progression` | Statut = `Inscrit` | Dernière activité, la plus récente en premier |

Quand Make écrit `Xano user id`, le record **sort** de la vue `À provisionner`. Un second
clic ne provisionne donc rien : pas de doublon, pas de boucle.

---

## Mise en place

### 1. Token de création (temporaire)

Dans Airtable : **avatar → Builder hub → Personal access tokens → Create token**.

- Nom : `mini-espace-apprenant setup`.
- Scopes :
  - `schema.bases:write` et `schema.bases:read` ;
  - `data.records:write` et `data.records:read`.
- Access : ton **workspace**. La base n'existe pas encore : il faut le workspace pour la
  créer.

Le token n'est affiché qu'une fois. Copie-le.

### 2. Variables dans `.env.local`

```
AIRTABLE_SETUP_TOKEN=pat...
AIRTABLE_WORKSPACE_ID=wsp...
AIRTABLE_DEMO_EMAIL=<ton email : le candidat de démo recevra l'email de bienvenue>
AIRTABLE_DEMO_FIRST_NAME=<ton prénom>
AIRTABLE_DEMO_LAST_NAME=<ton nom>
```

L'id du workspace (`wsp…`) se trouve dans l'URL quand tu ouvres le workspace depuis la page
d'accueil d'Airtable.

### 3. Créer la base

```
pnpm airtable:setup
```

Le script crée la base, les 2 tables, tous les champs (sauf le bouton), puis 2 formations
et 3 candidats : un `Lead`, un `Dossier`, et toi en `Inscrit`. Il affiche l'id de la base :
ajoute `AIRTABLE_BASE_ID=app…` dans `.env.local`.

Si tu relances le script alors que `AIRTABLE_BASE_ID` est rempli, il refuse : cela évite de
créer une seconde base par erreur.

Si le script échoue après la création de la base, il affiche son id : supprime cette base
partielle dans Airtable avant de relancer.

### 4. Réglages en clics (table `Candidats`)

1. **Formation, une seule valeur** : clic sur l'en-tête du champ → **Edit field**,
   décoche **Allow linking to multiple records**, puis **Save**.
2. **Vue `À provisionner`** :
   1. **Grid view** (en bas à gauche) → **+ Create… → Grid** → nom `À provisionner`.
   2. **Filter** → `Statut` *is* `Inscrit`.
   3. **+ Add condition** → `Xano user id` *is empty*. Le lien entre les deux
      conditions doit être **and**.
3. **Vue `Suivi progression`** : nouvelle vue Grid `Suivi progression`.
   - **Filter** : `Statut` *is* `Inscrit`.
   - **Sort** : `Dernière activité`, *9 → 1* (la plus récente en premier).
4. **Bouton `Provisionner`** : **+** (nouveau champ) → type **Button**.
   - Nom : `Provisionner`.
   - Label : `Provisionner`.
   - Action : **Open URL**.
   - URL formula : `"<WEBHOOK_SC1>?record_id=" & RECORD_ID()`.

   `<WEBHOOK_SC1>` est l'URL du webhook du scénario Make 1. On la colle en **Task 8** :
   d'ici là, laisse le texte tel quel. Cette URL ne va jamais dans Git.

### 5. Vérifier

```
pnpm airtable:check
```

Les 6 lignes doivent être `OK`. La dernière vérifie que la vue `À provisionner` contient
**exactement** le candidat de démo.

### 6. Token pour Make (Task 8)

Crée un **second** token, celui que Make utilisera en Task 8 :

- Nom : `make`.
- Scopes :
  - `data.records:read` et `data.records:write` ;
  - `schema.bases:read`.
- Access : **uniquement** la base `Back-office Academy`.

Il se colle dans la connexion Airtable de Make, jamais dans Git.

Ensuite, **supprime le token de création** dans Builder hub et vide `AIRTABLE_SETUP_TOKEN`.
Il a des droits d'écriture sur le schéma de tout le workspace, et il ne sert plus. Pour
relancer `pnpm airtable:check` plus tard, mets le token `make` dans `AIRTABLE_TOKEN` : il
suffit pour cette vérification.
