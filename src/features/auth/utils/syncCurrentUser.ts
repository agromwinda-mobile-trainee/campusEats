import { usersApi } from "@/features/users/api/usersApi";
import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import type { UserProfile } from "@/features/auth/hooks/useAuthStore";

export async function syncCurrentUserFromApi() {
  const me = await usersApi.getMe();
  const profile: UserProfile = {
    id: me.id,
    username: me.username,
    email: me.email,
    bio: me.bio,
    avatar: me.avatar,
    followers_count: me.followers_count ?? 0,
    following_count: me.following_count ?? 0,
    videos_count: me.videos_count ?? 0,
    is_following: false,
  };
  useAuthStore.getState().setUser(profile);
}
