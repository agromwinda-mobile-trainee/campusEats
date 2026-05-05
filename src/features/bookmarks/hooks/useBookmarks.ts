import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { bookmarksApi } from "@/features/bookmarks/api/bookmarksApi";
import type { BookmarkRow, CursorPaginatedResponse } from "@/shared/types/api";

export function useBookmarksList() {
  return useInfiniteQuery({
    queryKey: ["bookmarks"],
    queryFn: ({ pageParam }) => bookmarksApi.list(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: CursorPaginatedResponse<BookmarkRow>) => last.next ?? undefined,
  });
}

export function useBookmarkMutations() {
  const queryClient = useQueryClient();
  const add = useMutation({
    mutationFn: (videoId: number) => bookmarksApi.add(videoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
    },
  });
  const remove = useMutation({
    mutationFn: (videoId: number) => bookmarksApi.remove(videoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
    },
  });
  return { add, remove };
}
