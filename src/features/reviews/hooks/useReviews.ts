import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { reviewService } from "@/features/reviews/api/reviewService";

export const useReviews = () =>
  useInfiniteQuery({
    queryKey: ["reviews"],
    queryFn: ({ pageParam }) => reviewService.listReviews(pageParam),
    getNextPageParam: (lastPage) => lastPage.next,
    initialPageParam: undefined as string | undefined,
  });

export const useCreateReview = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: reviewService.createReview,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["reviews"] }),
  });
};
