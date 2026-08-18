/**
 * Feature flags driven by public env vars (`EXPO_PUBLIC_*`), inlined into the
 * bundle at build time. Keep these here so gating logic lives in one place.
 */

/**
 * Whether login should verify the account through POST /find-account first.
 *
 * The key is the switch in every environment: when present, use dual-server
 * account discovery; when absent, login uses EXPO_PUBLIC_API_BASE_URL directly.
 */
export const isAccountLookupEnabled = Boolean(
  process.env.EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY?.trim(),
);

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

/**
 * Whether the notification system (unread count fetch/refetch, push device
 * registration, foreground invalidation) runs at all.
 *
 * On by default. Set `EXPO_PUBLIC_ENABLE_NOTIFICATIONS="false"` as a kill
 * switch to rule the notification implementation in or out when diagnosing
 * unrelated perceived-slowness reports, without a code change.
 */
export const isNotificationsEnabled =
  process.env.EXPO_PUBLIC_ENABLE_NOTIFICATIONS !== "false";
