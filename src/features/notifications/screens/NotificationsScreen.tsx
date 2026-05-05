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

import {
  useNotificationActions,
  useNotificationsList,
} from "@/features/notifications/hooks/useNotifications";
import { flattenInfinitePages } from "@/features/feed/utils/flattenInfinitePages";
import { ScreenState } from "@/shared/ui/ScreenState";
import type { AppNotification } from "@/shared/types/api";

const kindLabel = (k: AppNotification["kind"]) => {
  switch (k) {
    case "like":
      return "♥ J’aime";
    case "comment":
      return "💬 Commentaire";
    case "follow":
      return "＋ Abonnement";
    default:
      return k;
  }
};

export const NotificationsScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const query = useNotificationsList({ pollWhileFocused: true });
  const { markRead, markAllRead } = useNotificationActions();

  const rows = useMemo(
    () => flattenInfinitePages(query.data?.pages),
    [query.data?.pages]
  );

  const unread = useMemo(() => rows.filter((n) => !n.read_at).length, [rows]);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={styles.back}>←</Text>
        </Pressable>
        <Text style={styles.title}>Notifications</Text>
        <Pressable onPress={() => markAllRead.mutate()} disabled={markAllRead.isPending || unread === 0}>
          <Text style={[styles.markAll, unread === 0 && styles.markAllOff]}>Tout lu</Text>
        </Pressable>
      </View>

      {unread > 0 ? (
        <Text style={styles.badgeLine}>{unread} non lue{unread > 1 ? "s" : ""}</Text>
      ) : null}

      <ScreenState loading={query.isLoading && rows.length === 0} error={null}>
        <FlatList
          data={rows}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          onEndReached={() => query.hasNextPage && query.fetchNextPage()}
          onRefresh={() => query.refetch()}
          refreshing={query.isRefetching}
          ListEmptyComponent={
            query.isLoading ? null : <Text style={styles.empty}>Aucune notification.</Text>
          }
          ListFooterComponent={
            query.isFetchingNextPage ? <ActivityIndicator color="#fe2c55" style={{ padding: 16 }} /> : null
          }
          renderItem={({ item }) => (
            <Pressable
              style={[styles.row, !item.read_at && styles.rowUnread]}
              onPress={() => {
                if (!item.read_at) markRead.mutate(item.id);
                if (item.video) navigation.navigate("VideoDetail", { id: item.video });
              }}
            >
              <Text style={styles.kind}>{kindLabel(item.kind)}</Text>
              <Text style={styles.body}>
                {item.actor_username ? `@${item.actor_username}` : "Quelqu’un"}
                {item.video ? " · vidéo" : ""}
              </Text>
              <Text style={styles.date}>
                {new Date(item.created_at).toLocaleString("fr-FR")}
              </Text>
            </Pressable>
          )}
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
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#222",
  },
  back: { color: "#fff", fontSize: 24, width: 40 },
  title: { color: "#fff", fontSize: 18, fontWeight: "800", flex: 1, textAlign: "center" },
  markAll: { color: "#fe2c55", fontWeight: "700", fontSize: 13 },
  markAllOff: { opacity: 0.35 },
  badgeLine: { color: "#888", paddingHorizontal: 16, paddingVertical: 8, fontSize: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  row: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#1a1a1a",
  },
  rowUnread: { backgroundColor: "#111" },
  kind: { color: "#fe2c55", fontWeight: "700", fontSize: 12 },
  body: { color: "#ddd", fontSize: 14, marginTop: 4 },
  date: { color: "#555", fontSize: 11, marginTop: 6 },
  empty: { color: "#666", textAlign: "center", marginTop: 48 },
});
