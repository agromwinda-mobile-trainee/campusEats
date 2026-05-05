import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { interactionService } from "@/features/interactions/api/interactionService";
import { VideoCommentsSheet } from "@/features/interactions/components/VideoCommentsSheet";
import { videoService } from "@/features/videos/api/videoService";
import { ScreenState } from "@/shared/ui/ScreenState";

export const VideoDetailScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const { id } = route.params;

  const [commentsOpen, setCommentsOpen] = useState(false);

  useEffect(() => {
    setCommentsOpen(false);
  }, [id]);

  const detailQuery = useQuery({
    queryKey: ["video-detail", id],
    queryFn: () => videoService.getVideoDetail(id),
    enabled: !!id,
  });

  const likeMutation = useMutation({
    mutationFn: () => interactionService.likeVideo(id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["video-detail", id] });
      const previous = queryClient.getQueryData(["video-detail", id]);
      queryClient.setQueryData(["video-detail", id], (old: any) =>
        old ? { ...old, likes_count: old.likes_count + 1 } : old
      );
      return { previous };
    },
    onError: (_e, _v, context) => {
      if (context?.previous) queryClient.setQueryData(["video-detail", id], context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["video-detail", id] }),
  });

  return (
    <View style={styles.container}>
      <ScreenState loading={detailQuery.isLoading} error={detailQuery.isError ? "Vidéo introuvable" : null}>
        <View style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>←</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Vidéo</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.content}>
          {detailQuery.data && (
            <View>
              <Text style={styles.username}>@{detailQuery.data.user?.username ?? "user"}</Text>
              <Text style={styles.caption}>{detailQuery.data.caption}</Text>

              <View style={styles.statsRow}>
                <Text style={styles.stats}>❤️ {detailQuery.data.likes_count} likes</Text>
              </View>

              <Pressable style={styles.likeButton} onPress={() => likeMutation.mutate()}>
                <Text style={styles.likeButtonText}>{likeMutation.isPending ? "..." : "❤️ J'aime"}</Text>
              </Pressable>

              <Pressable style={styles.commentsCta} onPress={() => setCommentsOpen(true)}>
                <Text style={styles.commentsCtaIcon}>💬</Text>
                <View style={styles.commentsCtaTextWrap}>
                  <Text style={styles.commentsCtaTitle}>Commentaires</Text>
                  <Text style={styles.commentsCtaSub}>
                    {detailQuery.data.comments_count} au total · ouvrir
                  </Text>
                </View>
                <Text style={styles.commentsCtaChevron}>›</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </ScreenState>

      <VideoCommentsSheet
        videoId={commentsOpen ? id : null}
        commentsCountHint={detailQuery.data?.comments_count}
        onClose={() => setCommentsOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 50,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1a",
  },
  backBtn: { width: 40 },
  backBtnText: { color: "#fff", fontSize: 24 },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "700" },
  placeholder: { width: 40 },
  content: { flex: 1, padding: 16 },
  username: { color: "#fe2c55", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  caption: { color: "#fff", fontSize: 15, lineHeight: 22, marginBottom: 16 },
  statsRow: { flexDirection: "row", marginBottom: 16 },
  stats: { color: "#888", fontSize: 14, marginRight: 16 },
  likeButton: {
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#fe2c55",
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 16,
  },
  likeButtonText: { color: "#fe2c55", fontSize: 16, fontWeight: "700" },
  commentsCta: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#121212",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#252525",
  },
  commentsCtaIcon: { fontSize: 22, marginRight: 12 },
  commentsCtaTextWrap: { flex: 1 },
  commentsCtaTitle: { color: "#fff", fontSize: 16, fontWeight: "800" },
  commentsCtaSub: { color: "#777", fontSize: 12, marginTop: 4, fontWeight: "600" },
  commentsCtaChevron: { color: "#555", fontSize: 28, fontWeight: "300" },
});
