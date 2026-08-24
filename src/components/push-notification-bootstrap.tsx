import { useEffect } from "react";
import { AppState, type AppStateStatus } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "~/hooks/use-auth-store";
import {
  reportSilentFailure,
  reportSilentIssue,
} from "~/lib/utils/error-reporting";
import {
  addPushTokenRefreshListener,
  configureForegroundHandler,
  ensureNotificationChannel,
  getPushDiagnostics,
  handleNotificationTap,
  isRecentNotificationResponse,
  registerCurrentDevice,
  registerDeviceToken,
  type PushRegistrationOutcome,
} from "~/features/notifications/push";

/**
 * Sentry has already seen this session's registration verdict.
 *
 * Module-level, not component state: the point is one event per app run,
 * and a remount (or a role flipping student → parent → student) must not
 * turn one broken install into a stream of identical events. A genuinely
 * broken build reports once per launch, which is enough to see the shape of
 * it across users without the volume drowning out everything else.
 */
let hasReportedRegistrationOutcome = false;

/**
 * Turns a registration verdict into an alert, or deliberately into nothing.
 *
 * The two failure outcomes mean a student who wants push will never get it:
 * `"no_token"` is a device that granted permission and still produced no
 * token (a Firebase/Play-services problem, or a build missing its config),
 * and `"failed"` is a token the backend refused to store. Both are silent
 * to the student by design — that silence is exactly why they need to be
 * loud somewhere else.
 *
 * `"unsupported"` is the interesting one. Usually it is benign — a
 * simulator, or the kill switch deliberately off — and reporting those
 * would bury the signal. But on real hardware, with the flag on, it means
 * the binary itself shipped without the Firebase config file its platform
 * needs: push is dead for every user of that build, and no other signal
 * exists, because the app never gets far enough to fail at anything. That
 * case is a release defect, and it is reported as an error.
 *
 * `"registered"` and `"permission_missing"` are ordinary states and emit
 * nothing at all. A student who simply hasn't opted in is not an incident.
 */
function reportRegistrationOutcome(outcome: PushRegistrationOutcome): void {
  if (hasReportedRegistrationOutcome) return;

  const diagnostics = getPushDiagnostics();
  const extra = {
    ...diagnostics,
    outcome,
    appVersion: Constants.expoConfig?.version,
  };

  if (outcome === "registered" || outcome === "permission_missing") return;

  if (outcome === "unsupported") {
    // A simulator or a deliberately-disabled flag explains this completely;
    // anything else means the build is at fault.
    if (!diagnostics.isDevice || !diagnostics.notificationsEnabled) return;

    hasReportedRegistrationOutcome = true;
    reportSilentIssue(
      "Push unavailable: build shipped without its platform Firebase config",
      { tags: { type: "push_unsupported_build" }, extra, level: "error" },
    );
    return;
  }

  hasReportedRegistrationOutcome = true;
  reportSilentIssue(
    outcome === "no_token"
      ? "Push registration produced no token despite granted permission"
      : "Push registration failed to reach the backend",
    {
      tags: { type: `push_registration_${outcome}` },
      extra,
      level: "error",
    },
  );
}

/**
 * PushNotificationBootstrap
 *
 * Mounted once in the student root layout, alongside `OfflineBanner` /
 * `ForceUpdateModal` / `OTAUpdateHandler` — same shape: always mounted,
 * renders nothing, does its own thing in the background. Owns every piece
 * of push setup that isn't a specific screen's concern:
 *
 * - Creates the Android notification channel (idempotent, safe on every
 *   start) and configures the foreground display handler.
 * - Registers this device whenever `role` becomes `"student"` — covers
 *   login, and covers re-registering a device the server silently dropped
 *   after a failed send (see `registerCurrentDevice`'s docstring), since
 *   that path re-runs on every app start a student is still signed in.
 *   Never prompts: registration is silent unless permission is already
 *   granted, and the only ask lives behind a button on the Notifications
 *   screen (`EnablePushCard`) — iOS spends its single permission dialog the
 *   first time it is shown, so it can't fire on a login the student didn't
 *   connect to notifications.
 * - Re-registers on push-token rotation, on whichever platform's mechanism
 *   applies (see `addPushTokenRefreshListener`).
 * - Refreshes the notification list/badge on receipt and on the app
 *   becoming active — spec's two refresh triggers.
 * - Routes a tap to the right screen, for a tap that arrives while running
 *   (`addNotificationResponseReceivedListener`) or one that launched the
 *   app from killed (`getLastNotificationResponse`, checked once on mount).
 *
 * Every one of those steps is best-effort and silent toward the student,
 * which until now also meant silent toward us: push could fail to set up in
 * half a dozen ways and produce no user complaint, no crash, and no Sentry
 * event — the failure mode being simply that nothing ever arrives. Each
 * step now reports what went wrong (see `reportRegistrationOutcome` and the
 * `reportSilentFailure` calls below) without changing what the student
 * sees, which is still nothing.
 *
 * Renders nothing in every state.
 */
