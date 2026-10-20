/**
 * ULN design tokens — keep in sync with packages/shared/src/theme.ts
 * (mirrored here so Metro does not need to bundle the shared package).
 */
export const colors = {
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
  accentForeground: "#042F2E",
  danger: "#F87171",
  success: "#34D399",
  warning: "#FBBF24",
  info: "#60A5FA",
} as const;

export function getStatusColor(status: string): string {
  switch (status) {
    case "complete":
    case "paid":
    case "reimbursed":
    case "approved":
      return colors.success;
    case "in_progress":
    case "submitted":
    case "pending":
    case "pending_review":
    case "partial":
      return colors.warning;
    case "assigned":
    case "sent":
      return colors.info;
    case "rejected":
    case "overdue":
      return colors.danger;
    default:
      return colors.muted;
  }
}
