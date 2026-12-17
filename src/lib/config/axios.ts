import { create } from "axios";
import axiosRetry, { exponentialDelay, isNetworkError } from "axios-retry";
import { getToken, deleteToken } from "~/lib/secure-storage";
import { router } from "expo-router";
import { logger } from "~/lib/utils/logger";
import { useUnauthorizedStore } from "~/hooks/use-unauthorized-store";
import { useAuthStore } from "~/hooks/use-auth-store";
import { queryClient } from "~/providers/tanstack-query";
import { getApiBaseUrl } from "~/lib/config/api-base-url";
import { scrubPathIdentifiers } from "~/lib/config/sentry";
import { reportSilentFailure } from "~/lib/utils/error-reporting";
import { clearCachedResults } from "~/lib/utils/result-files";
import {
  createLogId,
  debugStore,
  isDebugOverlayEnabled,
  LogEntry,
} from "~/lib/debug-store";

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

function createAxiosInstance() {
  return create({
    baseURL: BASE_URL,
    timeout: 45000,
    headers: {
      common: { Accept: "application/json" },
      post: { "Content-Type": "application/json" },
    },
  });
}

export const axiosInstance = createAxiosInstance();
export const axiosPrivate = createAxiosInstance();

axiosInstance.interceptors.request.use(
  async (request) => {
    request.baseURL = await getApiBaseUrl();
    return request;
  },
  (error) => Promise.reject(error),
);

// Set synchronously the moment a deliberate logout starts (before the
// `/logout` network call), and cleared once a subsequent login succeeds.
// `useLogout` invalidates the token server-side immediately, so any other
// authenticated request still in flight at that moment can come back 401
// with the generic "Unauthenticated." message right as the user is logging
// out on purpose — this flag tells the interceptor below to not pop the
// "Access Denied" modal for that race.
//
// It is a latch rather than a scope, so it is not load-bearing on its own:
// the modal is also gated on the request having actually carried a session
// token (see `hadSessionToken` below), which covers every request fired
// after a logout regardless of which path tore the session down.
let isLoggingOut = false;
export function setLoggingOut(value: boolean) {
  isLoggingOut = value;
}

/**
 * The one teardown every logout goes through — the deliberate one in
 * `useLogout` and the forced one below.
 *
 * They used to do different subsets of this, and each left behind what the
 * other cleaned up: the forced path deleted the token but left the auth
 * store populated, the query cache warm and the `Authorization` default
 * header set from login, so the requests that followed it went out
 * authenticated as the user who had just been signed out.
 *
 * Order matters. The token and the default header go first, so nothing that
 * fires afterwards can leave carrying the dead session. The cache is cleared
 * last and on a later task: `clear()` while the authenticated screens are
 * still mounted makes every one of their queries refetch immediately, which
 * is a burst of requests into a session that no longer exists — the very
 * thing that was popping "Access Denied" on the login screen.
 */
export async function performLogout() {
  isLoggingOut = true;
  delete axiosPrivate.defaults.headers.common["Authorization"];
  await deleteToken();
  useAuthStore.getState().clearAuthToken();
  useUnauthorizedStore.getState().hide();
  // Not awaited: removing files must never delay leaving the session.
  void clearCachedResults();
  router.replace("/(auth)/login");

  // Deferred by one task so the navigation has committed and the
  // authenticated screens have unmounted, leaving no observer to refetch
  // what this removes.
  setTimeout(() => queryClient.clear(), 0);
}

/**
 * Whether a request left this client with a session token attached.
 *
 * A 401 on a request that carried none is not "this account may not do
 * that" — it is "there is no session", which is the ordinary state on the
 * way out of a logout and must never surface as the Access Denied modal.
 */
type SessionAwareRequest = { _hadSessionToken?: boolean };

axiosPrivate.interceptors.request.use(
  async (request) => {
    request.baseURL = await getApiBaseUrl();
    const token = await getToken();
    if (token) {
      request.headers.Authorization = `Bearer ${token}`;
    }
    (request as typeof request & SessionAwareRequest)._hadSessionToken =
      Boolean(token);
    return request;
  },
  (error) => Promise.reject(error),
);

