# Setup & Local Development

This guide covers getting the app running locally and producing builds via EAS.
For shareable local APKs and local AABs, see
[local-builds.md](./local-builds.md). For the branching and deployment process,
see [dev.md](./dev.md).

## Prerequisites

- **Node.js** (20+) and **npm**
- An **Expo / EAS account** — needed to run EAS builds/submits and to install
  development client builds. Run `eas init` to link a project.
- **EAS CLI** (`npm install -g eas-cli`, then `eas login`)
- **Xcode** (macOS) for iOS simulator builds and local iOS runs
- **Android Studio** (with an emulator/AVD) for Android runs

## Install dependencies

```bash
npm install
```

## Environment variables

This app uses Expo public env vars (the `EXPO_PUBLIC_` prefix inlines them into
the JS bundle at build time). Copy the example file and fill it in — never commit
secrets.

```bash
cp .env.example .env.local
```

| Variable                                  | Required   | Description                                                                                                                                                                                                                                                                 |
| ----------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_BASE_URL`                | Yes        | Complete versioned API base URL, for example `https://endpoint.bmp.com.ng/api/v1`. Service paths must not repeat `/api/v1`. Used by the Axios clients in `src/lib/config/axios.ts`.                                                                                         |
| `EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY`          | No         | Switches on dual-server staff and student account discovery through `POST /find-account` in any environment. Leave it unset to send login and later requests through `EXPO_PUBLIC_API_BASE_URL`; set it locally to test the production discovery flow.                      |
| `EXPO_PUBLIC_PUBLIC_SCHOOL_API_BASE_URL`  | For lookup | Complete versioned public-school API base URL. Account lookup calls this and the private-school API concurrently. The matching URL is persisted for subsequent requests.                                                                                                    |
| `EXPO_PUBLIC_PRIVATE_SCHOOL_API_BASE_URL` | For lookup | Complete versioned private-school API base URL. Account lookup calls this and the public-school API concurrently. The matching URL is persisted for subsequent requests.                                                                                                    |
| `EXPO_PUBLIC_SENTRY_DSN_STAFF`            | No         | Sentry DSN for the staff project. Resolved in `app.config.ts` by `EXPO_PUBLIC_ROUTE` and passed to the app as `extra.sentryDsn`. Sentry only initializes for `preview`/`production` builds when set. See [Sentry](#sentry) below.                                           |
| `EXPO_PUBLIC_SENTRY_DSN_STUDENT`          | No         | Sentry DSN for the student project. Same resolution as above.                                                                                                                                                                                                               |
| `EXPO_PUBLIC_ENABLE_THEME_SWITCH`         | No         | The app is light-mode only, so the light/dark theme switch is hidden by default. Set to `"true"` to re-enable it. Read in `src/lib/config/features.ts`.                                                                                                                     |
| `EXPO_PUBLIC_ENABLE_ASSIGNMENTS`          | No         | Keeps the Assignment tab visible but shows a Coming Soon page by default. Set to `"true"` to expose the complete staff and student assignment flows. Read in `src/lib/config/features.ts`.                                                                                  |
| `EXPO_PUBLIC_ROUTE`                       | No         | Which app to build/run: `staff` \| `student`. Selects the Expo Router root (`src/routes/<route>`), bundle id, app name, and scheme in `app.config.ts`. Defaults to `staff`. Normally set per-command via the `dev:*`/`build:*` npm scripts, not in `.env.local`.            |
| `EXPO_PUBLIC_DEMO_MODE`                   | No         | Fakes every service response (login, forgot/reset password, dashboards, app-version check) after a simulated delay, instead of calling the real backend. Lets the app be demoed end-to-end with no backend running. Defaults to `false`. See [Demo mode](#demo-mode) below. |

## Sentry

Staff and student report to **separate Sentry projects** under the
`cyfamod-technologies` org (EU-hosted). Three build-time vars control source
map upload — they are never inlined into the bundle:

| Variable                 | Required   | Description                                                                                                            |
| ------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| `SENTRY_PROJECT_STAFF`   | For upload | Sentry project slug for the staff app.                                                                                 |
| `SENTRY_PROJECT_STUDENT` | For upload | Sentry project slug for the student app.                                                                               |
| `SENTRY_AUTH_TOKEN`      | For upload | Org auth token (Sentry → Settings → Auth Tokens). It embeds its own region URL, so no `SENTRY_URL` override is needed. |

When the project slug is missing, `app.config.ts` skips the
`@sentry/react-native/expo` plugin and prints a warning: the build still
reports crashes, but every stack frame stays minified. Sentry is inert in
development regardless — `initSentry()` returns early for the `development`
variant and under `__DEV__`.

For EAS builds the token has to live in EAS, not `.env.local`:

```bash
eas env:create --name SENTRY_AUTH_TOKEN --visibility secret --scope project --environment production --environment preview
```

Verify a build end to end by triggering a crash in a preview build
(`Sentry.captureException(new Error("sentry smoke test"))`) and confirming the
issue arrives with readable file names and line numbers.

> `APP_VARIANT` (separate from the `EXPO_PUBLIC_*` vars) selects the
> dev/preview/production identity suffix — in `app.config.ts`. It is set per
> EAS profile in `eas.json` and by the `dev` script. It defaults to
> `production`.

## Push notifications (Student app only)

The Student app registers for Firebase Cloud Messaging after login (see
`src/features/notifications/push.ts`). **Both platforms deliver through FCM**
— the backend posts to FCM v1 and its `token` field only accepts an FCM
registration token, so iOS goes through Firebase too rather than straight to
APNs. Each platform needs its own Firebase config file at the repo root;
neither is committed (same treatment as `.env`; see `.gitignore`), and both
only affect the Student build. `app.config.ts` wires each platform's config
only when `EXPO_PUBLIC_ROUTE=student` **and** that platform's file is
present; the Staff app never references either.

The two are gated independently, so a missing file degrades one platform
rather than breaking the build. A build made without a given platform's file
reports `push: { <platform>: false }` in `extra`, which makes the app hide
the "Turn on push notifications" card there instead of spending the OS
permission prompt on a token it can never fetch — and, on a release build,
fires a `push_unsupported_build` Sentry alert.

### Android

Get the file from Firebase console → Project settings → your Android app →
`google-services.json`, and place it at the repo root as `google-services.json`.

> **One file per Android app it covers.** This project builds three distinct
> Android package names — `com.cyfamod.student` (production),
> `com.cyfamod.student.preview`, and `com.cyfamod.student.dev` (see
> `getUniqueIdentifier()` in `app.config.ts`) — and Firebase's file only
> initializes FCM for whichever package names are registered as apps in that
> Firebase project. A file covering only production silently leaves preview
> and dev builds without a working push token; no error, it simply never
> arrives. Register every package name you intend to build/test as its own
> Android app in the same Firebase project, then re-download one file
> covering all of them.

The file is only read at **native build time**, not app runtime — updating it
means the _next native build_ (EAS or local) picks it up, not the next
`expo start`. An already-installed dev-client APK keeps whatever config it
was built with until it's rebuilt.

For EAS builds, the file itself has to be supplied through EAS — it's
gitignored, so a clean EAS checkout has no local copy:

```bash
eas env:set --name GOOGLE_SERVICES_JSON --type file \
  --value ./google-services.json --visibility secret --scope project \
  --environment production --environment preview --environment development
```

`app.config.ts` prefers `process.env.GOOGLE_SERVICES_JSON` (the path EAS
mounts the file at) over the local path, so this is the only step needed for
CI/EAS builds to pick it up — no code change required when the file is
updated.

### iOS

iOS needs three things that Android doesn't, because APNs is Apple's to
authorize and Firebase only relays through it:

1. **An APNs authentication key.** Apple Developer → Certificates,
   Identifiers & Profiles → Keys → new key with "Apple Push Notifications
   service (APNs)" enabled. Download the `.p8` — Apple lets you download it
   **once**.
2. **That key uploaded to Firebase**, under Project settings → Cloud
   Messaging → APNs Authentication Key, along with the Key ID and your Team
   ID. This is what lets FCM deliver to APNs on your behalf; without it
   every iOS send is accepted by FCM and then dropped.
3. **An iOS app registered in the same Firebase project** for the bundle
   identifier you are building (see the package-coverage note above — the
   same one-entry-per-variant rule applies to iOS bundle IDs). Download
   `GoogleService-Info.plist` and place it at the repo root.

With the plist present, `app.config.ts` adds the
`@react-native-firebase/app` config plugin, sets `ios.googleServicesFile`,
and switches CocoaPods to `useFrameworks: "static"` (the linkage the
Firebase iOS SDK requires). The Firebase iOS SDK is what mints an FCM token
on iOS — `expo-notifications`' own `getDevicePushTokenAsync()` returns a raw
APNs token there, which FCM v1 rejects.

For EAS builds, supply the plist the same way as the Android file:

```bash
eas env:set --name GOOGLE_SERVICE_INFO_PLIST --type file \
  --value ./GoogleService-Info.plist --visibility secret --scope project \
  --environment production --environment preview --environment development
```

> **`aps-environment` follows the build variant.** The `expo-notifications`
> plugin writes this entitlement, and its own default is `development` —
> the APNs _sandbox_. A production or TestFlight build carrying the sandbox
> entitlement has every push dropped silently by Apple, with no error
> anywhere. `app.config.ts` ties it to `APP_VARIANT` instead, so a dev build
> gets `development` and everything else gets `production`. A token minted
> under one environment does not work in the other, so a device switched
> between build variants must re-register (it does, on next launch).

For a store build, `release-ios-macos.yml` reads the plist from the
`FIREBASE_GOOGLE_SERVICE_INFO_PLIST_STUDENT` GitHub secret instead of a file
at the repo root, and refuses to build the student app without it; see
[iOS release on GitHub macOS runners](#ios-release-on-github-macos-runners--one-time-setup).
Its signing profile must also include **Push Notifications**, or the build
cannot be signed with the `aps-environment` entitlement. Other iOS builds
(development client, preview, simulator) still go through EAS Build
(`npm run build:ios:student`) or a local macOS build; see [docs/dev.md](dev.md).

## Demo mode

Set `EXPO_PUBLIC_DEMO_MODE=true` (in `.env.local`, or inline: `EXPO_PUBLIC_DEMO_MODE=true npm run dev:staff`)
to run the app with no backend at all — every service function in
`src/features/*` returns canned data after a short simulated delay instead
of hitting the real API. This is meant for demoing the UI, not for
development against a real backend.

What it changes:

- **Login** (staff email+password; the household app supports student and parent credentials)
  only succeeds with the fixed demo credentials in
  `src/features/auth/demo-data.ts` — shown as a hint under the Login button
  on each login screen. Wrong credentials show the normal "Invalid
  credentials" error.
- **Forgot/reset password** succeed unconditionally (any input).
- **App-version check** reports the installed build number, so the force-update
  modal never appears mid-demo.
- **Home tab dashboards** (staff/student/parent roles) render fixture data from
  `src/features/{staff,student,parent}/demo-data.ts` instead of the generic
  placeholder — these 3 feature modules have no real backend yet at all, so
  they only work in demo mode (see the `// TODO` in each `api.ts` for wiring
  up a real endpoint later).

The demo branch lives inside each service function in `api.ts` (see
`src/features/auth/api.ts` for the pattern) — hooks and screens are
unchanged, so flipping the flag off is the only thing needed to go back to
real network calls once a backend exists.

## First-time customization

Search the codebase for `TODO` and set:

- `app.config.ts` — per-route bundle id/name/scheme (`ROUTE_CONFIG`), Sentry,
  EAS project per route, owner.
- `src/components/logo.tsx` — placeholder icon (name now comes from
  `Constants.expoConfig`).
- `src/features/auth/api.ts` — auth endpoints.
- `src/components/force-update-modal.tsx` — store URLs (now sourced from
  `app.config.ts`'s `extra.storeUrls` per route).

## Local development

| Command                | What it does                                                                |
| ---------------------- | --------------------------------------------------------------------------- |
| `npm start`            | Starts the Expo dev server / Metro bundler (defaults to the `staff` route). |
| `npm run dev`          | Starts Expo with `APP_VARIANT=development` (via `cross-env`).               |
| `npm run dev:staff`    | Starts the **staff** app in development mode.                               |
| `npm run dev:student`  | Starts the **student** app in development mode.                             |
| `npm run start:tunnel` | Starts the dev server over an Expo tunnel (use on a different network).     |
| `npm run ios`          | Starts and opens the app in the iOS Simulator.                              |
| `npm run android`      | Starts and opens the app in the Android emulator.                           |
| `npm run web`          | Starts the app in a browser (React Native Web).                             |

Both apps share one `node_modules`/Metro bundler process type — just run one
route at a time (`dev:staff` or `dev:student`) per dev server.

### Use a development build, not Expo Go

This template uses native modules (`expo-secure-store`, `expo-updates`) and
config plugins, so day-to-day work should run on the **EAS development client**
(the `development` / `ios-simulator` profile builds), not Expo Go. Install a
`development` build from the EAS dashboard, then run `npm run dev` and open the
project in that client.

## Quality checks

| Command             | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `npm run lint`      | ESLint.                                          |
| `npm run format`    | Format with Prettier (`format:check` to verify). |
| `npm run typecheck` | `tsc --noEmit`.                                  |
| `npm run build`     | Export the JS bundle (`expo export`).            |

These four run in CI on every PR into `main` (`.github/workflows/ci.yml`).

## Local Android builds

The project can generate versioned staff and student/parent APKs and AABs on a
configured macOS Android workstation without consuming EAS cloud builds.

```bash
npm run apk:staff
npm run apk:student
npm run apk:all

npm run aab:staff
npm run aab:student
npm run aab:all
```

The build runner automatically increments the shared variant version and build
number, applies the Lagos-local build date, and preserves both app artifacts
under `local-builds/android/<variant>/<release>/`.

See [Local Android Builds](./local-builds.md) for prerequisites, version-state
rules, output structure, installation, verification, signing, and
troubleshooting.

## EAS builds

Build profiles are defined in `eas.json`. The `build:*` scripts wrap `eas build`
(the un-suffixed ones default to the `staff` route via `EXPO_PUBLIC_ROUTE`'s
default in `app.config.ts`, and are what the EAS Workflows use):

| Command                      | Profile      | Platform |
| ---------------------------- | ------------ | -------- |
| `npm run build:android`      | `preview`    | Android  |
| `npm run build:ios`          | `preview`    | iOS      |
| `npm run build:prod:ios`     | `production` | iOS      |
| `npm run build:prod:android` | `production` | Android  |
| `npm run build:prod:all`     | `production` | all      |

Per-app builds (any platform, either preview or production):

| Command                          | Profile               |
| -------------------------------- | --------------------- |
| `npm run build:android:staff`    | `preview-staff`       |
| `npm run build:android:student`  | `preview-student`     |
| `npm run build:ios:staff` (etc.) | matching `preview-*`  |
| `npm run build:prod:staff`       | `production-staff`    |
| `npm run build:prod:student`     | `production-student`  |
| `npm run submit:staff` (etc.)    | `production-*` submit |

To build a development client directly:

```bash
eas build --profile development-staff --platform android
eas build --profile ios-simulator --platform ios
```

## iOS release on GitHub macOS runners — one-time setup

`release-ios-macos.yml` builds, signs and uploads an iOS app on a GitHub-hosted
macOS runner, with Xcode and without EAS. It is the **only iOS pipeline in
GitHub Actions** in this repo (the Android workflows are Android-only, and the
retired EAS Workflows in `.eas/workflows/` stay retired). It builds the `staff`
app (`com.cyfamod.staff`), the `student` app (`com.cyfamod.student`), or `both`,
one matrix leg per app. It is standalone: it does **not** use the Android
release-request / approval flow, and it can only do a real build from the
`prod` or `dev` branch. A preflight-only run works from any branch.

You need an Apple Developer Program membership, a Mac with Keychain Access, and
the right to create certificates and API keys (Account Holder or Admin). Both
apps' App Store Connect records must already exist.

Everything is shared by the two apps (one Apple team) **except** the
provisioning profile, the App Store Connect app ID and, for the student app, the
Firebase config. Those are per app, named with a `_STAFF` / `_STUDENT` suffix.

### 1. Apple Distribution certificate (shared)

1. On a Mac, open Keychain Access → Certificate Assistant → **Request a
   Certificate From a Certificate Authority**. Enter your email and a common
   name, choose **Saved to disk**, and continue. This creates a
   `.certSigningRequest` file and a private key in your keychain. Keep that Mac:
   the private key never leaves it except in the `.p12` below.
2. At developer.apple.com → Certificates, IDs & Profiles → Certificates → **+**,
   choose **Apple Distribution**, upload the CSR, and download the `.cer`. One
   certificate signs both apps.
3. Double-click the `.cer` to install it. In Keychain Access, open **My
   Certificates**, find **Apple Distribution: …** (with the private key under
   it), right-click → **Export**, save as `.p12`, and set an export password.
4. Encode it and put it on the clipboard:

   ```bash
   base64 -i cert.p12 | pbcopy
   ```

   That is `IOS_DISTRIBUTION_CERT_BASE64`; the export password is
   `IOS_DISTRIBUTION_CERT_PASSWORD`.

### 2. Bundle IDs and App Store provisioning profiles (one per app)

Repeat for each app you will ship.

1. At developer.apple.com → Identifiers → **+** → App IDs → App, register an
   explicit bundle ID: `com.cyfamod.staff` and/or `com.cyfamod.student`. (If it
   already exists, for example from EAS, reuse it.)
   - **Student: tick Push Notifications** on the App ID. The student app
     carries the `aps-environment` entitlement (see
     [Push notifications](#push-notifications-student-app-only)), and Xcode can
     only sign it with a profile that grants it. A profile generated before the
     capability was enabled does not pick it up later: enable it first, then
     create (or edit and regenerate) the profile.
   - **Staff:** no capabilities are needed.
2. Profiles → **+** → Distribution → **App Store Connect** (App Store). Select
   the App ID, then the Apple Distribution certificate from step 1, name the
   profile (for example "Cyfamod Staff App Store"), and download the
   `.mobileprovision`.
3. Encode it:

   ```bash
   base64 -i Cyfamod_Staff_App_Store.mobileprovision | pbcopy
   ```

   That is `IOS_PROVISIONING_PROFILE_BASE64_STAFF` (or
   `IOS_PROVISIONING_PROFILE_BASE64_STUDENT` for the student app). The profile's
   name is read from the file at run time, so renaming it needs no workflow
   change.

### 3. App Store Connect API key (shared)

1. App Store Connect → Users and Access → Integrations → **App Store Connect
   API** → Team Keys → **+**. Name it, set access to **App Manager**, and
   generate it. A team key sees every app on the team, so one key covers both.
2. Note the **Key ID** (`ASC_KEY_ID`) and the **Issuer ID** shown at the top of
   the page (`ASC_ISSUER_ID`).
3. Download the `.p8` **once**: Apple will not offer it again. Either paste the
   file's full contents into the secret, or (a single line, easier to paste)
   use `base64 -i AuthKey_XXXXXXXXXX.p8 | pbcopy`. Both are accepted for
   `ASC_KEY_P8`.

### 4. App IDs and Team ID

- `ASC_APP_ID_STAFF` / `ASC_APP_ID_STUDENT`: each app's numeric **Apple ID**,
  under App Store Connect → My Apps → the app → App Information → General
  Information. It is not the bundle ID.
- `APPLE_TEAM_ID`: the 10-character **Team ID**, under developer.apple.com →
  Account → Membership details. Shared.

### 5. Firebase iOS config (student only)

Download the student iOS app's `GoogleService-Info.plist` from Firebase console
→ Project settings → Your apps (the app registered for `com.cyfamod.student`;
see [iOS](#ios) under Push notifications). Put its contents in the
`FIREBASE_GOOGLE_SERVICE_INFO_PLIST_STUDENT` secret, either as the raw XML or as
`base64 -i GoogleService-Info.plist | pbcopy`. The workflow writes it to the
runner's temp directory, points `GOOGLE_SERVICE_INFO_PLIST` at it for the build,
and deletes it afterwards.

This is **required** for the student app, on purpose. `app.config.ts` only
warns when the plist is missing and then builds an app with no push
notifications, which nobody would notice until a notification never arrived.
The preflight fails if the secret is missing, does not parse as a plist, lacks
Firebase's keys, or is for a different bundle id; the build checks again that the
plist and the `aps-environment` entitlement reached the native project and the
IPA. The staff app does not use Firebase and needs none of this.

### 6. Add them to GitHub

In GitHub → Settings → Secrets and variables → Actions, add the following. This
workflow does not use a GitHub Environment (neither do the Android release
workflows), so these are repository-level secrets and variables.

| Name                                         | Kind     | Applies to | Value                                                                           |
| -------------------------------------------- | -------- | ---------- | ------------------------------------------------------------------------------- |
| `IOS_DISTRIBUTION_CERT_BASE64`               | Secret   | Shared     | Base64 of the `.p12` (step 1)                                                   |
| `IOS_DISTRIBUTION_CERT_PASSWORD`             | Secret   | Shared     | The `.p12` export password (step 1)                                             |
| `ASC_KEY_ID`                                 | Secret   | Shared     | API key's Key ID (step 3)                                                       |
| `ASC_ISSUER_ID`                              | Secret   | Shared     | API key's Issuer ID (step 3)                                                    |
| `ASC_KEY_P8`                                 | Secret   | Shared     | Contents of the `.p8`, raw or base64 (step 3)                                   |
| `APPLE_TEAM_ID`                              | Variable | Shared     | 10-character Team ID (step 4)                                                   |
| `IOS_PROVISIONING_PROFILE_BASE64_STAFF`      | Secret   | Staff      | Base64 of the staff `.mobileprovision` (step 2)                                 |
| `IOS_PROVISIONING_PROFILE_BASE64_STUDENT`    | Secret   | Student    | Base64 of the student `.mobileprovision`, made with Push Notifications (step 2) |
| `ASC_APP_ID_STAFF`                           | Variable | Staff      | Numeric Apple ID of the staff app (step 4)                                      |
| `ASC_APP_ID_STUDENT`                         | Variable | Student    | Numeric Apple ID of the student app (step 4)                                    |
| `FIREBASE_GOOGLE_SERVICE_INFO_PLIST_STUDENT` | Secret   | Student    | `GoogleService-Info.plist`, raw or base64 (step 5)                              |
| `DISCORD_BUILD_WEBHOOK_URL`                  | Secret   | Shared     | Optional. Posts each app's build result to Discord (already set for Android)    |

Only the secrets for the app(s) you dispatch are needed: a `staff` run does not
read any `_STUDENT` name, and the reverse.

The build also gets the same production configuration the Android release build
does, from the secrets that workflow already uses. Required, and checked in the
preflight: `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_PUBLIC_SCHOOL_API_BASE_URL`,
`EXPO_PUBLIC_PRIVATE_SCHOOL_API_BASE_URL` and `EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY`
(all `https://` URLs where applicable). Optional, and the build still succeeds
without them (the preflight warns): `EXPO_PUBLIC_SENTRY_DSN_STAFF` /
`_STUDENT`, `SENTRY_PROJECT_STAFF` / `_STUDENT`, `SENTRY_AUTH_TOKEN` (a Sentry
project without the token fails the preflight, because Xcode's source-map
upload would otherwise fail mid-build), `EXPO_PUBLIC_ENABLE_THEME_SWITCH`,
`EXPO_PUBLIC_ENABLE_ASSIGNMENTS` and `EXPO_PUBLIC_DEMO_MODE`.

Then dispatch `release-ios-macos.yml` with `preflight_only` checked. It tells you,
by name, anything that is missing or wrong, per app.

### Things to know

- **Versions and build numbers.** The version name (`CFBundleShortVersionString`)
  is the newest release record under `docs/releases/<route>/`
  (`vX.Y.Z-bN-YYYYMMDD.md`), the same source `build-android.mjs` uses. The build
  number (`CFBundleVersion`) is the highest build App Store Connect already has
  for that app, plus one. Build numbers are per app, so each matrix leg works out
  its own when it starts; the preflight shows the number a release would use.
  Builds uploaded by hand or by EAS are accounted for automatically. To see it
  without dispatching a workflow, run `node scripts/ios-asc.mjs
highest-build-number` with `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`,
  `ASC_APP_ID` and `IOS_BUNDLE_ID` in the environment.
- The certificate and the provisioning profiles each expire after 12 months.
  The preflight checks both and fails early when one has expired (and warns in
  the last 30 days for a profile), so run it from time to time. To renew, repeat
  step 1 and/or 2 and replace the matching secrets. A new certificate means new
  profiles for both apps, since a profile is tied to the certificate it was made
  with.
- **macOS runner minutes bill at 10x on private repositories.** The preflight
  runs on Ubuntu for that reason; only a real release uses a macOS runner, and
  `both` uses two. The `release` job needs every preflight leg, so with `both` a
  failing preflight for one app stops the other app's build too.
- The `ios-release` concurrency group means two dispatches never overlap, and a
  queued run is never cancelled once another has started.
- Adding another capability later: tick it on the App ID, edit and regenerate
  the App Store profile so it picks the capability up, download it, and update
  that app's `IOS_PROVISIONING_PROFILE_BASE64_*`. The app config also has to
  request the matching entitlement.

## EAS build profiles (`eas.json`)

| Profile                        | Highlights                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `development`                  | Dev client, internal distribution, `development` channel. Base for the routes below.                          |
| `development-staff`/`-student` | Extends `development`, sets `EXPO_PUBLIC_ROUTE` and a per-route channel.                                      |
| `ios-simulator`                | Extends `development-staff` with `ios.simulator: true`.                                                       |
| `preview`                      | Internal distribution, `preview` channel. Used by the preview EAS Workflow (defaults to the `staff` route).   |
| `preview-staff`/`-student`     | Extends `preview`, sets `EXPO_PUBLIC_ROUTE` and a per-route channel.                                          |
| `production`                   | Auto-incrementing, `production` channel. Used by the production EAS Workflow (defaults to the `staff` route). |
| `production-staff`/`-student`  | Extends `production`, sets `EXPO_PUBLIC_ROUTE` and a per-route channel.                                       |

> The `.eas/workflows/*.yml` pipelines (triggered on push to `main`/`prod`)
> still only build the base `preview`/`production` profiles — i.e. the
> `staff` app. Extending them to build both apps on every push (or
> independently per app) is a deliberate follow-up once the release strategy
> per app is decided; until then, use the per-route `npm run build:*` /
> `submit:*` scripts above to build/submit `student` manually.

## Deployment

Branching, preview vs production distribution, and EAS Workflows are documented
in [dev.md](./dev.md). In short: merging into `main` runs the preview pipeline;
promoting to `prod` runs the production pipeline.

iOS store releases are a separate, manual path: dispatch `release-ios-macos.yml`
(`staff`, `student` or `both`) from `prod`. It needs the secrets and variables in
[iOS release on GitHub macOS runners](#ios-release-on-github-macos-runners--one-time-setup)
and ships nothing without a person dispatching it.
