import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
import { restoreSession } from "../src/lib/restore-session.ts";

const require = createRequire(import.meta.url);
// Run the real store with device storage substituted, without loading RN in Node.
function authStore(readToken, readMetadata = async () => null) {
  const output = ts.transpileModule(
    readFileSync(
      new URL("../src/hooks/use-auth-store.ts", import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  const exports = {};
  vm.runInNewContext(output, {
    exports,
    require: (name) => {
      if (name === "zustand") return require("zustand");
      if (name === "~/lib/secure-storage") return { getToken: readToken };
      if (name === "~/lib/restore-session")
        return {
          restoreSession: (token, metadata) =>
            restoreSession(token, metadata, 20),
        };
      if (name === "@react-native-async-storage/async-storage")
        return {
          default: {
            getItem: readMetadata,
            setItem: async () => {},
            multiRemove: async () => {},
          },
        };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  return exports.useAuthStore;
}

test("root startup shares storage reads and is ready before dashboard navigation", async () => {
  let reads = 0;
  const store = authStore(
    async () => {
      reads++;
      return "saved";
    },
    async (key) => (key === "app_auth_role" ? "parent" : null),
  );
  const first = store.getState().hydrate();
  assert.equal(store.getState().hydrationStatus, "loading");
  assert.equal(first, store.getState().hydrate());
  await first;
  assert.equal(reads, 1);
  assert.equal(store.getState().hydrationStatus, "ready");
  assert.equal(store.getState().token.access, "saved");
  assert.equal(store.getState().role, "parent");
});

test("fresh install becomes ready and can enter login", async () => {
  const store = authStore(async () => null);
  await store.getState().hydrate();
  assert.equal(store.getState().hydrationStatus, "ready");
  assert.equal(store.getState().token, null);
});

test("rejected storage becomes a recoverable error instead of an unhandled rejection", async () => {
  const store = authStore(async () => {
    throw new Error("keystore unavailable");
  });
  await store.getState().hydrate();
  assert.equal(store.getState().hydrationStatus, "error");
});

test("stalled storage releases welcome controls and a late response cannot overwrite login", async () => {
  let resolve;
  const store = authStore(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  await store.getState().hydrate();
  assert.equal(store.getState().hydrationStatus, "error");
  store.getState().setAuthToken({ access: "new-login" });
  resolve("old-session");
  await new Promise((done) => setImmediate(done));
  assert.equal(store.getState().token.access, "new-login");
  assert.equal(store.getState().hydrationStatus, "ready");
});

test("a login or logout during restoration wins over a late stored session", async () => {
  for (const action of ["login", "logout"]) {
    let resolve;
    const store = authStore(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const pending = store.getState().hydrate();
    await Promise.resolve();
    if (action === "login")
      store.getState().setAuthToken({ access: "new-login" });
    else store.getState().clearAuthToken();
    resolve("old-session");
    await pending;
    assert.equal(
      store.getState().token?.access ?? null,
      action === "login" ? "new-login" : null,
    );
    assert.equal(store.getState().hydrationStatus, "ready");
  }
});
