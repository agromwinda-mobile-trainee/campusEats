import { useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBookmarksList } from "@/features/bookmarks/hooks/useBookmarks";
import { flattenInfinitePages } from "@/features/feed/utils/flattenInfinitePages";
import { resolveVideoOwner } from "@/features/videos/utils/resolveVideoOwner";
import { ScreenState } from "@/shared/ui/ScreenState";
export const BookmarksScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const query = useBookmarksList();

  const rows = useMemo(
    () => flattenInfinitePages(query.data?.pages),
    [query.data?.pages]
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.back}>←</Text>
        </Pressable>
        <Text style={styles.title}>Enregistrés</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScreenState loading={query.isLoading && rows.length === 0} error={null}>
        <FlatList
          data={rows}
          keyExtractor={(item) => String(item.id ?? item.video.id)}
          contentContainerStyle={styles.list}
          onEndReached={() => query.hasNextPage && query.fetchNextPage()}
          onRefresh={() => query.refetch()}
          refreshing={query.isRefetching}
          ListEmptyComponent={
            query.isLoading ? null : <Text style={styles.empty}>Aucune vidéo enregistrée.</Text>
          }
          ListFooterComponent={
            query.isFetchingNextPage ? <ActivityIndicator color="#fe2c55" style={{ padding: 16 }} /> : null
          }
          renderItem={({ item }) => {
            const owner = resolveVideoOwner(item.video);
            return (
              <Pressable
                style={styles.card}
                onPress={() => {
                  if (owner) {
                    navigation.navigate("UserVideosFeed", {
                      userId: owner.userId,
                      initialVideoId: item.video.id,
                      username: owner.username,
                    });
                  } else {
                    navigation.navigate("VideoDetail", { id: item.video.id });
                  }
                }}
              >
                <Text style={styles.caption} numberOfLines={2}>
                  {item.video.caption || `Vidéo #${item.video.id}`}
                </Text>
                <Text style={styles.meta}>
                  @{item.video.user?.username ?? "?"} ·{" "}
                  {new Date(item.created_at).toLocaleDateString("fr-FR")}
                </Text>
              </Pressable>
            );
          }}
        />
      </ScreenState>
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
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#222",
  },
  back: { color: "#fff", fontSize: 24, width: 40 },
  title: { color: "#fff", fontSize: 18, fontWeight: "800" },
  list: { padding: 16 },
  card: {
    backgroundColor: "#121212",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#252525",
  },
  caption: { color: "#fff", fontSize: 15, fontWeight: "600" },
  meta: { color: "#888", fontSize: 12, marginTop: 6 },
  empty: { color: "#666", textAlign: "center", marginTop: 48 },
});
