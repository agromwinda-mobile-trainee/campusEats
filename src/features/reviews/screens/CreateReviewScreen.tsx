import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useCreateReview } from "@/features/reviews/hooks/useReviews";
import { KeyboardDismissView } from "@/shared/ui/KeyboardDismissView";
import { scrollViewKeyboardDismissProps } from "@/shared/ui/keyboardDismiss";
import { normalizeApiError } from "@/shared/utils/error";

async function tryGetCurrentCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  try {
    let { status } = await Location.getForegroundPermissionsAsync();
    if (status !== Location.PermissionStatus.GRANTED) {
      const req = await Location.requestForegroundPermissionsAsync();
      status = req.status;
    }
    if (status !== Location.PermissionStatus.GRANTED) {
      return null;
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    };
  } catch {
    return null;
  }
}

export const CreateReviewScreen = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const createMutation = useCreateReview();
  const [placeName, setPlaceName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [mediaAsset, setMediaAsset] = useState<{ uri: string; name: string; type: string } | null>(null);
  const mediaUri = mediaAsset?.uri ?? null;

  const pickMedia = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"] });
    if (result.canceled) return;
    const asset = result.assets[0];
    const uri = asset.uri;
    const isVid = asset.type === "video";
    const name =
      asset.fileName ?? (isVid ? `review_${Date.now()}.mp4` : `review_${Date.now()}.jpg`);
    const type = asset.mimeType ?? (isVid ? "video/mp4" : "image/jpeg");
    setMediaAsset({ uri, name, type });
  };

  const canSubmit = useMemo(
    () => placeName.trim().length > 0 && rating >= 1 && rating <= 5,
    [placeName, rating]
  );

  const submit = async () => {
    if (!canSubmit) {
      Alert.alert("Champs requis", "Indique le lieu et une note entre 1 et 5 étoiles.");
      return;
    }

    const coords = await tryGetCurrentCoordinates();

    createMutation.mutate(
      {
        place_name: placeName.trim(),
        rating,
        comment: comment.trim() || undefined,
        media: mediaAsset ?? undefined,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
      },
      {
        onSuccess: () => navigation.goBack(),
        onError: (error) => {
          const { message } = normalizeApiError(error);
          Alert.alert("Publication impossible", message);
        },
      }
    );
  };

  return (
    <KeyboardDismissView style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.headerSide}>
          <Ionicons name="chevron-back" size={26} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Nouvel avis</Text>
        <View style={styles.headerSide} />
      </View>

      <ScrollView
        {...scrollViewKeyboardDismissProps}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}
      >
        <Text style={styles.label}>Lieu (obligatoire)</Text>
        <TextInput
          style={styles.input}
          value={placeName}
          onChangeText={setPlaceName}
          placeholder="Ex. Cafétéria centrale"
          placeholderTextColor="#555"
        />

        <Text style={styles.label}>Note (obligatoire)</Text>
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Pressable key={star} onPress={() => setRating(star)} hitSlop={8}>
              <Ionicons
                name={star <= rating ? "star" : "star-outline"}
                size={36}
                color={star <= rating ? "#febc2e" : "#444"}
              />
            </Pressable>
          ))}
        </View>
        <Text style={styles.ratingHint}>{rating}/5</Text>

        <Text style={styles.label}>Commentaire (optionnel)</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={comment}
          onChangeText={setComment}
          placeholder="Ton retour sur la qualité, le service…"
          placeholderTextColor="#555"
          multiline
        />

        <Text style={styles.label}>Photo ou vidéo (optionnel)</Text>
        <Pressable style={styles.secondaryBtn} onPress={pickMedia}>
          <Ionicons name="images-outline" size={20} color="#fe2c55" />
          <Text style={styles.secondaryBtnText}>
            {mediaUri ? "Média sélectionné · changer" : "Choisir un média"}
          </Text>
        </Pressable>

        {!canSubmit ? (
          <Text style={styles.hint}>Indique le nom du lieu et une note pour publier.</Text>
        ) : null}

        <Pressable
          style={[
            styles.primaryBtn,
            (!canSubmit || createMutation.isPending) && styles.primaryBtnInactive,
          ]}
          onPress={() => void submit()}
          disabled={createMutation.isPending}
        >
          {createMutation.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="send" size={18} color="#fff" />
              <Text style={styles.primaryBtnText}>Publier</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardDismissView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#1a1a1a",
  },
  headerSide: { width: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: "#fff", fontSize: 17, fontWeight: "800" },
  scrollContent: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 20 },
  label: {
    color: "#888",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
    marginTop: 4,
  },
  input: {
    backgroundColor: "#121212",
    color: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    fontSize: 16,
  },
  multiline: {
    minHeight: 120,
    textAlignVertical: "top",
    paddingTop: 12,
  },
  starsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  ratingHint: {
    color: "#666",
    fontSize: 13,
    marginBottom: 16,
    textAlign: "center",
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#333",
    backgroundColor: "#0d0d0d",
  },
  secondaryBtnText: { color: "#ddd", fontWeight: "600", fontSize: 15 },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#fe2c55",
    paddingVertical: 15,
    borderRadius: 12,
  },
  primaryBtnInactive: { opacity: 0.42 },
  primaryBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  hint: {
    color: "#777",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 12,
    lineHeight: 18,
  },
});
