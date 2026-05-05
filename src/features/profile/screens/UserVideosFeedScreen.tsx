import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import { useBookmarkMutations } from "@/features/bookmarks/hooks/useBookmarks";
import { normalizeVideoRow, resolveVideoAuthorAvatarUri } from "@/features/feed/api/videos.api";
import { VideoFeedItem } from "@/features/feed/components/VideoFeedItem";
import { flattenInfinitePages } from "@/features/feed/utils/flattenInfinitePages";
import { interactionService } from "@/features/interactions/api/interactionService";
import { VideoCommentsSheet } from "@/features/interactions/components/VideoCommentsSheet";
import { usersApi } from "@/features/users/api/usersApi";
import type { Video } from "@/shared/types/api";
import type { VideoItem } from "@/shared/types/video";

const FEED_QUERY_ROOT = "user-videos-feed" as const;

export const UserVideosFeedScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((s) => s.user);
  const { height: windowHeight } = useWindowDimensions();

  const userId = route.params?.userId as number | undefined;
  const initialVideoId = route.params?.initialVideoId as number | undefined;
  const usernameHint = (route.params?.username as string | undefined) ?? "user";

  const [listViewportHeight, setListViewportHeight] = useState(0);
  const pageHeight = listViewportHeight > 0 ? listViewportHeight : windowHeight;

  const [activeVideoId, setActiveVideoId] = useState<number | null>(null);
  const [commentsTarget, setCommentsTarget] = useState<{ id: number; count: number } | null>(null);
  const [savedLocal, setSavedLocal] = useState<Record<number, boolean>>({});
  const [startIndex, setStartIndex] = useState<number | null>(null);

  const feedQueryKey = useMemo(() => [FEED_QUERY_ROOT, userId] as const, [userId]);

  const query = useInfiniteQuery({
    queryKey: feedQueryKey,
    queryFn: ({ pageParam }) => usersApi.getUserVideos(userId!, pageParam),
    enabled: typeof userId === "number" && Number.isFinite(userId),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  });

  const flatRaw = useMemo(
    () => flattenInfinitePages(query.data?.pages) as Video[],
    [query.data?.pages]
  );

  const videos = useMemo(() => {
    const mapped = flatRaw.map((v) =>
      normalizeVideoRow({
        id: v.id,
        caption: v.caption,
        video_url: v.video_file,
        username: v.user?.username ?? usernameHint,
        user: v.user,
        views_count: (v as Video & { views_count?: number }).views_count,
        likes_count: v.likes_count,
        comments_count: v.comments_count,
        created_at: v.created_at,
        latitude: v.latitude,
        longitude: v.longitude,
        sound: v.sound ?? undefined,
      })
    );
    return mapped.filter(Boolean) as VideoItem[];
  }, [flatRaw, usernameHint]);

  useEffect(() => {
    if (!query.isFetched && query.isPending) return;

    if (typeof initialVideoId !== "number") {
      if (videos.length > 0) setStartIndex(0);
      else if (!query.hasNextPage) setStartIndex(null);
      return;
    }

    const idx = videos.findIndex((v) => v.id === initialVideoId);
    if (idx >= 0) {
      setStartIndex(idx);
      return;
    }
    if (query.hasNextPage) {
      if (!query.isFetchingNextPage) void query.fetchNextPage();
      return;
    }
    setStartIndex(videos.length > 0 ? 0 : null);
  }, [
    initialVideoId,
    videos,
    query.hasNextPage,
    query.isFetchingNextPage,
    query.fetchNextPage,
    query.isFetched,
    query.isPending,
  ]);

  useEffect(() => {
    if (startIndex === null || !videos[startIndex]) return;
    setActiveVideoId(videos[startIndex].id);
  }, [startIndex, videos]);

  const { add: bookmarkAdd, remove: bookmarkRemove } = useBookmarkMutations();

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

  const likeMutation = useMutation({
    mutationFn: (videoId: number) => interactionService.likeVideo(videoId),
    onMutate: async (videoId) => {
      const qk = [...feedQueryKey];
      await queryClient.cancelQueries({ queryKey: qk });
      const previous = queryClient.getQueryData(qk);
      queryClient.setQueryData(qk, (old: unknown) => {
        const o = old as { pages?: Array<{ results: Video[] }> } | undefined;
        if (!o?.pages) return old;
        return {
          ...o,
          pages: o.pages.map((page) => ({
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
      if (userId != null) queryClient.invalidateQueries({ queryKey: ["user-videos", userId] });
    },
  });

  const handleOpen = (id: number) => navigation.navigate("VideoDetail", { id });
  const handleUserPress = (uid: number) => {
    if (uid) navigation.navigate("UserProfile", { userId: uid });
  };

  const onFeedLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0) setListViewportHeight(h);
  };

  const showEmpty =
    query.isSuccess && videos.length === 0 && !query.hasNextPage && !query.isFetchingNextPage;
  const resolvingStart =
    startIndex === null &&
    !showEmpty &&
    (query.isPending ||
      query.isFetchingNextPage ||
      (videos.length === 0 && query.hasNextPage !== false));

  const clampedScrollIndex =
    startIndex != null && videos.length > 0 ? Math.min(startIndex, videos.length - 1) : 0;

  const renderItem = useCallback(
    ({ item }: { item: VideoItem }) => (
      <View style={{ height: pageHeight, width: "100%" }}>
        <VideoFeedItem
          item={item}
          itemHeight={pageHeight}
          isActive={activeVideoId === item.id}
          onLike={() => likeMutation.mutate(item.id)}
        />

        <View style={styles.actionsRight} pointerEvents="box-none">
          <Pressable style={styles.actionButton} onPress={() => handleUserPress(item.user?.id ?? 0)}>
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
            <Text style={styles.actionCount}>Détail</Text>
          </Pressable>
        </View>
      </View>
    ),
    [pageHeight, activeVideoId, likeMutation, savedLocal, currentUser?.id, currentUser?.avatar]
  );

  if (typeof userId !== "number") {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.errorText}>Profil invalide</Text>
        <Pressable style={styles.retryBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.retryText}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  if (showEmpty) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Pressable style={[styles.backFloating, { top: insets.top + 6 }]} onPress={() => navigation.goBack()} hitSlop={14}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </Pressable>
        <Text style={styles.emptyText}>Aucune vidéo</Text>
      </View>
    );
  }

  if (resolvingStart || startIndex === null) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Pressable style={[styles.backFloating, { top: insets.top + 6 }]} onPress={() => navigation.goBack()} hitSlop={14}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </Pressable>
        <ActivityIndicator size="large" color="#fe2c55" />
      </View>
    );
  }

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
        initialScrollIndex={clampedScrollIndex}
        windowSize={5}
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
        renderItem={renderItem}
      />

      <Pressable style={[styles.backFloating, { top: insets.top + 6 }]} onPress={() => navigation.goBack()} hitSlop={14}>
        <Ionicons name="chevron-back" size={28} color="#fff" />
      </Pressable>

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
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  flatList: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: { color: "#fe2c55", marginBottom: 16 },
  emptyText: { color: "#888", fontSize: 15 },
  retryBtn: {
    backgroundColor: "#fe2c55",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryText: { color: "#fff", fontWeight: "700" },
  backFloating: {
    position: "absolute",
    left: 8,
    zIndex: 50,
    elevation: 50,
    padding: 4,
  },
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
