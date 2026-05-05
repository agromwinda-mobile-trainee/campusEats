import { api } from "@/shared/api/client";
import { getCursorPage } from "@/shared/api/cursorRequest";
import type {
  CurrentUser,
  CursorPaginatedResponse,
  OffsetPaginatedResponse,
  User,
  UserPublicProfile,
  Video,
} from "@/shared/types/api";

/** Vidéo brute renvoyée par les listes utilisateur (doc §3.5) */
type RawVideoRow = {
  id: number;
  caption?: string;
  video_url?: string;
  video_file?: string;
  thumbnail_url?: string | null;
  username?: string;
  user?: number | { id?: number; username?: string; avatar?: string };
  likes_count?: number;
  comments_count?: number;
  views_count?: number;
  created_at?: string;
};

const normalizeVideoMinimal = (raw: RawVideoRow): Video => ({
  id: raw.id,
  caption: raw.caption ?? "",
  video_file: raw.video_url ?? raw.video_file ?? "",
  thumbnail_url: raw.thumbnail_url ?? undefined,
  likes_count: raw.likes_count ?? 0,
  comments_count: raw.comments_count ?? 0,
  views_count: raw.views_count,
  created_at: raw.created_at ?? "",
  user:
    typeof raw.user === "object" && raw.user
      ? {
          id: raw.user.id ?? 0,
          username: raw.user.username ?? "user",
          ...(raw.user.avatar ? { avatar: raw.user.avatar } : {}),
        }
      : raw.user !== undefined
        ? { id: raw.user as number, username: raw.username ?? "user" }
        : undefined,
});

/** Lit un entier positif depuis plusieurs clés possibles (snake_case / camelCase / stats imbriquées). */
function readPositiveInt(raw: Record<string, unknown>, keys: string[]): number | undefined {
  for (const k of keys) {
    const v = raw[k];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) return Math.floor(v);
    if (typeof v === "string" && /^\d+$/.test(v.trim())) return parseInt(v.trim(), 10);
  }
  return undefined;
}

function normalizeProfileCounts(raw: Record<string, unknown>): {
  followers_count: number;
  following_count: number;
  videos_count: number;
} {
  const nested =
    raw.stats && typeof raw.stats === "object" && raw.stats !== null
      ? (raw.stats as Record<string, unknown>)
      : undefined;

  const fromNested = (keys: string[]): number | undefined => {
    if (!nested) return undefined;
    return readPositiveInt(nested, keys);
  };

  const followersField = raw.followers;
  const followersOnlyIfNumber =
    typeof followersField === "number" && Number.isFinite(followersField)
      ? Math.floor(followersField as number)
      : undefined;

  const followers_count =
    readPositiveInt(raw, ["followers_count", "follower_count", "followersCount"]) ??
    followersOnlyIfNumber ??
    fromNested(["followers_count", "followers", "follower_count"]) ??
    0;

  const following_count =
    readPositiveInt(raw, ["following_count", "followingCount"]) ??
    fromNested(["following_count", "following"]) ??
    0;

  const videos_count =
    readPositiveInt(raw, ["videos_count", "videosCount", "video_count"]) ??
    fromNested(["videos_count", "videos"]) ??
    0;

  return { followers_count, following_count, videos_count };
}

function normalizeCurrentUserPayload(raw: Record<string, unknown>): CurrentUser {
  const base = raw as unknown as CurrentUser;
  const c = normalizeProfileCounts(raw);
  return {
    ...base,
    followers_count: c.followers_count,
    following_count: c.following_count,
    videos_count: c.videos_count,
  };
}

function normalizePublicProfilePayload(raw: Record<string, unknown>): UserPublicProfile {
  const base = raw as unknown as UserPublicProfile;
  const c = normalizeProfileCounts(raw);
  return {
    ...base,
    followers_count: c.followers_count,
    following_count: c.following_count,
    videos_count: c.videos_count,
  };
}

