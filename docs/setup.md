# Setup & Local Development

This guide covers getting the app running locally and producing builds via EAS.
For the branching and deployment process, see [dev.md](./dev.md).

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

| Variable                          | Required | Description                                                                                                                                                                                                                                                           |
| --------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_API_BASE_URL`        | Yes      | Base URL of your backend API. Used by the Axios clients in `src/lib/config/axios.ts`.                                                                                                                                                                                 |
| `EXPO_PUBLIC_SENTRY_DSN`          | No       | Sentry DSN read by `src/lib/config/sentry.ts`. Sentry only initializes for `preview`/`production` builds when set.                                                                                                                                                    |
| `EXPO_PUBLIC_ENABLE_THEME_SWITCH` | No       | The app is light-mode only, so the light/dark theme switch is hidden by default. Set to `"true"` to re-enable it. Read in `src/lib/config/features.ts`.                                                                                                               |
| `EXPO_PUBLIC_ROUTE`               | No       | Which app to build/run: `staff` \| `student` \| `parent`. Selects the Expo Router root (`src/<route>`), bundle id, app name, and scheme in `app.config.ts`. Defaults to `staff`. Normally set per-command via the `dev:*`/`build:*` npm scripts, not in `.env.local`. |

> `APP_VARIANT` (separate from the `EXPO_PUBLIC_*` vars) selects the
> dev/preview/production identity suffix — in `app.config.ts`. It is set per
> EAS profile in `eas.json` and by the `dev` script. It defaults to
> `production`.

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
| `npm run dev:parent`   | Starts the **parent** app in development mode.                              |
| `npm run start:tunnel` | Starts the dev server over an Expo tunnel (use on a different network).     |
| `npm run ios`          | Starts and opens the app in the iOS Simulator.                              |
| `npm run android`      | Starts and opens the app in the Android emulator.                           |
| `npm run web`          | Starts the app in a browser (React Native Web).                             |

All 3 apps share one `node_modules`/Metro bundler process type — just run one
route at a time (`dev:staff`, `dev:student`, or `dev:parent`) per dev server.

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
| `npm run build:android:parent`   | `preview-parent`      |
| `npm run build:ios:staff` (etc.) | matching `preview-*`  |
| `npm run build:prod:staff`       | `production-staff`    |
| `npm run build:prod:student`     | `production-student`  |
| `npm run build:prod:parent`      | `production-parent`   |
| `npm run submit:staff` (etc.)    | `production-*` submit |

To build a development client directly:

```bash
eas build --profile development-staff --platform android
eas build --profile ios-simulator --platform ios
```

## EAS build profiles (`eas.json`)

| Profile                                  | Highlights                                                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `development`                            | Dev client, internal distribution, `development` channel. Base for the routes below.                          |
| `development-staff`/`-student`/`-parent` | Extends `development`, sets `EXPO_PUBLIC_ROUTE` and a per-route channel.                                      |
| `ios-simulator`                          | Extends `development-staff` with `ios.simulator: true`.                                                       |
| `preview`                                | Internal distribution, `preview` channel. Used by the preview EAS Workflow (defaults to the `staff` route).   |
| `preview-staff`/`-student`/`-parent`     | Extends `preview`, sets `EXPO_PUBLIC_ROUTE` and a per-route channel.                                          |
| `production`                             | Auto-incrementing, `production` channel. Used by the production EAS Workflow (defaults to the `staff` route). |
| `production-staff`/`-student`/`-parent`  | Extends `production`, sets `EXPO_PUBLIC_ROUTE` and a per-route channel.                                       |

> The `.eas/workflows/*.yml` pipelines (triggered on push to `main`/`prod`)
> still only build the base `preview`/`production` profiles — i.e. the
> `staff` app. Extending them to build all 3 apps on every push (or
> independently per app) is a deliberate follow-up once the release strategy
> per app is decided; until then, use the per-route `npm run build:*` /
> `submit:*` scripts above to build/submit `student` and `parent` manually.

## Deployment

Branching, preview vs production distribution, and EAS Workflows are documented
in [dev.md](./dev.md). In short: merging into `main` runs the preview pipeline;
promoting to `prod` runs the production pipeline.
