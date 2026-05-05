import { api } from "@/shared/api/client";
import type { SearchResponse, SearchResultType } from "@/shared/types/api";

export const searchApi = {
  /** GET /api/search?q=&type= */
  async search(q: string, type: SearchResultType = "all") {
    const params = new URLSearchParams({ q });
    if (type !== "all") params.set("type", type);
    const res = await api.get<SearchResponse>(`/api/search?${params.toString()}`);
    return res.data;
  },
};
