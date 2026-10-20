/** Shared ULN design tokens — keep web and mobile in sync.
 *  Deep matte charcoal-navy (darker, low-glare) with restrained teal accents.
 */
export const theme = {
  background: "#06080F",
  foreground: "#E8EDF5",
  muted: "#8B97A8",
  mutedForeground: "#5C6678",
  surface: "#0C1018",
  surfaceElevated: "#121821",
  surfaceHover: "#181F2B",
  border: "#1E2633",
  borderSubtle: "#141A24",
  accent: "#2DD4BF",
  accentHover: "#14B8A6",
  accentMuted: "#0A2E2A",
  accentForeground: "#042F2E",
  danger: "#F87171",
  success: "#34D399",
  warning: "#FBBF24",
  info: "#60A5FA",
} as const;

/** Spacing scale in px — prefer these over ad-hoc gaps */
export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 24,
  6: 32,
} as const;

/** Corner radii in px */
export const radius = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
} as const;

/** Bento grid gutters */
export const layoutScale = {
  gridGap: 16,
  gridGapSm: 12,
  cardPadding: 16,
  cardPaddingLg: 20,
  screenPadding: 16,
} as const;

/**
 * Shadow recipes (documented for CSS / RN).
 * Soft raised cards + faint inset wells — matte, not glossy.
 */
export const shadows = {
  card: "0 1px 0 rgba(255,255,255,0.025) inset, 0 10px 28px rgba(0,0,0,0.55)",
  cardHover: "0 1px 0 rgba(255,255,255,0.04) inset, 0 14px 32px rgba(0,0,0,0.6)",
  inset: "inset 0 1px 3px rgba(0,0,0,0.5)",
} as const;

export type ThemeColor = keyof typeof theme;
