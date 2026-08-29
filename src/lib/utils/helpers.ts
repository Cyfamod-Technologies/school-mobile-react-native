import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { getApiBaseUrl } from "~/lib/config/api-base-url";
import { format, formatDistanceToNow, isValid, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function sanitizeFormValues<T>(values: T): T {
  if (
    values === null ||
    values === undefined ||
    typeof values !== "object" ||
    values instanceof Date
  ) {
    return values;
  }

  if (Array.isArray(values)) {
    return values.map((item) => sanitizeFormValues(item)) as unknown as T;
  }

  return Object.fromEntries(
    Object.entries(values as Record<string, unknown>)
      .filter(([key]) => !key.startsWith("_"))
      .map(([key, value]) => [key, sanitizeFormValues(value)]),
  ) as T;
}

export function truncateConverter(str: string, maxLen: number) {
  if (str.length > maxLen) {
    return str.substring(0, maxLen).split(" ").slice(0, -1).join(" ") + "...";
  }
  return str;
}

/**
 * Uppercases the first letter of every word, for display of values users typed
 * in inconsistent case (names, gender). The rest of each word is left alone so
 * "McDonald" and "O'Brien" survive, and original spacing is preserved. Missing
 * or blank input returns "", which `ProfileInfoRow` renders as its empty state.
 */
export function capitalize(str?: string | null) {
  if (!str) return "";
  return str.replace(/\S+/g, (word) => word[0].toUpperCase() + word.slice(1));
}

/**
 * Renders a server-supplied string that may carry light HTML as plain text.
 * `<br>` in any form becomes a real newline, so a bilingual value like
 * "Al-Noor Academy<br>مدرسة النور" lays out on two lines; any other tags are
 * stripped and the common entities decoded. React Native has no HTML renderer,
 * so without this the markup shows up literally on screen. Give any `<Text>`
 * using this room for more than one line.
 */
export function plainText(value?: string | null) {
  if (!value) return "";
  return (
    value
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;|&apos;/gi, "'")
      // Ampersand last, so "&amp;lt;" doesn't decode twice into "<".
      .replace(/&amp;/gi, "&")
      // Collapse padding around the break, so "Name <br /> الاسم" doesn't
      // leave the second line indented.
      .replace(/[ \t]*\n[ \t]*/g, "\n")
      .replace(/\n{2,}/g, "\n")
      .trim()
  );
}

export function formatFileSize(bytes: number) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 10) / 10 + sizes[i];
}

/**
 * Prepend the selected school API base URL to server-relative paths.
 * Absolute URLs (https://, s3://, etc.) are returned unchanged.
 */
export async function withApiBase(
  url: string | null | undefined,
): Promise<string | undefined> {
  if (!url) return undefined;
  if (!url.startsWith("/")) return url;

  const apiBase = await getApiBaseUrl();
  return apiBase ? `${apiBase}${url}` : url;
}

/**
 * Open/download a file from the server on mobile.
 *
 * - Applies withApiBase so callers pass the raw server-relative path.
 * - Uses Linking.openURL to hand off to the system browser or viewer.
 * - s3:// URIs are skipped — they are not directly openable on device.
 */
export async function downloadFile(
  rawUrl: string | null | undefined,
  _filename?: string, // kept for API parity with the web helper
): Promise<void> {
  const { Linking, Alert } = await import("react-native");

  if (!rawUrl || rawUrl.startsWith("s3://")) return;

  const url = (await withApiBase(rawUrl)) ?? rawUrl;

  try {
    const canOpen = await Linking.canOpenURL(url);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      Alert.alert(
        "Cannot open file",
        "This file type cannot be opened on this device.",
      );
    }
  } catch {
    Alert.alert(
      "Download failed",
      "Unable to open the file. Please try again.",
    );
  }
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number,
  immediate = false,
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null;

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      if (!immediate) func(...args);
    };

    const callNow = immediate && !timeout;
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(later, wait);
    if (callNow) func(...args);
  };
}

/** Whether a picked-image URI still points at a local file, not an
 * already-uploaded remote URL — determines whether a profile-photo save
 * needs to multipart-upload it. */
export function isLocalImageUri(uri?: string): uri is string {
  return Boolean(uri && /^(file|content|ph):/i.test(uri));
}

