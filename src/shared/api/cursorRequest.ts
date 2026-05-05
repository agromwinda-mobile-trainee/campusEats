import { api } from "@/shared/api/client";

/**
 * GET pour pagination curseur : `pageParam` est l’URL absolue renvoyée dans `next`,
 * sinon `initialPath` (chemin relatif commençant par `/api/...`, sans slash final inutile).
 */
export async function getCursorPage<T>(initialPath: string, pageParam?: string | null) {
  const url = pageParam && pageParam.length > 0 ? pageParam : initialPath;
  const res = await api.get<T>(url);
  return res.data;
}
