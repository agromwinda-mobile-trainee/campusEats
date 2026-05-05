import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";

import { flattenInfinitePages } from "@/features/feed/utils/flattenInfinitePages";
import { useSoundsList } from "@/features/sounds/hooks/useSoundsList";
import { videoService } from "@/features/videos/api/videoService";
import { normalizeApiError } from "@/shared/utils/error";
import { KeyboardDismissView } from "@/shared/ui/KeyboardDismissView";
import { flatListKeyboardDismissProps, scrollViewKeyboardDismissProps } from "@/shared/ui/keyboardDismiss";

interface SelectedVideo {
  uri: string;
  name: string;
  type: string;
  sizeBytes?: number;
  durationMs?: number;
}
const MAX_VIDEO_DURATION_SECONDS = 20;

const inferVideoMimeType = (uri: string, fallback?: string | null) => {
  if (fallback) return fallback;
  const lower = uri.toLowerCase();
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".m4v")) return "video/x-m4v";
  if (lower.endsWith(".webm")) return "video/webm";
  return "video/mp4";
};

export const CreateVideoScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const queryClient = useQueryClient();
  const [caption, setCaption] = useState("");
  const [selectedVideo, setSelectedVideo] = useState<SelectedVideo | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [soundModalOpen, setSoundModalOpen] = useState(false);
  const [soundId, setSoundId] = useState<number | undefined>(undefined);
  const soundsQuery = useSoundsList();
  const soundRows = useMemo(
    () => flattenInfinitePages(soundsQuery.data?.pages),
    [soundsQuery.data?.pages]
  );
  const selectedSizeMb = selectedVideo?.sizeBytes
    ? Math.round((selectedVideo.sizeBytes / 1024 / 1024) * 10) / 10
    : null;
  const createMutation = useMutation({
    mutationFn: videoService.createVideo,
    onSuccess: () => {
      setCaption("");
      setSelectedVideo(null);
      setFeedback("Video publiee avec succes.");
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
      navigation.navigate("ForYou");
    },
    onError: (error) => {
      const normalized = normalizeApiError(error);
      if (normalized.status === 413) {
        setFeedback(
          `Upload refuse par le serveur (413)${selectedSizeMb ? ` pour ${selectedSizeMb} MB` : ""}. ` +
            "La limite backend est probablement plus basse."
        );
        return;
      }
      setFeedback(`Upload refuse (${normalized.status}): ${normalized.message}`);
    },
  });

  const pickVideo = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== "granted") {
        setFeedback("Permission galerie refusee.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos"],
        allowsEditing: true,
        videoMaxDuration: MAX_VIDEO_DURATION_SECONDS,
        quality: 1,
      });
      if (!result.canceled) {
        const asset = result.assets[0];
        const uri = asset.uri;
        const durationMs = asset.duration ?? 0;
        if (!uri) {
          setFeedback("Impossible de lire ce fichier video.");
          return;
        }
        if (durationMs > MAX_VIDEO_DURATION_SECONDS * 1000) {
          setSelectedVideo(null);
          setFeedback(
            `Choisis un extrait de ${MAX_VIDEO_DURATION_SECONDS}s maximum dans l'editeur avant de valider.`
          );
          return;
        }
        const type = inferVideoMimeType(uri, asset.mimeType);
        const extension = type === "video/quicktime" ? "mov" : "mp4";
        const name = asset.fileName ?? `upload-${Date.now()}.${extension}`;
        setSelectedVideo({
          uri,
          name,
          type,
          sizeBytes: asset.fileSize,
          durationMs,
        });
        setFeedback(null);
      }
    } catch {
      setFeedback("Impossible d'ouvrir la video. Choisis une video locale depuis Photos.");
    }
  };

  const submit = async () => {
    if (!selectedVideo) {
      setFeedback("Selectionne une video d'abord.");
      return;
    }
    const locationPermission = await Location.requestForegroundPermissionsAsync();
    const location =
      locationPermission.status === "granted" ? await Location.getCurrentPositionAsync({}) : null;
    createMutation.mutate({
      caption: caption.trim(),
      latitude: location?.coords.latitude,
      longitude: location?.coords.longitude,
      soundId,
      video: selectedVideo,
    });
  };

  return (
    <KeyboardDismissView style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollInner,
          {
            paddingTop: Math.max(insets.top, 12) + 8,
            paddingBottom: Math.max(insets.bottom, 16) + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
        {...scrollViewKeyboardDismissProps}
      >
        <Text style={styles.title}>Ajouter une video</Text>
        <Text style={styles.subtitle}>Partage un moment food de ton campus</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Description</Text>
          <TextInput
            style={styles.input}
            value={caption}
            onChangeText={setCaption}
            placeholder="Ex: Le meilleur tacos pres de la fac"
            placeholderTextColor="#666"
            multiline
          />

          <View style={styles.statusBox}>
            <Text style={styles.statusTitle}>Fichier video</Text>
            <Text style={styles.helper} selectable>
              {selectedVideo ? `Video selectionnee (${selectedVideo.name})` : "Aucune video selectionnee"}
            </Text>
            {!!selectedVideo?.sizeBytes && (
              <Text style={styles.helper}>
                Taille: {Math.round(selectedVideo.sizeBytes / 1024 / 1024)} MB
              </Text>
            )}
            {!!selectedVideo?.durationMs && (
              <Text style={styles.helper}>
                Duree: {Math.ceil(selectedVideo.durationMs / 1000)}s / {MAX_VIDEO_DURATION_SECONDS}s max
              </Text>
            )}
          </View>

          {!!feedback && (
            <Text style={styles.feedback} selectable>
              {feedback}
            </Text>
          )}

          <Text style={styles.trimHint}>Tu pourras couper ton extrait a l'etape suivante.</Text>

          <Pressable style={[styles.button, styles.soundBtn]} onPress={() => setSoundModalOpen(true)}>
            <Text style={styles.secondaryButtonText}>
              {soundId != null ? `Son sélectionné (id ${soundId}) · modifier` : "Choisir un son (optionnel)"}
            </Text>
          </Pressable>
          {soundId != null ? (
            <Pressable onPress={() => setSoundId(undefined)}>
              <Text style={styles.clearSound}>Retirer le son</Text>
            </Pressable>
          ) : null}

          <Pressable style={[styles.button, styles.secondaryButton]} onPress={pickVideo}>
            <Text style={styles.secondaryButtonText}>Choisir une video</Text>
          </Pressable>

          <Pressable
            style={[styles.button, styles.primaryButton, createMutation.isPending && styles.buttonDisabled]}
            onPress={submit}
            disabled={createMutation.isPending}
          >
            <Text style={styles.primaryButtonText}>
              {createMutation.isPending ? "Publication..." : "Publier la video"}
            </Text>
          </Pressable>
        </View>

        <Text style={styles.bottomHint}>
          La localisation est ajoutee automatiquement si tu autorises l'acces GPS. Choisis un extrait de{" "}
          {MAX_VIDEO_DURATION_SECONDS}s maximum.
        </Text>
      </ScrollView>

      <Modal visible={soundModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Bibliothèque de sons</Text>
            <FlatList
              data={soundRows}
              keyExtractor={(s) => String(s.id)}
              {...flatListKeyboardDismissProps}
              onEndReached={() => soundsQuery.hasNextPage && soundsQuery.fetchNextPage()}
              ListEmptyComponent={
                soundsQuery.isLoading ? (
                  <Text style={styles.helper}>Chargement…</Text>
                ) : (
                  <Text style={styles.helper}>Aucun son listé.</Text>
                )
              }
              renderItem={({ item }) => (
                <Pressable
                  style={styles.soundRow}
                  onPress={() => {
                    setSoundId(item.id);
                    setSoundModalOpen(false);
                  }}
                >
                  <Text style={styles.soundTitle} numberOfLines={3}>
                    {item.title}
                  </Text>
                  <Text style={styles.soundSub}>#{item.id}</Text>
                </Pressable>
              )}
            />
            <Pressable style={styles.modalClose} onPress={() => setSoundModalOpen(false)}>
              <Text style={styles.modalCloseText}>Fermer</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardDismissView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  scroll: { flex: 1 },
  scrollInner: {
    flexGrow: 1,
    paddingHorizontal: 20,
    maxWidth: "100%",
  },
  title: { color: "#fff", fontSize: 28, fontWeight: "800" },
  subtitle: { color: "#8a8a8a", marginTop: 6, marginBottom: 20, fontSize: 14, flexShrink: 1 },
  card: {
    backgroundColor: "#121212",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#242424",
    padding: 16,
  },
  label: { color: "#b6b6b6", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 },
  input: {
    backgroundColor: "#1b1b1b",
    color: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
    minHeight: 88,
    textAlignVertical: "top",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#2c2c2c",
  },
  statusBox: { backgroundColor: "#1a1a1a", borderRadius: 10, padding: 12, borderWidth: 1, borderColor: "#2a2a2a", marginBottom: 12 },
  statusTitle: { color: "#f3f3f3", fontWeight: "600", marginBottom: 4 },
  helper: { color: "#b3b3b3", flexShrink: 1 },
  feedback: { color: "#fe2c55", marginBottom: 12, fontWeight: "600", flexShrink: 1 },
  trimHint: { color: "#9b9b9b", marginBottom: 12, fontSize: 12 },
  button: { paddingVertical: 14, borderRadius: 10, marginBottom: 10, alignItems: "center" },
  primaryButton: { backgroundColor: "#fe2c55" },
  primaryButtonText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  secondaryButton: { backgroundColor: "#2a2a2a", borderWidth: 1, borderColor: "#3a3a3a" },
  secondaryButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
    flexShrink: 1,
    paddingHorizontal: 4,
  },
  buttonDisabled: { opacity: 0.6 },
  bottomHint: { color: "#707070", fontSize: 12, marginTop: 14, lineHeight: 18, flexShrink: 1 },
  soundBtn: { backgroundColor: "#252525", borderWidth: 1, borderColor: "#3a3a3a" },
  clearSound: { color: "#888", fontSize: 12, marginBottom: 10, textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#121212",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    maxHeight: "55%",
  },
  modalTitle: { color: "#fff", fontSize: 17, fontWeight: "800", marginBottom: 12 },
  soundRow: {
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#333",
  },
  soundTitle: { color: "#fff", fontSize: 15, fontWeight: "600", flexShrink: 1 },
  soundSub: { color: "#666", fontSize: 11, marginTop: 4 },
  modalClose: {
    marginTop: 12,
    alignItems: "center",
    paddingVertical: 12,
  },
  modalCloseText: { color: "#fe2c55", fontWeight: "700", fontSize: 15 },
});
