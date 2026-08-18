import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { router } from "expo-router";
import { queryClient } from "~/providers/tanstack-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { getOrCreateDeviceId } from "~/lib/device-id";
import { isNotificationsEnabled } from "~/lib/config/features";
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
 * Registers (or re-registers) this device with the backend. Safe — and
 * meant — to call repeatedly: on every login, on every push-token rotation,
 * and once per app start for a student already signed in, since the server
 * silently drops a device row the moment a send to it fails
 * (`UNREGISTERED`/`SENDER_ID_MISMATCH`), and this is how the client notices
 * and heals that without the student doing anything.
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

    const deviceId = await getOrCreateDeviceId();

    await NotificationService.registerDevice({
      token,
      deviceId,
      platform: Platform.OS === "ios" ? "ios" : "android",
      appVersion: Constants.expoConfig?.version ?? "1.0.0",
    });
  } catch {
    // Best-effort — see docstring.
  }
}

/** Best-effort unregister, called before logout. A failure here (including
 * "couldn't get a token to unregister") must never block the student from
 * actually logging out — see `useLogout`. */
export async function unregisterCurrentDevice(): Promise<void> {
  if (!canRegisterForPush()) return;

  try {
    const token = await getDevicePushToken();
    if (!token) return;
    await NotificationService.unregisterDevice(token);
  } catch {
    // Best-effort — a stale device row gets pruned server-side on its next
    // failed send attempt regardless.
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
