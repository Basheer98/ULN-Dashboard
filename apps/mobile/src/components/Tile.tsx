import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { tileStyle } from "../lib/layout";

/** Matte surface card — shared radius, border, and soft elevation */
export function Tile({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.tile, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  tile: {
    ...tileStyle,
  },
});