axiosPrivate.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;

    if (!originalRequest) return Promise.reject(error);

    const status = error?.response?.status;
    const message =
      error?.response?.data?.error ||
      error?.response?.data?.message ||
      error?.response?.data?.detail ||
      error?.message ||
      "Network Error";

    logger.apiError(
      error,
      `${error?.config?.method?.toUpperCase()} ${error?.config?.url}`,
    );

    if (status === 403 && error?.response?.data?.code === "student_inactive") {
      if (!isLoggingOut) {
        await performLogout();
      }
      return Promise.reject(error);
    }

    if (status === 401) {
      // Reported here rather than by the query/mutation caches: those skip
      // every 401 outright ("handled by the axios interceptor"), and one
      // dead session cascades into every in-flight request failing at once
      // — reporting once per state transition (right here) instead of once
      // per query keeps a forced logout from becoming N duplicate events.
      const sessionErrorContext = {
        extra: {
          url: originalRequest?.url
            ? scrubPathIdentifiers(String(originalRequest.url))
            : undefined,
        },
      };

      // `undefined` means the request never passed through the request
      // interceptor above, which cannot happen on this instance — treated as
      // authenticated rather than silently disabling the modal.
      const hadSessionToken =
        (originalRequest as SessionAwareRequest)._hadSessionToken !== false;

      if (
        message === "Token is invalid or expired" ||
        message === "Token is blacklisted"
      ) {
        // Skipped when a logout is already tearing the session down: one
        // dead session fails every request in flight at once, and each of
        // those would otherwise report again and navigate again.
        if (!isLoggingOut) {
          await reportSilentFailure(error, {
            tags: { type: "session_invalidated" },
            ...sessionErrorContext,
          });
          await performLogout();
        }
      } else if (
        message === "Unauthenticated." &&
        !isLoggingOut &&
        hadSessionToken
      ) {
        // The backend's default guard-failure message — surfaces when a
        // signed-in role hits an endpoint/resource it isn't permitted to
        // access. Distinct from endpoints with their own 401 business-logic
        // messages (e.g. "Current password is incorrect"), which callers
        // already handle locally via handleApiError and should keep doing.
        await reportSilentFailure(error, {
          tags: { type: "session_unauthenticated" },
          ...sessionErrorContext,
        });
        useUnauthorizedStore.getState().show(message);
      }
    }

    return Promise.reject(error);
  },
);

axiosRetry(axiosPrivate, {
  retries: 2,
  retryDelay: exponentialDelay,
  shouldResetTimeout: true,
  retryCondition: (error) => {
    const status = error.response?.status ?? 0;
    if (status === 401 || (status >= 400 && status < 500)) return false;
    return isNetworkError(error) || (status >= 500 && status <= 599);
  },
});

axiosRetry(axiosInstance, {
  retries: 2,
  retryDelay: exponentialDelay,
  shouldResetTimeout: true,
  retryCondition: (error) => {
    const status = error.response?.status ?? 0;
    return isNetworkError(error) || (status >= 500 && status <= 599);
  },
});

// ---------------------------------------------------------------------------
// Debug logger interceptor (dev builds only)
//
// Feeds the in-app DebugOverlay. Registered last so the response handler runs
// after retry/logout interceptors and captures the final outcome the caller
// receives. The request handler runs first (axios runs request interceptors in
// reverse registration order), so it stamps the start time before any other
// mutation.
// ---------------------------------------------------------------------------

const safeParseRequestBody = (data: unknown) => {
  if (data == null) return undefined;
  if (typeof data !== "string") return data;
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
};

// Header names redacted from debug logs so bearer tokens / cookies are never
// surfaced in the in-app DebugOverlay (which is enabled on dev builds too).
const REDACTED_HEADERS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-account-lookup-key",
]);

const headersToRecord = (
  headers: unknown,
): Record<string, string> | undefined => {
  if (!headers || typeof headers !== "object") return undefined;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(
    headers as Record<string, unknown>,
  )) {
    if (value == null) continue;
    out[key] = REDACTED_HEADERS.has(key.toLowerCase())
      ? "[redacted]"
      : typeof value === "string"
        ? value
        : String(value);
  }
  return out;
};

const requestBodyToRecord = (url: string | undefined, data: unknown) => {
  const body = safeParseRequestBody(data);
  if (
    !url ||
    !/\/find-account(?:\?|$)/.test(url) ||
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    return body;
  }

  return {
    ...(body as Record<string, unknown>),
    identifier: "[redacted]",
  };
};

const attachDebugLogger = (
  instance: ReturnType<typeof createAxiosInstance>,
  source: NonNullable<LogEntry["source"]>,
) => {
  if (!isDebugOverlayEnabled) return;

  instance.interceptors.request.use((config) => {
    (config as any)._debugStartTime = Date.now();
    return config;
  });

  instance.interceptors.response.use(
    (response) => {
      const startTime = (response.config as any)?._debugStartTime as
        number | undefined;
      const duration =
        typeof startTime === "number" ? Date.now() - startTime : undefined;

      debugStore.add({
        id: createLogId(),
        timestamp: new Date(),
        method: (response.config.method ?? "GET").toUpperCase(),
        url: response.config.url ?? "",
        baseURL: response.config.baseURL,
        status: response.status,
        requestBody: requestBodyToRecord(
          response.config.url,
          response.config.data,
        ),
        requestHeaders: headersToRecord(response.config.headers),
        responseBody: response.data,
        responseHeaders: headersToRecord(response.headers),
        duration,
        source,
      });

      return response;
    },
    (error) => {
      const startTime = (error?.config as any)?._debugStartTime as
        number | undefined;
      const duration =
        typeof startTime === "number" ? Date.now() - startTime : undefined;

      debugStore.add({
        id: createLogId(),
        timestamp: new Date(),
        method: (error?.config?.method ?? "GET").toUpperCase(),
        url: error?.config?.url ?? "",
        baseURL: error?.config?.baseURL,
        status: error?.response?.status,
        requestBody: requestBodyToRecord(
          error?.config?.url,
          error?.config?.data,
        ),
        requestHeaders: headersToRecord(error?.config?.headers),
        responseBody: error?.response?.data,
        responseHeaders: headersToRecord(error?.response?.headers),
        duration,
        error: error?.message,
        source,
      });

      return Promise.reject(error);
    },
  );
};

attachDebugLogger(axiosInstance, "public");
attachDebugLogger(axiosPrivate, "private");

export default axiosInstance;
