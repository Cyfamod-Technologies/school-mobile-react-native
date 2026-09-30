import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { router } from "expo-router";
import { queryClient } from "~/providers/tanstack-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { getOrCreateDeviceId } from "~/lib/device-id";
import {
  isNotificationsEnabled,
  pushBuildSupport,
} from "~/lib/config/features";
import { useAuthStore } from "~/hooks/use-auth-store";
import {
  reportSilentFailure,
  reportSilentIssue,
} from "~/lib/utils/error-reporting";
import NotificationService from "./api";

/** Matches the channel the backend already targets — `FcmClient::send` sets
 * `android.notification.channel_id: "student_updates"` on every push, so a
 * mismatch here wouldn't error, it would just mean the OS never finds the
 * channel to display them into on Android 8+. */
export const ANDROID_NOTIFICATION_CHANNEL_ID = "student_updates";

/**
 * `Notifications.getLastNotificationResponse()` is checked once on mount to
 * catch a cold start from a tap — but on Android it's known to sometimes
 * hand back a *stale* response (a tap from a previous session) on a plain
 * launch that never involved a notification at all. A response older than
 * this is treated as noise, not a genuine cold-start tap. 30s is generous
 * for "the OS just launched us because of this," not for "the user tapped a
 * notification ten minutes ago and is only now opening the app."
 */
const MAX_COLD_START_NOTIFICATION_AGE_MS = 30_000;

/**
 * Notification ids already routed, so the same tap can't fire twice — the
 * cold-start check and the live response listener both call
 * `handleNotificationTap`, and on some timing they could both see the same
 * response. Module-level rather than component state: it has to survive
 * whichever of the two call sites runs first, and there's exactly one of
 * these for the app's lifetime regardless of how many components render.
 */
const handledNotificationIds = new Set<string>();

/** Whether a `NotificationResponse` is fresh enough to act on — see
 * `MAX_COLD_START_NOTIFICATION_AGE_MS`. Only meaningful for the cold-start
 * check; a response from a live tap listener is fresh by definition. */
export function isRecentNotificationResponse(
  response: Notifications.NotificationResponse,
  maxAgeMs = MAX_COLD_START_NOTIFICATION_AGE_MS,
): boolean {
  const notifiedAt = response.notification.date;
  if (!notifiedAt) return false;
  // `date` is seconds on iOS, milliseconds on Android — normalize by
  // treating anything too small to be a plausible ms timestamp as seconds.
  const notifiedAtMs = notifiedAt < 1e12 ? notifiedAt * 1000 : notifiedAt;
  return Date.now() - notifiedAtMs < maxAgeMs;
}

/**
 * Every function here is a no-op off native or off real hardware: web has no
 * FCM to speak of, and an emulator/simulator without Google Play services
 * would either throw fetching a token or hand back one nothing can ever
 * deliver to. Checked once and reused rather than repeated per call.
 */
function canUsePush(): boolean {
  return Platform.OS !== "web" && Device.isDevice;
}

/**
 * Whether this build can actually *register* for push, as opposed to merely
 * display a notification it was handed.
 *
 * Both platforms deliver through FCM, because the backend's `FcmClient`
 * posts to FCM v1 and its `token` field only accepts FCM registration
 * tokens. Android's `getDevicePushTokenAsync` already returns one. iOS's
 * returns a raw *APNs* token, which that endpoint rejects — so iOS goes
 * through the Firebase iOS SDK instead (see `getDevicePushToken`), which
 * mints an FCM token Firebase maps back to APNs at delivery time. The
 * backend needs no change for either: it already sends an `apns` block
 * alongside the `android` one.
 *
 * Gated per-platform on `pushBuildSupport`, because the SDK alone isn't
 * enough — the matching Firebase config file has to have been present at
 * build time. A build without it can never fetch a token, and must not
 * offer a permission prompt it can't act on. iOS shows that dialog exactly
 * once for the app's lifetime; spending it on a build that cannot register
 * is unrecoverable without a trip to Settings.
 *
 * Also the single gate for `EXPO_PUBLIC_ENABLE_NOTIFICATIONS` on this side
 * of the feature — with it off, `getPushPermissionState` reports
 * `"unavailable"`, which is what makes `EnablePushCard` render nothing, and
 * `requestPushPermission`/`registerCurrentDevice` bail before ever touching
 * the OS. A disabled flag must mean no permission prompt, not just no
 * fetching.
 */
