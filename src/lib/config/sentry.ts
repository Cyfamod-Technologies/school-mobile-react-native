import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";
import { Platform } from "react-native";

function getExtra(): Record<string, unknown> | undefined {
  return (
    (Constants.expoConfig?.extra as Record<string, unknown> | undefined) ??
    ((
      Constants as unknown as { manifest?: { extra?: Record<string, unknown> } }
    ).manifest?.extra as Record<string, unknown> | undefined)
  );
}

function getAppVariant(): string {
  const variant = getExtra()?.appVariant;
  if (typeof variant === "string" && variant.length > 0) return variant;
  return __DEV__ ? "development" : "production";
}

/** Per-route DSN resolved in `app.config.ts` (staff and student are separate
 * Sentry projects). */
function getDsn(): string | undefined {
  const dsn = getExtra()?.sentryDsn;
  return typeof dsn === "string" && dsn.length > 0 ? dsn : undefined;
}

/**
 * Ties Expo Router screen changes to Sentry transactions and breadcrumbs.
 * Created at module load because `Sentry.init` needs the instance up front —
 * each root layout then hands it the navigation container ref via
 * `registerNavigationContainer`.
 */
export const sentryNavigationIntegration = Sentry.reactNavigationIntegration({
  enableTimeToInitialDisplay: Platform.OS !== "web",
});

/**
 * Whether `initSentry()` actually called `Sentry.init`. `Sentry.wrap` starts
 * an "App Start" span that expects a client to exist — wrapping the root
 * component when this is false logs "Sentry.wrap was called before
 * Sentry.init" for no benefit, since dev builds intentionally skip init.
 */
export function shouldWrapWithSentry(): boolean {
  const variant = getAppVariant();
  const shouldSend = variant === "preview" || variant === "production";
  return Boolean(getDsn()) && shouldSend && !__DEV__;
}

export function initSentry() {
  if (!shouldWrapWithSentry()) return;

  const dsn = getDsn() as string;
  const variant = getAppVariant();

  Sentry.init({
    dsn,
    environment: variant,
    initialScope: {
      tags: {
        platform: Platform.OS,
        appVariant: variant,
        // Which app (staff | student) — redundant with the project split, but
        // keeps events self-describing if the projects are ever merged.
        route: String(getExtra()?.route ?? "unknown"),
      },
    },
    // Privacy-safe defaults for a template. `sendDefaultPii` attaches the
    // user's IP and request data — enable it only if your privacy policy allows.
    sendDefaultPii: false,
    enableLogs: true,
    // Full tracing on preview (few testers, cheap); sampled in production so a
    // school-wide rollout doesn't burn the performance-unit quota.
    tracesSampleRate: variant === "production" ? 0.2 : 1.0,
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,
    integrations: [
      sentryNavigationIntegration,
      // Session replay masks all text/images by default so password fields,
      // tokens, and PII are never captured. Relax these per-app only for
      // screens you've confirmed contain no sensitive data.
      Sentry.mobileReplayIntegration({
        maskAllText: true,
        maskAllImages: true,
        maskAllVectors: false,
      }),
    ],
    debug: false,
  });
}
