import { api } from "@/shared/api/client";
import { API_BASE_URL } from "@/shared/config/env";
import type { Sound } from "@/shared/types/api";
import type { PaginatedResponse, VideoItem } from "@/shared/types/video";

type RawVideoRow = {
  id: number;
  caption?: string;
  video_url?: string;
  video_file?: string;
  username?: string;
  user?: number | { id?: number; username?: string; avatar?: string };
  views_count?: number;
  likes_count?: number;
  comments_count?: number;
  created_at?: string;
  latitude?: string | number;
  longitude?: string | number;
  sound?: Sound | null;
};

/** Si `video_url` est relatif, préfixe avec la base API sans double slash */
export function toAbsoluteMediaUrl(
  videoUrl: string | undefined | null,
  baseUrl: string = API_BASE_URL
): string | null {
  if (videoUrl == null || typeof videoUrl !== "string") return null;
  const trimmed = videoUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = baseUrl.replace(/\/$/, "");
  const path = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${base}${path}`;
}

/** Avatar dans le feed / lecteur : photo du `user` dans la vidéo, sinon avatar du compte connecté si c’est sa vidéo, sinon placeholder. */
export function resolveVideoAuthorAvatarUri(
  item: VideoItem,
  options?: { currentUserId?: number; currentUserAvatar?: string | null }
): string {
  const fallback = `https://i.pravatar.cc/150?u=${encodeURIComponent(item.username)}`;
  const { currentUserId, currentUserAvatar } = options ?? {};
  if (
    currentUserId != null &&
    item.user?.id === currentUserId &&
    currentUserAvatar
  ) {
    const abs = toAbsoluteMediaUrl(currentUserAvatar);
    if (abs) return abs;
  }
  if (item.user?.avatar) {
    const abs = toAbsoluteMediaUrl(item.user.avatar);
    if (abs) return abs;
  }
  return fallback;
}

export function normalizeVideoRow(raw: RawVideoRow): VideoItem | null {
  const absolute = toAbsoluteMediaUrl(raw.video_url ?? raw.video_file ?? null, API_BASE_URL);
  if (!absolute) return null;

  let username = raw.username ?? "anonymous";
  let userId: number | undefined;
  let userAvatar: string | undefined;
  if (typeof raw.user === "number") {
    userId = raw.user;
  } else if (raw.user && typeof raw.user === "object") {
    userId = raw.user.id;
    if (raw.user.username) username = raw.user.username;
    if (raw.user.avatar) userAvatar = raw.user.avatar;
  }

  return {
    id: raw.id,
    video_url: absolute,
    caption: raw.caption ?? "",
    username,
    views_count: raw.views_count ?? 0,
    likes_count: raw.likes_count ?? 0,
    comments_count: raw.comments_count ?? 0,
    created_at: raw.created_at,
    latitude: raw.latitude !== undefined ? Number(raw.latitude) : undefined,
    longitude: raw.longitude !== undefined ? Number(raw.longitude) : undefined,
    user:
      userId !== undefined
        ? {
            id: userId,
            username,
            ...(userAvatar ? { avatar: userAvatar } : {}),
          }
        : undefined,
    sound: raw.sound ?? undefined,
  };
}

function normalizePaginatedPayload(data: unknown): PaginatedResponse<VideoItem> {
  if (Array.isArray(data)) {
    const results = data.map((row) => normalizeVideoRow(row as RawVideoRow)).filter(Boolean) as VideoItem[];
    return { next: null, previous: null, results };
  }

  const obj = data as Partial<PaginatedResponse<RawVideoRow>> & { results?: RawVideoRow[] };
  const rawResults = Array.isArray(obj.results) ? obj.results : [];
  const results = rawResults
    .map((row) => normalizeVideoRow(row))
    .filter(Boolean) as VideoItem[];

  return {
    next: obj.next ?? null,
    previous: obj.previous ?? null,
    results,
  };
}

/**
 * Feeds GET `/api/videos` :
 * - sans `feed` : chronologique inverse
 * - `trending`, `for_you`, `following` (auth pour suivis)
 * - `nearby` : route dédiée existante
 */
export type VideosFetchKind =
  | "latest"
  | "trending"
  | "for_you"
  | "following"
  | "nearby";

export async function fetchVideos(params: {
  pageParam?: string;
  kind: VideosFetchKind;
  nearby?: { lat: number; lng: number; radiusKm?: number };
}): Promise<PaginatedResponse<VideoItem>> {
  let url: string;

  if (params.pageParam) {
    url = params.pageParam;
  } else if (params.kind === "nearby" && params.nearby) {
    const r = params.nearby.radiusKm ?? 3;
    url = `/api/videos/nearby?lat=${params.nearby.lat}&lng=${params.nearby.lng}&radius_km=${r}`;
  } else if (params.kind === "trending") {
    url = `/api/videos?feed=trending`;
  } else if (params.kind === "for_you") {
    url = `/api/videos?feed=for_you`;
  } else if (params.kind === "following") {
    url = `/api/videos?feed=following`;
  } else {
    url = `/api/videos`;
  }

  const response = await api.get<unknown>(url);
  return normalizePaginatedPayload(response.data);
}
