import NetInfo from "@react-native-community/netinfo";
import * as Sentry from "@sentry/react-native";
import { isAxiosError } from "axios";
import { isApiUnreachableError } from "./error-handler";

/**
 * Whether the device was actually offline at the moment of a failure,
 * checked fresh rather than inferred from the error alone.
 *
 * `isApiUnreachableError` recognizes ECONNABORTED/ERR_NETWORK/"Network
 * Error" — codes a genuinely offline device produces, but also exactly what
 * a request stuck behind a saturated HTTP client, a slow proxy, or a server
 * that never responds looks like from the wire. Those are indistinguishable
 * from the error alone; NetInfo can tell them apart at the instant it
 * happens.
 */
async function isDeviceOffline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return !(state.isConnected ?? true) || state.isInternetReachable === false;
}

/**
 * Sends an error to Sentry unless it is unambiguously the user's own
 * connectivity — the one failure mode that isn't actionable and would
 * otherwise dominate volume if every dropped signal were reported.
 *
 * Every other failure is captured, including one that superficially looks
 * like a network error: a request timing out while the device is provably
 * online is a server problem or a client bug — the HTTP-client-starvation
 * regression this exists to catch a recurrence of chief among them — not a
 * dead signal, and the old blanket `isApiUnreachableError` skip could not
 * tell the two apart.
 *
 * Dev builds never report, matching the rest of the app's Sentry wiring
 * (see `shouldWrapWithSentry`). Fire-and-forget from a sync call site is
 * fine — callers that don't need to wait shouldn't have to.
 */
export async function reportSilentFailure(
  error: unknown,
  context: { tags: Record<string, string>; extra?: Record<string, unknown> },
): Promise<void> {
  if (__DEV__) return;

  if (isAxiosError(error) && isApiUnreachableError(error)) {
    if (await isDeviceOffline()) return;
  }

  Sentry.captureException(error, { tags: context.tags, extra: context.extra });
}

/**
 * Reports a diagnosed condition that produced no exception to catch.
 *
 * `reportSilentFailure` needs something to have thrown. Some failures never
 * do: a token fetch that resolves to `null`, a permission that is granted
 * while registration still never completes, a native module that simply
 * isn't in the build. Those are the failures that leave a feature quietly
 * not working, which is exactly the class that most needs an alert — but
 * `captureException("a string")` produces an untitled, stack-less Sentry
 * entry that groups badly, so they get `captureMessage` instead.
 *
 * Synchronous, unlike `reportSilentFailure`: there is no error to inspect
 * and so no connectivity check to make first. Callers state the level
 * themselves — a condition that is merely suspicious should not page anyone,
 * while one that means the feature is dead for this user should.
 *
 * Same `__DEV__` gate as the rest of this module's reporting: dev builds
 * stay silent (see `shouldWrapWithSentry`).
 */
export function reportSilentIssue(
  message: string,
  context: {
    tags: Record<string, string>;
    extra?: Record<string, unknown>;
    level?: "warning" | "error";
  },
): void {
  if (__DEV__) return;

  Sentry.captureMessage(message, {
    level: context.level ?? "warning",
    tags: context.tags,
    extra: context.extra,
  });
}
