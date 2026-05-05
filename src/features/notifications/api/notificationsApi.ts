import { api } from "@/shared/api/client";
import { getCursorPage } from "@/shared/api/cursorRequest";
import type { AppNotification, CursorPaginatedResponse } from "@/shared/types/api";

export const notificationsApi = {
  async list(pageParam?: string | null) {
    return getCursorPage<CursorPaginatedResponse<AppNotification>>(`/api/notifications`, pageParam);
  },

  async getById(id: number) {
    const res = await api.get<AppNotification>(`/api/notifications/${id}`);
    return res.data;
  },

  async markRead(id: number) {
    await api.post(`/api/notifications/${id}/read`);
  },

  async markAllRead() {
    await api.post(`/api/notifications/read-all`);
  },
};
