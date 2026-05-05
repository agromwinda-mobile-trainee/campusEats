import { memo, useState } from "react";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Video, ResizeMode } from "expo-av";

import { Video as VideoType } from "@/shared/types/api";

const formatCoord = (value: unknown) => {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed.toFixed(2) : null;
};

interface Props {
  item: VideoType;
  isActive?: boolean;
  onLike: (id: number) => void;
  onOpen: (id: number) => void;
  onComment: (id: number) => void;
  onShare: (id: number) => void;
  onUserPress: (userId: number) => void;
  isLiked?: boolean;
}

export const VideoFullCard = memo(
  ({ item, isActive, onLike, onOpen, onComment, onShare, onUserPress, isLiked }: Props) => {
    const { width: winW, height: winH } = useWindowDimensions();
    const [showControls, setShowControls] = useState(false);
    const source = { uri: item.video_file };
    const lat = formatCoord(item.latitude);
    const lng = formatCoord(item.longitude);

    const handleLongPress = () => setShowControls(true);

    return (
      <Pressable
        style={[styles.card, { width: winW, height: winH }]}
        onLongPress={handleLongPress}
        onPress={() => onOpen(item.id)}
      >
        {/* Video */}
        <Video
          source={source}
          style={styles.video}
          isLooping
          isMuted={false}
          resizeMode={ResizeMode.COVER}
          shouldPlay={isActive}
          progressUpdateIntervalMillis={500}
        />

        {/* Dark gradient overlay bottom */}
        <View style={styles.bottomGradient} />

        {/* Right side action buttons — TikTok style */}
        <View style={styles.actionsRight}>
          <Pressable style={styles.actionButton} onPress={() => onUserPress(item.user?.id ?? 0)}>
            <Image
              source={{ uri: (item.user as any)?.avatar ?? "https://i.pravatar.cc/150?u=" + item.user?.username }}
              style={styles.avatarSmall}
            />
            <Text style={styles.actionCount}>{((item.user as any)?.followers_count ?? 0)}</Text>
          </Pressable>

          <Pressable style={styles.actionButton} onPress={() => onLike(item.id)}>
            <Text style={styles.actionIcon}>{isLiked ? "❤️" : "♥️"}</Text>
            <Text style={styles.actionCount}>{item.likes_count}</Text>
          </Pressable>

          <Pressable style={styles.actionButton} onPress={() => onComment(item.id)}>
            <Text style={styles.actionIcon}>💬</Text>
            <Text style={styles.actionCount}>{item.comments_count}</Text>
          </Pressable>

          <Pressable style={styles.actionButton} onPress={() => onShare(item.id)}>
            <Text style={styles.actionIcon}>↗️</Text>
            <Text style={styles.actionCount}>Share</Text>
          </Pressable>
        </View>

        {/* Bottom caption + user info */}
        <View style={styles.bottomInfo}>
          <View style={styles.userRow}>
            <Text style={styles.username}>@{item.user?.username ?? "anonymous"}</Text>
          </View>
          <Text style={styles.caption} numberOfLines={2}>
            {item.caption}
          </Text>
          <View style={styles.locationRow}>
            <Text style={styles.location}>
              📍 {lat && lng ? `${lat}, ${lng}` : "Localisation indisponible"}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  }
);

export const VideoFullCardSkeleton = () => {
  const { width: winW, height: winH } = useWindowDimensions();
  return (
    <View style={[styles.card, { width: winW, height: winH }]}>
      <View style={styles.skeleton} />
      <View style={styles.bottomGradient} />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#000",
  },
  video: { ...StyleSheet.absoluteFillObject },
  bottomGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "40%",
    backgroundColor: "transparent",
  },
  actionsRight: {
    position: "absolute",
    right: 8,
    bottom: 160,
    alignItems: "center",
  },
  actionButton: { alignItems: "center", marginBottom: 20 },
  avatarSmall: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: "#fff", marginBottom: 4 },
  actionIcon: { fontSize: 28, marginBottom: 2 },
  actionCount: { color: "#fff", fontSize: 12, fontWeight: "600", textShadowColor: "rgba(0,0,0,0.8)", textShadowRadius: 2 },
  bottomInfo: {
    position: "absolute",
    left: 12,
    right: 72,
    bottom: 90,
  },
  userRow: { marginBottom: 6 },
  username: { color: "#fff", fontSize: 16, fontWeight: "700", textShadowColor: "rgba(0,0,0,0.8)", textShadowRadius: 3 },
  caption: { color: "#eee", fontSize: 14, fontWeight: "400", marginBottom: 6, textShadowColor: "rgba(0,0,0,0.8)", textShadowRadius: 2 },
  locationRow: { flexDirection: "row", alignItems: "center" },
  location: { color: "#aaa", fontSize: 12 },
  skeleton: { flex: 1, backgroundColor: "#1a1a1a" },
});
