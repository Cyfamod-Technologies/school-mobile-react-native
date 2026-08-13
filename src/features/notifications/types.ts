/**
 * The types the backend currently sends
 * (`SendResultPinNotification`/`SendAttendanceNotification`). Kept as a
 * plain string, not a union, at the point notifications are read — an
 * unrecognised future type must render generically and no-op on tap rather
 * than fail to typecheck a payload the app hasn't been taught yet.
 */
export type NotificationType = "result_pin" | "attendance";

export interface StudentNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  /**
   * Raw string map — the backend casts every value to a string before
   * sending (`FcmClient::send`), so there's nothing to gain by typing this
   * any tighter here. Each notification type's tap handler reads the keys
   * it expects and ignores the rest.
   */
  data: Record<string, string>;
  sentAt?: string;
  readAt?: string;
  createdAt: string;
}

export interface NotificationsPage {
  unreadCount: number;
  notifications: StudentNotification[];
  /** Whether a further page exists — from the paginator's `next_page_url`. */
  hasMore: boolean;
}

export interface GetNotificationsParams {
  page?: number;
  unreadOnly?: boolean;
}

export interface RegisterDeviceParams {
  token: string;
  deviceId: string;
  platform: "android" | "ios";
  appVersion: string;
}
