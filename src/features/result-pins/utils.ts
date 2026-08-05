import { format, parseISO } from "date-fns";
import type { ResultPin } from "./types";

/** Renders a PIN timestamp, falling back to the raw value if it won't parse. */
export function formatResultPinDate(value?: string) {
  if (!value) return "—";
  try {
    return format(parseISO(value), "d MMM yyyy");
  } catch {
    return value;
  }
}

/** Badge variant for a PIN's lifecycle status. */
export function resultPinStatusVariant(status: string) {
  if (status === "active") return "success" as const;
  if (status === "invalidated" || status === "expired") {
    return "destructive" as const;
  }
  return "outline" as const;
}

/**
 * "1 used · 3 allowed", or "1 used · Unlimited" when the server set no cap.
 * A missing `maxUsage` means unlimited rather than unknown — see `ResultPin`.
 */
export function formatResultPinUsage(resultPin: ResultPin) {
  const used = `${resultPin.usageCount} used`;
  return resultPin.maxUsage === undefined
    ? `${used} · Unlimited`
    : `${used} · ${resultPin.maxUsage} allowed`;
}

/** "Expires 23 Jul 2026", or "No expiry" when the server set none. */
export function formatResultPinExpiry(resultPin: ResultPin) {
  return resultPin.expiresAt
    ? `Expires ${formatResultPinDate(resultPin.expiresAt)}`
    : "No expiry";
}
