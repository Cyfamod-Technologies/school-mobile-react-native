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
import { handleApiError } from "~/lib/utils/error-handler";
import { reportSilentFailure } from "~/lib/utils/error-reporting";

// Extend TanStack Query meta to support the suppressGlobalError flag.
// Set meta: { suppressGlobalError: true } on any query/mutation that handles
// its own errors locally to prevent the global handler from double-alerting.
declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: { suppressGlobalError?: boolean };
    // `errorTag` is Sentry-only — it labels which mutation failed in a way
    // `handleApiError`'s toast never needs to know about, distinct from
    // `suppressGlobalError` (which controls the toast, not the report).
    mutationMeta: { suppressGlobalError?: boolean; errorTag?: string };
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
      // 401/403/404 are handled by the axios interceptor or are non-critical.
      // A dead session (401) is reported once, there — right where the
      // logout/unauthorized-modal transition actually happens — rather than
      // once per query that happened to be in flight when it died.
      if (
        isAxiosError(error) &&
        [401, 403, 404].includes(error.response?.status ?? 0)
      ) {
        return;
      }

      // Reported regardless of `suppressGlobalError`: that flag only means a
      // query handles its own *toast* (or has none), not that the failure is
      // uninteresting to Sentry — the two were conflated before, which is
      // how e.g. `useFindAccount`'s account-lookup failures went unreported.
      // Fire-and-forget: `reportSilentFailure` only skips a report when the
      // device is genuinely offline (checked fresh via NetInfo, not
      // inferred from the error code alone) — see its docstring for why
      // that's stricter than the old blanket "looks like a network error"
      // skip.
      void reportSilentFailure(error, {
        tags: { type: "query_error", queryKey: scrubQueryKey(query.queryKey) },
      });

      if (query.meta?.suppressGlobalError) return;

      handleApiError(error);
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      // Reported regardless of `suppressGlobalError` — see the queryCache
      // handler above for why. Mutations never had a global toast to guard
      // here in the first place (they call `handleApiError` from their own
      // `onError`), so this was previously skipping the report for nothing.
      void reportSilentFailure(error, {
        tags: { type: mutation.meta?.errorTag ?? "mutation_error" },
      });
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
