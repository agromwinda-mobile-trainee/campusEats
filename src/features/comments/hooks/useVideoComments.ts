import { useInfiniteQuery } from "@tanstack/react-query";

import { commentsApi } from "@/features/comments/api/commentsApi";
import type { CursorPaginatedResponse, VideoComment } from "@/shared/types/api";

export function useVideoComments(videoId: number | null) {
  return useInfiniteQuery({
    queryKey: ["video-comments", videoId],
    queryFn: ({ pageParam }) => commentsApi.list(videoId!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: CursorPaginatedResponse<VideoComment>) => last.next ?? undefined,
    enabled: videoId != null,
  });
}
