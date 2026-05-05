import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { FeedScreen } from "@/features/feed/screens/FeedScreen";

export const HomeFeedScreen = () => {
  const isTabFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [mode, setMode] = useState<"for_you" | "following">("for_you");

  const topOverlay = (
    <View style={[styles.topStack, { paddingTop: insets.top + 6 }]}>
      <View style={styles.topFade} pointerEvents="none" />
      <View style={styles.topBar}>
        <Pressable style={styles.iconBtn} onPress={() => navigation.navigate("Search")} hitSlop={12}>
          <Ionicons name="search-outline" size={24} color="#fff" />
        </Pressable>
        <View style={styles.segment}>
          <Pressable
            style={[styles.segBtn, mode === "for_you" && styles.segOn]}
            onPress={() => setMode("for_you")}
          >
            <Text style={[styles.segTxt, mode === "for_you" && styles.segTxtOn]}>Pour toi</Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, mode === "following" && styles.segOn]}
            onPress={() => setMode("following")}
          >
            <Text style={[styles.segTxt, mode === "following" && styles.segTxtOn]}>Suivis</Text>
          </Pressable>
        </View>
        <Pressable style={styles.iconBtn} onPress={() => navigation.navigate("Notifications")} hitSlop={12}>
          <Ionicons name="notifications-outline" size={24} color="#fff" />
        </Pressable>
      </View>
    </View>
  );

  return (
    <FeedScreen
      variant={mode === "for_you" ? "for_you" : "following"}
      topOverlay={topOverlay}
      isTabFocused={isTabFocused}
    />
  );
};

const styles = StyleSheet.create({
  /** Colonne empilée sur la vidéo : léger dégradé lisible + contrôles */
  topStack: {
    width: "100%",
    paddingBottom: 10,
  },
  topFade: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  iconBtn: { width: 40, alignItems: "center", justifyContent: "center" },
  segment: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  segBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "rgba(26,26,26,0.75)",
    marginHorizontal: 4,
  },
  segOn: { backgroundColor: "#fe2c55" },
  segTxt: { color: "#ccc", fontWeight: "700", fontSize: 14 },
  segTxtOn: { color: "#fff" },
});
