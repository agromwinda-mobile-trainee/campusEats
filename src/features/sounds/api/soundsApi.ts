import { api } from "@/shared/api/client";
import { getCursorPage } from "@/shared/api/cursorRequest";
import type { CursorPaginatedResponse, Sound } from "@/shared/types/api";

export const soundsApi = {
  /** GET /api/sounds — liste paginée si volumineuse */
  async list(pageParam?: string | null) {
    return getCursorPage<CursorPaginatedResponse<Sound>>(`/api/sounds`, pageParam);
  },

  async getById(id: number) {
    const res = await api.get<Sound>(`/api/sounds/${id}`);
    return res.data;
  },

  /** POST /api/sounds — multipart title + file */
  async create(payload: { title: string; file: { uri: string; name: string; type: string } }) {
    const formData = new FormData();
    formData.append("title", payload.title);
    formData.append("file", {
      uri: payload.file.uri,
      name: payload.file.name,
      type: payload.file.type,
    } as unknown as Blob);
    const res = await api.post<Sound>(`/api/sounds`, formData);
    return res.data;
  },
};
