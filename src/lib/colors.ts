import { useThemeStore } from "~/lib/stores/theme-store";

const IS_STUDENT_APP = process.env.EXPO_PUBLIC_ROUTE === "student";

const roleColors = IS_STUDENT_APP
  ? {
      primary: "#FF9D01",
      primaryForeground: "#0D1B3D",
      lightAccent: "#FFF3DC",
      lightAccentForeground: "#0D1B3D",
      darkAccent: "#3A2A0D",
      darkAccentForeground: "#FFB23E",
      authBackground: "#0D1B3D",
      authGradientStart: "#1B315F",
      authGradientEnd: "#0D1B3D",
    }
  : {
      primary: "#4C3FBF",
      primaryForeground: "#FFFFFF",
      lightAccent: "#EEECFF",
      lightAccentForeground: "#342A91",
      darkAccent: "#29244D",
      darkAccentForeground: "#AFA7FF",
      authBackground: "#342A91",
      authGradientStart: "#5A4BD1",
      authGradientEnd: "#241C63",
    };

// Dark mode palette — role-specific accent + shared Cyfamod navy.
// Hidden by default (see EXPO_PUBLIC_ENABLE_THEME_SWITCH in .env.example).
export const darkColors = {
  background: "#0B0F14",
  foreground: "#F8FAFC",
  authBackground: roleColors.authBackground,
  authGradientStart: roleColors.authGradientStart,
  authGradientEnd: roleColors.authGradientEnd,
  card: "#03060880",
  "card-foreground": "#F8FAFC",
  popover: "#1E293B",
  "popover-foreground": "#F8FAFC",
  primary: roleColors.primary,
  "primary-foreground": roleColors.primaryForeground,
  secondary: "#172A55",
  "secondary-foreground": "#F8FAFC",
  muted: "#1E293B",
  "muted-foreground": "#CED1DB",
  accent: roleColors.darkAccent,
  "accent-foreground": roleColors.darkAccentForeground,
  destructive: "#EF4444",
  "destructive-foreground": "#F8FAFC",
  border: "#1E293B",
  skeleton: "#334155",
  input: "#0B0F1480",
  ring: roleColors.primary,
  success: "#22C55E",
  warning: "#F59E0B",
} as const;

// Light mode palette — role-specific primary + shared Cyfamod navy.
export const lightColors = {
  background: "#F8FAFC",
  foreground: "#334155",
  authBackground: roleColors.authBackground,
  authGradientStart: roleColors.authGradientStart,
  authGradientEnd: roleColors.authGradientEnd,
  card: "#FFFFFF",
  "card-foreground": "#334155",
  popover: "#FFFFFF",
  "popover-foreground": "#334155",
  primary: roleColors.primary,
  "primary-foreground": roleColors.primaryForeground,
  secondary: "#0D1B3D",
  "secondary-foreground": "#F8FAFC",
  muted: "#EEF2F7",
  "muted-foreground": "#64748B",
  accent: roleColors.lightAccent,
  "accent-foreground": roleColors.lightAccentForeground,
  destructive: "#DC2626",
  "destructive-foreground": "#FFFFFF",
  border: "#CBD5E1",
  skeleton: "#D5DEE8",
  input: "#CBD5E1",
  ring: roleColors.primary,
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