export function getInitials(...texts: (string | undefined)[]): string {
  const validTexts = texts
    .filter((text): text is string => Boolean(text?.trim()))
    .map((text) => text.trim());

  if (validTexts.length === 0) return "CN";

  if (validTexts.length > 1) {
    return validTexts
      .map((text) => text[0])
      .join("")
      .toUpperCase();
  }

  const parts = validTexts[0].split(/\s+/).filter(Boolean);
  if (parts.length > 1) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return (parts[0][0] + (parts[0][1] ?? "")).toUpperCase();
}

export function formatString(str: string) {
  return str
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const TERM_ORDINAL_WORDS: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
};

function ordinalSuffix(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return "th";
  switch (n % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

/**
 * Normalizes a term value into the one form users should always see,
 * "1st Term" — the backend and demo fixtures hand it back inconsistently
 * ("1", "1st", "1st Term", "First", "Third Term", ...) depending on the
 * source. Digits win over words when both could match ("1st Term" already
 * has a digit, so it's read straight off rather than re-parsed as a word).
 * Missing or unparseable input falls back to the trimmed original rather
 * than blanking it out — a value we don't recognise is still the user's
 * data, same reasoning as `toDateInputValue` above.
 */
export function formatTermName(term?: string | null): string {
  const trimmed = term?.trim() ?? "";
  if (!trimmed) return "";

  const digitMatch = trimmed.match(/\d+/);
  if (digitMatch) {
    const n = Number(digitMatch[0]);
    return `${n}${ordinalSuffix(n)} Term`;
  }

  const firstWord = trimmed
    .split(/\s+/)[0]
    ?.toLowerCase()
    .replace(/[^a-z]/g, "");
  const n = firstWord ? TERM_ORDINAL_WORDS[firstWord] : undefined;
  return n ? `${n}${ordinalSuffix(n)} Term` : trimmed;
}

export function timeAgo(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return "-";
  try {
    const date =
      typeof dateInput === "string" ? parseISO(dateInput) : dateInput;
    return formatDistanceToNow(date, { addSuffix: true });
  } catch {
    return "-";
  }
}

/**
 * Narrows an API date to the "yyyy-MM-dd" a `DateField` expects.
 *
 * The API answers date columns with a full timestamp
 * (`2023-11-21T00:00:00.000000Z`), which is fine for a read-only row that
 * runs it through a display formatter but wrong for an edit form: the field
 * renders its stored value verbatim, and an untouched field posts that
 * timestamp straight back.
 *
 * Anything unparseable is returned as-is rather than blanked — a value we
 * don't recognise is still the user's data, and dropping it silently would
 * clear the column on the next save.
 */
export function toDateInputValue(value?: string | null) {
  if (!value) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? format(parsed, "yyyy-MM-dd") : value;
}

export const buildQueryString = (params: Record<string, any>): string => {
  const filteredParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => Boolean(v) !== false),
  );
  const query = new URLSearchParams(filteredParams).toString();
  return query ? `?${query}` : "";
};

export function getChangedValues<T extends Record<string, any>>(
  currentValues: T,
  initialValues: T,
): Partial<T> {
  return Object.keys(currentValues).reduce((acc, key) => {
    const typedKey = key as keyof T;
    if (currentValues[typedKey] !== initialValues[typedKey]) {
      acc[typedKey] = currentValues[typedKey];
    }
    return acc;
  }, {} as Partial<T>);
}

export function isKeyUpdated<T extends Record<string, unknown>>(
  key: keyof T,
  initialValues: T,
  updatingValues: T,
): boolean {
  const initial = initialValues[key];
  const updating = updatingValues[key];

  if (initial === updating) return false;
  if (initial == null && updating == null) return false;
  if (initial == null || updating == null) return true;

  if (typeof initial === "object" && typeof updating === "object") {
    try {
      return JSON.stringify(initial) !== JSON.stringify(updating);
    } catch {
      return true;
    }
  }

  return true;
}

export function getUpdatedKeys<T extends Record<string, unknown>>(
  initialValues: T,
  updatingValues: T,
): (keyof T)[] {
  const allKeys = new Set([
    ...Object.keys(initialValues),
    ...Object.keys(updatingValues),
  ]) as Set<keyof T>;
  return [...allKeys].filter((key) =>
    isKeyUpdated(key, initialValues, updatingValues),
  );
}

export function getOnlyUpdatedValues<T extends Record<string, unknown>>(
  initialValues: T,
  updatingValues: T,
): Partial<T> {
  const updatedKeys = getUpdatedKeys(initialValues, updatingValues);
  return updatedKeys.reduce((acc, key) => {
    acc[key] = updatingValues[key];
    return acc;
  }, {} as Partial<T>);
}
