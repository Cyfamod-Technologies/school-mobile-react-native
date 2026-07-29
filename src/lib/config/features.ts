import Constants from "expo-constants";

/**
 * Feature flags driven by public env vars (`EXPO_PUBLIC_*`), inlined into the
 * bundle at build time. Keep these here so gating logic lives in one place.
 */

const appVariant = Constants.expoConfig?.extra?.appVariant;

/**
 * Whether login should verify the account through POST /find-account first.
 *
 * This is intentionally production-only and activates when the production
 * build has an account lookup key configured.
 */
export const isAccountLookupEnabled =
  !__DEV__ &&
  appVariant === "production" &&
  Boolean(process.env.EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY?.trim());

/**
 * Whether the light/dark theme switch (`ThemeToggle`) is shown.
 *
 * The app is light-mode only for now, so this is hidden by default; set
 * `EXPO_PUBLIC_ENABLE_THEME_SWITCH="true"` to re-enable it.
 */
export const isThemeSwitchEnabled =
  process.env.EXPO_PUBLIC_ENABLE_THEME_SWITCH === "true";

/**
 * Whether the complete assignment workflow is available.
 *
 * The Assignment tab remains visible when disabled and opens a Coming Soon
 * page instead. Set `EXPO_PUBLIC_ENABLE_ASSIGNMENTS="true"` to expose the
 * implemented assignment screens.
 */
export const isAssignmentsEnabled =
  process.env.EXPO_PUBLIC_ENABLE_ASSIGNMENTS === "true";
