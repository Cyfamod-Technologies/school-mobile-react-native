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

const REDACTED = "<redacted>";

/**
 * A path segment we are willing to send as-is: a lowercase resource name
 * (`students`, `skill-ratings`) or an API version (`v1`). Anything else —
 * numeric ids, UUIDs, admission numbers — is replaced.
 */
const SAFE_PATH_SEGMENT = /^(?:[a-z][a-z-]*|v\d+)$/;

/**
 * Replaces record identifiers in a URL or route path with a placeholder, so
 * `/students/ADM-2024-017/skill-ratings` is reported as
 * `/students/<redacted>/skill-ratings`.
 *
 * Sentry's default HTTP breadcrumbs record the URL of every request, and this
 * API puts admission numbers and record ids directly in the path. The query
 * string is dropped wholesale because search endpoints carry learner names.
 */
export function scrubPathIdentifiers(rawPath: string): string {
  const [beforeHash] = rawPath.split("#");
  const [path, query] = beforeHash.split("?");

  const segments = path.split("/");
  // Skip "https:", "" and the host when the path is an absolute URL.
  const firstPathIndex = /^https?:$/i.test(segments[0]) ? 3 : 0;

  const scrubbed = segments
    .map((segment, index) =>
      index < firstPathIndex ||
      segment === "" ||
      SAFE_PATH_SEGMENT.test(segment)
        ? segment
        : REDACTED,
    )
    .join("/");

  return query ? `${scrubbed}?${REDACTED}` : scrubbed;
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
    // Breadcrumbs are the one place identifiers still reach Sentry after the
    // options above: the default HTTP breadcrumb records each request URL, and
    // this API puts admission numbers and record ids in the path. Navigation
    // breadcrumbs get the same treatment because a resolved Expo Router path
    // carries the same ids.
    beforeBreadcrumb: (breadcrumb) => {
      if (breadcrumb.category === "http" && breadcrumb.data?.url) {
        breadcrumb.data.url = scrubPathIdentifiers(String(breadcrumb.data.url));
      }

      if (breadcrumb.category === "navigation" && breadcrumb.data) {
        for (const key of ["from", "to"] as const) {
          const value = breadcrumb.data[key];
          if (typeof value === "string") {
            breadcrumb.data[key] = scrubPathIdentifiers(value);
          }
        }
      }

      return breadcrumb;
    },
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
