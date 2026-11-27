# AGENTS.md

Guidance for AI coding agents working in this repository. Human contributors
should read [docs/](docs/) — this file summarizes the same conventions in a
form that's quick to act on.

## What this is

An Expo React Native app: **Expo SDK 54 · Expo Router 6 · React 19 ·
NativeWind · TanStack Query · Axios · Zustand · React Hook Form + Zod ·
Sentry · EAS**. It ships auth, a tab shell, a themed UI kit, networking, and
OTA/force update handling.

One project ships **2 apps — staff and student/parent** — from a single
`src/`. `src/routes/staff` and `src/routes/student` each hold a full Expo
Router route tree for that audience; everything else in `src/` (components,
features, hooks, lib, providers, types) is shared across all three. Which
one builds/runs is controlled by the `EXPO_PUBLIC_ROUTE` env var — see
`app.config.ts` and the `dev:staff`/`dev:student` npm scripts. Parent users are
an authenticated mode within the student app, not a separate build target.

## Golden rules

1. **Match the surrounding code.** Follow existing file structure, naming, and
   idioms. Avoid unrelated churn and broad reformatting.
2. **Use the `~/*` alias** for all `src` imports (`~/lib/...`, `~/components/...`).
3. **Type everything.** Strict mode is on; avoid `any`. Type API responses,
   DTOs, and hook returns.
4. **Keep the layers separate:** screens in `src/routes/<route>` (composition/wiring
   only, where `<route>` is `staff`/`student`), domain logic in
   `src/features/<feature>` (`api.ts`, `hooks.ts`, `types.ts`, `schemas.ts`),
   infra in `src/lib`.
5. **Don't hardcode secrets, colors, or app identity.** Use `EXPO_PUBLIC_*` env
   vars, the theme system, and `Constants.expoConfig` (name, store URLs) —
   never a literal app name/URL, since the same component can serve both apps.

## Where things go

| You want to…              | Do this                                                                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a screen              | Create a route file under `src/routes/<route>` (respect `(auth)` / `(tabs)` groups); mirror it into the other route if it applies to both apps |
| Call an API               | Add a method to `src/features/<feature>/api.ts` (use `axiosPrivate` for auth'd, `axiosInstance` for public)                                    |
| Fetch/mutate server state | Wrap the service in a hook in `src/features/<feature>/hooks.ts` using `QUERY_KEYS`                                                             |
| Add a query key           | Extend `QUERY_KEYS` in `src/lib/utils/query-keys.ts` — never inline arrays                                                                     |
| Build a form              | React Hook Form + Zod schema in the feature's `schemas.ts`; use `FormField` from `src/components/forms/form-field.tsx`                         |
| A scrollable screen       | Wrap content in `<Screen>` (`src/components/screen.tsx`), don't re-implement insets                                                            |
| Handle the keyboard       | Nothing — `Screen` and `Modal` already avoid it. Elsewhere use `src/components/ui/keyboard.tsx`, never RN's `KeyboardAvoidingView`             |
| Style something           | NativeWind `className` + `cn()`; runtime colors via `useThemeColors()`                                                                         |
| New shared UI primitive   | Add to `src/components/ui`, following the existing `cva` variant pattern                                                                       |

## Data & networking

- Global query/mutation error handling lives in
  `src/providers/tanstack-query.tsx` (Sentry + `handleApiError`). Set
  `meta: { suppressGlobalError: true }` when a hook handles its own errors.
- For instant-feeling mutations, follow
  [docs/optimistic-updates.md](docs/optimistic-updates.md)
  (`onMutate` → `cancelQueries` → snapshot → `setQueryData` → rollback in
  `onError` → invalidate in `onSettled`).
- Auth token is stored encrypted via `src/lib/secure-storage.ts` and injected by
  the `axiosPrivate` interceptor. A `401` with an invalid-token message triggers
  logout to `/(auth)/login`.

## Before you finish

Run and keep green:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run build
```

These are exactly what CI runs on PRs into `main`
(`.github/workflows/ci.yml`). If you add a `package.json` script or change the
workflows/branch model, update [docs/dev.md](docs/dev.md) in the same change.

## Release records

Every fix, change, or feature gets a release record — one under
`docs/releases/staff/` **and** one under `docs/releases/student/`, both apps,
every time. Copy [docs/releases/RELEASE_TEMPLATE.md](docs/releases/RELEASE_TEMPLATE.md)
and follow it; the rules that matter most:

- **Never edit a release record that has already been committed** — not to add
  a change, not to reword an entry. A committed record describes the build
  that shipped; new work goes in a new record, including work that changes
  something an older record described. `git log --oneline -- <record>` tells
  you whether it is committed. The one exception is a committed record's
  `Approval Status` line, which is tracking state.
- **Write both apps' records, not one shared file.** Shared code
  (`src/lib`, `src/components`, `src/features/auth`) reaches Staff and
  Student alike, so a fix reported against one app still needs a record in
  the other, written from that app's point of view.
- New record, new build number. Build numbers are per app and are never
  reused.

## Commits

- **Do not add AI attribution to commits or PRs.** Never include a
  `Co-Authored-By: Claude` (or any AI/agent) trailer, and do not append
  "Generated with …" lines to commit messages or PR bodies. Commits are authored
  solely by the human contributor.
- Write clear, imperative commit subjects describing what changed and why.

## Deployment (don't trigger by accident)

- Merging into **`main`** runs the **preview** EAS Workflow.
- Merging into **`prod`** runs the **production** EAS Workflow (store submits).
- Both branches are protected; land changes via PR. See
  [docs/dev.md](docs/dev.md).
- iOS store builds are a separate, manual path: dispatching
  `release-ios-macos.yml` (route `staff`, `student` or `both`; a real build only
  from `prod`) builds on a GitHub macOS runner without EAS and, with
  `submit_to_testflight`, uploads to TestFlight. It is the only iOS GitHub
  Actions pipeline, is standalone (no release-request approval, unlike Android),
  and costs 10x minutes on private repos, so dispatch it with `preflight_only`
  first. It needs per-app `_STAFF`/`_STUDENT` secrets and variables and, for
  student, a Firebase plist secret and a Push-enabled profile; see
  [docs/setup.md](docs/setup.md#ios-release-on-github-macos-runners--one-time-setup).

## More detail

- [docs/DESIGN.md](docs/DESIGN.md) — visual language: tokens, type, spacing, components, screen patterns
- [docs/SKILL.md](docs/SKILL.md) — redesign workflow and guardrails (read alongside DESIGN.md)
- [docs/architecture.md](docs/architecture.md) — routing, data flow, theming, services
- [docs/code-style.md](docs/code-style.md) — conventions
- [docs/folder-structure.md](docs/folder-structure.md) — where everything lives
- [docs/setup.md](docs/setup.md) — env vars, scripts, EAS
- [docs/optimistic-updates.md](docs/optimistic-updates.md) — mutation pattern
- [docs/student-app-features.md](docs/student-app-features.md) — planned feature spec for the student app
- [docs/releases/RELEASE_TEMPLATE.md](docs/releases/RELEASE_TEMPLATE.md) — release record format, versioning, and the never-edit-a-committed-record rule
