import { create } from "axios";
import axiosRetry, { exponentialDelay, isNetworkError } from "axios-retry";
import { getToken, deleteToken } from "~/lib/secure-storage";
import { router } from "expo-router";
import { logger } from "~/lib/utils/logger";
import { useUnauthorizedStore } from "~/hooks/use-unauthorized-store";
import { getApiBaseUrl } from "~/lib/config/api-base-url";
import { scrubPathIdentifiers } from "~/lib/config/sentry";
import { reportSilentFailure } from "~/lib/utils/error-reporting";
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

async function logout() {
  await deleteToken();
  router.replace("/(auth)/login");
}

// Set synchronously the moment a deliberate logout starts (before the
// `/logout` network call), and cleared once a subsequent login succeeds.
// `useLogout` invalidates the token server-side immediately, so any other
// authenticated request still in flight at that moment can come back 401
// with the generic "Unauthenticated." message right as the user is logging
// out on purpose — this flag tells the interceptor below to not pop the
// "Access Denied" modal for that race.
let isLoggingOut = false;
export function setLoggingOut(value: boolean) {
  isLoggingOut = value;
}

axiosPrivate.interceptors.request.use(
  async (request) => {
    request.baseURL = await getApiBaseUrl();
    const token = await getToken();
    if (token) {
      request.headers.Authorization = `Bearer ${token}`;
    }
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

      if (
        message === "Token is invalid or expired" ||
        message === "Token is blacklisted"
      ) {
        await reportSilentFailure(error, {
          tags: { type: "session_invalidated" },
          ...sessionErrorContext,
        });
        await logout();
      } else if (message === "Unauthenticated." && !isLoggingOut) {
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
