# Référence API — Profils, social, favoris, sons, notifications (Campus Eats)

Document **aligné sur la spécification backend** fournie (profils, URLs médias, favoris, sons, notifications). Sert de contrat pour le client mobile et pour les évolutions côté `usersApi`, `bookmarksApi`, etc.

---

## Règle générale — URLs médias

**`avatar`**, **`video_url`**, **`thumbnail_url`** sont renvoyés en **URL absolue** lorsque la requête inclut un hôte (cas nominal : navigateur / client avec `Host` ou reverse-proxy).

---

## 2.8 Favoris (bookmark) sur une vidéo

| Méthode | Route | Auth |
|--------|--------|------|
| `POST` | `/api/videos/{id}/bookmark` | Oui — enregistrer |
| `DELETE` | `/api/videos/{id}/bookmark` | Oui — retirer |

**Réponses typiques**

```json
{ "saved": true }
```

```json
{ "saved": false, "removed": true }
```

---

## 3) Utilisateurs et social

### 3.1 Profil connecté — lecture

**`GET /api/users/me`** — Auth : **JWT (oui)**

Réponse (schéma cible) :

```json
{
  "id": 1,
  "username": "alice",
  "email": "alice@example.com",
  "bio": "food lover",
  "avatar": "https://…/media/avatars/alice.jpg",
  "followers_count": 12,
  "following_count": 5,
  "videos_count": 8,
  "created_at": "2026-01-01T10:00:00Z",
  "latitude": "48.856600",
  "longitude": "2.352200"
}
```

- Les **compteurs** sont alignés avec les agrégations en base (**même source** que les listes paginées).
- `latitude` / `longitude` : chaînes décimales (schéma doc) ; le client peut les parser en nombre si besoin.

### 3.2 Profil connecté — mise à jour

**`PATCH /api/users/me`** — Auth : **oui** — `Content-Type: application/json`  
Corps JSON **partiel** accepté :

| Champ | Effet |
|--------|--------|
| `username` | Nouveau pseudo ; **unicité insensible à la casse** ; **400** si déjà pris. |
| `bio` | Texte ou chaîne vide. |
| `avatar` | `null` ou `""` : efface fichier avatar et URL externe. Chaîne `https://...` ou `http://...` : enregistre une **URL externe** (`avatar_url`) et supprime un éventuel fichier uploadé (cas flux pré-signé). |

**Réponse** : objet complet **au même format** que `GET /api/users/me`.

### 3.3 Upload photo de profil (multipart)

**`POST /api/users/me/avatar`** — Auth : **oui**  
`Content-Type: multipart/form-data`

- Champs fichier acceptés : **`avatar`** ou **`file`** (une image).
- **Types MIME** : `image/jpeg`, `image/png`, `image/webp`
- **Taille max** : **5 Mo**

**Succès (200)** :

```json
{
  "avatar": "https://…/media/avatars/nouveau.jpg"
}
```

Le fichier stocké **remplace** tout fichier précédent, **réinitialise** `avatar_url` et met à jour le champ fichier avatar.

### 3.4 Profil public

**`GET /api/users/{id}`** — Auth : **non** (invité autorisé)

```json
{
  "id": 2,
  "username": "bob",
  "bio": null,
  "avatar": "https://…/media/avatars/bob.jpg",
  "followers_count": 10,
  "following_count": 3,
  "videos_count": 4,
  "is_followed_by_me": false
}
```

**`is_followed_by_me`**

- `false` si vous n’êtes **pas authentifié** ou si vous consultez **votre propre fiche**.
- `true` si vous êtes **abonné** à cet utilisateur.

### 3.5 Vidéos publiées d’un utilisateur (grille profil)

**`GET /api/users/{id}/videos`** — Auth : **non**  
Pagination : **curseur** (`next`, `previous`, `results`).

Chaque élément de `results` (contrat grille / type TikTok) :

```json
{
  "id": 10,
  "caption": "Plat du jour",
  "video_url": "https://…/media/videos/clip.mp4",
  "thumbnail_url": null,
  "likes_count": 4,
  "comments_count": 2,
  "views_count": 100,
  "created_at": "2026-04-29T08:30:00Z",
  "user": { "id": 2, "username": "bob" }
}
```

> Le client existant mappe encore `video_file` en interne si besoin ; la source API officielle est **`video_url`**.

