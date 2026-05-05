import { useInfiniteQuery } from "@tanstack/react-query";

import { videoService } from "@/features/videos/api/videoService";

export const useNearbyVideos = (lat?: number, lng?: number) =>
  useInfiniteQuery({
    queryKey: ["videos", "nearby", lat, lng],
    enabled: lat !== undefined && lng !== undefined,
    queryFn: ({ pageParam }) =>
      pageParam
        ? videoService.listVideos(pageParam)
        : videoService.listNearbyVideos(lat as number, lng as number, 5),
    getNextPageParam: (lastPage) => lastPage.next,
    initialPageParam: undefined as string | undefined,
  });
