import Constants from "expo-constants";
import type { AppRoute } from "../../../app.config";

/**
 * When on, every service function in src/features/* returns a canned
 * response after a simulated delay instead of calling the real backend —
 * lets the app be demoed end-to-end with no backend running.
 */
export const isDemoModeEnabled = process.env.EXPO_PUBLIC_DEMO_MODE === "true";

/** Simulated network latency for demo responses. */
export function demoDelay(ms = 600): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Which build route (staff/student) this demo response should be shaped for. */
export function demoRoute(): AppRoute {
  return (Constants.expoConfig?.extra?.route as AppRoute) ?? "staff";
}

/**
 * Throws an object shaped enough like an AxiosError (`error.response.data`)
 * for the existing `handleApiError`/`onError` handlers to work unchanged.
 */
export function demoError(status: number, message: string): never {
  const err = new Error(message) as Error & { response: unknown };
  err.response = { status, data: { message } };
  throw err;
}
