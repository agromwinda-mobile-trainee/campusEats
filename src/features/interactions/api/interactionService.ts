import { api } from "@/shared/api/client";
import { commentsApi } from "@/features/comments/api/commentsApi";
import { usersApi } from "@/features/users/api/usersApi";

/** @deprecated préférer commentsApi / usersApi directement — conservé pour compat imports existants */
export const interactionService = {
  async likeVideo(videoId: number) {
    await api.post(`/api/videos/${videoId}/like`);
  },
  async unlikeVideo(videoId: number) {
    await api.delete(`/api/videos/${videoId}/like`);
  },
  async commentVideo(videoId: number, text: string) {
    return commentsApi.create(videoId, text);
  },
  async deleteComment(videoId: number, commentId: number) {
    return commentsApi.remove(videoId, commentId);
  },
  async getComments(videoId: number, pageParam?: string | null) {
    return commentsApi.list(videoId, pageParam);
  },
  async followUser(userId: number) {
    return usersApi.follow(userId);
  },
  async unfollowUser(userId: number) {
    return usersApi.unfollow(userId);
  },
  async getUserProfile(userId: number) {
    return usersApi.getPublicProfile(userId);
  },
  async getUserVideos(userId: number, pageParam?: string | null) {
    return usersApi.getUserVideos(userId, pageParam);
  },
  async getUserFollowers(userId: number, pageParam?: string | null) {
    return usersApi.getFollowers(userId, pageParam);
  },
  async getUserFollowing(userId: number, pageParam?: string | null) {
    return usersApi.getFollowing(userId, pageParam);
  },
};
