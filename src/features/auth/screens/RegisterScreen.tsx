import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pressable, StyleSheet, Text, TextInput, View, KeyboardAvoidingView, Platform, ScrollView, Image } from "react-native";
import { z } from "zod";
import { useNavigation } from "@react-navigation/native";

import { authService } from "@/features/auth/api/authService";
import { syncCurrentUserFromApi } from "@/features/auth/utils/syncCurrentUser";
import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import { tokenStorage } from "@/shared/api/tokenStorage";
import { normalizeApiError } from "@/shared/utils/error";
import { scrollViewKeyboardDismissProps } from "@/shared/ui/keyboardDismiss";

const schema = z.object({
  username: z
    .string()
    .min(3, "Pseudo trop court")
    .max(30, "Pseudo trop long")
    .regex(/^[a-zA-Z0-9._]+$/, "Caractères autorisés : lettres, chiffres, . et _"),
  email: z.string().email("Email invalide"),
  password: z.string().min(1, "Mot de passe requis"),
  passwordConfirm: z.string().min(1, "Confirmation requise"),
}).refine((data) => data.password === data.passwordConfirm, {
  message: "Les mots de passe ne correspondent pas",
  path: ["passwordConfirm"],
});

type FormValues = z.infer<typeof schema>;

export const RegisterScreen = () => {
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const { setTokens } = useAuthStore();
  const navigation = useNavigation<any>();
  const { control, handleSubmit, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    try {
      setLoading(true);
      setGlobalError(null);
      const { email, username, password } = values;
      const tokens = await authService.register({ email, username, password });
      setTokens(tokens);
      await tokenStorage.setTokens(tokens);
      await syncCurrentUserFromApi().catch(() => {});
    } catch (e: any) {
      const normalized = normalizeApiError(e);
      if (normalized.status === 409) {
        setGlobalError("Ce pseudo ou cet email est déjà pris.");
      } else {
        setGlobalError(normalized.message || "Inscription impossible. Réessaie.");
      }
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
          {/* Header TikTok style */}
          <View style={styles.header}>
            <Text style={styles.logoText}>Campus</Text>
            <Text style={styles.logoAccent}>Eats</Text>
          </View>

          <Text style={styles.subtitle}>Inscris-toi pour découvrir les saveurs de ton campus</Text>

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

            <Text style={styles.label}>Email</Text>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <View style={styles.inputWrapper}>
                  <TextInput
                    placeholder="email@campus.com"
                    placeholderTextColor="#555"
                    style={[styles.input, errors.email && styles.inputError]}
                    value={value}
                    onChangeText={onChange}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                  {errors.email && <Text style={styles.fieldError}>{errors.email.message}</Text>}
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

            <Text style={styles.label}>Confirmer le mot de passe</Text>
            <Controller
              control={control}
              name="passwordConfirm"
              render={({ field: { onChange, value } }) => (
                <View style={styles.inputWrapper}>
                  <View style={styles.passwordRow}>
                    <TextInput
                      placeholder="••••••••"
                      placeholderTextColor="#555"
                      style={[styles.input, styles.passwordInput, errors.passwordConfirm && styles.inputError]}
                      value={value}
                      onChangeText={onChange}
                      secureTextEntry={!showPasswordConfirm}
                    />
                    <Pressable style={styles.passwordToggle} onPress={() => setShowPasswordConfirm((prev) => !prev)}>
                      <Text style={styles.passwordToggleText}>{showPasswordConfirm ? "Masquer" : "Afficher"}</Text>
                    </Pressable>
                  </View>
                  {errors.passwordConfirm && <Text style={styles.fieldError}>{errors.passwordConfirm.message}</Text>}
                </View>
              )}
            />

            {!!globalError && (
              <View style={styles.globalError}>
                <Text style={styles.globalErrorText}>{globalError}</Text>
              </View>
            )}

            <Pressable
              style={[styles.registerButton, loading && styles.registerButtonDisabled]}
              onPress={handleSubmit(onSubmit)}
              disabled={loading}
            >
              <Text style={styles.registerButtonText}>{loading ? "Inscription..." : "S'inscrire"}</Text>
            </Pressable>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              Tu as déjà un compte ?{" "}
            </Text>
            <Pressable onPress={() => navigation.navigate("Login")}>
              <Text style={styles.loginLink}>Se connecter</Text>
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
  registerButton: { backgroundColor: "#fe2c55", paddingVertical: 16, borderRadius: 4, alignItems: "center", marginTop: 8 },
  registerButtonDisabled: { opacity: 0.6 },
  registerButtonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  footer: { flexDirection: "row", justifyContent: "center", alignItems: "center", paddingTop: 24 },
  footerText: { color: "#666", fontSize: 14 },
  loginLink: { color: "#fe2c55", fontSize: 14, fontWeight: "600" },
});
