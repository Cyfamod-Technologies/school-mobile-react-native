/**
 * Feature flags driven by public env vars (`EXPO_PUBLIC_*`), inlined into the
 * bundle at build time. Keep these here so gating logic lives in one place.
 */

/**
 * Whether the light/dark theme switch (`ThemeToggle`) is shown.
 *
 * The app is light-mode only for now, so this is hidden by default; set
 * `EXPO_PUBLIC_ENABLE_THEME_SWITCH="true"` to re-enable it.
 */
export const isThemeSwitchEnabled =
  process.env.EXPO_PUBLIC_ENABLE_THEME_SWITCH === "true";
