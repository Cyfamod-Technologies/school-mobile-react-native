import { isAxiosError, type AxiosError } from "axios";
import { notifyError } from "./toast";
import type { ApiErrorResponse } from "~/types/api";

export function isApiUnreachableError(error: AxiosError): boolean {
  if (error.response) return false;
  if (error.code === "ERR_CANCELED") return false;
  if (error.code === "ERR_NETWORK") return true;
  if (error.code === "ECONNABORTED") return true;
  if (error.message === "Network Error") return true;
  return false;
}

/**
 * Pulls the backend's own message out of a response body. The API is not
 * consistent about which key it uses — `message`, `detail` and `error` all
 * show up — and some layers (proxies, unhandled 500s) return a bare string
 * instead of JSON. Whatever the backend said is what the user should read,
 * so every one of those shapes is checked before falling back to our own
 * copy.
 */
export function extractApiErrorMessage(data: unknown): string | undefined {
  if (typeof data === "string") {
    const trimmed = data.trim();
    // An HTML error page (nginx 502, a framework debug page) is not a message.
    if (!trimmed || trimmed.startsWith("<")) return undefined;
    return trimmed;
  }

  if (!data || typeof data !== "object") return undefined;

  const body = data as ApiErrorResponse;
  return body.message || body.detail || body.error || undefined;
}

/**
 * Extracts a user-facing message from a thrown error, for callers that need
 * the string itself (e.g. to render inline) rather than firing a toast.
 * `AxiosError.message` is always a generic string like "Request failed with
 * status code 422" — the backend's actual message lives in the response
 * body, which this reads instead.
 */
export function getApiErrorMessage(
  error: unknown,
  fallback = "An unexpected error occurred. Please try again.",
): string {
  if (!isAxiosError(error)) {
    if (typeof error === "string") return error;
    if (error instanceof Error && error.message) return error.message;
    return fallback;
  }

  if (isApiUnreachableError(error)) {
    return "The service is currently unavailable. Please check back later.";
  }

  return extractApiErrorMessage(error.response?.data) ?? fallback;
}

/**
 * Surfaces a failed request to the user as a toast.
 *
 * `customHandlers` is a deliberate override, not a fallback: a status listed
 * there wins over the backend's own message. Use it only where the backend's
 * copy would confuse (a bare "Not found." on a login attempt, say) — if you
 * just want a safety net for a message-less response, pass nothing and let
 * the per-status defaults below handle it, or use `getApiErrorMessage`.
 */
export const handleApiError = (
  error: unknown,
  customHandlers?: Record<number, () => void>,
) => {
  if (!isAxiosError(error)) {
    if (typeof error === "string") {
      notifyError({ message: error });
    } else if (error instanceof Error && error.message) {
      notifyError({ message: error.message });
    } else {
      notifyError({
        message: "An unexpected error occurred. Please try again.",
      });
    }
    return;
  }

  if (isApiUnreachableError(error)) {
    notifyError({
      message: "The service is currently unavailable. Please check back later.",
    });
    return;
  }

  const status = error.response?.status;

  if (status && customHandlers?.[status]) {
    customHandlers[status]();
    return;
  }

  // The backend's own message always wins — it is the only part of an error
  // that describes what actually went wrong ("Guardian email already in
  // use"), where our per-status copy can only restate the status code. The
  // fallbacks below apply solely when the response carried no message.
  const apiMessage = extractApiErrorMessage(error.response?.data);
  if (apiMessage) {
    notifyError({ message: apiMessage });
    return;
  }

  switch (status) {
    case 400:
      notifyError({
        message: "Bad request. Please check your input and try again.",
      });
      break;
    case 401:
      notifyError({ message: "Unauthorized access" });
      break;
    case 403:
      notifyError({
        message: "Access forbidden. Please check your permissions.",
      });
      break;
    case 404:
      notifyError({ message: "Resource not found." });
      break;
    case 500:
      notifyError({
        message: "Internal server error. Please try again later.",
      });
      break;
    default:
      notifyError({
        message: "An unexpected error occurred. Please try again.",
      });
  }
};
