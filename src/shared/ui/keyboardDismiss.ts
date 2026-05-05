import { Platform } from "react-native";

/**
 * À étaler sur ScrollView / FlatList avec champs texte :
 * - glisser pour fermer le clavier (iOS interactive)
 * - taps sur boutons/champs restent fiables
 */
export const scrollViewKeyboardDismissProps = {
  keyboardDismissMode: (Platform.OS === "ios" ? "interactive" : "on-drag") as
    | "none"
    | "on-drag"
    | "interactive",
  keyboardShouldPersistTaps: "handled" as const,
};

export const flatListKeyboardDismissProps = scrollViewKeyboardDismissProps;
