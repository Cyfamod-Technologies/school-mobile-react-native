# Redesign Skill

How an AI (or human) agent should **behave** when building or redesigning
screens in this repository. It sits on top of the general conventions and points
at them rather than repeating them:

- [DESIGN.md](./DESIGN.md) — how the app should **look** (tokens, type, spacing,
  components, patterns, required states).
- [architecture.md](./architecture.md) — routing, data flow, theming, services.
- [code-style.md](./code-style.md) & [AGENTS.md](../AGENTS.md) — conventions and
  the pre-finish checklist.

Read those before starting. This file is the **workflow and guardrails** for
redesign work specifically.

---

## 1. What this app is (context you must hold)

A production **Expo React Native** app — Expo SDK 54 · Expo Router 6 · React 19 ·
NativeWind · TanStack Query · Axios · Zustand · React Hook Form + Zod · Sentry ·
EAS. One `src/` ships **two apps**: `staff` and `student/parent`, selected by
`EXPO_PUBLIC_ROUTE`. Route trees live in `src/routes/staff` and
`src/routes/student`; everything else in `src/` is **shared**.

This is a **school/exam management** product: teacher dashboards, student
management, result entry, assignments, attendance, and profile flows. Design and
copy should fit that domain.

---

## 2. Always preserve

Redesign is **visual and structural** work. Unless the task explicitly says
otherwise, **do not change**:

- **APIs & networking** — feature `api.ts` services, the two Axios clients, base
  URLs, token injection.
- **Auth** — secure-store token flow, 401 logout, the auth store.
- **Navigation** — Expo Router file structure, route groups (`(auth)`,
  `(tabs)`), typed routes, tab layout.
- **Business logic & data** — TanStack Query hooks, `QUERY_KEYS`, mutation
  logic, Zod schemas, optimistic-update flows.
- **Behavior contracts** — what a screen fetches, submits, and navigates to.

If a redesign seems to require a logic/API change, **stop and flag it** rather
than quietly rewriting it. Reskin the surface; keep the wiring.

---

## 3. Non-negotiable rules

1. **Use the design system, not ad-hoc styling.** Pull from
   `src/components/ui` first; follow [DESIGN.md](./DESIGN.md) tokens, type, and
   spacing. Extend a primitive's variants rather than forking it.
2. **No hardcoded colors, sizes-as-magic-numbers, or app identity.** Style with
   token classes (`bg-primary`, `text-muted-foreground`); runtime colors via
   `useThemeColors()`; app name/URLs via `Constants.expoConfig` — never a
   literal, since one component serves both apps.
3. **Wrap scrollable screens in `<Screen>`.** Never re-implement safe-area
   insets or horizontal padding.
4. **Forms are `FormField` + React Hook Form + Zod.** Schemas in the feature's
   `schemas.ts`. No hand-wired `Controller` + `Input`.
5. **Server state is TanStack Query, keyed by `QUERY_KEYS`.** No inline query
   keys; no fetching in components outside a hook.
6. **Use the `~/*` import alias.** Never deep relative paths.
7. **Type everything.** Strict mode is on; no `any`. Type API responses, props,
   and hook returns.
8. **Two apps, one source.** A screen that applies to both audiences must be
   mirrored (or shared) across `src/routes/staff` and `src/routes/student`.
   Confirm which audience a change targets before writing it.

---

## 4. Every screen must include

A screen is **not done** until all of these exist (see
[DESIGN.md §8](./DESIGN.md#8-required-states)):

- ✓ **Loading** — `skeleton` layout matching the final content
- ✓ **Empty** — illustration/icon + context + action
- ✓ **Error** — friendly message + Retry
- ✓ **Refresh** — pull-to-refresh on lists
- ✓ **Keyboard handling** — inputs stay visible; dismiss on tap-away
- ✓ **Safe areas** — via `<Screen>`
- ✓ **Accessibility** — roles, labels, 44px targets, no color-only meaning

Do not mark a screen complete with only the happy path built.

---

## 5. Redesign workflow

Work **one screen at a time.** Do not redesign the whole app in a single pass —
it produces inconsistency and unreviewable diffs.

For each screen:

1. **Read the current screen** and its feature (`api.ts`, `hooks.ts`, `types.ts`,
   `schemas.ts`). Note every data dependency, prop, and navigation target —
   these are the contracts to preserve (§2).
2. **Map to the design system.** Identify which [DESIGN.md](./DESIGN.md)
   patterns apply (greeting header, stat tiles, section+list, analytics block,
   form) and which `ui` primitives realize them. Add a missing primitive to
   `src/components/ui` (with a `cva` variant) rather than one-off styling.
3. **Rebuild the presentation**, keeping the data/logic layer untouched. Compose
   from primitives; apply tokens/spacing/type from DESIGN.md.
4. **Add all required states** (§4).
5. **Mirror** the screen into the other route tree if it applies to both apps.
6. **Verify** (§6) — types, lint, format, and a visual check — before moving on.
7. **Only then** start the next screen.

If DESIGN.md is silent on something, extend it in the same change so the language
stays complete — don't invent an undocumented pattern.

---

## 6. Verify before finishing

Run and keep green (these are exactly what CI runs on PRs into `main`):

```bash
npm run format:check
npm run lint
npm run typecheck
npm run build
```

Then **verify it visually** in the running app — don't assume. Use the dev
server (`dev:staff` / `dev:student`) and the preview/browser tooling to confirm
the screen renders, its states work, and dark mode doesn't break. Fix issues at
the source and re-run the checks.

---

## 7. Guardrails (don't do this by accident)

- **Don't push to `main` or `prod`.** Merging to `main` deploys **preview**;
  merging to `prod` deploys **production**. Land changes via PR.
- **Don't run destructive git or EAS commands.**
- **Don't add AI attribution** to commits or PRs — no `Co-Authored-By` trailer,
  no "Generated with…" line.
- **Don't add new dependencies or fonts** for a reskin without asking; use what's
  installed and the loaded DM Sans family.
- **Keep the template generic.** If a change only makes sense for one specific
  product, it probably doesn't belong here.
- **Update docs in the same change** when you alter scripts, workflows, the
  branch model, or the design language ([DESIGN.md](./DESIGN.md) /
  [dev.md](./dev.md)).

---

## 8. Definition of done

- [ ] Presentation rebuilt from `ui` primitives + DESIGN.md tokens; no hardcoded
      colors or deep relative imports.
- [ ] Data, API, auth, navigation, and business logic unchanged (or changes
      explicitly flagged and approved).
- [ ] Loading / empty / error / refresh / keyboard / safe-area / a11y states all
      present.
- [ ] Mirrored across `staff`/`student` where applicable.
- [ ] `format:check`, `lint`, `typecheck`, `build` green; verified visually in
      light and dark.
- [ ] Any new pattern or primitive documented in DESIGN.md.
