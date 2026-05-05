import { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

interface Props {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  onRetry?: () => void;
  children: ReactNode;
}

export const ScreenState = ({ loading, error, empty, onRetry, children }: Props) => {
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>{error}</Text>
        {!!onRetry && (
          <Pressable onPress={onRetry}>
            <Text style={styles.retry}>Retry</Text>
          </Pressable>
        )}
      </View>
    );
  }
  if (empty) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>Aucune donnée pour le moment.</Text>
      </View>
    );
  }
  return <>{children}</>;
};

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  text: { color: "#ddd", textAlign: "center" },
  retry: { color: "#57b9ff", marginTop: 10, fontWeight: "700" },
});
