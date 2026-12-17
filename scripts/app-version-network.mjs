import { Buffer } from "node:buffer";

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

// Some release runners have no IPv6 route, while Node's alternating address
// attempts can abandon slow IPv4 connections. Retry transport failures with
// an IPv4-only HTTPS connection and a fresh full request deadline.
export async function publishRequest(endpoint, options, dependencies = {}) {
  const fetchRequest = dependencies.fetch ?? globalThis.fetch;
  try {
    return await fetchRequest(endpoint, options);
  } catch (error) {
    const detail = networkFailureDetail(error);
    if (
      !/ETIMEDOUT|ENETUNREACH|EHOSTUNREACH|ECONNRESET|UND_ERR_CONNECT_TIMEOUT|REQUEST_TIMEOUT/.test(
        detail,
      )
    ) {
      throw error;
    }
    const request =
      dependencies.request ?? (await import("node:https")).request;
    const url = new URL(endpoint);
    if (url.protocol !== "https:") throw new Error("HTTPS is required");
    const response = await new Promise((resolve, reject) => {
      const req = request(
        url,
        {
          method: options.method,
          headers: options.headers,
          family: 4,
          signal: AbortSignal.timeout(20000),
        },
        (res) => {
          const chunks = [];
          let size = 0;
          res.on("data", (chunk) => {
            size += chunk.length;
            if (size > 65536) {
              req.destroy(
                new Error("Version endpoint response exceeds 64 KiB"),
              );
              return;
            }
            chunks.push(chunk);
          });
          res.on("error", reject);
          res.on("end", () =>
            resolve({
              ok: res.statusCode >= 200 && res.statusCode < 300,
              status: res.statusCode,
              text: async () => Buffer.concat(chunks).toString("utf8"),
            }),
          );
        },
      );
      req.on("error", reject);
      req.end(options.body);
    }).catch((fallbackError) => {
      throw new AggregateError(
        [error, fallbackError],
        "Both network paths failed",
      );
    });
    console.log("  IPv4 fallback connected");
    return response;
  }
}
