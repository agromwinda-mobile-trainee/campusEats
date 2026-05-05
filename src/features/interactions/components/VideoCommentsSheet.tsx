import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { interactionService } from "@/features/interactions/api/interactionService";
import { useCommentVideo } from "@/features/interactions/hooks/useVideoInteractions";
import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import type { User, VideoComment } from "@/shared/types/api";
import { flatListKeyboardDismissProps } from "@/shared/ui/keyboardDismiss";

type CommentRow = VideoComment & { user?: User | number };

/** L’API peut exposer l’auteur via `author`, `user`, `user_id`, ou `username` à la racine. */
function getCommentAuthor(item: CommentRow): { id: number | null; username: string } {
  const author = item.author;
  const u = item.user;

  if (author?.username) {
    return { id: author.id ?? null, username: author.username };
  }
  if (u && typeof u === "object" && u.username) {
    return { id: u.id ?? null, username: u.username };
  }
  if (typeof item.username === "string" && item.username.trim()) {
    const id =
      item.user_id ??
      (typeof u === "object" && u ? u.id : typeof u === "number" ? u : null);
    return { id: id ?? null, username: item.username.trim() };
  }
  if (typeof u === "number") {
    return { id: u, username: "Utilisateur" };
  }
  return { id: item.user_id ?? null, username: "Utilisateur" };
}

export interface VideoCommentsSheetProps {
  videoId: number | null;
  /** Affiché dans l’entête (ex. `comments_count` du feed). */
  commentsCountHint?: number;
  onClose: () => void;
}

function formatShortDate(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}

export const VideoCommentsSheet = ({
  videoId,
  commentsCountHint,
  onClose,
}: VideoCommentsSheetProps) => {
  const { height: windowH } = useWindowDimensions();
  const sheetMaxH = useMemo(() => Math.round(windowH * 0.72), [windowH]);
  const listMaxH = useMemo(() => Math.max(sheetMaxH - 140, 120), [sheetMaxH]);

  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const [draft, setDraft] = useState("");

  const commentsQuery = useInfiniteQuery({
    queryKey: ["video-comments", videoId],
    queryFn: ({ pageParam }) => interactionService.getComments(videoId!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: videoId != null,
  });

  const flatComments = useMemo(
    () => commentsQuery.data?.pages.flatMap((p) => p.results) ?? [],
    [commentsQuery.data?.pages]
  );

  const commentMutation = useCommentVideo();

  const deleteMutation = useMutation({
    mutationFn: ({ vid, commentId }: { vid: number; commentId: number }) =>
      interactionService.deleteComment(vid, commentId),
    onSuccess: (_d, { vid }) => {
      queryClient.invalidateQueries({ queryKey: ["video-comments", vid] });
      queryClient.invalidateQueries({ queryKey: ["video-detail", vid] });
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
    },
  });

  useEffect(() => {
    setDraft("");
  }, [videoId]);

  const sendComment = useCallback(() => {
    const text = draft.trim();
    if (!text || videoId == null || commentMutation.isPending) return;
    commentMutation.mutate(
      { videoId, text },
      { onSuccess: () => setDraft("") }
    );
  }, [draft, videoId, commentMutation]);

  const headerTitle =
    commentsCountHint != null ? `${commentsCountHint} commentaires` : "Commentaires";

  const visible = videoId != null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            Keyboard.dismiss();
            onClose();
          }}
          accessibilityRole="button"
        />
        <View style={[styles.sheet, { maxHeight: sheetMaxH, paddingBottom: insets.bottom || 12 }]}>
          <Pressable onPress={Keyboard.dismiss}>
            <View style={styles.handle} />

            <View style={styles.listHeader}>
              <Text style={styles.sheetTitle}>Commentaires</Text>
              <Text style={styles.sheetSubtitle}>{headerTitle}</Text>
            </View>
          </Pressable>

          <FlatList<VideoComment>
            style={{ maxHeight: listMaxH }}
            data={flatComments}
            keyExtractor={(item, index) =>
              item.id != null ? String(item.id) : `comment-${index}`
            }
            contentContainerStyle={styles.listContent}
            {...flatListKeyboardDismissProps}
            onEndReachedThreshold={0.35}
            onEndReached={() => {
              if (commentsQuery.hasNextPage && !commentsQuery.isFetchingNextPage) {
                commentsQuery.fetchNextPage();
              }
            }}
            ListEmptyComponent={
              commentsQuery.isLoading ? (
                <ActivityIndicator color="#fe2c55" style={styles.loader} />
              ) : (
                <Text style={styles.empty}>Soyez le premier à commenter.</Text>
              )
            }
            ListFooterComponent={
              commentsQuery.isFetchingNextPage ? (
                <ActivityIndicator color="#fe2c55" style={styles.footerLoader} />
              ) : null
            }
            renderItem={({ item }) => {
              const author = getCommentAuthor(item);
              const canDelete =
                author.id != null && user?.id != null && author.id === user.id;
              return (
                <View style={styles.commentRow}>
                  <View style={styles.commentBody}>
                    <View style={styles.commentMeta}>
                      <Text style={styles.commentUser}>@{author.username}</Text>
                      <Text style={styles.commentDate}>
                        {formatShortDate(item.created_at)}
                      </Text>
                    </View>
                    <Text style={styles.commentText}>
                      {item.content ?? item.text ?? ""}
                    </Text>
                  </View>
                  {canDelete ? (
                    <Pressable
                      hitSlop={10}
                      onPress={() =>
                        videoId != null &&
                        deleteMutation.mutate({ vid: videoId, commentId: item.id })
                      }
                      disabled={deleteMutation.isPending}
                    >
                      <Text style={styles.deleteIcon}>🗑️</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            }}
          />

          <View style={styles.inputRow}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Ajouter un commentaire…"
              placeholderTextColor="#555"
              style={styles.input}
              multiline
              maxLength={2000}
            />
            <Pressable
              style={[styles.sendBtn, !draft.trim() && styles.sendBtnDisabled]}
              onPress={sendComment}
              disabled={!draft.trim() || commentMutation.isPending}
            >
              <Text style={styles.sendBtnText}>
                {commentMutation.isPending ? "…" : "Publier"}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  sheet: {
    backgroundColor: "#121212",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    borderBottomWidth: 0,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#444",
    marginTop: 10,
    marginBottom: 8,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  listHeader: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#2a2a2a",
    marginBottom: 4,
  },
  sheetTitle: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  sheetSubtitle: {
    color: "#777",
    fontSize: 12,
    textAlign: "center",
    marginTop: 4,
    fontWeight: "600",
  },
  commentRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#222",
  },
  commentBody: { flex: 1, paddingRight: 8 },
  commentMeta: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  commentUser: {
    color: "#fe2c55",
    fontSize: 13,
    fontWeight: "700",
    marginRight: 8,
  },
  commentDate: {
    color: "#555",
    fontSize: 11,
  },
  commentText: {
    color: "#e8e8e8",
    fontSize: 14,
    lineHeight: 20,
  },
  deleteIcon: { fontSize: 14, opacity: 0.85 },
  loader: { marginVertical: 28 },
  empty: {
    color: "#666",
    textAlign: "center",
    marginVertical: 28,
    fontSize: 14,
  },
  footerLoader: { paddingVertical: 16 },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#2a2a2a",
    backgroundColor: "#121212",
  },
  input: {
    flex: 1,
    maxHeight: 100,
    backgroundColor: "#1e1e1e",
    color: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    fontSize: 15,
    marginRight: 10,
  },
  sendBtn: {
    backgroundColor: "#fe2c55",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.45 },
  sendBtnText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 14,
  },
});
