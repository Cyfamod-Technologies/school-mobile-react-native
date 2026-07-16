import { useThemeStore } from "~/lib/stores/theme-store";

// Dark mode palette — amber/navy brand, kept for infra completeness.
// Hidden by default (see EXPO_PUBLIC_ENABLE_THEME_SWITCH in .env.example).
export const darkColors = {
  background: "#0B0F14",
  foreground: "#F8FAFC",
  authBackground: "#241C63",
  authGradientStart: "#5A4BD1",
  authGradientEnd: "#241C63",
  card: "#03060880",
  "card-foreground": "#F8FAFC",
  popover: "#1E293B",
  "popover-foreground": "#F8FAFC",
  primary: "#F5B454",
  "primary-foreground": "#0B2A4A",
  secondary: "#13385C",
  "secondary-foreground": "#F8FAFC",
  muted: "#1E293B",
  "muted-foreground": "#CED1DB",
  accent: "#3A2E12",
  "accent-foreground": "#F5B454",
  destructive: "#EF4444",
  "destructive-foreground": "#F8FAFC",
  border: "#1E293B",
  skeleton: "#334155",
  input: "#0B0F1480",
  ring: "#F5B454",
  success: "#22C55E",
  warning: "#F59E0B",
} as const;

// Light mode palette — Cyfamod brand: amber primary, deep navy secondary,
// purple gradient auth background (see AuthShell).
export const lightColors = {
  background: "#F8FAFC",
  foreground: "#334155",
  authBackground: "#4C3FBF",
  authGradientStart: "#6C5CE7",
  authGradientEnd: "#3B2FA0",
  card: "#FFFFFF",
  "card-foreground": "#334155",
  popover: "#FFFFFF",
  "popover-foreground": "#334155",
  primary: "#F2A93D",
  "primary-foreground": "#0B2A4A",
  secondary: "#0B2A4A",
  "secondary-foreground": "#F8FAFC",
  muted: "#EEF2F7",
  "muted-foreground": "#64748B",
  accent: "#FDF1DE",
  "accent-foreground": "#0B2A4A",
  destructive: "#DC2626",
  "destructive-foreground": "#FFFFFF",
  border: "#CBD5E1",
  skeleton: "#D5DEE8",
  input: "#CBD5E1",
  ring: "#F2A93D",
  success: "#16A34A",
  warning: "#D97706",
} as const;

// Default export kept for any direct usages outside Tailwind/NativeWind vars
export const colors = darkColors;

// React hook — returns the correct palette for the active theme.
// theme-store does not import from colors.ts, so there is no circular dep.
export function useThemeColors() {
  const theme = useThemeStore((s) => s.theme);
  return theme === "light" ? lightColors : darkColors;
}
