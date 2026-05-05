import { useMutation, useQueryClient } from "@tanstack/react-query";

import { usersApi } from "@/features/users/api/usersApi";

export function useFollowUser(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (nextFollowing: boolean) =>
      nextFollowing ? usersApi.follow(userId) : usersApi.unfollow(userId),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["user-profile", userId] });
      queryClient.invalidateQueries({ queryKey: ["current-user"] });
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
    },
  });
}
