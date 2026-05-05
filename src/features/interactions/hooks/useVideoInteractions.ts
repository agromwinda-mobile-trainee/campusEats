import { useMutation, useQueryClient } from "@tanstack/react-query";

import { commentsApi } from "@/features/comments/api/commentsApi";
import { interactionService } from "@/features/interactions/api/interactionService";

export const useLikeVideo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: interactionService.likeVideo,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["videos-feed"] }),
  });
};

export const useCommentVideo = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ videoId, text }: { videoId: number; text: string }) =>
      commentsApi.create(videoId, text),
    onSuccess: (_data, { videoId }) => {
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
      queryClient.invalidateQueries({ queryKey: ["video-detail", videoId] });
      queryClient.invalidateQueries({ queryKey: ["video-comments", videoId] });
    },
  });
};
