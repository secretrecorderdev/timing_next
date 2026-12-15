import type { CSSProperties } from "react";

export const themeColorTokens = {
  primary: {
    default: "#10b981",
    hover: "#059669",
    active: "#047857",
  },
  secondary: {
    default: "#64748b",
    hover: "#475569",
    active: "#334155",
  },
} as const;

export const themeColorCssVariables: CSSProperties & Record<`--app-color-${string}`, string> = {
  "--app-color-primary": themeColorTokens.primary.default,
  "--app-color-primary-hover": themeColorTokens.primary.hover,
  "--app-color-primary-active": themeColorTokens.primary.active,
  "--app-color-secondary": themeColorTokens.secondary.default,
  "--app-color-secondary-hover": themeColorTokens.secondary.hover,
  "--app-color-secondary-active": themeColorTokens.secondary.active,
} as const;
