# App Update Detection Spec

Status: **analysis only — no decision made, nothing implemented.**

Records why `ForceUpdateModal` never appears, what EAS can and cannot version
for this project, and the options for fixing it. Written so the decision can be
made later without re-deriving any of it.

## The reported problem

A student updated the app through the Play Store link. They were never prompted
in-app, and never saw the update modal — even though
[`ForceUpdateModal`](../../src/components/force-update-modal.tsx) exists and is
mounted.

There are two independent faults. Either one alone is enough to keep the modal
permanently invisible.

### Fault 1 — the version string never changes

[`isVersionOlder`](../../src/components/force-update-modal.tsx#L32) parses only
the dotted version name. The build number is never considered.

[`app.config.ts`](../../app.config.ts) derives the version name from
`process.env.APP_VERSION`, falling back to `"1.0.0"`. EAS does not set that
variable, so **every EAS build reports `1.0.0`**.

The release records show exactly this pattern: `v1.0.0-b7` followed by
`v1.0.1-b8`, where the build number moves and the version name usually does
not. For a build-number-only release:

```text
isVersionOlder("1.0.0", "1.0.0") === false   // no update detected, ever
```

Note also that
[line 66](../../src/components/force-update-modal.tsx#L66) reads
`Constants.expoConfig?.version` — the value from the _config_, not from the
installed binary. These are not guaranteed to agree (see
[What EAS actually versions](#what-eas-actually-versions)).

A secondary defect in the same function: it maps parts with `Number`, so any
non-numeric version (`"v1.0.1"`, `"1.0.1-beta"`) yields `NaN`. Every comparison
against `NaN` is false, which silently disables the check rather than failing
loudly.

### Fault 2 — the endpoint is not wired up

[`api.ts:26`](../../src/features/app-version/api.ts#L26) says so in its own
comment, and the modal's docblock states the modal "simply never appears until
the endpoint is wired up".

`GET /get-app-version` fails open by design — any error returns `null` and the
check is skipped. That is the right call for a blocking modal, but the bare
`catch` makes "endpoint missing", "network down", and "server error"
indistinguishable from "you are up to date". Nothing is logged, so there is no
signal that the feature is inert.

## What EAS actually versions

This is the part most likely to be misremembered, so it is written out.

`eas.json` sets `cli.appVersionSource: "remote"`, and the `production` profile
sets `autoIncrement: true`.

**What that gives you:** EAS stores and applies the Android `versionCode` and
the iOS `buildNumber`, incrementing them on every production build. This works
today, on both platforms. It is what moved the build number 7 → 8.

**What it does not give you:** a remotely-managed version _name_. There is no
such thing. The version name is always read from the app config.

The `autoIncrement: "version"` option would bump the version name, but it
requires EAS to write the new value back into the config file, and **EAS cannot
write to a dynamic `app.config.ts`** — only to a static `app.json`. This
project's config computes per-route bundle IDs, Sentry DSNs, and brand colours
at runtime, so it cannot move to a static config.

**Conclusion:** under EAS, the build number increments and the version name is
frozen at whatever `app.config.ts` returns. Any update check that compares
version names is therefore dead on arrival. This constraint drives every option
below.

Note the `preview` and `development` profiles set no `autoIncrement` at all, so
only production builds get a fresh number from EAS. Local APKs built through
`scripts/build-android.mjs` are versioned separately again, from
`local-builds/android/.version-state.json`.

## Option A — compare build numbers (recommended)

Stop comparing version names. Compare the one number EAS already increments.

**Changes required**

1. **Add `expo-application`.** The installed build number cannot be read from
   `extra.build.number` in [`app.config.ts`](../../app.config.ts) — that value
   is computed from `APP_BUILD_NUMBER`, which EAS never sets, so it reports `1`
   while the shipped binary is `8`. EAS injects its number into the _native_
   project, so it has to be read from there:

   - `Application.nativeBuildVersion` → `versionCode` (Android),
     `CFBundleVersion` (iOS)
   - `Application.nativeApplicationVersion` → the version name, both platforms

   First-party Expo module, and the supported replacement for the removed
   `Constants.nativeBuildVersion`. It is native, so it needs a new binary.

2. **Replace `isVersionOlder` with a numeric comparison.** `latestBuild >
installedBuild`. This also removes the `NaN` failure mode.

3. **Change the contract.** `AppVersionConfig` carries a build number rather
   than a version string, and `GET /get-app-version` returns it. The backend
   publishes one integer per app.

4. **Log the failure.** Keep failing open, but distinguish a 404 from a network
   error so an inert check is visible rather than silent.

5. **Fix the placeholder iOS store URL** (`id000000000`) in
   [`app.config.ts`](../../app.config.ts).

**Trade-offs**

- One code path for both platforms; no per-platform branching.
- No third-party native dependency.
- Still requires the backend endpoint, and someone must update the published
  number on every release. That manual step is what failed here, and it will
  eventually be forgotten again — mitigate by making it part of the release
  record checklist.
- Build numbers are meaningless to users, but the modal never displays the
  number, so no copy changes are needed.

## Option B — native in-app updates

Drop the backend dependency and ask the store directly.

- **Android:** Play In-App Updates. This is a native Google Play Core library —
  the app makes an IPC call to the installed Play Store app. There is no HTTP
  endpoint and no JS binding, and Google publishes no public API for querying
  an app's latest version. Native code is unavoidable here. It compares
  `versionCode`, so it works with the current setup untouched.
- **iOS:** Apple's public lookup endpoint,
  `https://itunes.apple.com/lookup?bundleId=…`, returning `results[0].version`.
  About 20 lines of `fetch` — no dependency needed for this half.

`expo-in-app-updates` (v0.12.0 at time of writing, actively maintained) covers
both platforms in one module.

**Trade-offs**

- No backend work, and nothing to forget at release time.
- Adds a young, pre-1.0, single-maintainer dependency that pulls Play Core into
  the Android build, and is another upgrade risk on each Expo SDK bump.
- **Cannot be tested on sideloaded builds.** Play In-App Updates only reports
  updates for apps installed _from Play_, so local `npm run apk:all` builds will
  always report "no update available". Every test must go through a Play track.
- Taking the dependency for the iOS half buys nothing over hand-writing the
  lookup.

## Recommended follow-up feature — `APP_VERSION` env override

Independent of A or B, and worth doing either way.

Let the version name be controlled per build rather than frozen: use
`APP_VERSION` when the environment provides it, and fall back to the EAS-managed
build number identity when it does not. `scripts/build-android.mjs` already sets
`APP_VERSION` and `APP_BUILD_NUMBER` for local builds, so this makes EAS builds
behave the way local builds already do.

This gives a version name that actually moves between releases, which:

- makes store listings and release records legible to humans,
- makes crash reports in Sentry attributable to a real version,
- would let a version-name comparison work as a fallback.

**Consequence to weigh before adopting it:**
[`app.config.ts`](../../app.config.ts) sets
`runtimeVersion: { policy: "appVersion" }`, so the OTA runtime version _is_ the
version name. Today it is pinned at `1.0.0`, so every build shares one runtime
version and OTA updates reach all installs.

Once the version name starts moving, each release gets its own runtime version
and existing installs stop receiving OTA updates targeted at the previous one.
That is the technically correct behaviour when native code changes, but it is a
real shift in how `OTAUpdateHandler` behaves and should be a deliberate choice,
not a side effect.

## Open decisions

1. Option A or Option B — or A now with B as a later Android enhancement.
2. Whether to adopt the `APP_VERSION` override, accepting the runtime-version
   consequence above.
3. If A: who owns publishing the build number, and where it lives so it cannot
   drift from the release record.

Until one of these lands, `ForceUpdateModal` remains inert and users will keep
finding updates only through the store.
