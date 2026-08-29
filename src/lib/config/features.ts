import Constants from "expo-constants";
import type { AppRoute } from "../../../app.config";

/**
 * Feature flags driven by public env vars (`EXPO_PUBLIC_*`), inlined into the
 * bundle at build time, plus the build-time capability facts `app.config.ts`
 * resolves into `extra`. Keep these here so gating logic lives in one place.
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

/**
 * Whether *this binary* was built with the Firebase config each platform
 * needs to obtain a push token, resolved at build time in `app.config.ts`
 * (see the `extra.push` block there) and read back here.
 *
 * This is not a preference — it is a property of the artifact. A Student
 * build made without `google-services.json` (Android) or
 * `GoogleService-Info.plist` (iOS) can never fetch a token on that
 * platform, no matter what permission the student grants. Distinguishing
 * that from "permission not granted yet" is what keeps `EnablePushCard`
 * from offering a button that spends the OS prompt and then fails.
 *
 * Defaults to `false` on both platforms rather than `true`: an absent or
 * unreadable `extra` means we cannot prove push works, and claiming it does
 * is the more expensive mistake.
 */
const pushExtra = (Constants.expoConfig?.extra?.push ?? {}) as {
  android?: boolean;
  ios?: boolean;
};

export const pushBuildSupport = {
  android: pushExtra.android === true,
  ios: pushExtra.ios === true,
} as const;

/**
 * Which of the two apps this binary is — resolved at build time from
 * `EXPO_PUBLIC_ROUTE` into `extra.route` by `app.config.ts`.
 *
 * Staff and Student ship as separate listings with separate build-number
 * sequences, so anything that has to name the app to the backend (the
 * app-version check) reads it from here rather than re-deriving it from
 * the env var. Defaults to `staff`, matching `app.config.ts`.
 */
export const appRoute: AppRoute =
  (Constants.expoConfig?.extra?.route as AppRoute) ?? "staff";

/**
 * Whether this binary is a production build — `APP_VARIANT` resolved into
 * `extra.appVariant` by app.config.ts, read the same way Sentry's own
 * environment tag is (see lib/config/sentry.ts's getAppVariant).
 *
 * The one consumer today is the app-version check: production must never
 * fall back to `EXPO_PUBLIC_API_BASE_URL` (repurposed as a staging host), so
 * it needs to know it is production rather than merely "no school selected
 * yet". Dev and preview builds keep using the single configured host, same
 * as every other endpoint, which is what makes the check testable at all
 * against a local or staging backend.
 */
export const isProductionBuild: boolean = (() => {
  const variant = Constants.expoConfig?.extra?.appVariant;
  if (typeof variant === "string" && variant.length > 0) {
    return variant === "production";
  }
  return !__DEV__;
})();
