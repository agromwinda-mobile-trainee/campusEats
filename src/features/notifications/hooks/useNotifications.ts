import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { notificationsApi } from "@/features/notifications/api/notificationsApi";
import type { AppNotification, CursorPaginatedResponse } from "@/shared/types/api";

const POLL_MS = 45_000;

export function useNotificationsList(options?: { pollWhileFocused?: boolean }) {
  const poll = options?.pollWhileFocused ?? true;
  return useInfiniteQuery({
    queryKey: ["notifications"],
    queryFn: ({ pageParam }) => notificationsApi.list(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: CursorPaginatedResponse<AppNotification>) => last.next ?? undefined,
    refetchInterval: poll ? POLL_MS : false,
  });
}

export function useNotificationActions() {
  const queryClient = useQueryClient();
  const markRead = useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
  const markAllRead = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
  return { markRead, markAllRead };
}
