export interface CursorPaginatedResponse<T> {
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Pagination type DRF / limite-offset avec `next` souvent en URL absolue */
export interface OffsetPaginatedResponse<T> {
  count?: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface User {
  id: number;
  username: string;
  email?: string;
  /** Présent sur certaines listes / détails vidéo (doc médias). */
  avatar?: string;
}

export interface Sound {
  id: number;
  title: string;
  file: string;
  created_at: string;
}

export interface VideoComment {
  id: number;
  /** Selon backend */
  content?: string;
  text?: string;
  user?: User;
  /** Variante courante côté API */
  author?: User;
  user_id?: number;
  username?: string;
  created_at: string;
}

export interface Video {
  id: number;
  caption: string;
  /** URL de lecture ; alias API `video_url` (§3.5) mappé ici côté client */
  video_file: string;
  /** GET /api/users/{id}/videos — optionnel */
  thumbnail_url?: string | null;
  likes_count: number;
  comments_count: number;
  /** Présent sur les listes profil (§3.5) */
  views_count?: number;
  latitude?: number;
  longitude?: number;
  created_at: string;
  user?: User;
  sound?: Sound | null;
}

/** GET /api/bookmarks — ligne paginée (curseur) */
export interface BookmarkRow {
  id: number;
  video: Video;
  created_at: string;
}

export type NotificationKind = "like" | "comment" | "follow";

export interface AppNotification {
  id: number;
  kind: NotificationKind;
  actor?: number | null;
  actor_username?: string | null;
  video?: number | null;
  read_at: string | null;
  created_at: string;
}

export interface SearchResponse {
  query: string;
  type: string;
  users: User[];
  videos: Video[];
}

export type SearchResultType = "all" | "users" | "videos";

/** GET/POST /api/reviews — lieu + note (doc API 4.2) */
export interface Review {
  id: number;
  place_name: string;
  rating: number;
  comment?: string;
  media?: string;
  latitude?: string | number;
  longitude?: string | number;
  created_at: string;
  /** Réponse API : id utilisateur */
  user?: number | User;
  username?: string;
}

export interface ApiErrorPayload {
  message: string;
  status: number;
  details?: unknown;
}

/** GET /api/users/me — profil connecté (doc §3.1) */
export interface CurrentUser extends User {
  email?: string;
  bio?: string;
  avatar?: string;
  followers_count?: number;
  following_count?: number;
  videos_count?: number;
  created_at?: string;
  /** Doc API : chaînes décimales */
  latitude?: string;
  longitude?: string;
}

/** GET /api/users/{id} — profil public */
export interface UserPublicProfile extends User {
  bio?: string;
  avatar?: string;
  followers_count: number;
  following_count: number;
  videos_count: number;
  /** Nom API recommandé */
  is_followed_by_me?: boolean;
  /** Compat ancienne API */
  is_following?: boolean;
}
