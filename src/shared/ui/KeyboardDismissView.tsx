import type { ReactNode } from "react";
import { Keyboard, StyleSheet, TouchableWithoutFeedback, View, type StyleProp, type ViewStyle } from "react-native";

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Tap hors zone interactive (fond) ferme le clavier. À placer autour d’un écran ou d’une zone flex.
 * Les ScrollView / FlatList avec `scrollViewKeyboardDismissProps` complètent (glisser pour fermer).
 */
export const KeyboardDismissView = ({ children, style }: Props) => (
  <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
    <View style={[styles.fill, style]}>{children}</View>
  </TouchableWithoutFeedback>
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
