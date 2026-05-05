import { useQuery } from "@tanstack/react-query";

import { usersApi } from "@/features/users/api/usersApi";

export function useCurrentUser(enabled = true) {
  return useQuery({
    queryKey: ["current-user"],
    queryFn: () => usersApi.getMe(),
    enabled,
  });
}
