import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useReviews } from "@/features/reviews/hooks/useReviews";
import { flatListKeyboardDismissProps } from "@/shared/ui/keyboardDismiss";
import { ScreenState } from "@/shared/ui/ScreenState";
import type { Review } from "@/shared/types/api";

function reviewAuthorLabel(item: Review): string {
  if (item.username) return `@${item.username}`;
  if (typeof item.user === "object" && item.user && "username" in item.user) {
    return `@${item.user.username}`;
  }
  return "";
}

function RatingStars({ value }: { value: number }) {
  const v = Math.min(5, Math.max(0, Math.round(Number(value)) || 0));
  return (
    <View style={ratingStyles.row}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Ionicons key={i} name={i <= v ? "star" : "star-outline"} size={14} color="#febc2e" />
      ))}
    </View>
  );
}

const ratingStyles = StyleSheet.create({
  row: { flexDirection: "row", gap: 2, marginBottom: 8 },
});

export const ReviewsListScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const query = useReviews();
  const items = query.data?.pages.flatMap((p) => p.results) ?? [];

  const listBottomPad = Math.max(insets.bottom, 16) + 88;

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerTitleRow}>
          <Ionicons name="chatbox-ellipses" size={22} color="#fe2c55" />
          <Text style={styles.headerTitle}>Avis</Text>
        </View>
      </View>
      <Text style={styles.subtitle}>Partage ton expérience sur le campus</Text>

      <ScreenState loading={query.isLoading} error={query.isError ? "Impossible de charger les avis." : null}>
        <View style={styles.inner}>
          <Pressable
            style={styles.createBtn}
            onPress={() => navigation.navigate("CreateReview")}
          >
            <Ionicons name="add-circle-outline" size={22} color="#fff" />
            <Text style={styles.createBtnText}>Écrire un avis</Text>
          </Pressable>
          <FlatList
            style={styles.list}
            data={items}
            keyExtractor={(item) => String(item.id)}
            onEndReached={() => query.hasNextPage && query.fetchNextPage()}
            onEndReachedThreshold={0.35}
            refreshControl={
              <RefreshControl
                refreshing={query.isRefetching}
                onRefresh={query.refetch}
                tintColor="#fe2c55"
                colors={["#fe2c55"]}
              />
            }
            {...flatListKeyboardDismissProps}
            contentContainerStyle={[styles.listContent, { paddingBottom: listBottomPad }]}
            showsVerticalScrollIndicator={false}
            ListFooterComponent={
              query.isFetchingNextPage ? (
                <ActivityIndicator color="#fe2c55" style={styles.footerLoader} />
              ) : null
            }
            ListEmptyComponent={
              <Text style={styles.empty}>Aucun avis pour le moment. Écris le premier.</Text>
            }
            renderItem={({ item }) => {
              const author = reviewAuthorLabel(item);
              return (
                <View style={styles.card}>
                  <Text style={styles.cardTitle} selectable>
                    {item.place_name}
                  </Text>
                  <RatingStars value={item.rating} />
                  {(author || item.created_at) && (
                    <Text style={styles.cardMeta}>
                      {author}
                      {author && item.created_at ? " · " : ""}
                      {item.created_at
                        ? new Date(item.created_at).toLocaleDateString("fr-FR", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : ""}
                    </Text>
                  )}
                  {item.comment ? (
                    <Text style={styles.cardBody} selectable>
                      {item.comment}
                    </Text>
                  ) : null}
                </View>
              );
            }}
          />
        </View>
      </ScreenState>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  header: {
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#1a1a1a",
  },
  headerTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "800" },
  subtitle: {
    color: "#666",
    fontSize: 13,
    textAlign: "center",
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 14,
  },
  inner: { flex: 1, paddingHorizontal: 16 },
  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fe2c55",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 14,
  },
  createBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  list: { flex: 1 },
  listContent: {
    flexGrow: 1,
    paddingTop: 4,
  },
  footerLoader: { padding: 16 },
  card: {
    backgroundColor: "#121212",
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  cardTitle: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
    marginBottom: 6,
  },
  cardMeta: {
    color: "#888",
    fontSize: 12,
    marginBottom: 10,
  },
  cardBody: {
    color: "#ccc",
    lineHeight: 22,
    fontSize: 15,
  },
  empty: {
    color: "#666",
    textAlign: "center",
    marginTop: 32,
    paddingHorizontal: 24,
    fontSize: 14,
    lineHeight: 20,
  },
});
