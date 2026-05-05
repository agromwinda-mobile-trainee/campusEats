import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useSearchQuery } from "@/features/search/hooks/useSearchQuery";
import { ScreenState } from "@/shared/ui/ScreenState";
import { resolveVideoOwner } from "@/features/videos/utils/resolveVideoOwner";
import type { SearchResultType } from "@/shared/types/api";
import type { User, Video } from "@/shared/types/api";
import { flatListKeyboardDismissProps } from "@/shared/ui/keyboardDismiss";

const TYPES: { key: SearchResultType; label: string }[] = [
  { key: "all", label: "Tout" },
  { key: "users", label: "Comptes" },
  { key: "videos", label: "Vidéos" },
];

export const SearchScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [q, setQ] = useState("");
  const [type, setType] = useState<SearchResultType>("all");
  const search = useSearchQuery(q, type);

  const users = search.data?.users ?? [];
  const videos = search.data?.videos ?? [];
  const showUsers = type === "all" || type === "users";
  const showVideos = type === "all" || type === "videos";
  const listData: { kind: "user" | "video"; item: User | Video }[] = [
    ...(showUsers ? users.map((u) => ({ kind: "user" as const, item: u })) : []),
    ...(showVideos ? videos.map((v) => ({ kind: "video" as const, item: v })) : []),
  ];

  return (
    <View style={styles.container}>
      <Pressable
        style={[styles.top, { paddingTop: insets.top + 8 }]}
        onPress={Keyboard.dismiss}
      >
        <Pressable onPress={() => navigation.goBack()} style={styles.back} hitSlop={12}>
          <Text style={styles.backText}>←</Text>
        </Pressable>
        <Text style={styles.title}>Recherche</Text>
        <View style={styles.back} />
      </Pressable>

      <View style={styles.searchRow}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Mots-clés, @pseudo…"
          placeholderTextColor="#555"
          style={styles.input}
          autoCorrect={false}
        />
      </View>

      <View style={styles.typeRow}>
        {TYPES.map((t) => (
          <Pressable
            key={t.key}
            style={[styles.typeChip, type === t.key && styles.typeChipOn]}
            onPress={() => setType(t.key)}
          >
            <Text style={[styles.typeChipText, type === t.key && styles.typeChipTextOn]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScreenState
        loading={search.isLoading && listData.length === 0}
        error={search.isError ? "Recherche indisponible" : null}
      >
        {q.trim().length === 0 ? (
          <Pressable onPress={Keyboard.dismiss}>
            <Text style={styles.hint}>Tape au moins un caractère (attente 300 ms).</Text>
          </Pressable>
        ) : listData.length === 0 && !search.isLoading ? (
          <Pressable onPress={Keyboard.dismiss}>
            <Text style={styles.hint}>Aucun résultat.</Text>
          </Pressable>
        ) : (
          <FlatList
            data={listData}
            keyExtractor={(row, i) => `${row.kind}-${"id" in row.item ? row.item.id : i}`}
            {...flatListKeyboardDismissProps}
            contentContainerStyle={styles.list}
            onEndReachedThreshold={0.4}
            ListFooterComponent={search.isFetching ? <ActivityIndicator color="#fe2c55" /> : null}
            renderItem={({ item: row }) => {
              if (row.kind === "user") {
                const u = row.item as User;
                return (
                  <Pressable
                    style={styles.row}
                    onPress={() => navigation.navigate("UserProfile", { userId: u.id })}
                  >
                    <Text style={styles.userName}>@{u.username}</Text>
                  </Pressable>
                );
              }
              const v = row.item as Video;
              const owner = resolveVideoOwner(v);
              return (
                <Pressable
                  style={styles.row}
                  onPress={() => {
                    if (owner) {
                      navigation.navigate("UserVideosFeed", {
                        userId: owner.userId,
                        initialVideoId: v.id,
                        username: owner.username,
                      });
                    } else {
                      navigation.navigate("VideoDetail", { id: v.id });
                    }
                  }}
                >
                  <Text style={styles.vidCap} numberOfLines={2}>
                    {v.caption || `Vidéo #${v.id}`}
                  </Text>
                  {v.user != null && typeof v.user === "object" ? (
                    <Text style={styles.vidMeta} numberOfLines={1}>
                      @{v.user.username}
                    </Text>
                  ) : null}
                </Pressable>
              );
            }}
          />
        )}
      </ScreenState>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  back: { width: 40 },
  backText: { color: "#fff", fontSize: 24 },
  title: { flex: 1, color: "#fff", fontSize: 18, fontWeight: "800", textAlign: "center" },
  searchRow: { paddingHorizontal: 16, marginBottom: 10 },
  input: {
    backgroundColor: "#1a1a1a",
    color: "#fff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  typeRow: { flexDirection: "row", paddingHorizontal: 12, marginBottom: 8, flexWrap: "wrap" },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: "#1a1a1a",
    marginRight: 8,
    marginBottom: 6,
  },
  typeChipOn: { backgroundColor: "#fe2c55" },
  typeChipText: { color: "#888", fontWeight: "600", fontSize: 12 },
  typeChipTextOn: { color: "#fff" },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  row: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#222",
  },
  userName: { color: "#fe2c55", fontWeight: "700", fontSize: 15 },
  vidCap: { color: "#eee", fontSize: 14 },
  vidMeta: { color: "#888", fontSize: 12, marginTop: 4, fontWeight: "600" },
  hint: { color: "#666", textAlign: "center", marginTop: 32, paddingHorizontal: 24 },
});
