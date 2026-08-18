import { useCallback, useEffect, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { handleApiError } from "~/lib/utils/error-handler";
import { useAuthStore } from "~/hooks/use-auth-store";
import { isNotificationsEnabled } from "~/lib/config/features";
import {
  getPushPermissionState,
  requestPushPermission,
  type PushPermissionState,
} from "./push";
import NotificationService from "./api";
import type { NotificationsPage, RegisterDeviceParams } from "./types";

/**
 * The signed-in student's own notification feed. Student role only, same
 * gate as `useGetMyResultPins`/`useMyAttendance` — the endpoint resolves the
 * student from the bearer token, so a parent session (which holds no
 * student token) would 401 rather than return anything meaningful.
 */
export function useNotifications(unreadOnly = false) {
  const role = useAuthStore((s) => s.role);

  return useQuery<NotificationsPage, Error>({
    queryKey: QUERY_KEYS.notifications.mine(unreadOnly),
    queryFn: () => NotificationService.getNotifications({ unreadOnly }),
    enabled: role === "student" && isNotificationsEnabled,
    // A push that just landed, or one marked read on another device, should
    // show up without a stale-time wait — same stance as result PINs.
    refetchOnWindowFocus: isNotificationsEnabled ? "always" : false,
  });
}

/** Thin read of the badge count off the same query the dashboard bell uses,
 * rather than a second network call purely for the number. Also hands back
 * `refetch` so the dashboard can fold it into its own focus-effect refresh. */
export function useUnreadNotificationCount() {
  const { data, refetch } = useNotifications(false);
  return { count: data?.unreadCount ?? 0, refetch };
}

/**
 * Marks one notification read, optimistically. Updates every cached
 * notifications query — both the full list and the unread-only list can be
 * mounted at once (list screen open behind a filter toggle), and a read
 * receipt has to be reflected in both, not just whichever query happened to
 * originate the tap.
 */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  const matchesNotificationQueries = {
    queryKey: ["notifications", "self"] as const,
  };

  return useMutation({
    mutationFn: (notificationId: string) =>
      NotificationService.markRead(notificationId),
    meta: { suppressGlobalError: true },

    onMutate: async (notificationId: string) => {
      await queryClient.cancelQueries(matchesNotificationQueries);

      const previous = queryClient.getQueriesData<NotificationsPage>(
        matchesNotificationQueries,
      );

      const readAt = new Date().toISOString();
      queryClient.setQueriesData<NotificationsPage>(
        matchesNotificationQueries,
        (current) => {
          if (!current) return current;
          const wasUnread = current.notifications.some(
            (n) => n.id === notificationId && !n.readAt,
          );
          return {
            ...current,
            unreadCount: wasUnread
              ? Math.max(0, current.unreadCount - 1)
              : current.unreadCount,
            notifications: current.notifications.map((notification) =>
              notification.id === notificationId
                ? { ...notification, readAt: notification.readAt ?? readAt }
                : notification,
            ),
          };
        },
      );

      return { previous };
    },

    onError: (error, _notificationId, context) => {
      context?.previous.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      handleApiError(error);
    },
  });
}

/** Marks every notification read, optimistically — same cache-wide update
 * as `useMarkNotificationRead`, just unconditional. */
export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const matchesNotificationQueries = {
    queryKey: ["notifications", "self"] as const,
  };

  return useMutation({
    mutationFn: () => NotificationService.markAllRead(),
    meta: { suppressGlobalError: true },

    onMutate: async () => {
      await queryClient.cancelQueries(matchesNotificationQueries);

      const previous = queryClient.getQueriesData<NotificationsPage>(
        matchesNotificationQueries,
      );

      const readAt = new Date().toISOString();
      queryClient.setQueriesData<NotificationsPage>(
        matchesNotificationQueries,
        (current) =>
          current && {
            ...current,
            unreadCount: 0,
            notifications: current.notifications.map((notification) => ({
              ...notification,
              readAt: notification.readAt ?? readAt,
            })),
          },
      );

      return { previous };
    },

    onError: (error, _params, context) => {
      context?.previous.forEach(([queryKey, data]) => {
        queryClient.setQueryData(queryKey, data);
      });
      handleApiError(error);
    },
  });
}

export function useRegisterDevice() {
  return useMutation({
    mutationFn: (params: RegisterDeviceParams) =>
      NotificationService.registerDevice(params),
    // Best-effort background step (see push.ts's `registerCurrentDevice`) —
    // a failure here shouldn't raise a toast over whatever screen the
    // student is actually looking at.
    meta: { suppressGlobalError: true },
  });
}

export function useUnregisterDevice() {
  return useMutation({
    mutationFn: (token: string) => NotificationService.unregisterDevice(token),
    meta: { suppressGlobalError: true },
  });
}

/**
 * Push permission state, plus the prompt that asks for it.
 *
 * Backs the one place the app ever asks — the "Turn on push notifications"
 * card on the Notifications screen. The OS dialog costs a single, permanent
 * chance on iOS, so it belongs behind a student tapping a button on a screen
 * about notifications, not behind a login that happens to finish.
 *
 * `state` is `undefined` until the first read resolves, so a card can stay
 * hidden rather than flash in and straight back out on every mount. It is
 * re-read whenever the app returns to the foreground, which is how a student
 * who left for Settings to undo a denial gets the card to disappear on their
 * way back.
 */
export function usePushPermission() {
  const [state, setState] = useState<PushPermissionState>();

  const refresh = useCallback(() => {
    getPushPermissionState().then(setState);
  }, []);

  useEffect(() => {
    refresh();

    const subscription = AppState.addEventListener(
      "change",
      (next: AppStateStatus) => {
        if (next === "active") refresh();
      },
    );
    return () => subscription.remove();
  }, [refresh]);

  const request = useCallback(async () => {
    setState(await requestPushPermission());
  }, []);

  return { state, request, refresh };
}