### 3.6 Abonnés / abonnements

| Endpoint | Rôle |
|----------|------|
| `GET /api/users/{id}/followers` | Abonnés |
| `GET /api/users/{id}/following` | Abonnements |

- Auth : **non**
- Pagination : `{ count, next, previous, results }` — query **`limit`** (défaut **30**) et **`offset`**

Chaque entrée de `results` :

```json
{
  "id": 3,
  "username": "carol",
  "avatar": "https://…/media/avatars/carol.jpg"
}
```

### 3.7 Suivre / ne plus suivre

| Méthode | Route | Auth |
|--------|--------|------|
| `POST` | `/api/users/{id}/follow` | Oui — suivre (notification **« follow »** chez la cible si **nouvel** abonnement) |
| `DELETE` | `/api/users/{id}/follow` | Oui — ne plus suivre |

- **Interdit** de suivre son propre compte → **400**.

---

## Sons (catalogue audio)

| Méthode | Route | Auth / corps |
|--------|--------|----------------|
| `GET` | `/api/sounds` | Liste |
| `GET` | `/api/sounds/{id}` | Détail |
| `POST` | `/api/sounds` | **JWT** ; `multipart/form-data` : **`title`**, **`file`** |

Les fichiers sont exposés comme les autres médias (URL MinIO / média public selon config).

---

## 6) Favoris — liste globale

**`GET /api/bookmarks`** — Auth : **oui**  
Pagination : **curseur**

Chaque élément inclut la **vidéo complète** et la date d’enregistrement :

```json
{
  "id": 1,
  "created_at": "2026-05-03T10:00:00Z",
  "video": {}
}
```

(`video` : objet vidéo selon le schéma métier complet côté API.)

---

## 7) Notifications

| Méthode | Route | Description |
|--------|--------|----------------|
| `GET` | `/api/notifications` | Liste — **JWT**, pagination **curseur** |
| `GET` | `/api/notifications/{id}` | Détail |

**Types possibles (`kind`)** : `like`, `comment`, `follow`.

### 7.1 Marquer comme lue

**`POST /api/notifications/{id}/read`**

### 7.2 Tout marquer comme lu

**`POST /api/notifications/read-all`**

---

## Tableau récap — routes citées (hors auth login)

| Zone | Méthode | Route |
|------|---------|--------|
| Favori vidéo | `POST` / `DELETE` | `/api/videos/{id}/bookmark` |
| Moi | `GET` / `PATCH` | `/api/users/me` |
| Avatar fichier | `POST` | `/api/users/me/avatar` |
| Profil tiers | `GET` | `/api/users/{id}` |
| Vidéos user | `GET` | `/api/users/{id}/videos` |
| Followers / following | `GET` | `/api/users/{id}/followers`, `/following` |
| Follow | `POST` / `DELETE` | `/api/users/{id}/follow` |
| Sons | `GET` / `POST` | `/api/sounds`, `/api/sounds/{id}` |
| Bookmarks liste | `GET` | `/api/bookmarks` |
| Notifications | `GET` | `/api/notifications`, `/api/notifications/{id}` |
| Notif lue | `POST` | `/api/notifications/{id}/read`, `/api/notifications/read-all` |

---

## Prompt court (LLM / ticket backend)

> Respecter la doc : URLs médias absolues si Host présent ; **`GET/PATCH /users/me`** avec compteurs alignés BDD, `created_at`, `latitude`/`longitude` ; **`PATCH`** `avatar` null/vide = reset, URL http(s) = externe ; **`POST /users/me/avatar`** multipart `avatar`|`file`, max 5 Mo, JPEG/PNG/WebP ; **`GET /users/{id}`** public sans auth, **`is_followed_by_me`** selon règles invité/self/abonné ; **`GET .../videos`** curseur avec `video_url`, `thumbnail_url`, `views_count`, `user` ; followers/following **`count`+offset** ; follow self → 400 ; favoris **`POST/DELETE /videos/{id}/bookmark`** et réponses `{saved}` / `{saved,removed}` ; **`GET /bookmarks`** curseur avec `id`, `created_at`, `video` ; notifications curseur + **`read`** + **`read-all`** ; sons **`GET` liste/détail**, **`POST`** multipart création.

---

*Dernière synchro avec la spécification fournie par l’équipe — Campus Eats.*
