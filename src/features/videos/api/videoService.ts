import { api } from "@/shared/api/client";
import { CursorPaginatedResponse, Sound, Video } from "@/shared/types/api";
import { AxiosError } from "axios";

const formatCoordinate = (value: number) => {
  // Keep coordinates precise enough while staying within strict backend max_digits limits.
  return value.toFixed(4);
};

type RawVideo = {
  id: number;
  caption: string;
  video_url?: string;
  video_file?: string;
  likes_count?: number;
  comments_count?: number;
  latitude?: string | number;
  longitude?: string | number;
  created_at: string;
  user?: number;
  username?: string;
  sound?: Sound | null;
};

const normalizeVideo = (raw: RawVideo): Video => ({
  id: raw.id,
  caption: raw.caption,
  video_file: raw.video_url ?? raw.video_file ?? "",
  likes_count: raw.likes_count ?? 0,
  comments_count: raw.comments_count ?? 0,
  latitude: raw.latitude !== undefined ? Number(raw.latitude) : undefined,
  longitude: raw.longitude !== undefined ? Number(raw.longitude) : undefined,
  created_at: raw.created_at,
  sound: raw.sound ?? undefined,
  user:
    raw.user !== undefined
      ? {
          id: raw.user,
          username: raw.username ?? "anonymous",
        }
      : undefined,
});

export const videoService = {
  async listVideos(cursor?: string) {
    const response = await api.get<CursorPaginatedResponse<RawVideo>>(cursor ?? "/api/videos");
    return {
      ...response.data,
      results: response.data.results.map(normalizeVideo),
    };
  },
  async listNearbyVideos(lat: number, lng: number, radiusKm = 3) {
    const response = await api.get<CursorPaginatedResponse<RawVideo>>(
      `/api/videos/nearby?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`
    );
    return {
      ...response.data,
      results: response.data.results.map(normalizeVideo),
    };
  },
  async getVideoDetail(id: number) {
    const response = await api.get<RawVideo>(`/api/videos/${id}`);
    return normalizeVideo(response.data);
  },
  async createVideo(payload: {
    caption: string;
    latitude?: number;
    longitude?: number;
    /** Identifiant du son (GET /api/sounds), optionnel */
    soundId?: number;
    video: { uri: string; name: string; type: string };
  }) {
    const buildFormData = (fileField: "video_url" | "video_file" | "video" | "file") => {
      const formData = new FormData();
      formData.append("caption", payload.caption);
      if (payload.latitude !== undefined) formData.append("latitude", formatCoordinate(payload.latitude));
      if (payload.longitude !== undefined) formData.append("longitude", formatCoordinate(payload.longitude));
      if (payload.soundId != null) formData.append("sound", String(payload.soundId));
      formData.append(fileField, {
        uri: payload.video.uri,
        name: payload.video.name,
        type: payload.video.type,
      } as any);
      return formData;
    };

    const attempt = async (fileField: "video_url" | "video_file" | "video" | "file") =>
      api.post<Video>("/api/videos", buildFormData(fileField));

    try {
      const response = await attempt("video_url");
      return normalizeVideo(response.data as RawVideo);
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status !== 400) {
        throw error;
      }
    }

    try {
      const response = await attempt("video_file");
      return normalizeVideo(response.data as RawVideo);
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status !== 400) {
        throw error;
      }
    }

    try {
      const response = await attempt("video");
      return normalizeVideo(response.data as RawVideo);
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status !== 400) {
        throw error;
      }
    }

    const fallbackResponse = await attempt("file");
    return normalizeVideo(fallbackResponse.data as RawVideo);
  },
};
