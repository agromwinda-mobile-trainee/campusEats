import { api } from "@/shared/api/client";
import { getCursorPage } from "@/shared/api/cursorRequest";
import type { BookmarkRow, CursorPaginatedResponse } from "@/shared/types/api";

/** POST/DELETE /api/videos/{id}/bookmark (doc §2.8) */
export interface BookmarkToggleResponse {
  saved: boolean;
  removed?: boolean;
}

export const bookmarksApi = {
  /** GET /api/bookmarks — pagination curseur */
  async list(pageParam?: string | null) {
    return getCursorPage<CursorPaginatedResponse<BookmarkRow>>(`/api/bookmarks`, pageParam);
  },

  async add(videoId: number) {
    const res = await api.post<BookmarkToggleResponse>(`/api/videos/${videoId}/bookmark`);
    return res.data;
  },

  async remove(videoId: number) {
    const res = await api.delete<BookmarkToggleResponse>(`/api/videos/${videoId}/bookmark`);
    return res.data;
  },
};
