# Folder Structure

This document describes the repository layout and the responsibility of each
important directory. The path alias `~/*` maps to `src/*`.

```
cyfamod-technologies/
├── .eas/
│   └── workflows/              # EAS Workflows (preview + production pipelines)
├── .github/
│   └── workflows/              # GitHub Actions CI (lint, format, typecheck, build)
├── docs/                       # Developer documentation (this folder)
├── local-builds/               # Ignored, versioned local APK/AAB artifacts
├── scripts/
│   └── build-android.mjs       # Local Android build and versioning runner
├── src/
│   ├── routes/
│   │   ├── staff/              # Expo Router routes for the staff app
│   │   └── student/            # Routes for the combined student/parent app
│   │       ├── _layout.tsx     # Root layout (fonts, providers, theme, global UI)
│   │       ├── global.css      # NativeWind global stylesheet entry
│   │       ├── index.tsx       # Splash/landing screen
│   │       ├── (auth)/         # Unauthenticated screens (login, forgot/reset)
│   │       └── (tabs)/         # Authenticated tab navigation + nested stacks
│   ├── components/             # Shared app components
│   │   ├── forms/              # Form field components (form-field, date-time-field)
│   │   ├── ui/                 # Reusable UI primitives
│   │   ├── screen.tsx          # Reusable safe-area scroll container
│   │   └── auth-shell.tsx      # Gradient + card shell shared by all auth screens
│   ├── features/               # Domain feature modules (auth, app-version)
│   ├── hooks/                  # Shared hooks (auth store)
│   ├── lib/                    # App infrastructure & utilities
│   │   ├── config/             # Axios + Sentry config
│   │   ├── stores/             # Zustand stores (theme)
│   │   └── utils/              # Helpers, query keys, toast, logger, ...
│   ├── providers/              # App-wide providers (TanStack Query)
│   └── types/                  # Shared/ambient TypeScript types
├── app.config.ts               # Expo app config (variants, plugins, updates)
├── eas.json                    # EAS build/submit profiles
├── metro.config.js             # Metro (NativeWind + SVG + Sentry)
├── babel.config.js             # Babel preset + ~/ alias + reanimated
├── tailwind.config.ts          # NativeWind theme (CSS-variable colors)
├── eslint.config.js            # ESLint flat config (expo + prettier)
├── .prettierrc                 # Prettier config (with Tailwind class sorting)
├── tsconfig.json               # TypeScript config + ~/* alias
└── nativewind-env.d.ts         # NativeWind type reference
```

## `.eas/workflows`

EAS Workflow definitions that drive CI/CD: `publish-preview-update.yml` (preview
pipeline, push to `main`) and `deploy-to-production.yml` (production pipeline,
push to `prod`). See [dev.md](./dev.md).

## `.github/workflows`

GitHub Actions `ci.yml` runs on PRs into `main`: install, format check, lint,
type-check, and build (`expo export`).

## `src/routes/staff` and `src/routes/student`

One Expo project serves 2 apps — staff and student/parent — that share every
component, hook, feature, and lib in `src/`. Each
folder is a self-contained Expo Router root (its own `_layout.tsx`,
`index.tsx`, `global.css`, `(auth)`/`(tabs)` route groups), structured
identically to what a single-app `src/app` would look like.

Which one is active is controlled by the `EXPO_PUBLIC_ROUTE` env var
(`staff` | `student`), read by `app.config.ts` and
`metro.config.js`. `app.config.ts` sets `extra.router.root` to
`./src/routes/<route>`, which Expo Router uses as its routes directory, and derives
the app name/bundle id/scheme for that route. `metro.config.js` points
NativeWind's CSS entry at `./src/routes/<route>/global.css`. See
[dev.md](./dev.md) for the exact commands.

- **`(auth)`** — route group for unauthenticated screens (login, forgot/reset
  password) with its own `_layout.tsx`.
- **`(tabs)`** — route group for the authenticated experience: the tab navigator
  plus the `more` nested stack.

The route trees provide staff-specific and household-specific navigation.
Student and parent users share the student app and are separated by role-based
authentication, permissions, and screens where needed.

## `src/components`

Shared, app-specific components used across screens — e.g. `logo`,
`offline-banner`, `force-update-modal`, `ota-update-handler`, `theme-toggle`,
`debug-overlay`, and `screen` (a reusable safe-area scroll container).

- **`ui/`** — reusable UI primitives (`button`, `input`, `card`, `badge`,
  `avatar`, `checkbox`, `select`, `accordion`, `segmented-control`, `skeleton`).
  Prefer these before building new UI.
- **`forms/`** — form field components used with React Hook Form: `form-field`
  (a typed `Controller` + `Input` wrapper) and `date-time-field`.

## `src/features`

Domain feature modules, one folder per domain. The template ships `auth` and
`app-version`. Each module commonly contains:

- `api.ts` — service calls (Axios)
- `hooks.ts` — TanStack Query hooks
- `types.ts` — API/domain types
- `schemas.ts` — Zod validation schemas (where present)
- `constants.ts` — feature constants (where present)

## `src/hooks`

Cross-feature shared hooks (e.g. `use-auth-store.ts`, the Zustand auth token
store).

## `src/lib`

App infrastructure and utilities not tied to a single feature: `colors.ts`,
`theme-vars.ts`, `secure-storage.ts`, `debug-store.ts`, plus the `config`,
`stores`, and `utils` subfolders.

- **`config/`** — `axios.ts` (the `axiosInstance` / `axiosPrivate` clients) and
  `sentry.ts` (Sentry init).
- **`stores/`** — Zustand stores that aren't feature-scoped (currently
  `theme-store.ts`).
- **`utils/`** — `helpers.ts` (incl. `cn()`), `query-keys.ts` (`QUERY_KEYS`),
  `toast.ts`, `error-handler.ts`, `logger.ts`, and `constants.ts`.

## `src/providers`

App-wide context providers composed in the root layout — currently
`tanstack-query.tsx`.

## `src/types`

Shared and ambient TypeScript types: `api.ts` (shared API types) and `env.d.ts`
(typed `EXPO_PUBLIC_*` environment variables).

## Root configuration files

- **`app.config.ts`** — Expo app config; resolves app identity by `APP_VARIANT`
  (dev/preview/production) and `EXPO_PUBLIC_ROUTE` (staff/student),
  registers plugins, configures Updates, and receives generated local build
  version metadata.
- **`scripts/build-android.mjs`** — creates local staff/student APKs and AABs,
  increments shared preview/production version state, and stores both app
  artifacts under each variant release in `local-builds/android/`. See
  [local-builds.md](./local-builds.md).
- **`local-builds/`** — Git-ignored local artifacts and local version state.
- **`eas.json`** — EAS build profiles and submit settings, including
  route-suffixed profiles (`preview-staff`, `production-student`, etc.).
- **`metro.config.js`** — Metro config wrapping the Sentry Expo config, the SVG
  transformer, and NativeWind.
- **`babel.config.js`** — `babel-preset-expo` with NativeWind JSX, the `~` →
  `./src` module-resolver alias, and the Reanimated plugin (last).
- **`tailwind.config.ts`** — NativeWind preset and theme; maps color names to
  `var(--…)` CSS variables.
- **`eslint.config.js` / `.prettierrc`** — linting and formatting config.
- **`tsconfig.json`** — extends `expo/tsconfig.base`, enables `strict`, and
  defines the `~/*` → `./src/*` path alias.
