import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { router } from "expo-router";
import { queryClient } from "~/providers/tanstack-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { getOrCreateDeviceId } from "~/lib/device-id";
import { isNotificationsEnabled } from "~/lib/config/features";
import { useAuthStore } from "~/hooks/use-auth-store";
import { reportSilentFailure } from "~/lib/utils/error-reporting";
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
 * display a notification it was handed. Android-only for now:
 * `getDevicePushTokenAsync` returns an APNs device token on iOS, and the
 * backend's `FcmClient` posts whatever it is given to FCM v1's `token`
 * field — which only accepts FCM registration tokens and rejects an APNs
 * one on every send. iOS push needs either a Firebase iOS app plus
 * `@react-native-firebase/messaging` (so the token is an FCM one Firebase
 * can map to APNs) or a direct APNs sender on the backend; until one of
 * those exists, registering from iOS would only write device rows nothing
 * can ever be delivered to. See
 * docs/plan/student-push-notifications-spec.md.
 *
 * Also the single gate for `EXPO_PUBLIC_ENABLE_NOTIFICATIONS` on this side
 * of the feature — with it off, `getPushPermissionState` reports
 * `"unavailable"`, which is what makes `EnablePushCard` render nothing, and
 * `requestPushPermission`/`registerCurrentDevice` bail before ever touching
 * the OS. A disabled flag must mean no permission prompt, not just no
 * fetching.
 */
function canRegisterForPush(): boolean {
  return canUsePush() && Platform.OS === "android" && isNotificationsEnabled;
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
 * a simulator, or iOS (see `canRegisterForPush`). `"denied"` specifically
 * means the OS will no longer show the dialog, so the only way forward is
 * Settings; `"undetermined"` means asking will actually prompt.
 */
export type PushPermissionState =
  "granted" | "undetermined" | "denied" | "unavailable";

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
  if (state === "granted") await registerCurrentDevice();
  return state;
}

/** The raw FCM/APNs token — `FcmClient` on the backend posts straight to
 * `fcm.googleapis.com/v1/...` with whatever token it's given, so this must
 * stay `getDevicePushTokenAsync`, never `getExpoPushTokenAsync` (which
 * returns an `ExponentPushToken[...]` string meant for Expo's own relay
 * service and that FCM has no way to deliver to). */
async function getDevicePushToken(): Promise<string | null> {
  try {
    const token = await Notifications.getDevicePushTokenAsync();
    return typeof token.data === "string" ? token.data : null;
  } catch {
    // Genuinely expected on an emulator without Google Play services, or if
    // the native Firebase config is missing/mismatched for this build — see
    // `canUsePush`'s Device.isDevice check for the former; the latter is a
    // build-time problem this function can't recover from at runtime.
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
export async function registerDeviceToken(token: string): Promise<void> {
  if (!canRegisterForPush() || isUnregistering) return;

  try {
    if ((await getPushPermissionState()) !== "granted") return;

    lastKnownToken = token;

    const deviceId = await getOrCreateDeviceId();
    const appVersion = Constants.expoConfig?.version ?? "1.0.0";
    const key = `${token}|${deviceId}|${appVersion}`;

    // Already registered these exact values in this run — the server would
    // upsert the same row back onto itself.
    if (key === lastRegisteredKey) return;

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
 */
export async function registerCurrentDevice(): Promise<void> {
  if (!canRegisterForPush()) return;

  // The one deliberate re-entry point after a logout, so it is what lifts the
  // suppression that logout put in place — see `isUnregistering`.
  isUnregistering = false;

  try {
    if ((await getPushPermissionState()) !== "granted") return;

    // Android 13+ requires the channel to exist before a push token is
    // requested. Awaiting it here makes that ordering guaranteed rather
    // than incidental — `PushNotificationBootstrap` creates the channel in
    // a separate unawaited effect, which usually wins the race but is not
    // guaranteed to.
    await ensureNotificationChannel();

    const token = await getDevicePushToken();
    if (!token) return;

    await registerDeviceToken(token);
  } catch (error) {
    // Best-effort — see docstring. Reported: a channel-creation or
    // permission-state read failing outright is not the expected "no
    // permission yet" outcome those calls handle on their own.
    await reportSilentFailure(error, {
      tags: { type: "push_setup_failed" },
      extra: { platform: Platform.OS, role: useAuthStore.getState().role },
    });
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

    default:
      break;
  }
}