export function PushNotificationBootstrap() {
  const role = useAuthStore((s) => s.role);
  const queryClient = useQueryClient();

  useEffect(() => {
    // Both are fire-and-forget, but a throw here is not benign: without the
    // channel, Android 8+ has nowhere to display a push into, and without
    // the handler a foreground push is dropped silently. Neither produces a
    // visible symptom beyond "notifications don't work."
    ensureNotificationChannel().catch((error: unknown) =>
      reportSilentFailure(error, {
        tags: { type: "push_channel_setup_failed" },
        extra: getPushDiagnostics(),
      }),
    );

    try {
      configureForegroundHandler();
    } catch (error) {
      reportSilentFailure(error, {
        tags: { type: "push_foreground_handler_failed" },
        extra: getPushDiagnostics(),
      });
    }
  }, []);

  useEffect(() => {
    if (role !== "student") return;

    registerCurrentDevice().then(reportRegistrationOutcome);
  }, [role]);

  useEffect(() => {
    // Registers the token the listener *hands us*, never one fetched here:
    // on Android `getDevicePushTokenAsync` emits this same event on every
    // call, so a listener that fetches re-triggers itself without end —
    // each turn firing another `POST /student/devices` until the shared
    // HTTP client has no room left for the rest of the app's requests. See
    // `registerDeviceToken`.
    return addPushTokenRefreshListener((token) => {
      registerDeviceToken(token).then((registered) => {
        if (registered) return;
        // A rotation that fails to re-register is the quiet killer: the old
        // token is already dead server-side, so push stops for this device
        // permanently, with nothing else to notice it by.
        reportSilentIssue("Push token rotated but re-registration failed", {
          tags: { type: "push_token_rotation_failed" },
          extra: getPushDiagnostics(),
          level: "error",
        });
      });
    });
  }, []);

  const invalidateNotifications = () => {
    // Prefix match — clears both the full list and the unread-only variant
    // (see `QUERY_KEYS.notifications.mine`), whichever happen to be mounted.
    queryClient.invalidateQueries({ queryKey: ["notifications", "self"] });
  };

  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      () => {
        invalidateNotifications();
      },
    );

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        // A tap that just happened is fresh by definition — no staleness
        // check here, only on the cold-start read below.
        handleNotificationTap(
          response.notification.request.content.data,
          response.notification.request.identifier,
        );
      });

    // A tap that launched the app from a killed state fires no listener —
    // the response is waiting to be read once, here, on mount. Checked for
    // staleness first: Android is known to sometimes hand back a response
    // from a previous session on a plain launch that never involved a
    // notification at all — see `isRecentNotificationResponse`.
    //
    // Guarded because this one runs during render-time mount rather than in
    // response to an event: a throw here would take the whole student
    // layout down, over a notification tap.
    try {
      const lastResponse = Notifications.getLastNotificationResponse();
      if (lastResponse && isRecentNotificationResponse(lastResponse)) {
        handleNotificationTap(
          lastResponse.notification.request.content.data,
          lastResponse.notification.request.identifier,
        );
      }
    } catch (error) {
      reportSilentFailure(error, {
        tags: { type: "push_cold_start_tap_failed" },
        extra: getPushDiagnostics(),
      });
    }

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleAppStateChange = (state: AppStateStatus) => {
      if (state === "active") invalidateNotifications();
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange,
    );
    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
