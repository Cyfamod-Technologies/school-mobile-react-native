import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
  MutationCache,
  focusManager,
  onlineManager,
} from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useEffect, type ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import * as Sentry from "@sentry/react-native";
import {
  handleApiError,
  isApiUnreachableError,
} from "~/lib/utils/error-handler";

// Extend TanStack Query meta to support the suppressGlobalError flag.
// Set meta: { suppressGlobalError: true } on any query/mutation that handles
// its own errors locally to prevent the global handler from double-alerting.
declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: { suppressGlobalError?: boolean };
    mutationMeta: { suppressGlobalError?: boolean };
  }
}

/**
 * Only the entity name from a query key, never its arguments.
 *
 * Keys are `[entity, ...args]` and the arguments routinely hold the very
 * identifiers we must not send — `["studentDashboard", admissionNumber]`,
 * `["resultPins", studentId]`. The entity alone is enough to group issues in
 * Sentry; the stack trace already pinpoints the exact query.
 */
function scrubQueryKey(queryKey: readonly unknown[]): string {
  const [entity] = queryKey;
  return typeof entity === "string" ? entity : "unknown";
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.meta?.suppressGlobalError) return;

      // 401/403/404 are handled by the axios interceptor or are non-critical
      if (
        isAxiosError(error) &&
        [401, 403, 404].includes(error.response?.status ?? 0)
      ) {
        return;
      }

      // Connectivity failures (no response reached the device at all) are the
      // user's network, not an app or server bug — the offline banner already
      // surfaces this, so logging it to Sentry is just noise.
      if (isAxiosError(error) && isApiUnreachableError(error)) return;

      if (!__DEV__) {
        Sentry.captureException(error, {
          tags: {
            type: "query_error",
            queryKey: scrubQueryKey(query.queryKey),
          },
        });
      }

      handleApiError(error);
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (mutation.meta?.suppressGlobalError) return;

      if (isAxiosError(error) && isApiUnreachableError(error)) return;

      if (!__DEV__) {
        Sentry.captureException(error, {
          tags: { type: "mutation_error" },
        });
      }
      // Mutations call handleApiError in their own onError hooks —
      // no global alert here to avoid double notifications.
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      // axiosPrivate/axiosInstance already retry network errors and 5xx up to
      // 2x with exponential backoff (see lib/config/axios.ts) — retrying here
      // too stacks a second backoff on top and keeps `isLoading` true for far
      // longer than a failure should take to surface.
      retry: false,
      // "Focus" on React Native means the app coming back to the
      // foreground, not a browser window event — TanStack Query doesn't
      // know that on its own until `focusManager` is wired to `AppState`
      // below. This default stays off; queries that need to reflect
      // changes another user made elsewhere (e.g. an admin toggling a
      // setting) opt in per-query with `refetchOnWindowFocus: "always"`.
      refetchOnWindowFocus: false,
    },
  },
});

// RN doesn't fire the browser online/offline events onlineManager defaults
// to listening for, so without this, paused/failed queries never learn
// connectivity was restored and require an app restart to retry.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(!!state.isConnected)),
);

function onAppStateChange(status: AppStateStatus) {
  focusManager.setFocused(status === "active");
}

export default function ReactQueryProvider({
  children,
}: {
  children: ReactNode;
}) {
  useEffect(() => {
    const subscription = AppState.addEventListener("change", onAppStateChange);
    return () => subscription.remove();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
