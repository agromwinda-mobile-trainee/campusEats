import { useMemo } from "react";
import { Alert, FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";

import { toAbsoluteMediaUrl } from "@/features/feed/api/videos.api";
import { ProfileVideoThumb } from "@/features/profile/components/ProfileVideoThumb";
import { usersApi } from "@/features/users/api/usersApi";
import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import { tokenStorage } from "@/shared/api/tokenStorage";
import type { Video } from "@/shared/types/api";

export const ProfileScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const { user, logout } = useAuthStore();

  const profileQuery = useQuery({
    queryKey: ["current-user"],
    queryFn: () => usersApi.getMe(),
    enabled: !!user?.id,
  });

  const videosQuery = useQuery({
    queryKey: ["user-videos", user?.id, "profile-tab"],
    queryFn: () => usersApi.getUserVideos(user!.id!),
    enabled: !!user?.id && !!profileQuery.data,
  });

  const data = videosQuery.data?.results ?? [];

  const statsDisplay = useMemo(() => {
    const p = profileQuery.data;
    const u = user;
    return {
      following_count: p?.following_count ?? u?.following_count ?? 0,
      followers_count: p?.followers_count ?? u?.followers_count ?? 0,
      videos_count: p?.videos_count ?? u?.videos_count ?? data.length,
    };
  }, [profileQuery.data, user, data.length]);

  const onLogout = async () => {
    logout();
    await tokenStorage.clearTokens();
    queryClient.clear();
  };

  const openMenu = () => {
    Alert.alert("Compte", undefined, [
      { text: "Déconnexion", style: "destructive", onPress: onLogout },
      { text: "Annuler", style: "cancel" },
    ]);
  };

  const displayName = profileQuery.data?.username ?? user?.username ?? "";

  if (profileQuery.isLoading && !profileQuery.data) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.muted}>Chargement…</Text>
      </View>
    );
  }

  if (profileQuery.isError || !user?.id) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.errorText}>Impossible de charger ton profil.</Text>
        <Pressable style={styles.retryBtn} onPress={() => profileQuery.refetch()}>
          <Text style={styles.retryBtnText}>Réessayer</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={data}
        keyExtractor={(item) => String(item.id)}
        numColumns={3}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshing={videosQuery.isRefetching || profileQuery.isRefetching}
        onRefresh={() => {
          profileQuery.refetch();
          videosQuery.refetch();
        }}
        ListEmptyComponent={
          !videosQuery.isLoading ? (
            <Text style={styles.emptyGrid}>Aucune vidéo publiée pour le moment.</Text>
          ) : null
        }
        ListHeaderComponent={
          <>
            <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
              <View style={styles.topBarSide} />
              <Text style={styles.topBarTitle} numberOfLines={1}>
                @{displayName}
              </Text>
              <Pressable style={styles.topBarSide} onPress={openMenu} hitSlop={12}>
                <Ionicons name="ellipsis-horizontal" size={22} color="#fff" />
              </Pressable>
            </View>

            <View style={styles.hero}>
              <Image
                source={{
                  uri:
                    profileQuery.data?.avatar ??
                    `https://i.pravatar.cc/200?u=${encodeURIComponent(displayName)}`,
                }}
                style={styles.avatar}
              />
              <Text style={styles.handle}>@{displayName}</Text>
              {profileQuery.data?.bio ? (
                <Text style={styles.bio}>{profileQuery.data.bio}</Text>
              ) : (
                <Text style={styles.bioPlaceholder}>Ajoute une bio dans ton style ✨</Text>
              )}
            </View>

            <View style={styles.statsBar}>
              <View style={styles.statCell}>
                <Text style={styles.statNum}>{statsDisplay.following_count}</Text>
                <Text style={styles.statLbl}>Abonnements</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statNum}>{statsDisplay.followers_count}</Text>
                <Text style={styles.statLbl}>Abonnés</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCell}>
                <Text style={styles.statNum}>{statsDisplay.videos_count}</Text>
                <Text style={styles.statLbl}>Vidéos</Text>
              </View>
            </View>

            <View style={styles.ctaRow}>
              <Pressable
                style={styles.ctaOutline}
                onPress={() => navigation.navigate("EditProfile")}
              >
                <Ionicons name="create-outline" size={18} color="#fff" />
                <Text style={styles.ctaOutlineText}>Modifier le profil</Text>
              </Pressable>
              <Pressable
                style={styles.ctaFilled}
                onPress={() =>
                  Alert.alert("Partager", "Lien de profil bientôt disponible.")
                }
              >
                <Ionicons name="share-outline" size={18} color="#fff" />
              </Pressable>
            </View>

            <View style={styles.shortcuts}>
              <Pressable
                style={styles.shortcutBtn}
                onPress={() => navigation.navigate("Search")}
              >
                <Ionicons name="search-outline" size={20} color="#fe2c55" />
                <Text style={styles.shortcutTxt}>Recherche</Text>
              </Pressable>
              <Pressable
                style={styles.shortcutBtn}
                onPress={() => navigation.navigate("Bookmarks")}
              >
                <Ionicons name="bookmark-outline" size={20} color="#fe2c55" />
                <Text style={styles.shortcutTxt}>Enregistrés</Text>
              </Pressable>
              <Pressable
                style={styles.shortcutBtn}
                onPress={() => navigation.navigate("Notifications")}
              >
                <Ionicons name="notifications-outline" size={20} color="#fe2c55" />
                <Text style={styles.shortcutTxt}>Alertes</Text>
              </Pressable>
            </View>

            <View style={styles.sectionTitleRow}>
              <Ionicons name="grid-outline" size={18} color="#fe2c55" />
              <Text style={styles.sectionTitle}>Vidéos</Text>
            </View>
          </>
        }
        renderItem={({ item }: { item: Video & { views_count?: number; video_url?: string } }) => {
          const videoUri = toAbsoluteMediaUrl(item.video_file ?? item.video_url ?? null);
          const posterUri = item.thumbnail_url
            ? toAbsoluteMediaUrl(item.thumbnail_url)
            : null;
          return (
            <ProfileVideoThumb
              videoUri={videoUri}
              posterUri={posterUri}
              likesCount={item.likes_count}
              viewsCount={item.views_count}
              onPress={() =>
                navigation.navigate("UserVideosFeed", {
                  userId: user!.id,
                  initialVideoId: item.id,
                  username: displayName,
                })
              }
            />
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
  errorText: { color: "#fe2c55", marginBottom: 16, textAlign: "center" },
  retryBtn: {
    backgroundColor: "#fe2c55",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: { color: "#fff", fontWeight: "700" },
  listContent: { paddingBottom: 32 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingBottom: 12,
  },
  topBarSide: { width: 44, alignItems: "center", justifyContent: "center" },
  topBarTitle: {
    flex: 1,
    color: "#fff",
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  hero: { alignItems: "center", paddingHorizontal: 24, paddingBottom: 16 },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 3,
    borderColor: "#fe2c55",
    marginBottom: 10,
  },
  handle: { color: "#fff", fontSize: 20, fontWeight: "800", marginBottom: 8 },
  bio: { color: "#ccc", fontSize: 14, textAlign: "center", lineHeight: 20 },
  bioPlaceholder: { color: "#555", fontSize: 13, textAlign: "center", fontStyle: "italic" },
  statsBar: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 24,
    marginBottom: 18,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: "#0f0f0f",
    borderWidth: 1,
    borderColor: "#1f1f1f",
  },
  statCell: { flex: 1, alignItems: "center" },
  statNum: { color: "#fff", fontSize: 19, fontWeight: "800" },
  statLbl: { color: "#777", fontSize: 11, marginTop: 4, fontWeight: "600" },
  statDivider: { width: 1, height: 28, backgroundColor: "#2a2a2a" },
  ctaRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  ctaOutline: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#333",
    backgroundColor: "#121212",
  },
  ctaOutlineText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  ctaFilled: {
    width: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#1c1c1c",
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  shortcuts: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingHorizontal: 12,
    marginBottom: 18,
  },
  shortcutBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  shortcutTxt: {
    color: "#ccc",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 4,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1a1a1a",
    marginBottom: 6,
  },
  sectionTitle: { color: "#fff", fontSize: 15, fontWeight: "800" },
  emptyGrid: {
    color: "#666",
    textAlign: "center",
    paddingVertical: 28,
    paddingHorizontal: 24,
  },
});
