import { useVideosFeed } from "@/features/feed/hooks/useVideosFeed";

/** @deprecated Utiliser `useVideosFeed({ kind: "latest" })` */
export const useInfiniteVideos = () => useVideosFeed({ kind: "latest" });
