import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import { useBookmarkMutations } from "@/features/bookmarks/hooks/useBookmarks";
import { resolveVideoAuthorAvatarUri } from "@/features/feed/api/videos.api";
import { VideoFeedItem } from "@/features/feed/components/VideoFeedItem";
import { useVideosFeed } from "@/features/feed/hooks/useVideosFeed";
import { flattenInfinitePages } from "@/features/feed/utils/flattenInfinitePages";
import { VideoCommentsSheet } from "@/features/interactions/components/VideoCommentsSheet";
import { interactionService } from "@/features/interactions/api/interactionService";
import type { VideoItem } from "@/shared/types/video";

export interface FeedScreenProps {
  variant: "latest" | "trending" | "for_you" | "following" | "nearby";
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  /** Bandeau flottant au-dessus du flux (ex. recherche + Pour toi / Suivis), sans réduire la hauteur vidéo */
  topOverlay?: ReactNode;
  /** Onglet du menu bas visible : si false, aucune vidéo ne joue (autres onglets du même niveau). */
  isTabFocused?: boolean;
}

export const FeedScreen = ({
  variant,
  latitude,
  longitude,
  radiusKm,
  topOverlay,
  isTabFocused = true,
}: FeedScreenProps) => {
  const { height: windowHeight } = useWindowDimensions();
  const [listViewportHeight, setListViewportHeight] = useState(0);
  /** Hauteur réelle au-dessus de la tab bar — nécessaire pour paging une vidéo par geste */
  const pageHeight = listViewportHeight > 0 ? listViewportHeight : windowHeight;

  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const [activeVideoId, setActiveVideoId] = useState<number | null>(null);
  const [commentsTarget, setCommentsTarget] = useState<{ id: number; count: number } | null>(null);
  const [savedLocal, setSavedLocal] = useState<Record<number, boolean>>({});
  const { add: bookmarkAdd, remove: bookmarkRemove } = useBookmarkMutations();

  const feedOptions =
    variant === "nearby"
      ? { kind: "nearby" as const, latitude, longitude, radiusKm }
      : { kind: variant };

  const query = useVideosFeed(feedOptions);
  const { feedQueryKey } = query;
  const videos = useMemo(
    () => flattenInfinitePages(query.data?.pages),
    [query.data?.pages]
  );

  const toggleBookmark = (videoId: number) => {
    const on = savedLocal[videoId] === true;
    if (on) {
      bookmarkRemove.mutate(videoId, {
        onSuccess: () => setSavedLocal((s) => ({ ...s, [videoId]: false })),
      });
    } else {
      bookmarkAdd.mutate(videoId, {
        onSuccess: () => setSavedLocal((s) => ({ ...s, [videoId]: true })),
      });
    }
  };

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 85,
  });

  const onViewableItemsChanged = useRef(
    (info: { viewableItems: Array<{ item: VideoItem }> }) => {
      const first = info.viewableItems[0]?.item;
      setActiveVideoId(first?.id ?? null);
    }
  );

  useEffect(() => {
    const idx =
      activeVideoId !== null ? videos.findIndex((v) => v.id === activeVideoId) : -1;
    const next = idx >= 0 ? videos[idx + 1] : videos[0];
    const uri = next?.video_url;
    if (!uri) return;
    fetch(uri, { method: "HEAD" }).catch(() => {
      /* préchargement réseau best-effort (cache / TLS) */
    });
  }, [activeVideoId, videos]);

  const likeMutation = useMutation({
    mutationFn: (videoId: number) => interactionService.likeVideo(videoId),
    onMutate: async (videoId) => {
      const qk = [...feedQueryKey];
      await queryClient.cancelQueries({ queryKey: qk });
      const previous = queryClient.getQueryData(qk);
      queryClient.setQueryData(qk, (old: any) => {
        if (!old?.pages) return old;
        return {
          ...old,
          pages: old.pages.map((page: { results: VideoItem[] }) => ({
            ...page,
            results: page.results.map((v) =>
              v.id === videoId ? { ...v, likes_count: v.likes_count + 1 } : v
            ),
          })),
        };
      });
      return { previous };
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.previous) queryClient.setQueryData([...feedQueryKey], ctx.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
    },
  });

  const handleOpen = (id: number) => navigation.navigate("VideoDetail", { id });
  const handleUserPress = (userId: number) => {
    if (userId) navigation.navigate("UserProfile", { userId });
  };

  const overlayNode =
    topOverlay != null ? (
      <View style={styles.topOverlayHost} pointerEvents="box-none">
        {topOverlay}
      </View>
    ) : null;

  if (query.isLoading && !videos.length) {
    return (
      <View style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#fe2c55" />
        </View>
        {overlayNode}
      </View>
    );
  }

  if (query.isError) {
    return (
      <View style={styles.container}>
        <View style={styles.centered}>
          <Text style={styles.errorTitle}>Impossible de charger le feed</Text>
          <Pressable style={styles.retryBtn} onPress={() => query.refetch()}>
            <Text style={styles.retryText}>Reessayer</Text>
          </Pressable>
        </View>
        {overlayNode}
      </View>
    );
  }

  if (!videos.length) {
    return (
      <View style={styles.container}>
        <View style={styles.centered}>
          <Text style={styles.emptyText}>Aucune video pour le moment</Text>
          <Pressable style={styles.retryBtn} onPress={() => query.refetch()}>
            <Text style={styles.retryText}>Actualiser</Text>
          </Pressable>
        </View>
        {overlayNode}
      </View>
    );
  }

  const onFeedLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0) setListViewportHeight(h);
  };

  return (
    <View style={styles.container} onLayout={onFeedLayout}>
      <FlatList
        data={videos}
        keyExtractor={(item) => String(item.id)}
        style={styles.flatList}
        pagingEnabled
        snapToInterval={pageHeight}
        snapToAlignment="start"
        decelerationRate="fast"
        {...(Platform.OS === "ios" ? { disableIntervalMomentum: true } : {})}
        windowSize={3}
        removeClippedSubviews
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.35}
        onEndReached={() => query.fetchNextPage()}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => query.refetch()}
            tintColor="#fe2c55"
          />
        }
        viewabilityConfig={viewabilityConfig.current}
        onViewableItemsChanged={onViewableItemsChanged.current}
        getItemLayout={(_, index) => ({
          length: pageHeight,
          offset: pageHeight * index,
          index,
        })}
        renderItem={({ item }) => (
          <View style={{ height: pageHeight, width: "100%" }}>
            <VideoFeedItem
              item={item}
              itemHeight={pageHeight}
              isActive={isTabFocused && activeVideoId === item.id}
              onLike={() => likeMutation.mutate(item.id)}
            />

            <View style={styles.actionsRight} pointerEvents="box-none">
              <Pressable
                style={styles.actionButton}
                onPress={() => handleUserPress(item.user?.id ?? 0)}
              >
                <Image
                  source={{
                    uri: resolveVideoAuthorAvatarUri(item, {
                      currentUserId: currentUser?.id,
                      currentUserAvatar: currentUser?.avatar,
                    }),
                  }}
                  style={styles.avatarSmall}
                />
              </Pressable>
              <Pressable style={styles.actionButton} onPress={() => likeMutation.mutate(item.id)}>
                <Text style={styles.actionIcon}>♥️</Text>
                <Text style={styles.actionCount}>{item.likes_count}</Text>
              </Pressable>
              <Pressable
                style={styles.actionButton}
                onPress={() => setCommentsTarget({ id: item.id, count: item.comments_count })}
              >
                <Text style={styles.actionIcon}>💬</Text>
                <Text style={styles.actionCount}>{item.comments_count}</Text>
              </Pressable>
              <Pressable style={styles.actionButton} onPress={() => toggleBookmark(item.id)}>
                <Ionicons
                  name={savedLocal[item.id] ? "bookmark" : "bookmark-outline"}
                  size={28}
                  color="#fff"
                />
                <Text style={styles.actionCount}>Save</Text>
              </Pressable>
              <Pressable style={styles.actionButton} onPress={() => handleOpen(item.id)}>
                <Text style={styles.actionIcon}>ℹ️</Text>
                <Text style={styles.actionCount}>Detail</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
      {query.isFetchingNextPage ? (
        <View style={styles.fetchingOverlay}>
          <ActivityIndicator color="#fe2c55" />
        </View>
      ) : null}

      <VideoCommentsSheet
        videoId={commentsTarget?.id ?? null}
        commentsCountHint={commentsTarget?.count}
        onClose={() => setCommentsTarget(null)}
      />

      {overlayNode}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  flatList: { flex: 1 },
  topOverlayHost: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 40,
    elevation: 40,
  },
  centered: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorTitle: { color: "#fff", fontSize: 16, marginBottom: 16, textAlign: "center" },
  emptyText: { color: "#888", marginBottom: 16 },
  retryBtn: {
    backgroundColor: "#fe2c55",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: { color: "#fff", fontWeight: "700" },
  fetchingOverlay: {
    position: "absolute",
    bottom: 32,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  actionsRight: {
    position: "absolute",
    right: 10,
    bottom: 140,
    alignItems: "center",
    zIndex: 3,
  },
  actionButton: { alignItems: "center", marginBottom: 18 },
  avatarSmall: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "#fff",
  },
  actionIcon: { fontSize: 28, marginBottom: 2 },
  actionCount: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowRadius: 2,
  },
});
