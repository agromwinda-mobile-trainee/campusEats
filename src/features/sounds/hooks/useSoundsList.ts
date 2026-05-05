import { useInfiniteQuery } from "@tanstack/react-query";

import { soundsApi } from "@/features/sounds/api/soundsApi";
import type { CursorPaginatedResponse, Sound } from "@/shared/types/api";

export function useSoundsList() {
  return useInfiniteQuery({
    queryKey: ["sounds"],
    queryFn: ({ pageParam }) => soundsApi.list(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: CursorPaginatedResponse<Sound>) => last.next ?? undefined,
  });
}
