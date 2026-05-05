import { memo, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

/** Chargé uniquement à la demande : évite le crash si le module natif n’est pas dans le binaire (Expo Go / ancien build). */
async function getVideoThumbnailUri(videoUri: string): Promise<string | null> {
  try {
    const { getThumbnailAsync } = await import("expo-video-thumbnails");
    const { uri } = await getThumbnailAsync(videoUri, { time: 750, quality: 0.75 });
    return uri ?? null;
  } catch {
    return null;
  }
}

const COLS = 3;
const GAP = 2;

interface Props {
  /** URI absolue de la vidéo ; une miniature est générée côté natif (première image utile). */
  videoUri?: string | null;
  /** Si le backend envoie déjà une image (prioritaire sur la génération). */
  posterUri?: string | null;
  likesCount: number;
  viewsCount?: number;
  onPress: () => void;
}

/** Grille type chaîne courte : miniature style YouTube + stats. */
export const ProfileVideoThumb = memo(
  ({ videoUri, posterUri, likesCount, viewsCount, onPress }: Props) => {
    const { width: windowWidth } = useWindowDimensions();
    const cell = useMemo(
      () => (windowWidth - GAP * (COLS + 1)) / COLS,
      [windowWidth]
    );

    const [thumbUri, setThumbUri] = useState<string | null>(posterUri ?? null);
    const [thumbLoading, setThumbLoading] = useState(() => {
      if (posterUri) return false;
      return !!videoUri && Platform.OS !== "web";
    });

    useEffect(() => {
      if (posterUri) {
        setThumbUri(posterUri);
        setThumbLoading(false);
        return;
      }
      setThumbUri(null);
      if (!videoUri || Platform.OS === "web") {
        setThumbLoading(false);
        return;
      }

      let cancelled = false;
      setThumbLoading(true);
      (async () => {
        const uri = await getVideoThumbnailUri(videoUri);
        if (!cancelled) {
          setThumbUri(uri);
          setThumbLoading(false);
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [videoUri, posterUri]);

    return (
      <Pressable style={[styles.wrap, { width: cell }]} onPress={onPress}>
        {thumbUri ? (
          <>
            <Image source={{ uri: thumbUri }} style={styles.cover} resizeMode="cover" />
            <View style={styles.playBadge} pointerEvents="none">
              <Ionicons name="play" size={18} color="#fff" />
            </View>
          </>
        ) : (
          <View style={styles.inner}>
            {thumbLoading ? (
              <ActivityIndicator size="small" color="#888" />
            ) : (
              <Ionicons name="play" size={26} color="rgba(255,255,255,0.95)" />
            )}
          </View>
        )}

        <View style={styles.overlay}>
          <View style={styles.statRow}>
            <Ionicons name="heart" size={11} color="#fff" style={styles.statIcon} />
            <Text style={styles.statText}>{likesCount}</Text>
          </View>
          {viewsCount != null && viewsCount > 0 ? (
            <View style={styles.statRow}>
              <Ionicons name="play" size={10} color="#fff" style={styles.statIcon} />
              <Text style={styles.statText}>{viewsCount}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  }
);

const styles = StyleSheet.create({
  wrap: {
    aspectRatio: 1,
    margin: GAP / 2,
    borderRadius: 2,
    overflow: "hidden",
    backgroundColor: "#141414",
  },
  cover: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#0a0a0a",
  },
  inner: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1c1c1c",
  },
  playBadge: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -18,
    marginLeft: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingLeft: 3,
  },
  overlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 5,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  statRow: { flexDirection: "row", alignItems: "center" },
  statIcon: { marginRight: 3 },
  statText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
  },
});
