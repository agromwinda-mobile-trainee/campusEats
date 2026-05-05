import { useInfiniteQuery } from "@tanstack/react-query";

import { fetchVideos, VideosFetchKind } from "@/features/feed/api/videos.api";
import type { PaginatedResponse, VideoItem } from "@/shared/types/video";

export function getVideosFeedQueryKey(params: {
  kind: VideosFetchKind;
  nearby?: { lat: number; lng: number; radiusKm?: number };
}) {
  if (params.kind === "nearby" && params.nearby) {
    const r = params.nearby.radiusKm ?? 3;
    return ["videos-feed", "nearby", params.nearby.lat, params.nearby.lng, r] as const;
  }
  return ["videos-feed", params.kind] as const;
}

export type UseVideosFeedOptions =
  | { kind: Exclude<VideosFetchKind, "nearby"> }
  | {
      kind: "nearby";
      latitude?: number;
      longitude?: number;
      radiusKm?: number;
    };

export function useVideosFeed(options: UseVideosFeedOptions) {
  const nearbyEnabled =
    options.kind === "nearby" &&
    options.latitude !== undefined &&
    options.longitude !== undefined;

  const queryKey =
    options.kind === "nearby" && nearbyEnabled
      ? getVideosFeedQueryKey({
          kind: "nearby",
          nearby: {
            lat: options.latitude as number,
            lng: options.longitude as number,
            radiusKm: options.radiusKm,
          },
        })
      : options.kind === "nearby"
        ? getVideosFeedQueryKey({ kind: "nearby" })
        : getVideosFeedQueryKey({ kind: options.kind });

  const enabled = options.kind !== "nearby" || nearbyEnabled;

  const query = useInfiniteQuery({
    queryKey: [...queryKey],
    enabled,
    queryFn: ({ pageParam }) =>
      fetchVideos({
        pageParam,
        kind: options.kind,
        nearby:
          options.kind === "nearby" && nearbyEnabled
            ? {
                lat: options.latitude!,
                lng: options.longitude!,
                radiusKm: options.radiusKm,
              }
            : undefined,
      }),
    getNextPageParam: (lastPage: PaginatedResponse<VideoItem>) => lastPage.next ?? undefined,
    initialPageParam: undefined as string | undefined,
  });

  return { ...query, feedQueryKey: queryKey };
}
