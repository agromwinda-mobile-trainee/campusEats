import type { Video } from "@/shared/types/api";

/** Pour ouvrir le flux « vidéos de X » : identifie l’auteur depuis `user` ou `user_id`. */
export function resolveVideoOwner(v: Video): { userId: number; username: string } | null {
  const extended = v as Video & { user_id?: number };
  const u = v.user;
  if (typeof u === "number" && Number.isFinite(u)) {
    return { userId: u, username: "user" };
  }
  if (u && typeof u === "object" && typeof u.id === "number") {
    return { userId: u.id, username: u.username ?? "user" };
  }
  if (typeof extended.user_id === "number" && Number.isFinite(extended.user_id)) {
    return { userId: extended.user_id, username: "user" };
  }
  return null;
}
