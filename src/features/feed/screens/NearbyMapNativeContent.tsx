import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapView, { Marker, Region } from "react-native-maps";
import { Video, ResizeMode } from "expo-av";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { interactionService } from "@/features/interactions/api/interactionService";
import type { VideoItem } from "@/shared/types/video";

export type NearbyMapNativeContentProps = {
  initialRegion: Region;
  coords: { lat: number; lng: number };
  videosOnMap: VideoItem[];
  videosLength: number;
  feedQuery: {
    isFetching: boolean;
    isError: boolean;
    refetch: () => void;
    hasNextPage: boolean;
  };
  feedQueryKey: unknown[];
  isTabFocused: boolean;
};

/**
 * Chargé via require() depuis NearbyFeedScreen (hors Expo Go / web) pour éviter Metro/React.lazy.
 */
export function NearbyMapNativeContent({
  initialRegion,
  coords,
  videosOnMap,
  videosLength,
  feedQuery,
  feedQueryKey,
  isTabFocused,
}: NearbyMapNativeContentProps) {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const mapRef = useRef<MapView>(null);
  const didFitRef = useRef(false);

  const [selected, setSelected] = useState<VideoItem | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const markerCoords = useMemo(
    () =>
      videosOnMap.map((v) => ({
        latitude: v.latitude,
        longitude: v.longitude,
      })),
    [videosOnMap]
  );

  useEffect(() => {
    if (!mapRef.current || markerCoords.length === 0 || didFitRef.current) return;
    didFitRef.current = true;
    const withUser =
      coords != null
        ? [{ latitude: coords.lat, longitude: coords.lng }, ...markerCoords]
        : markerCoords;
    mapRef.current.fitToCoordinates(withUser, {
      edgePadding: {
        top: insets.top + 72,
        right: 48,
        bottom: insets.bottom + 100,
        left: 48,
      },
      animated: true,
    });
  }, [markerCoords, coords, insets.top, insets.bottom]);

  const openVideo = useCallback((item: VideoItem) => {
    setSelected(item);
    setModalVisible(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalVisible(false);
    setSelected(null);
  }, []);

  const likeMutation = useMutation({
    mutationFn: (videoId: number) => interactionService.likeVideo(videoId),
    onMutate: async (videoId) => {
      const qk = [...feedQueryKey];
      await queryClient.cancelQueries({ queryKey: qk });
      const previous = queryClient.getQueryData(qk);
      queryClient.setQueryData(qk, (old: unknown) => {
        const data = old as { pages: { results: VideoItem[] }[] } | undefined;
        if (!data?.pages) return old;
        return {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            results: page.results.map((v) =>
              v.id === videoId ? { ...v, likes_count: v.likes_count + 1 } : v
            ),
          })),
        };
      });
      return { previous };
    },
    onError: (_e, _id, ctx) => {
      if (ctx?.previous) queryClient.setQueryData([...feedQueryKey], ctx.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
    },
  });

  const playInModal = modalVisible && isTabFocused && !!selected;

  return (
    <View style={styles.fill}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
        userInterfaceStyle="dark"
      >
        {videosOnMap.map((item) => (
          <Marker
            key={item.id}
            coordinate={{ latitude: item.latitude, longitude: item.longitude }}
            pinColor="#fe2c55"
            title={`@${item.username}`}
            description={item.caption ? item.caption.slice(0, 80) : undefined}
            onPress={() => openVideo(item)}
            tracksViewChanges={false}
          />
        ))}
      </MapView>

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
        <View style={styles.topChip}>
          <Text style={styles.topTitle}>Vidéos autour de toi</Text>
          <Text style={styles.topSub}>
            {feedQuery.isFetching && !videosLength ? "Chargement…" : `${videosOnMap.length} sur la carte`}
            {feedQuery.hasNextPage ? " · chargement…" : ""}
          </Text>
        </View>
        <Pressable
          style={styles.refreshBtn}
          onPress={() => {
            didFitRef.current = false;
            feedQuery.refetch();
          }}
          hitSlop={12}
        >
          <Ionicons name="refresh" size={22} color="#fff" />
        </Pressable>
      </View>

      <View style={[styles.bottomHint, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Text style={styles.hintText}>Touche un marqueur pour lire la vidéo. Ferme pour revenir à la carte.</Text>
      </View>

      {feedQuery.isError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorSmall}>Impossible de charger les vidéos proches.</Text>
        </View>
      ) : null}

      <Modal
        visible={modalVisible}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={closeModal}
      >
        <View style={styles.modalRoot}>
          <Pressable style={styles.modalBackdrop} onPress={closeModal} accessibilityRole="button" />
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalUser} numberOfLines={1}>
                @{selected?.username ?? ""}
              </Text>
              <View style={styles.modalActions}>
                {selected ? (
                  <Pressable
                    onPress={() => likeMutation.mutate(selected.id)}
                    hitSlop={10}
                    disabled={likeMutation.isPending}
                  >
                    <Ionicons name="heart" size={26} color="#fe2c55" />
                  </Pressable>
                ) : null}
                <Pressable onPress={closeModal} hitSlop={12} accessibilityLabel="Fermer">
                  <Ionicons name="close-circle" size={32} color="#fff" />
                </Pressable>
              </View>
            </View>

            {selected?.caption ? (
              <Text style={styles.modalCaption} numberOfLines={3}>
                {selected.caption}
              </Text>
            ) : null}

            <View style={styles.videoWrap}>
              {selected?.video_url ? (
                <Video
                  source={{ uri: selected.video_url }}
                  style={styles.video}
                  resizeMode={ResizeMode.CONTAIN}
                  isLooping
                  shouldPlay={playInModal}
                  isMuted={false}
                  volume={1}
                  useNativeControls
                />
              ) : (
                <Text style={styles.errorSmall}>Vidéo indisponible</Text>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#000" },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 12,
  },
  topChip: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  topTitle: { color: "#fff", fontWeight: "800", fontSize: 15 },
  topSub: { color: "#999", fontSize: 12, marginTop: 4 },
  refreshBtn: {
    backgroundColor: "rgba(0,0,0,0.72)",
    borderRadius: 22,
    padding: 10,
    borderWidth: 1,
    borderColor: "#333",
  },
  bottomHint: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 0,
  },
  hintText: {
    color: "#bbb",
    fontSize: 12,
    textAlign: "center",
    backgroundColor: "rgba(0,0,0,0.65)",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    overflow: "hidden",
  },
  errorBanner: {
    position: "absolute",
    left: 16,
    right: 16,
    top: "38%",
    backgroundColor: "rgba(254,44,85,0.2)",
    padding: 12,
    borderRadius: 10,
  },
  errorSmall: { color: "#fe2c55", textAlign: "center", fontSize: 13 },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  modalSheet: {
    backgroundColor: "#121212",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    maxHeight: "88%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  modalUser: { color: "#fe2c55", fontWeight: "800", fontSize: 16, flex: 1, marginRight: 12 },
  modalActions: { flexDirection: "row", alignItems: "center", gap: 14 },
  modalCaption: { color: "#ddd", fontSize: 14, marginBottom: 12 },
  videoWrap: {
    width: "100%",
    aspectRatio: 9 / 16,
    maxHeight: 420,
    backgroundColor: "#000",
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  video: { width: "100%", height: "100%" },
});

export default NearbyMapNativeContent;
