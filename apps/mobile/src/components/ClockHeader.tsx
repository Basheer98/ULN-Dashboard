import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../lib/theme";
import { fonts } from "../lib/fonts";
import { layout, tileStyle } from "../lib/layout";

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatParts(now: Date) {
  const time = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const match = time.match(/^(.+?)\s*(AM|PM)$/i);
  const clock = match ? match[1] : time;
  const meridiem = match ? match[2] : "";
  const date = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return { clock, meridiem, date, greeting: greetingForHour(now.getHours()) };
}

export function ClockHeader({ subtitle }: { subtitle?: string }) {
  const [parts, setParts] = useState(() => formatParts(new Date()));

  useEffect(() => {
    const tick = () => setParts(formatParts(new Date()));
    tick();
    const id = setInterval(tick, 15_000);
    return () => clearInterval(id);
  }, []);

  return (
    <View style={styles.tile}>
      <View style={styles.clockRow}>
        <Text style={styles.clock} numberOfLines={1}>
          {parts.clock}
        </Text>
        {parts.meridiem ? <Text style={styles.meridiem}>{parts.meridiem}</Text> : null}
      </View>
      <Text style={styles.date}>{parts.date}</Text>
      <Text style={styles.greeting}>{parts.greeting}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    ...tileStyle,
    marginBottom: layout.gridGap,
  },
  clockRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  clock: {
    fontFamily: fonts.displayBold,
    fontSize: 44,
    lineHeight: 48,
    color: colors.foreground,
    fontVariant: ["tabular-nums"],
    letterSpacing: -1,
  },
  meridiem: {
    fontFamily: fonts.mono,
    fontSize: 14,
    lineHeight: 18,
    color: colors.mutedForeground,
  },
  date: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.mutedForeground,
    marginTop: 6,
  },
  greeting: {
    fontFamily: fonts.display,
    fontSize: 17,
    lineHeight: 22,
    color: colors.foreground,
    marginTop: 2,
  },
  subtitle: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
    marginTop: 6,
  },
});
