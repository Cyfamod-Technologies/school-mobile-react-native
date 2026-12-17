// Report safe transport metadata, never request headers, URLs, or secrets.
export function networkFailureDetail(error) {
  const codes = new Set();
  const visit = (value) => {
    if (!value || typeof value !== "object") return;
    if (typeof value.code === "string" && /^[A-Z0-9_]+$/.test(value.code)) {
      codes.add(value.code);
    }
    if (value.name === "TimeoutError") codes.add("REQUEST_TIMEOUT");
    if (value.name === "AbortError") codes.add("REQUEST_ABORTED");
    visit(value.cause);
    if (Array.isArray(value.errors)) value.errors.forEach(visit);
  };
  visit(error);
  return `network error: ${codes.size ? [...codes].join(", ") : "fetch failed (no transport code)"}`;
}

export const retryDelay = (attempt) =>
  Math.min(3000 * 2 ** (attempt - 1), 30000);
