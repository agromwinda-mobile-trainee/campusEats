import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { z } from "zod";
import { useNavigation } from "@react-navigation/native";

import { authService } from "@/features/auth/api/authService";
import { syncCurrentUserFromApi } from "@/features/auth/utils/syncCurrentUser";
import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import { credentialsStorage } from "@/shared/api/credentialsStorage";
import { tokenStorage } from "@/shared/api/tokenStorage";
import { normalizeApiError } from "@/shared/utils/error";
import { scrollViewKeyboardDismissProps } from "@/shared/ui/keyboardDismiss";

const schema = z.object({
  username: z.string().min(1, "Pseudo requis"),
  password: z.string().min(1, "Mot de passe requis"),
});

type FormValues = z.infer<typeof schema>;

export const LoginScreen = () => {
  const [loading, setLoading] = useState(false);
  const [loadingSavedCredentials, setLoadingSavedCredentials] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const { setTokens } = useAuthStore();
  const navigation = useNavigation<any>();
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: "", password: "" },
  });

  useEffect(() => {
    (async () => {
      try {
        const savedCredentials = await credentialsStorage.getCredentials();
        if (savedCredentials) {
          setValue("username", savedCredentials.username);
          setValue("password", savedCredentials.password);
          setRememberMe(true);
        }
      } finally {
        setLoadingSavedCredentials(false);
      }
    })();
  }, [setValue]);

  const onSubmit = async (values: FormValues) => {
    try {
      setLoading(true);
      setGlobalError(null);
      const tokens = await authService.login(values);
      setTokens(tokens);
      await tokenStorage.setTokens(tokens);
      if (rememberMe) {
        await credentialsStorage.setCredentials(values);
      } else {
        await credentialsStorage.clearCredentials();
      }
      await syncCurrentUserFromApi().catch(() => {});
    } catch (e) {
      setGlobalError("Pseudo ou mot de passe incorrect.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.keyboardView} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        {...scrollViewKeyboardDismissProps}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.logoText}>Campus</Text>
            <Text style={styles.logoAccent}>Eats</Text>
          </View>

          <Text style={styles.subtitle}>Connecte-toi pour explorer les meilleures saveurs</Text>

          {/* Form */}
          <View style={styles.formContainer}>
            <Text style={styles.label}>Pseudo</Text>
            <Controller
              control={control}
              name="username"
              render={({ field: { onChange, value } }) => (
                <View style={styles.inputWrapper}>
                  <TextInput
                    placeholder="@pseudo"
                    placeholderTextColor="#555"
                    style={[styles.input, errors.username && styles.inputError]}
                    value={value}
                    onChangeText={onChange}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  {errors.username && <Text style={styles.fieldError}>{errors.username.message}</Text>}
                </View>
              )}
            />

            <Text style={styles.label}>Mot de passe</Text>
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <View style={styles.inputWrapper}>
                  <View style={styles.passwordRow}>
                    <TextInput
                      placeholder="••••••••"
                      placeholderTextColor="#555"
                      style={[styles.input, styles.passwordInput, errors.password && styles.inputError]}
                      value={value}
                      onChangeText={onChange}
                      secureTextEntry={!showPassword}
                    />
                    <Pressable style={styles.passwordToggle} onPress={() => setShowPassword((prev) => !prev)}>
                      <Text style={styles.passwordToggleText}>{showPassword ? "Masquer" : "Afficher"}</Text>
                    </Pressable>
                  </View>
                  {errors.password && <Text style={styles.fieldError}>{errors.password.message}</Text>}
                </View>
              )}
            />

            {!!globalError && (
              <View style={styles.globalError}>
                <Text style={styles.globalErrorText}>{globalError}</Text>
              </View>
            )}

            <Pressable
              style={styles.rememberRow}
              onPress={() => setRememberMe((prev) => !prev)}
              disabled={loadingSavedCredentials}
            >
              <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
                {rememberMe ? <Text style={styles.checkboxMark}>✓</Text> : null}
              </View>
              <Text style={styles.rememberText}>
                {loadingSavedCredentials ? "Chargement..." : "Se souvenir de moi"}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleSubmit(onSubmit)}
              disabled={loading}
            >
              <Text style={styles.loginButtonText}>{loading ? "Connexion..." : "Se connecter"}</Text>
            </Pressable>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>Tu n'as pas de compte ?</Text>
            <Pressable onPress={() => navigation.navigate("Register")}>
              <Text style={styles.registerLink}> S'inscrire</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardView: { flex: 1, backgroundColor: "#000" },
  scrollContent: { flexGrow: 1 },
  container: { flex: 1, backgroundColor: "#000", paddingHorizontal: 24, paddingTop: 80, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  logoText: { fontSize: 32, fontWeight: "800", color: "#fff", letterSpacing: -1 },
  logoAccent: { fontSize: 32, fontWeight: "800", color: "#fe2c55", letterSpacing: -1 },
  subtitle: { color: "#888", fontSize: 14, textAlign: "center", marginBottom: 36, lineHeight: 20 },
  formContainer: { flex: 1 },
  label: { color: "#aaa", fontSize: 13, fontWeight: "600", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 },
  inputWrapper: { marginBottom: 16 },
  input: {
    backgroundColor: "#1a1a1a",
    color: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 4,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  inputError: { borderColor: "#fe2c55" },
  passwordRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  passwordInput: { flex: 1 },
  passwordToggle: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 4, backgroundColor: "#222" },
  passwordToggleText: { color: "#bbb", fontWeight: "600", fontSize: 12 },
  fieldError: { color: "#fe2c55", fontSize: 12, marginTop: 4 },
  globalError: { backgroundColor: "rgba(254, 44, 85, 0.15)", padding: 12, borderRadius: 4, marginBottom: 16 },
  globalErrorText: { color: "#fe2c55", textAlign: "center", fontWeight: "600" },
  rememberRow: { flexDirection: "row", alignItems: "center", marginBottom: 10, gap: 10 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "#555",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#111",
  },
  checkboxActive: { backgroundColor: "#fe2c55", borderColor: "#fe2c55" },
  checkboxMark: { color: "#fff", fontSize: 12, fontWeight: "800", lineHeight: 14 },
  rememberText: { color: "#aaa", fontSize: 13, fontWeight: "600" },
  loginButton: { backgroundColor: "#fe2c55", paddingVertical: 16, borderRadius: 4, alignItems: "center", marginTop: 8 },
  loginButtonDisabled: { opacity: 0.6 },
  loginButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  footer: { flexDirection: "row", justifyContent: "center", alignItems: "center", paddingTop: 24 },
  footerText: { color: "#666", fontSize: 14 },
  registerLink: { color: "#fe2c55", fontSize: 14, fontWeight: "600" },
});
