import { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Video, ResizeMode } from "expo-av";

import { Video as VideoType } from "@/shared/types/api";

interface Props {
  item: VideoType;
  onLike: (id: number) => void;
  onOpen: (id: number) => void;
}

export const VideoCard = memo(({ item, onLike, onOpen }: Props) => {
  const source = useMemo(() => ({ uri: item.video_file }), [item.video_file]);

  return (
    <Pressable style={styles.card} onPress={() => onOpen(item.id)}>
      <Video source={source} style={styles.video} isLooping shouldPlay resizeMode={ResizeMode.COVER} />
      <View style={styles.overlay}>
        <Text style={styles.caption}>{item.caption}</Text>
        <Pressable onPress={() => onLike(item.id)}>
          <Text style={styles.action}>Like ({item.likes_count})</Text>
        </Pressable>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { height: 640, backgroundColor: "#121212", marginBottom: 12, borderRadius: 16, overflow: "hidden" },
  video: { flex: 1 },
  overlay: { position: "absolute", left: 12, right: 12, bottom: 20 },
  caption: { color: "white", fontSize: 16, marginBottom: 10 },
  action: { color: "#57b9ff", fontWeight: "700" },
});