/** Réponses offset DRF : tolère `results` absent ou forme inattendue. */
function normalizeOffsetList<T>(raw: unknown): OffsetPaginatedResponse<T> {
  if (Array.isArray(raw)) {
    return { count: raw.length, next: null, previous: null, results: raw as T[] };
  }
  if (raw == null || typeof raw !== "object") {
    return { next: null, previous: null, results: [] };
  }
  const o = raw as Record<string, unknown>;
  const resultsRaw = o.results;
  const results = Array.isArray(resultsRaw) ? (resultsRaw as T[]) : [];
  const next = o.next;
  const previous = o.previous;
  return {
    count: typeof o.count === "number" ? o.count : results.length,
    next: typeof next === "string" && next.length > 0 ? next : null,
    previous: typeof previous === "string" && previous.length > 0 ? previous : null,
    results,
  };
}

export const usersApi = {
  /** GET /api/users/me */
  async getMe() {
    const res = await api.get<CurrentUser>(`/api/users/me`);
    return normalizeCurrentUserPayload(res.data as unknown as Record<string, unknown>);
  },

  /** PATCH /api/users/me — `avatar` : URL https, null ou "" pour effacer (doc API). */
  async patchMe(
    body: Partial<{
      username: string;
      bio: string;
      avatar: string | null;
    }>
  ) {
    const res = await api.patch<CurrentUser>(`/api/users/me`, body);
    return normalizeCurrentUserPayload(res.data as unknown as Record<string, unknown>);
  },

  /** POST /api/users/me/avatar — multipart, champs `avatar` ou `file` (image jpeg/png/webp, max 5 Mo côté serveur). */
  async uploadAvatar(localUri: string, options?: { fileName?: string; mimeType?: string }) {
    const name =
      options?.fileName ??
      (localUri.includes(".png") ? "avatar.png" : localUri.includes(".webp") ? "avatar.webp" : "avatar.jpg");
    const type =
      options?.mimeType ??
      (name.endsWith(".png")
        ? "image/png"
        : name.endsWith(".webp")
          ? "image/webp"
          : "image/jpeg");

    const form = new FormData();
    form.append("avatar", {
      uri: localUri,
      name,
      type,
    } as unknown as Blob);

    const res = await api.post<{ avatar: string }>(`/api/users/me/avatar`, form);
    return res.data.avatar;
  },

  /** GET /api/users/{id} — sans slash final */
  async getPublicProfile(userId: number) {
    const res = await api.get<UserPublicProfile>(`/api/users/${userId}`);
    return normalizePublicProfilePayload(res.data as unknown as Record<string, unknown>);
  },

  /** GET /api/users/{id}/videos — curseur */
  async getUserVideos(userId: number, pageParam?: string | null) {
    const data = await getCursorPage<CursorPaginatedResponse<RawVideoRow>>(
      `/api/users/${userId}/videos`,
      pageParam
    );
    return {
      ...data,
      results: data.results.map(normalizeVideoMinimal),
    };
  },

  /** GET /api/users/{id}/followers — offset (doc : count, next, previous, results) */
  async getFollowers(userId: number, pageParam?: string | null) {
    const initial =
      `/api/users/${userId}/followers?limit=30&offset=0` as const;
    const raw = await getCursorPage<unknown>(initial, pageParam);
    return normalizeOffsetList<User>(raw);
  },

  /** GET /api/users/{id}/following */
  async getFollowing(userId: number, pageParam?: string | null) {
    const initial =
      `/api/users/${userId}/following?limit=30&offset=0` as const;
    const raw = await getCursorPage<unknown>(initial, pageParam);
    return normalizeOffsetList<User>(raw);
  },

  async follow(userId: number) {
    await api.post(`/api/users/${userId}/follow`);
  },

  async unfollow(userId: number) {
    await api.delete(`/api/users/${userId}/follow`);
  },
};