function canRegisterForPush(): boolean {
  if (!canUsePush() || !isNotificationsEnabled) return false;
  if (Platform.OS === "ios") return pushBuildSupport.ios;
  if (Platform.OS === "android") return pushBuildSupport.android;
  return false;
}

/**
 * The raw facts behind `canRegisterForPush`, for a caller that needs to
 * explain a negative rather than just obey it.
 *
 * `"unsupported"` collapses several very different situations: a simulator
 * (benign, expected in development), the kill switch being off (deliberate),
 * and a *shipped build that was compiled without its Firebase config*
 * (a release defect — push is dead for every user of that binary, and
 * nothing at runtime would otherwise say so). Only the caller has the
 * context to tell which of those is worth an alert, so this reports the
 * inputs rather than a verdict.
 */
export function getPushDiagnostics(): {
  platform: string;
  isDevice: boolean;
  notificationsEnabled: boolean;
  buildSupportsPush: boolean;
} {
  return {
    platform: Platform.OS,
    isDevice: Device.isDevice,
    notificationsEnabled: isNotificationsEnabled,
    buildSupportsPush:
      Platform.OS === "ios"
        ? pushBuildSupport.ios
        : Platform.OS === "android"
          ? pushBuildSupport.android
          : false,
  };
}

/** Idempotent — safe to call on every app start, not just once ever. */
export async function ensureNotificationChannel(): Promise<void> {
  if (!canUsePush() || Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync(
    ANDROID_NOTIFICATION_CHANNEL_ID,
    {
      name: "Student updates",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
    },
  );
}

/** Configures how a push is shown while the app is in the foreground — the
 * one state the backend's own `notification` block doesn't cover (Android
 * auto-displays it for backgrounded/killed, but suppresses it in
 * foreground by default). */
export function configureForegroundHandler(): void {
  if (!canUsePush()) return;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * `"unavailable"` covers every case where asking would be pointless — web,
 * a simulator, the kill switch being off, or a build that shipped without
 * the Firebase config its platform needs (see `canRegisterForPush`).
 * `"denied"` specifically means the OS will no longer show the dialog, so
 * the only way forward is Settings; `"undetermined"` means asking will
 * actually prompt.
 */
export type PushPermissionState =
  "granted" | "undetermined" | "denied" | "unavailable";

/**
 * Why a registration attempt ended the way it did.
 *
 * Registration is best-effort and silent, which is correct for the student
 * but leaves nobody able to tell "push is off because they never opted in"
 * apart from "push is off because it is broken." The two benign outcomes
 * (`"unsupported"`, `"permission_missing"`) are ordinary states; the two
 * failures (`"no_token"`, `"failed"`) mean a student who *asked* for push
 * will silently never receive one. `PushNotificationBootstrap` is what
 * turns that distinction into a Sentry alert.
 */
export type PushRegistrationOutcome =
  "registered" | "unsupported" | "permission_missing" | "no_token" | "failed";

/** Reads the current permission state without ever prompting — this is what
 * decides whether the app may register silently or has to ask first. */
export async function getPushPermissionState(): Promise<PushPermissionState> {
  if (!canRegisterForPush()) return "unavailable";

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return "granted";

  // iOS's "provisional" status delivers silently without a prompt — treated
  // as granted here since there's nothing further to ask for.
  if (
    current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  ) {
    return "granted";
  }

  return current.canAskAgain ? "undetermined" : "denied";
}

/**
 * Shows the OS permission dialog, then registers if it was granted.
 *
 * Only ever call this from an explicit user action — the "Turn on push
 * notifications" card on the Notifications screen is the sole caller. iOS
 * shows this dialog exactly once for the app's lifetime, and a student who
 * dismisses it can only undo that in Settings, so spending that one chance
 * unprompted at login is exactly what this split exists to avoid.
 *
 * Returns the resulting state so the caller can decide what to show next —
 * a dismissal lands on `"denied"`, which is a Settings link rather than a
 * button worth pressing again.
 */
export async function requestPushPermission(): Promise<PushPermissionState> {
  if (!canRegisterForPush()) return "unavailable";

  // The channel has to exist before the dialog leads anywhere useful on
  // Android 13+ — see `registerCurrentDevice`.
  await ensureNotificationChannel();
  await Notifications.requestPermissionsAsync();

  const state = await getPushPermissionState();
  if (state !== "granted") return state;

  const outcome = await registerCurrentDevice();

  // The one path where the student has explicitly asked for push. A silent
  // failure here is the worst version of it: they tapped the button, saw
  // the card disappear, and will conclude push is on when it never will be.
  // Reported separately from the app-start attempt because the two carry
  // very different weight — this one has a person waiting on it.
  if (outcome !== "registered") {
    reportSilentIssue("Push registration failed after an explicit opt-in", {
      tags: { type: "push_opt_in_failed" },
      extra: { ...getPushDiagnostics(), outcome },
      level: "error",
    });
  }

  return state;
}

/**
 * The Firebase iOS SDK, loaded only when iOS actually needs it.
 *
 * Deliberately a dynamic import rather than a top-level one. `push.ts` is
 * reachable from `src/features/auth/hooks.ts` (`unregisterCurrentDevice` on
 * logout), which is shared code — so the *Staff* bundle imports this module
 * too, on both platforms. Staff has no Firebase config of any kind, and
 * `@react-native-firebase/app` touches its native module at import time; a
 * static import would run that on every Staff launch to serve a branch
 * Staff never takes. Keeping it lazy means the module is only ever
 * evaluated inside the one branch that has a configured Firebase app.
 */
async function getIosFcmToken(): Promise<string | null> {
  const { default: messaging } =
    await import("@react-native-firebase/messaging");

  // Getting an FCM token requires the device to hold an APNs token first;
  // Firebase maps one to the other. Auto-registration is the default, so
  // this is normally already true — it's called explicitly for the case
  // where it isn't, since `getToken()` throws rather than waits.
  if (!messaging().isDeviceRegisteredForRemoteMessages) {
    await messaging().registerDeviceForRemoteMessages();
  }

  const token = await messaging().getToken();
  return token || null;
}

/** The raw FCM registration token. `FcmClient` on the backend posts straight
 * to `fcm.googleapis.com/v1/...` with whatever token it's given, so this must
 * never return an `ExponentPushToken[...]` (Expo's own relay format, which
 * FCM cannot deliver to) or a bare APNs token (which FCM v1 rejects).
 *
 * Android's `getDevicePushTokenAsync` is already an FCM token. iOS's is an
 * APNs token, so it goes through Firebase instead — see `getIosFcmToken`. */
async function getDevicePushToken(): Promise<string | null> {
  try {
    if (Platform.OS === "ios") return await getIosFcmToken();

    const token = await Notifications.getDevicePushTokenAsync();
    return typeof token.data === "string" ? token.data : null;
  } catch (error) {
    // Expected on an emulator without Google Play services (see
    // `canUsePush`'s Device.isDevice check) and on an iOS device that has
    // no APNs connectivity yet. Not expected once `canRegisterForPush` has
    // already confirmed a real device, a granted permission, and a build
    // that shipped the Firebase config — at that point a null token is the
    // silent-breakage case this reports rather than swallows, because
    // nothing else in the chain will ever produce an error to notice.
    await reportSilentFailure(error, {
      tags: { type: "push_token_fetch_failed" },
      extra: {
        platform: Platform.OS,
        buildSupportsPush:
          Platform.OS === "ios"
            ? pushBuildSupport.ios
            : pushBuildSupport.android,
      },
    });
    return null;
  }
}

/**
 * The last registration this process actually completed, as a
 * `token|deviceId|appVersion` key, and whichever registration is currently
 * in flight for a key.
 *
 * Both exist to make registration idempotent *within a run*, because the
 * same token arrives from several directions at once — the app-start call
 * below, and the `onDevicePushToken` event that
 * `Notifications.getDevicePushTokenAsync()` emits as a side effect of that
 * very call (see `registerDeviceToken`). Without them each of those becomes
 * its own `POST /student/devices`.
 *
 * Deliberately module-level and never persisted: a fresh process must
 * always re-register, since the server silently drops a device row the
 * moment a send to it fails and a cold start is how the client heals that.
 */
let lastRegisteredKey: string | null = null;
let inFlightKey: string | null = null;
let inFlightRegistration: Promise<void> | null = null;

/** The most recent token this process registered, so `unregisterCurrentDevice`
 * has one to send at logout without going back to FCM for it — see there. */
let lastKnownToken: string | null = null;

/**
 * Set for the whole of `unregisterCurrentDevice` and cleared only by a
 * deliberate `registerCurrentDevice`. A token fetch emits `onDevicePushToken`,
 * so unregistering can otherwise wake the listener that registers — putting
 * the device row straight back moments after logout deleted it.
 */
let isUnregistering = false;

/**
 * Registers a token this caller already holds. Every caller that has a token
 * in hand should use this rather than `registerCurrentDevice`, and the push
 * token listener *must*: `getDevicePushTokenAsync` emits `onDevicePushToken`
 * on every call, not only on a genuine rotation, so a listener that fetches
 * the token re-triggers itself forever. expo-notifications says as much on
 * `PushTokenListener` ("You should not call `getDevicePushTokenAsync` inside
 * this function, as it triggers the listener and may lead to an infinite
 * loop"), and on Android `PushTokenModule.getDevicePushTokenAsync` calls
 * `onNewToken` immediately after resolving the promise.
 *
 * Silent by construction, same as `registerCurrentDevice`: registers only
 * where permission has *already* been granted, and swallows every failure
 * rather than surfacing one over whatever the student is looking at.
 */
export async function registerDeviceToken(token: string): Promise<boolean> {
  if (!canRegisterForPush() || isUnregistering) return false;

  try {
    if ((await getPushPermissionState()) !== "granted") return false;

    lastKnownToken = token;

    const deviceId = await getOrCreateDeviceId();
    const appVersion = Constants.expoConfig?.version ?? "1.0.0";
    const key = `${token}|${deviceId}|${appVersion}`;

    // Already registered these exact values in this run — the server would
    // upsert the same row back onto itself. Reported as success: the device
    // *is* registered, this call simply had nothing left to do.
    if (key === lastRegisteredKey) return true;

    // No `await` between this check and the assignment below, so two callers
    // racing on the same key can never both start a request.
    if (!inFlightRegistration || inFlightKey !== key) {
      inFlightKey = key;
      inFlightRegistration = NotificationService.registerDevice({
        token,
        deviceId,
        platform: Platform.OS === "ios" ? "ios" : "android",
        appVersion,
      })
        .then(() => {
          lastRegisteredKey = key;
        })
        .finally(() => {
          if (inFlightKey === key) {
            inFlightKey = null;
            inFlightRegistration = null;
          }
        });
    }

    await inFlightRegistration;
    return true;
  } catch (error) {
    // Best-effort — a failed registration leaves `lastRegisteredKey` unset,
    // so the next app start (or token event) tries again. Reported so a
    // recurring failure (bad credentials, a backend regression, or the HTTP
    // client stuck behind something else entirely — see the loop this
    // module used to have) is visible instead of silently degrading push
    // for good.
    await reportSilentFailure(error, {
      tags: { type: "push_registration_failed" },
      extra: {
        platform: Platform.OS,
        role: useAuthStore.getState().role,
        appVersion: Constants.expoConfig?.version,
      },
    });
    return false;
  }
}

/**
 * Registers (or re-registers) this device with the backend, fetching the
 * current token first. The entry point for callers that *don't* already have
 * a token: app start for a student already signed in, and
 * `requestPushPermission` straight after a grant. Anything holding a token —
 * above all the push token listener — wants `registerDeviceToken` instead.
 *
 * Safe — and meant — to call repeatedly, since the server silently drops a
 * device row the moment a send to it fails
 * (`UNREGISTERED`/`SENDER_ID_MISMATCH`), and this is how the client notices
 * and heals that without the student doing anything. Repeats within one run
 * are deduplicated by `registerDeviceToken`, so calling it on every start
 * costs one request per process, not one per call.
 *
 * Silent by construction: it registers only when permission has *already*
 * been granted and returns quietly otherwise, so none of those repeated
 * calls can surface a permission dialog. Asking is `requestPushPermission`'s
 * job, and only from an explicit user action.
 *
 * Deliberately swallows every failure — no permission, no token, a network
 * error posting to `/student/devices` — none of it should block login or
 * surface as an error the student has to dismiss. Worst case, push just
 * doesn't arrive on this device until the next successful attempt.
 *
 * It does, however, *report* what happened via its return value, so that
 * swallowing a failure and never knowing it happened stop being the same
 * thing. See `PushRegistrationOutcome`.
 */
export async function registerCurrentDevice(): Promise<PushRegistrationOutcome> {
  if (!canRegisterForPush()) return "unsupported";

  // The one deliberate re-entry point after a logout, so it is what lifts the
  // suppression that logout put in place — see `isUnregistering`.
  isUnregistering = false;

  try {
    if ((await getPushPermissionState()) !== "granted") {
      return "permission_missing";
    }

    // Android 13+ requires the channel to exist before a push token is
    // requested. Awaiting it here makes that ordering guaranteed rather
    // than incidental — `PushNotificationBootstrap` creates the channel in
    // a separate unawaited effect, which usually wins the race but is not
    // guaranteed to.
    await ensureNotificationChannel();

    const token = await getDevicePushToken();
    if (!token) return "no_token";

    return (await registerDeviceToken(token)) ? "registered" : "failed";
  } catch (error) {
    // Best-effort — see docstring. Reported: a channel-creation or
    // permission-state read failing outright is not the expected "no
    // permission yet" outcome those calls handle on their own.
    await reportSilentFailure(error, {
      tags: { type: "push_setup_failed" },
      extra: { platform: Platform.OS, role: useAuthStore.getState().role },
    });
    return "failed";
  }
}

/** Best-effort unregister, called before logout. A failure here (including
 * "couldn't get a token to unregister") must never block the student from
 * actually logging out — see `useLogout`.
 *
 * Prefers the token this run already registered over asking FCM for one:
 * a fetch emits `onDevicePushToken`, and waking the registration listener
 * mid-logout is exactly what `isUnregistering` exists to stop. */
export async function unregisterCurrentDevice(): Promise<void> {
  if (!canRegisterForPush()) return;

  isUnregistering = true;

  try {
    const token = lastKnownToken ?? (await getDevicePushToken());
    if (!token) return;
    await NotificationService.unregisterDevice(token);
  } catch (error) {
    // Best-effort — a stale device row gets pruned server-side on its next
    // failed send attempt regardless. Reported anyway: a logout that
    // repeatedly can't clear its own device row is worth knowing about even
    // though it never blocks the student leaving.
    await reportSilentFailure(error, {
      tags: { type: "push_unregister_failed" },
      extra: { platform: Platform.OS },
    });
  } finally {
    // The row this run registered is gone, so nothing about it may be
    // treated as still registered by the next student to sign in here.
    lastRegisteredKey = null;
    lastKnownToken = null;
    inFlightKey = null;
    inFlightRegistration = null;
  }
}

/**
 * Subscribes to push-token rotation, hiding the fact that the two platforms
 * emit it from entirely different places: Android's token comes from
 * `expo-notifications`, iOS's from Firebase (`onTokenRefresh`), and only the
 * platform that owns the token knows when it changed.
 *
 * Returns an unsubscribe function in both cases. On iOS the real
 * subscription is established asynchronously (the Firebase module is loaded
 * lazily — see `getIosFcmToken`), so unsubscribing before that resolves has
 * to cancel the pending subscribe rather than no-op, or a listener outlives
 * the component that asked for it.
 *
 * A failure to subscribe is reported rather than swallowed: without this
 * listener a rotated token is never re-registered, and push dies on that
 * device at the next rotation with nothing anywhere indicating why.
 */
export function addPushTokenRefreshListener(
  onToken: (token: string) => void,
): () => void {
  if (!canRegisterForPush()) return () => {};

  if (Platform.OS === "ios") {
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    import("@react-native-firebase/messaging")
      .then(({ default: messaging }) => {
        if (cancelled) return;
        unsubscribe = messaging().onTokenRefresh(onToken);
      })
      .catch(async (error: unknown) => {
        await reportSilentFailure(error, {
          tags: { type: "push_token_listener_failed" },
          extra: { platform: Platform.OS },
        });
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }

  // Registers the token the event *hands us*, never one fetched here:
  // `getDevicePushTokenAsync` emits this same event on every call, so a
  // listener that fetches re-triggers itself without end. See
  // `registerDeviceToken`.
  const subscription = Notifications.addPushTokenListener((token) => {
    if (typeof token.data === "string") onToken(token.data);
  });
  return () => subscription.remove();
}

/**
 * Routes a tap to the right screen and refreshes whatever that screen reads,
 * per spec: "Always fetch the latest data from the API after opening a
 * notification" — satisfied here by invalidating rather than trusting
 * whatever's cached, so the screen's own mount-time fetch is never stale.
 *
 * `notificationId` is optional so this stays callable from the notification
 * list screen (a `StudentNotification.id` from the REST payload, not a
 * native response) without forcing every caller to have one — dedup only
 * matters for the two native listeners, which always have an id to give.
 *
 * An unrecognised `type` does nothing rather than guess — the notification
 * still exists in the in-app list if the student wants to look at it there.
 */
export function handleNotificationTap(
  data: Record<string, unknown>,
  notificationId?: string,
): void {
  if (notificationId) {
    if (handledNotificationIds.has(notificationId)) return;
    handledNotificationIds.add(notificationId);
  }

  const type = typeof data.type === "string" ? data.type : "";

  switch (type) {
    case "result_pin":
      router.push("/result-pins" as Parameters<typeof router.push>[0]);
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.resultPins.mine });
      break;

    case "attendance": {
      const sessionId =
        typeof data.session_id === "string" ? data.session_id : undefined;
      const termId =
        typeof data.term_id === "string" ? data.term_id : undefined;
      const date = typeof data.date === "string" ? data.date : undefined;

      router.push({
        pathname: "/attendance" as Parameters<typeof router.push>[0],
        // Read once by the Attendance screen to seed its initial
        // session/term/month selection in place of the dashboard's current
        // period — see its `useLocalSearchParams` handling.
        params: {
          sessionId: sessionId ?? "",
          termId: termId ?? "",
          month: date ? date.slice(0, 7) : "",
        },
      } as Parameters<typeof router.push>[0]);
      break;
    }

    case "fees":
      // Backend sends `payment_id`/`status`, but a payment's own record
      // is the source of truth for its status -- the fees screen refetches
      // rather than trusting the push payload, same as attendance above
      // trusts the deep link's params only to seed its initial filters.
      router.push("/fees" as Parameters<typeof router.push>[0]);
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.fees.currentBill(),
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.fees.payments() });
      break;

    default:
      break;
  }
}
