import { useEffect } from "react";
import { AppState, type AppStateStatus } from "react-native";
import * as Notifications from "expo-notifications";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "~/hooks/use-auth-store";
import {
  configureForegroundHandler,
  ensureNotificationChannel,
  handleNotificationTap,
  isRecentNotificationResponse,
  registerCurrentDevice,
  registerDeviceToken,
} from "~/features/notifications/push";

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
 * - Re-registers on push-token rotation.
 * - Refreshes the notification list/badge on receipt and on the app
 *   becoming active — spec's two refresh triggers.
 * - Routes a tap to the right screen, for a tap that arrives while running
 *   (`addNotificationResponseReceivedListener`) or one that launched the
 *   app from killed (`getLastNotificationResponse`, checked once on mount).
 *
 * Renders nothing in every state.
 */
export function PushNotificationBootstrap() {
  const role = useAuthStore((s) => s.role);
  const queryClient = useQueryClient();

  useEffect(() => {
    ensureNotificationChannel();
    configureForegroundHandler();
  }, []);

  useEffect(() => {
    if (role === "student") {
      registerCurrentDevice();
    }
  }, [role]);

  useEffect(() => {
    // Registers the token the event *hands us*, never one fetched here:
    // `getDevicePushTokenAsync` emits this same event on every call, so a
    // listener that fetches re-triggers itself without end — each turn
    // firing another `POST /student/devices` until the shared HTTP client
    // has no room left for the rest of the app's requests. See
    // `registerDeviceToken`.
    const subscription = Notifications.addPushTokenListener((token) => {
      if (typeof token.data === "string") registerDeviceToken(token.data);
    });
    return () => subscription.remove();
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
    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse && isRecentNotificationResponse(lastResponse)) {
      handleNotificationTap(
        lastResponse.notification.request.content.data,
        lastResponse.notification.request.identifier,
      );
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
