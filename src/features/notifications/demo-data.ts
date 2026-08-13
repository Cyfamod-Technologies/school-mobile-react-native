import type { StudentNotification } from "./types";

export const DEMO_NOTIFICATIONS: StudentNotification[] = [
  {
    id: "demo-notification-1",
    type: "result_pin",
    title: "Result PIN Available",
    body: "Your 3rd term 2024/2025 result PIN is now available.",
    data: {
      type: "result_pin",
      pin_id: "demo-pin-1",
      session_id: "demo-session-2024",
      term_id: "demo-term-3",
      route: "/result-pins",
    },
    sentAt: "2026-08-11T09:00:00.000000Z",
    createdAt: "2026-08-11T09:00:00.000000Z",
  },
  {
    id: "demo-notification-2",
    type: "attendance",
    title: "Attendance Updated",
    body: "You were marked Present for 11 August 2026.",
    data: {
      type: "attendance",
      attendance_id: "demo-attendance-1",
      session_id: "demo-session-2024",
      term_id: "demo-term-3",
      date: "2026-08-11",
      status: "present",
      route: "/attendance",
    },
    sentAt: "2026-08-11T08:30:00.000000Z",
    readAt: "2026-08-11T10:00:00.000000Z",
    createdAt: "2026-08-11T08:30:00.000000Z",
  },
];
