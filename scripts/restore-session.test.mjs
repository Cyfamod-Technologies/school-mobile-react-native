import assert from "node:assert/strict";
import test from "node:test";
import { restoreSession } from "../src/lib/restore-session.ts";

test("restores token and account mode together before navigating", async () => {
  assert.deepEqual(
    await restoreSession(
      async () => "saved-token",
      async () => ["parent", null, "child"],
    ),
    {
      token: "saved-token",
      role: "parent",
      staffRole: null,
      activeChildAdmissionNumber: "child",
    },
  );
});
test("a fresh install resolves as signed out", async () => {
  const session = await restoreSession(
    async () => null,
    async () => [null, null, null],
  );
  assert.equal(session.token, null);
  assert.equal(session.role, null);
});
test("a failed secure-storage read rejects so the welcome screen can offer sign-in", async () => {
  await assert.rejects(
    restoreSession(
      async () => {
        throw new Error("storage unavailable");
      },
      async () => [],
    ),
    /storage unavailable/,
  );
});
test("a failed metadata read cannot send a parent into student mode", async () => {
  await assert.rejects(
    restoreSession(
      async () => "token",
      async () => {
        throw new Error("metadata unavailable");
      },
    ),
    /metadata unavailable/,
  );
});
test("a stalled native storage read times out and a later result cannot restore a session", async () => {
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  await assert.rejects(
    restoreSession(
      () => pending,
      async () => [],
      10,
    ),
    /timed out/,
  );
  finish("late-token");
  const fresh = await restoreSession(
    async () => null,
    async () => [],
  );
  assert.equal(fresh.token, null);
});
