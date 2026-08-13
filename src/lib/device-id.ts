import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";

const DEVICE_ID_KEY = "app_device_id";

// Same web/native split as `secure-storage.ts` — kept as its own small store
// rather than reusing that module, since a device id isn't a credential and
// has no reason to share that file's token-specific naming.
function getWebStorage(): Storage | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  return window.localStorage;
}

let cached: string | null = null;

/**
 * A UUID generated once per install and persisted for the app's lifetime on
 * this device — not tied to hardware (unlike Android ID), so a reinstall
 * gets a fresh one, matching what `POST /student/devices`' `device_id`
 * expects: an installation identity, not a device identity.
 *
 * Cached in memory after the first read/write so repeated calls (e.g. on
 * every token-refresh re-registration) don't hit storage each time.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  if (cached) return cached;

  const storage = getWebStorage();
  const existing = storage
    ? storage.getItem(DEVICE_ID_KEY)
    : await SecureStore.getItemAsync(DEVICE_ID_KEY);

  if (existing) {
    cached = existing;
    return existing;
  }

  const id = Crypto.randomUUID();
  if (storage) {
    storage.setItem(DEVICE_ID_KEY, id);
  } else {
    await SecureStore.setItemAsync(DEVICE_ID_KEY, id);
  }

  cached = id;
  return id;
}
