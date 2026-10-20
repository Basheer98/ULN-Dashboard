import { StyleSheet, Text, View } from "react-native";
import { layout, tileStyle } from "../lib/layout";
import { colors } from "../lib/theme";
import { fonts } from "../lib/fonts";

export function MetricGrid({
  items,
}: {
  items: Array<{ label: string; value: string | number; color?: string }>;
}) {
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <View key={item.label} style={styles.cell}>
          <View style={styles.card}>
            <Text
              style={[styles.value, item.color ? { color: item.color } : null]}
              numberOfLines={1}
            >
              {item.value}
            </Text>
            <Text style={styles.label} numberOfLines={2}>
              {item.label}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -layout.gridGap / 2,
    marginTop: 4,
  },
  cell: {
    width: "50%",
    paddingHorizontal: layout.gridGap / 2,
    marginBottom: layout.gridGap,
  },
  card: {
    ...tileStyle,
    minHeight: 84,
    justifyContent: "center",
    padding: 14,
  },
  value: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.foreground,
    fontVariant: ["tabular-nums"],
  },
  label: {
    fontFamily: fonts.mono,
    color: colors.mutedForeground,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 4,
    letterSpacing: 0.2,
  },
});
