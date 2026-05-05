import { api } from "@/shared/api/client";
import { CursorPaginatedResponse, Review } from "@/shared/types/api";

/** Backend Django : max 9 chiffres au total pour lat/long — on borne à 5 décimales (~1 m). */
function coordinateToApiField(value: number): string {
  const rounded = Math.round(value * 100000) / 100000;
  let s = rounded.toFixed(5);
  if (s.includes(".")) {
    s = s.replace(/\.?0+$/, "");
  }
  return s;
}

export type CreateReviewPayload = {
  place_name: string;
  rating: number;
  comment?: string;
  media?: { uri: string; name: string; type: string };
  latitude?: number;
  longitude?: number;
};

export const reviewService = {
  async listReviews(cursor?: string) {
    const response = await api.get<CursorPaginatedResponse<Review>>(cursor ?? "/api/reviews");
    return response.data;
  },

  async createReview(payload: CreateReviewPayload) {
    const formData = new FormData();
    formData.append("place_name", payload.place_name.trim());
    formData.append("rating", String(payload.rating));
    if (payload.comment?.trim()) {
      formData.append("comment", payload.comment.trim());
    }
    if (payload.media) {
      formData.append("media", {
        uri: payload.media.uri,
        name: payload.media.name,
        type: payload.media.type,
      } as unknown as Blob);
    }
    if (payload.latitude !== undefined && Number.isFinite(payload.latitude)) {
      formData.append("latitude", coordinateToApiField(payload.latitude));
    }
    if (payload.longitude !== undefined && Number.isFinite(payload.longitude)) {
      formData.append("longitude", coordinateToApiField(payload.longitude));
    }

    const response = await api.post<Review>("/api/reviews", formData);
    return response.data;
  },
};
