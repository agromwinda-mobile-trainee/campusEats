import type { Sound } from "@/shared/types/api";

/** Réponse paginée cursor-style (DRF) ou équivalent */
export interface PaginatedResponse<T> {
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Entrée feed normalisée pour lecture UI */
export interface VideoItem {
  id: number;
  /** URI absolue prête pour expo-av `Video` `source.uri` */
  video_url: string;
  caption: string;
  username: string;
  views_count: number;
  likes_count: number;
  comments_count: number;
  created_at?: string;
  latitude?: number;
  longitude?: number;
  user?: { id: number; username: string; avatar?: string };
  /** GET /api/videos — champ son optionnel */
  sound?: Sound | null;
}
