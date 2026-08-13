import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { DEMO_NOTIFICATIONS } from "./demo-data";
import type {
  GetNotificationsParams,
  NotificationsPage,
  RegisterDeviceParams,
  StudentNotification,
} from "./types";

interface BackendNotification {
  id: string;
  type?: string | null;
  title?: string | null;
  body?: string | null;
  data?: Record<string, unknown> | null;
  sent_at?: string | null;
  read_at?: string | null;
  created_at?: string | null;
}

interface BackendNotificationsResponse {
  unread_count?: number;
  notifications?: {
    data?: BackendNotification[];
    next_page_url?: string | null;
  };
}

/** Every `data` value already arrives as a string from the backend — this
 * only guards a payload that predates that guarantee or an unexpected type. */
function stringifyData(
  data?: Record<string, unknown> | null,
): Record<string, string> {
  const entries = Object.entries(data ?? {}).map(([key, value]) => [
    key,
    typeof value === "string" ? value : JSON.stringify(value),
  ]);
  return Object.fromEntries(entries);
}

function mapNotification(
  notification: BackendNotification,
): StudentNotification {
  return {
    id: notification.id,
    type: notification.type ?? "",
    title: notification.title ?? "",
    body: notification.body ?? "",
    data: stringifyData(notification.data),
    sentAt: notification.sent_at ?? undefined,
    readAt: notification.read_at ?? undefined,
    createdAt: notification.created_at ?? "",
  };
}

let demoNotifications = DEMO_NOTIFICATIONS;

const NotificationService = {
  /** `GET /student/notifications`. `unread_count` is a live count independent
   * of the page requested — the badge reads it from whichever page happens
   * to be cached rather than issuing a separate request for it. */
  getNotifications: async (
    params: GetNotificationsParams,
  ): Promise<NotificationsPage> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const notifications = params.unreadOnly
        ? demoNotifications.filter((notification) => !notification.readAt)
        : demoNotifications;
      return {
        unreadCount: demoNotifications.filter((n) => !n.readAt).length,
        notifications,
        hasMore: false,
      };
    }

    const { data } = await axiosPrivate.get<BackendNotificationsResponse>(
      "/student/notifications",
      {
        params: {
          per_page: 20,
          page: params.page,
          unread_only: params.unreadOnly ? 1 : undefined,
        },
      },
    );

    return {
      unreadCount: data.unread_count ?? 0,
      notifications: (data.notifications?.data ?? []).map(mapNotification),
      hasMore: !!data.notifications?.next_page_url,
    };
  },

  markRead: async (notificationId: string): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      demoNotifications = demoNotifications.map((notification) =>
        notification.id === notificationId
          ? { ...notification, readAt: new Date().toISOString() }
          : notification,
      );
      return;
    }

    await axiosPrivate.put(`/student/notifications/${notificationId}/read`);
  },

  markAllRead: async (): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      const now = new Date().toISOString();
      demoNotifications = demoNotifications.map((notification) => ({
        ...notification,
        readAt: notification.readAt ?? now,
      }));
      return;
    }

    await axiosPrivate.put("/student/notifications/read-all");
  },

  /**
   * `POST /student/devices`. Safe to call repeatedly with the same values —
   * the backend upserts by token and reconciles any stale row sharing the
   * same `device_id`, so this can be (and is) called on every login and on
   * every token refresh without needing to track "did this already happen."
   */
  registerDevice: async (params: RegisterDeviceParams): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return;
    }

    await axiosPrivate.post("/student/devices", {
      token: params.token,
      device_id: params.deviceId,
      platform: params.platform,
      app_version: params.appVersion,
    });
  },

  /** `DELETE /student/devices`. Best-effort — see `useLogout`'s caller,
   * which never lets this block an actual logout. */
  unregisterDevice: async (token: string): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return;
    }

    await axiosPrivate.delete("/student/devices", { data: { token } });
  },
};

export default NotificationService;
