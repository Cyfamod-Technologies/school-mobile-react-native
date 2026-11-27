import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { generateKeyPairSync, verify } from "node:crypto";
import { describe, it } from "node:test";
import { buildJwt, decodeKey, highestBuild } from "./ios-asc.mjs";

const build = (version) => ({ attributes: { version } });

const decodeSegment = (segment) =>
  JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));

describe("highestBuild", () => {
  it("is 0 when there are no builds", () => {
    assert.equal(highestBuild([]), 0);
    assert.equal(highestBuild(undefined), 0);
  });
  it("picks the highest numeric build number", () => {
    assert.equal(highestBuild([build("3"), build("12"), build("7")]), 12);
  });
  it("compares numerically, not as strings", () => {
    assert.equal(highestBuild([build("9"), build("10")]), 10);
  });
  it("ignores versions that are not plain integers", () => {
    assert.equal(
      highestBuild([build("4"), build("1.2.3"), build("abc"), build("")]),
      4,
    );
    assert.equal(highestBuild([build("1.0"), build("x")]), 0);
  });
  it("ignores malformed resources", () => {
    assert.equal(
      highestBuild([{}, build(undefined), build(null), build(8), build("2")]),
      2,
    );
  });
  it("does not depend on order", () => {
    const builds = [build("5"), build("21"), build("2"), build("nope")];
    assert.equal(highestBuild(builds), 21);
    assert.equal(highestBuild([...builds].reverse()), 21);
  });
});

describe("decodeKey", () => {
  const pem = generateKeyPairSync("ec", { namedCurve: "P-256" })
    .privateKey.export({ type: "pkcs8", format: "pem" })
    .toString();

  it("passes a raw PEM through", () => {
    assert.equal(decodeKey(pem), pem);
  });
  it("decodes a base64-encoded PEM", () => {
    assert.equal(decodeKey(Buffer.from(pem).toString("base64")), pem);
  });
  it("restores escaped newlines in a one-line PEM", () => {
    assert.equal(decodeKey(pem.trim().replace(/\n/g, "\\n")), pem);
  });
  it("rejects empty input", () => {
    assert.throws(() => decodeKey("  "), /empty/);
  });
  it("rejects input that is not a key", () => {
    assert.throws(() => decodeKey("not a key"), /neither a PEM/);
  });
});

describe("buildJwt", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const token = buildJwt({
    keyId: "KEY123",
    issuerId: "issuer-uuid",
    privateKey: pem,
    nowSeconds: 1_700_000_000,
  });
  const [header, payload, signature, ...rest] = token.split(".");

  it("has three base64url segments", () => {
    assert.equal(rest.length, 0);
    for (const segment of [header, payload, signature]) {
      assert.match(segment, /^[A-Za-z0-9_-]+$/);
    }
  });
  it("carries the App Store Connect header", () => {
    assert.deepEqual(decodeSegment(header), {
      alg: "ES256",
      kid: "KEY123",
      typ: "JWT",
    });
  });
  it("carries the issuer, audience and a 15 minute lifetime", () => {
    assert.deepEqual(decodeSegment(payload), {
      iss: "issuer-uuid",
      iat: 1_700_000_000,
      exp: 1_700_000_000 + 15 * 60,
      aud: "appstoreconnect-v1",
    });
  });
  it("is signed with the key (raw r||s, verifies with the public key)", () => {
    const raw = Buffer.from(signature, "base64url");
    assert.equal(raw.length, 64);
    assert.equal(
      verify(
        "sha256",
        Buffer.from(`${header}.${payload}`),
        { key: publicKey, dsaEncoding: "ieee-p1363" },
        raw,
      ),
      true,
    );
  });
  it("does not verify against a different key", () => {
    const other = generateKeyPairSync("ec", { namedCurve: "P-256" });
    assert.equal(
      verify(
        "sha256",
        Buffer.from(`${header}.${payload}`),
        { key: other.publicKey, dsaEncoding: "ieee-p1363" },
        Buffer.from(signature, "base64url"),
      ),
      false,
    );
  });
});
