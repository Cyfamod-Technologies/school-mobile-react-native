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

There is currently **no iOS build pipeline** — the GitHub Actions workflows
are Android-only and there is no `ios/` prebuild. Producing an iOS binary
needs EAS Build (`npm run build:ios:student`) or a local macOS build; see
[docs/dev.md](dev.md).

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
