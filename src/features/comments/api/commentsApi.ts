import { api } from "@/shared/api/client";
import { getCursorPage } from "@/shared/api/cursorRequest";
import type { CursorPaginatedResponse, VideoComment } from "@/shared/types/api";

export const commentsApi = {
  /** GET /api/videos/{id}/comments — pagination curseur (`next` = URL absolue) */
  async list(videoId: number, pageParam?: string | null) {
    return getCursorPage<CursorPaginatedResponse<VideoComment>>(
      `/api/videos/${videoId}/comments`,
      pageParam
    );
  },

  /** POST /api/videos/{id}/comment — corps JSON `{ "text": "..." }` */
  async create(videoId: number, text: string) {
    const res = await api.post<VideoComment>(`/api/videos/${videoId}/comment`, { text });
    return res.data;
  },

  async remove(videoId: number, commentId: number) {
    await api.delete(`/api/videos/${videoId}/comment/${commentId}`);
  },
};
