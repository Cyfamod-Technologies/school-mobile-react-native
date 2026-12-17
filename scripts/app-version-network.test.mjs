import { Buffer } from "node:buffer";

import assert from "node:assert/strict";
import test from "node:test";
import {
  networkFailureDetail,
  publishRequest,
  retryDelay,
} from "./app-version-network.mjs";

test("reports nested transport codes without leaking request data", () => {
  const error = new TypeError("fetch failed", {
    cause: new AggregateError([
      Object.assign(new Error("secret URL"), { code: "ETIMEDOUT" }),
      Object.assign(new Error("secret key"), { code: "ENETUNREACH" }),
    ]),
  });
  assert.equal(
    networkFailureDetail(error),
    "network error: ETIMEDOUT, ENETUNREACH",
  );
});

test("identifies timeouts and handles missing transport causes", () => {
  assert.equal(
    networkFailureDetail({ name: "TimeoutError" }),
    "network error: REQUEST_TIMEOUT",
  );
  assert.equal(
    networkFailureDetail(new Error("secret")),
    "network error: fetch failed (no transport code)",
  );
});

test("backs off retries with a bounded delay", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 5].map(retryDelay),
    [3000, 6000, 12000, 24000, 30000],
  );
});

test("publisher retries a transport failure and still updates both deployments", async () => {
  const { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } =
    await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { promisify } = await import("node:util");
  const execFile = promisify((await import("node:child_process")).execFile);
  const root = await mkdtemp(join(tmpdir(), "version-publish-test-"));
  try {
    await mkdir(join(root, "scripts"));
    for (const file of ["publish-app-version.mjs", "app-version-network.mjs"]) {
      await copyFile(
        new URL(file, import.meta.url),
        join(root, "scripts", file),
      );
    }
    const mock = join(root, "mock.mjs");
    await writeFile(
      mock,
      `
      let calls = 0;
      globalThis.setTimeout = (callback) => { queueMicrotask(callback); return 0; };
      globalThis.fetch = async () => {
        if (++calls === 1) throw new TypeError('fetch failed', { cause: { code: 'EAI_AGAIN' } });
        if (calls === 2) return { ok: false, status: 429, text: async () => "rate limited" };
        return { ok: true };
      };
      process.on('exit', () => { if (calls !== 4) process.exitCode = 90; });
    `,
    );
    await execFile(
      process.execPath,
      [
        "--import",
        mock,
        join(root, "scripts/publish-app-version.mjs"),
        "student",
        "android",
        "22",
      ],
      {
        env: {
          ...process.env,
          APP_VERSION_PUBLISH_KEY: "test-only-secret",
          EXPO_PUBLIC_PUBLIC_SCHOOL_API_BASE_URL: "https://one.invalid/api/v1",
          EXPO_PUBLIC_PRIVATE_SCHOOL_API_BASE_URL: "https://two.invalid/api/v1",
          GITHUB_STEP_SUMMARY: "",
        },
      },
    );
    const report = JSON.parse(
      await readFile(
        join(root, "local-builds/android/version-publish-student.json"),
        "utf8",
      ),
    );
    assert.equal(report.published.length, 2);
    assert.deepEqual(report.failed, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("transport failure retries using IPv4 HTTPS with the original POST", async () => {
  const { EventEmitter } = await import("node:events");
  const options = {
    method: "POST",
    headers: { "X-App-Version-Key": "test-key" },
    body: '{"build":24}',
  };
  let sent;
  const response = await publishRequest(
    "https://one.invalid/api/v1/app-version",
    options,
    {
      fetch: async () => {
        throw Object.assign(new Error("unreachable"), { code: "ENETUNREACH" });
      },
      request: (url, connection, onResponse) => {
        assert.equal(url.protocol, "https:");
        assert.equal(connection.family, 4);
        assert.equal(connection.rejectUnauthorized, undefined);
        assert.equal(connection.method, "POST");
        assert.equal(connection.headers, options.headers);
        assert.equal(connection.signal.aborted, false);
        const req = new EventEmitter();
        req.end = (body) => {
          sent = body;
          const res = new EventEmitter();
          res.statusCode = 200;
          onResponse(res);
          res.emit("data", Buffer.from('{"ok":true}'));
          res.emit("end");
        };
        return req;
      },
    },
  );
  assert.equal(sent, options.body);
  assert.equal(response.ok, true);
  assert.equal(await response.text(), '{"ok":true}');
});

test("HTTP responses and certificate failures do not trigger a transport fallback", async () => {
  let requests = 0;
  const dependencies = {
    request: () => {
      requests++;
      throw new Error("unexpected fallback");
    },
  };
  const response = { ok: false, status: 401 };
  assert.equal(
    await publishRequest(
      "https://one.invalid",
      {},
      { ...dependencies, fetch: async () => response },
    ),
    response,
  );
  await assert.rejects(
    publishRequest(
      "https://one.invalid",
      {},
      {
        ...dependencies,
        fetch: async () => {
          throw Object.assign(new Error("certificate rejected"), {
            code: "CERT_HAS_EXPIRED",
          });
        },
      },
    ),
    /certificate rejected/,
  );
  assert.equal(requests, 0);
});

test("failure of both network paths retains transport diagnostics", async () => {
  const { EventEmitter } = await import("node:events");
  await assert.rejects(
    publishRequest(
      "https://one.invalid",
      { method: "POST", body: "{}" },
      {
        fetch: async () => {
          throw Object.assign(new Error("no route"), { code: "ENETUNREACH" });
        },
        request: () => {
          const req = new EventEmitter();
          req.end = () =>
            queueMicrotask(() =>
              req.emit(
                "error",
                Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }),
              ),
            );
          return req;
        },
      },
    ),
    (error) =>
      networkFailureDetail(error) === "network error: ENETUNREACH, ETIMEDOUT",
  );
});
