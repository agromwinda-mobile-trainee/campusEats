import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";

import { syncCurrentUserFromApi } from "@/features/auth/utils/syncCurrentUser";
import { usersApi } from "@/features/users/api/usersApi";
import { useAuthStore } from "@/features/auth/hooks/useAuthStore";

export const EditProfileScreen = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const storeUser = useAuthStore((s) => s.user);

  const profileQuery = useQuery({
    queryKey: ["current-user"],
    queryFn: () => usersApi.getMe(),
  });

  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [pendingAvatarUri, setPendingAvatarUri] = useState<string | null>(null);

  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setUsername(p.username ?? "");
    setBio(p.bio ?? "");
  }, [profileQuery.data]);

  const displayAvatar =
    pendingAvatarUri ??
    profileQuery.data?.avatar ??
    (storeUser?.username
      ? `https://i.pravatar.cc/200?u=${encodeURIComponent(storeUser.username)}`
      : undefined);

  const patchMutation = useMutation({
    mutationFn: (body: Partial<{ username: string; bio: string }>) => usersApi.patchMe(body),
    onSuccess: async () => {
      await syncCurrentUserFromApi();
      queryClient.invalidateQueries({ queryKey: ["current-user"] });
      queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
      if (storeUser?.id != null) {
        queryClient.invalidateQueries({ queryKey: ["user-videos", storeUser.id] });
        queryClient.invalidateQueries({ queryKey: ["user-videos-feed", storeUser.id] });
      }
      setPendingAvatarUri(null);
      navigation.goBack();
    },
    onError: (e: unknown) => {
      const msg =
        typeof e === "object" && e !== null && "response" in e
          ? JSON.stringify((e as { response?: { data?: unknown } }).response?.data ?? "")
          : String(e);
      Alert.alert("Erreur", msg.length < 200 ? msg : "Impossible d’enregistrer (pseudo déjà pris ?).");
    },
  });

  const invalidateFeedsAfterAvatar = async () => {
    await syncCurrentUserFromApi();
    queryClient.invalidateQueries({ queryKey: ["current-user"] });
    queryClient.invalidateQueries({ queryKey: ["videos-feed"] });
    if (storeUser?.id != null) {
      queryClient.invalidateQueries({ queryKey: ["user-videos", storeUser.id] });
      queryClient.invalidateQueries({ queryKey: ["user-videos-feed", storeUser.id] });
    }
    profileQuery.refetch();
  };

  const uploadMutation = useMutation({
    mutationFn: (p: { uri: string; fileName: string; mimeType: string }) =>
      usersApi.uploadAvatar(p.uri, { fileName: p.fileName, mimeType: p.mimeType }),
    onSuccess: async () => {
      setPendingAvatarUri(null);
      await invalidateFeedsAfterAvatar();
    },
    onError: () => Alert.alert("Erreur", "Impossible d’envoyer la photo (taille ou format)."),
  });

  const removeAvatarMutation = useMutation({
    mutationFn: () => usersApi.patchMe({ avatar: "" }),
    onSuccess: async () => {
      setPendingAvatarUri(null);
      await invalidateFeedsAfterAvatar();
    },
    onError: () => Alert.alert("Erreur", "Impossible de supprimer la photo."),
  });

  const pickAvatar = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permission.status !== "granted") {
      Alert.alert("Permission", "Autorise l’accès à la galerie pour changer la photo.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    if (!asset?.uri) return;
    const uri = asset.uri;
    const mime =
      asset.mimeType ??
      (uri.toLowerCase().endsWith(".png")
        ? "image/png"
        : uri.toLowerCase().endsWith(".webp")
          ? "image/webp"
          : "image/jpeg");
    const fileName =
      asset.fileName ??
      (mime === "image/png" ? "avatar.png" : mime === "image/webp" ? "avatar.webp" : "avatar.jpg");
    if (asset.fileSize != null && asset.fileSize > 5 * 1024 * 1024) {
      Alert.alert("Fichier trop lourd", "Maximum 5 Mo (recommandation serveur).");
      return;
    }
    setPendingAvatarUri(uri);
    uploadMutation.mutate({ uri, fileName, mimeType: mime });
  };

  const onSaveText = () => {
    const p = profileQuery.data;
    if (!p) {
      Alert.alert("Chargement", "Attends le chargement du profil.");
      return;
    }

    const origUser = (p.username ?? "").trim();
    const origBio = (p.bio ?? "").trim();
    const nextUser = username.trim();
    const nextBio = bio.trim();

    const body: Partial<{ username: string; bio: string }> = {};
    if (nextUser !== origUser) {
      if (nextUser.length < 2) {
        Alert.alert("Pseudo", "Choisis un pseudo d’au moins 2 caractères.");
        return;
      }
      body.username = nextUser;
    }
    if (nextBio !== origBio) {
      body.bio = nextBio;
    }

    if (Object.keys(body).length === 0) {
      navigation.goBack();
      return;
    }

    patchMutation.mutate(body);
  };

  const confirmRemoveAvatar = () => {
    Alert.alert(
      "Supprimer la photo ?",
      "Tu pourras en ajouter une nouvelle depuis la galerie.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Supprimer",
          style: "destructive",
          onPress: () => removeAvatarMutation.mutate(),
        },
      ]
    );
  };

  const busy =
    profileQuery.isLoading ||
    patchMutation.isPending ||
    uploadMutation.isPending ||
    removeAvatarMutation.isPending;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.headerBtn} hitSlop={12}>
          <Ionicons name="close" size={28} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Modifier le profil</Text>
        <Pressable
          onPress={onSaveText}
          style={styles.headerBtn}
          hitSlop={12}
          disabled={busy}
        >
          {patchMutation.isPending ? (
            <ActivityIndicator size="small" color="#fe2c55" />
          ) : (
            <Text style={styles.saveTxt}>Enregistrer</Text>
          )}
        </Pressable>
      </View>

      {profileQuery.isError ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>Chargement du profil impossible.</Text>
          <Pressable style={styles.retryBtn} onPress={() => profileQuery.refetch()}>
            <Text style={styles.retryBtnText}>Réessayer</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.avatarBlock}>
            {displayAvatar ? (
              <Image source={{ uri: displayAvatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={48} color="#555" />
              </View>
            )}
            {uploadMutation.isPending ? (
              <ActivityIndicator color="#fe2c55" style={styles.avatarSpinner} />
            ) : null}
            <View style={styles.avatarActions}>
              <Pressable style={styles.linkBtn} onPress={pickAvatar} disabled={busy}>
                <Ionicons name="image-outline" size={20} color="#fe2c55" />
                <Text style={styles.linkTxt}>Changer la photo</Text>
              </Pressable>
              {profileQuery.data?.avatar ? (
                <Pressable
                  style={styles.linkBtn}
                  onPress={confirmRemoveAvatar}
                  disabled={busy}
                >
                  <Ionicons name="trash-outline" size={20} color="#888" />
                  <Text style={styles.linkTxtMuted}>Supprimer</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <Text style={styles.label}>Pseudo</Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            style={styles.input}
            placeholder="ton_pseudo"
            placeholderTextColor="#555"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!patchMutation.isPending}
          />

          <Text style={styles.label}>Bio</Text>
          <TextInput
            value={bio}
            onChangeText={setBio}
            style={[styles.input, styles.bioInput]}
            placeholder="Quelques mots sur toi…"
            placeholderTextColor="#555"
            multiline
            textAlignVertical="top"
            editable={!patchMutation.isPending}
          />

          {profileQuery.data?.email ? (
            <>
              <Text style={styles.label}>E-mail</Text>
              <Text style={styles.readonly}>{profileQuery.data.email}</Text>
              <Text style={styles.hint}>L’e-mail n’est pas modifiable depuis l’app.</Text>
            </>
          ) : null}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#000" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#222",
  },
  headerBtn: { minWidth: 72, paddingVertical: 8 },
  headerTitle: {
    flex: 1,
    color: "#fff",
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  saveTxt: { color: "#fe2c55", fontWeight: "800", fontSize: 16, textAlign: "right" },
  scroll: { padding: 20, paddingBottom: 40 },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  errorText: { color: "#fe2c55", marginBottom: 12 },
  retryBtn: {
    backgroundColor: "#fe2c55",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: { color: "#fff", fontWeight: "700" },
  avatarBlock: { alignItems: "center", marginBottom: 28 },
  avatar: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 3,
    borderColor: "#fe2c55",
  },
  avatarPlaceholder: {
    backgroundColor: "#1a1a1a",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarSpinner: { marginTop: 12 },
  avatarActions: { flexDirection: "row", gap: 20, marginTop: 14 },
  linkBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
  linkTxt: { color: "#fe2c55", fontWeight: "700", fontSize: 15 },
  linkTxtMuted: { color: "#888", fontWeight: "600", fontSize: 15 },
  label: {
    color: "#888",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
    textTransform: "uppercase",
  },
  input: {
    backgroundColor: "#141414",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    color: "#fff",
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 18,
  },
  bioInput: { minHeight: 100, paddingTop: 12 },
  readonly: {
    color: "#aaa",
    fontSize: 15,
    marginBottom: 6,
  },
  hint: { color: "#555", fontSize: 12, marginBottom: 18 },
});
