import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";

import { toAbsoluteMediaUrl } from "@/features/feed/api/videos.api";
import { ProfileVideoThumb } from "@/features/profile/components/ProfileVideoThumb";
import { usersApi } from "@/features/users/api/usersApi";
import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import type { User, UserPublicProfile, Video } from "@/shared/types/api";

type TabKey = "videos" | "followers" | "following";

function isFollowingProfile(p: UserPublicProfile | undefined) {
  return p?.is_followed_by_me ?? p?.is_following ?? false;
}

export const UserProfileScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const { userId } = route.params;
  const isOwnProfile = currentUser?.id === userId;
  const [activeTab, setActiveTab] = useState<TabKey>("videos");

  const profileQuery = useQuery({
    queryKey: ["user-profile", userId],
    queryFn: () => usersApi.getPublicProfile(userId),
    enabled: !!userId,
  });

  const videosQuery = useInfiniteQuery({
    queryKey: ["user-videos", userId],
    queryFn: ({ pageParam }) => usersApi.getUserVideos(userId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: !!userId && activeTab === "videos",
  });

  const followersQuery = useInfiniteQuery({
    queryKey: ["user-followers", userId],
    queryFn: ({ pageParam }) => usersApi.getFollowers(userId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: !!userId && activeTab === "followers",
  });

  const followingQuery = useInfiniteQuery({
    queryKey: ["user-following", userId],
    queryFn: ({ pageParam }) => usersApi.getFollowing(userId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: !!userId && activeTab === "following",
  });

  const flatVideos = useMemo(
    () => videosQuery.data?.pages.flatMap((p) => p.results) ?? [],
    [videosQuery.data?.pages]
  );
  const flatFollowers = useMemo(
    () =>
      followersQuery.data?.pages.flatMap((p) =>
        Array.isArray(p?.results) ? p.results : []
      ) ?? [],
    [followersQuery.data?.pages]
  );
  const flatFollowing = useMemo(
    () =>
      followingQuery.data?.pages.flatMap((p) =>
        Array.isArray(p?.results) ? p.results : []
      ) ?? [],
    [followingQuery.data?.pages]
  );

  const followMutation = useMutation({
    mutationFn: () =>
      isFollowingProfile(profileQuery.data)
        ? usersApi.unfollow(userId)
        : usersApi.follow(userId),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["user-profile", userId] });
      const previous = queryClient.getQueryData(["user-profile", userId]);
      queryClient.setQueryData(["user-profile", userId], (old: UserPublicProfile | undefined) =>
        old
          ? {
              ...old,
              is_followed_by_me: !isFollowingProfile(old),
              is_following: !isFollowingProfile(old),
              followers_count: isFollowingProfile(old)
                ? Math.max(0, old.followers_count - 1)
                : old.followers_count + 1,
            }
          : old
      );
      return { previous };
    },
    onError: (_e, _v, context) => {
      if (context?.previous) queryClient.setQueryData(["user-profile", userId], context.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["user-profile", userId] });
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
    },
  });

  const username = profileQuery.data?.username ?? "Profil";

  const tabIcon = (tab: TabKey, focused: boolean) => {
    const color = focused ? "#fff" : "#666";
    const size = 22;
    switch (tab) {
      case "videos":
        return <Ionicons name={focused ? "grid" : "grid-outline"} size={size} color={color} />;
      case "followers":
        return <Ionicons name={focused ? "people" : "people-outline"} size={size} color={color} />;
      case "following":
        return <Ionicons name={focused ? "heart" : "heart-outline"} size={size} color={color} />;
      default:
        return null;
    }
  };

  if (profileQuery.isLoading && !profileQuery.data) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.muted}>Chargement…</Text>
      </View>
    );
  }

  if (profileQuery.isError) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.errorText}>Profil introuvable</Text>
        <Pressable style={styles.retryBtn} onPress={() => profileQuery.refetch()}>
          <Text style={styles.retryBtnText}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header façon TikTok */}
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.headerBtn} hitSlop={12}>
          <Ionicons name="chevron-back" size={28} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          @{username}
        </Text>
        <Pressable
          style={styles.headerBtn}
          onPress={() =>
            Alert.alert("Partager ce profil", "Lien public bientôt disponible.")
          }
          hitSlop={12}
        >
          <Ionicons name="share-outline" size={22} color="#fff" />
        </Pressable>
      </View>

      <FlatList
        key={activeTab}
        data={
          activeTab === "videos"
            ? flatVideos
            : activeTab === "followers"
              ? flatFollowers
              : flatFollowing
        }
        keyExtractor={(item: Video | User) => String(item.id)}
        numColumns={activeTab === "videos" ? 3 : 1}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={
          activeTab === "videos" ? styles.gridContent : styles.listContent
        }
        refreshing={
          activeTab === "videos"
            ? videosQuery.isRefetching
            : activeTab === "followers"
              ? followersQuery.isRefetching
              : followingQuery.isRefetching
        }
        onRefresh={() => {
          if (activeTab === "videos") videosQuery.refetch();
          else if (activeTab === "followers") followersQuery.refetch();
          else followingQuery.refetch();
        }}
        onEndReached={() => {
          if (activeTab === "videos" && videosQuery.hasNextPage) videosQuery.fetchNextPage();
          else if (activeTab === "followers" && followersQuery.hasNextPage) followersQuery.fetchNextPage();
          else if (activeTab === "following" && followingQuery.hasNextPage)
            followingQuery.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <>
            <View style={styles.hero}>
              <Image
                source={{
                  uri:
                    profileQuery.data?.avatar ??
                    `https://i.pravatar.cc/200?u=${encodeURIComponent(username)}`,
                }}
                style={styles.avatar}
              />
              <Text style={styles.handle}>@{username}</Text>
              {profileQuery.data?.bio ? (
                <Text style={styles.bio}>{profileQuery.data.bio}</Text>
              ) : null}

              <View style={styles.statsBar}>
                <View style={styles.statCell}>
                  <Text style={styles.statNum}>{profileQuery.data?.following_count ?? 0}</Text>
                  <Text style={styles.statLbl}>Abonnements</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Text style={styles.statNum}>{profileQuery.data?.followers_count ?? 0}</Text>
                  <Text style={styles.statLbl}>Abonnés</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statCell}>
                  <Text style={styles.statNum}>{profileQuery.data?.videos_count ?? 0}</Text>
                  <Text style={styles.statLbl}>Vidéos</Text>
                </View>
              </View>

              {!isOwnProfile && (
                <Pressable
                  style={[
                    styles.followBtn,
                    isFollowingProfile(profileQuery.data) && styles.followBtnActive,
                  ]}
                  onPress={() => followMutation.mutate()}
                  disabled={followMutation.isPending}
                >
                  <Text style={styles.followBtnText}>
                    {followMutation.isPending
                      ? "…"
                      : isFollowingProfile(profileQuery.data)
                        ? "Abonné"
                        : "Suivre"}
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={styles.tabs}>
              {(["videos", "followers", "following"] as const).map((tab) => (
                <Pressable
                  key={tab}
                  style={[styles.tab, activeTab === tab && styles.tabActive]}
                  onPress={() => setActiveTab(tab)}
                >
                  <View style={styles.tabIconWrap}>{tabIcon(tab, activeTab === tab)}</View>
                  <Text style={[styles.tabLabel, activeTab === tab && styles.tabLabelActive]}>
                    {tab === "videos" ? "Vidéos" : tab === "followers" ? "Abonnés" : "Abonnements"}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        }
        ListEmptyComponent={
          activeTab === "videos" && !videosQuery.isLoading ? (
            <Text style={styles.empty}>Aucune vidéo</Text>
          ) : activeTab === "followers" && followersQuery.isError ? (
            <Text style={styles.empty}>Impossible de charger les abonnés. Réessaie.</Text>
          ) : activeTab === "following" && followingQuery.isError ? (
            <Text style={styles.empty}>Impossible de charger les abonnements. Réessaie.</Text>
          ) : activeTab === "followers" && followersQuery.isLoading ? (
            <ActivityIndicator color="#fe2c55" style={{ paddingVertical: 24 }} />
          ) : activeTab === "following" && followingQuery.isLoading ? (
            <ActivityIndicator color="#fe2c55" style={{ paddingVertical: 24 }} />
          ) : activeTab === "followers" && !followersQuery.isLoading ? (
            <Text style={styles.empty}>Aucun abonné</Text>
          ) : activeTab === "following" && !followingQuery.isLoading ? (
            <Text style={styles.empty}>Aucun abonnement</Text>
          ) : null
        }
        renderItem={({ item }) => {
          if (activeTab === "videos") {
            const v = item as Video & { views_count?: number; video_url?: string };
            const videoUri = toAbsoluteMediaUrl(v.video_file ?? v.video_url ?? null);
            const posterUri = v.thumbnail_url ? toAbsoluteMediaUrl(v.thumbnail_url) : null;
            return (
              <ProfileVideoThumb
                videoUri={videoUri}
                posterUri={posterUri}
                likesCount={v.likes_count}
                viewsCount={v.views_count}
                onPress={() =>
                  navigation.navigate("UserVideosFeed", {
                    userId,
                    initialVideoId: v.id,
                    username,
                  })
                }
              />
            );
          }
          const u = item as User;
          const avatarUri =
            u.avatar != null && String(u.avatar).length > 0
              ? toAbsoluteMediaUrl(u.avatar) ??
                `https://i.pravatar.cc/100?u=${encodeURIComponent(u.username ?? "?")}`
              : `https://i.pravatar.cc/100?u=${encodeURIComponent(u.username ?? "?")}`;
          return (
            <Pressable
              style={styles.userRow}
              onPress={() => {
                if (u.id == null || Number.isNaN(Number(u.id))) return;
                navigation.navigate("UserProfile", { userId: Number(u.id) });
              }}
            >
              <Image source={{ uri: avatarUri }} style={styles.userAvatar} />
              <Text style={styles.userName}>@{u.username ?? "?"}</Text>
              <Ionicons name="chevron-forward" size={18} color="#444" />
            </Pressable>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  centered: { justifyContent: "center", alignItems: "center", padding: 24 },
  muted: { color: "#888" },
  errorText: { color: "#fe2c55", marginBottom: 16 },
  retryBtn: {
    backgroundColor: "#fe2c55",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: { color: "#fff", fontWeight: "700" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#222",
  },
  headerBtn: { width: 44, height: 40, justifyContent: "center", alignItems: "center" },
  headerTitle: {
    flex: 1,
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center",
  },
  hero: { alignItems: "center", paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: "#fe2c55",
    marginBottom: 10,
  },
  handle: { color: "#fff", fontSize: 19, fontWeight: "800", marginBottom: 6 },
  bio: { color: "#bbb", fontSize: 14, textAlign: "center", lineHeight: 20, marginBottom: 14 },
  statsBar: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    marginHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#0f0f0f",
    borderWidth: 1,
    borderColor: "#1f1f1f",
    marginBottom: 14,
  },
  statCell: { flex: 1, alignItems: "center" },
  statNum: { color: "#fff", fontSize: 18, fontWeight: "800" },
  statLbl: { color: "#777", fontSize: 10, marginTop: 4, fontWeight: "600" },
  statDivider: { width: 1, height: 26, backgroundColor: "#2a2a2a" },
  followBtn: {
    alignSelf: "stretch",
    marginHorizontal: 16,
    backgroundColor: "#fe2c55",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  followBtnActive: {
    backgroundColor: "#1a1a1a",
    borderWidth: 1,
    borderColor: "#333",
  },
  followBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  tabs: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#1a1a1a",
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1a",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
  },
  tabActive: { borderBottomWidth: 2, borderBottomColor: "#fe2c55", marginBottom: -1 },
  tabIconWrap: { marginBottom: 4 },
  tabLabel: { color: "#666", fontSize: 11, fontWeight: "700" },
  tabLabelActive: { color: "#fff" },
  gridContent: { paddingBottom: 24 },
  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  empty: {
    color: "#555",
    textAlign: "center",
    paddingVertical: 32,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#1a1a1a",
  },
  userAvatar: { width: 48, height: 48, borderRadius: 24, marginRight: 12 },
  userName: { flex: 1, color: "#fff", fontSize: 15, fontWeight: "700" },
});
