import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Video, ResizeMode, AVPlaybackStatus } from "expo-av";

import type { VideoItem } from "@/shared/types/video";

const DOUBLE_TAP_MS = 280;

interface Props {
  item: VideoItem;
  isActive: boolean;
  onLike: () => void;
  /** Hauteur de la zone liste (au-dessus de la tab bar), pour paging plein écran */
  itemHeight: number;
}

export const VideoFeedItem = memo(({ item, isActive, onLike, itemHeight }: Props) => {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [buffering, setBuffering] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const firstTapAtRef = useRef(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const source = useMemo(() => ({ uri: item.video_url }), [item.video_url]);

  useEffect(() => {
    if (!isActive) setUserPaused(false);
  }, [isActive]);

  useEffect(
    () => () => {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    },
    []
  );

  const handleVideoSurfacePress = useCallback(() => {
    if (!isActive) return;
    const now = Date.now();
    if (now - firstTapAtRef.current < DOUBLE_TAP_MS && firstTapAtRef.current > 0) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      firstTapAtRef.current = 0;
      onLike();
      return;
    }
    firstTapAtRef.current = now;
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      singleTapTimerRef.current = null;
      firstTapAtRef.current = 0;
      setUserPaused((p) => !p);
    }, DOUBLE_TAP_MS);
  }, [isActive, onLike]);

  const onPlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    if (!status.isLoaded) {
      // Pas d’overlay d’erreur ici : au démarrage `isLoaded` est souvent false le temps du chargement,
      // et afficher une erreur à ce moment-là produisait un flash « lecture impossible » avant la lecture.
      setBuffering(true);
      return;
    }
    setBuffering(status.isBuffering ?? false);
  }, []);

  if (!item.video_url) {
    return (
      <View style={[styles.cardBase, { height: itemHeight, width: windowWidth }, styles.center]}>
        <Text style={styles.errorText}>Video indisponible</Text>
      </View>
    );
  }

  return (
    <View style={[styles.cardBase, { height: itemHeight, width: windowWidth }]}>
      <Video
        source={source}
        style={styles.video}
        isLooping
        shouldPlay={isActive && !userPaused}
        isMuted={false}
        volume={1}
        resizeMode={ResizeMode.COVER}
        progressUpdateIntervalMillis={500}
        onPlaybackStatusUpdate={onPlaybackStatusUpdate}
      />

      <Pressable
        style={styles.tapLayer}
        onPress={handleVideoSurfacePress}
        accessibilityRole="button"
        accessibilityLabel="Lecture: un tap met en pause, deux taps j'aime"
      />

      {userPaused && isActive && (
        <View style={styles.pausedHint} pointerEvents="none">
          <Ionicons name="play" size={64} color="rgba(255,255,255,0.85)" />
        </View>
      )}

      {buffering && isActive && (
        <View style={styles.bufferOverlay}>
          <ActivityIndicator color="#fe2c55" size="large" />
        </View>
      )}

      <View
        style={[
          styles.overlay,
          {
            paddingBottom: Math.max(insets.bottom, 6) + 2,
            paddingRight: 82,
          },
        ]}
        pointerEvents="none"
      >
        <Text style={styles.username}>@{item.username}</Text>
        {item.caption ? (
          <Text style={styles.caption} numberOfLines={4}>
            {item.caption}
          </Text>
        ) : null}
        {item.sound ? (
          <Text style={styles.soundLbl} numberOfLines={1}>
            ♪ {item.sound.title}
          </Text>
        ) : null}
        <Text style={styles.meta}>
          {item.views_count} vues · {item.likes_count} j’aime · {item.comments_count} commentaires
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  cardBase: {
    backgroundColor: "#000",
  },
  video: { ...StyleSheet.absoluteFillObject },
  tapLayer: {
    ...StyleSheet.absoluteFillObject,
    right: 72,
    zIndex: 2,
    backgroundColor: "transparent",
  },
  pausedHint: {
    ...StyleSheet.absoluteFillObject,
    right: 72,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2,
  },
  center: { justifyContent: "center", alignItems: "center" },
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingLeft: 14,
    justifyContent: "flex-end",
  },
  username: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 15,
    marginBottom: 3,
  },
  caption: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 4,
  },
  soundLbl: {
    color: "#fe2c55",
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 3,
  },
  meta: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
  },
  bufferOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.25)",
  },
});
