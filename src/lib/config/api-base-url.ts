import AsyncStorage from "@react-native-async-storage/async-storage";

const SELECTED_API_BASE_URL_KEY = "app_selected_api_base_url";

export type SchoolApiType = "public" | "private";

export interface SchoolApiEndpoint {
  type: SchoolApiType;
  baseUrl: string;
}

let selectedApiBaseUrl: string | null | undefined;
let hydrationPromise: Promise<string | null> | null = null;

function normalizeBaseUrl(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return trimmed.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function getSchoolApiEndpoints(): SchoolApiEndpoint[] {
  const publicBaseUrl = normalizeBaseUrl(
    process.env.EXPO_PUBLIC_PUBLIC_SCHOOL_API_BASE_URL,
  );
  const privateBaseUrl = normalizeBaseUrl(
    process.env.EXPO_PUBLIC_PRIVATE_SCHOOL_API_BASE_URL,
  );

  if (!publicBaseUrl || !privateBaseUrl) {
    throw new Error("School API endpoints are not configured.");
  }

  if (publicBaseUrl === privateBaseUrl) {
    throw new Error("School API endpoints must be different.");
  }

  return [
    { type: "public", baseUrl: publicBaseUrl },
    { type: "private", baseUrl: privateBaseUrl },
  ];
}

function configuredBaseUrls(): Set<string> {
  const urls = [
    process.env.EXPO_PUBLIC_PUBLIC_SCHOOL_API_BASE_URL,
    process.env.EXPO_PUBLIC_PRIVATE_SCHOOL_API_BASE_URL,
  ]
    .map(normalizeBaseUrl)
    .filter((url): url is string => url !== null);

  return new Set(urls);
}

/**
 * The single fixed base URL every request used before dual-server school
 * selection existed, and the one every endpoint still falls back to until a
 * school is chosen (or where `EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY` isn't set at
 * all). Exported separately from `getApiBaseUrl` because the app-version
 * check needs to reason about it on its own — production must not use it
 * (see `isProductionBuild` in lib/config/features.ts), while dev/preview
 * builds use nothing else.
 */
export function getFallbackApiBaseUrl(): string | undefined {
  return normalizeBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL) ?? undefined;
}

/**
 * The school API base URL the user has actually picked, with no fallback —
 * `null` means "not yet selected" (or dual-server lookup isn't configured),
 * distinct from `undefined`/a URL meaning "selected". Extracted out of
 * `getApiBaseUrl` so the app-version check can tell "no selection yet" apart
 * from "selected", which it needs in order to decide whether to ask one
 * school server or fan out to both.
 */
export async function getSelectedApiBaseUrl(): Promise<string | null> {
  if (!process.env.EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY?.trim()) {
    return null;
  }

  if (selectedApiBaseUrl !== undefined) {
    return selectedApiBaseUrl;
  }

  if (!hydrationPromise) {
    hydrationPromise = AsyncStorage.getItem(SELECTED_API_BASE_URL_KEY).then(
      (storedBaseUrl) => {
        const normalized = normalizeBaseUrl(storedBaseUrl ?? undefined);
        return normalized && configuredBaseUrls().has(normalized)
          ? normalized
          : null;
      },
    );
  }

  selectedApiBaseUrl = await hydrationPromise;
  return selectedApiBaseUrl;
}

export async function getApiBaseUrl(): Promise<string | undefined> {
  return (await getSelectedApiBaseUrl()) ?? getFallbackApiBaseUrl();
}

export async function saveSelectedApiBaseUrl(baseUrl: string): Promise<void> {
  const normalized = normalizeBaseUrl(baseUrl);
  if (!normalized || !configuredBaseUrls().has(normalized)) {
    throw new Error("Cannot select an unknown school API endpoint.");
  }

  selectedApiBaseUrl = normalized;
  await AsyncStorage.setItem(SELECTED_API_BASE_URL_KEY, normalized);
}
