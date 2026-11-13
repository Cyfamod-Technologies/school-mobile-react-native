# Development to Deployment

This document is the standard for how the app is built and shipped: branching,
local development, EAS builds/updates, and preview vs production distribution.

It matches the EAS Workflows in `.eas/workflows/` and the build profiles in
`eas.json`. When process or automation changes, update this file in the same
change.

## Use a development build (not Expo Go)

Day-to-day feature work, bugfixes, and integration testing must run on the **EAS
development client** (`development` / `ios-simulator` profiles), not Expo Go. The
dev client is compiled for this project's native modules, config plugins, and
EAS Update channel semantics, so you catch real build issues early. Expo Go
ships a fixed native runtime and is not the target for work merged into this
repo.

## Branch model

| Branch           | Role                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| Feature branches | Short-lived branches for a ticket (`feature/…`, `fix/…`). Branch from `main`, PR back into `main`.      |
| **`main`**       | Integration + **preview** line. Merging here runs the **preview** pipeline. Protected — changes via PR. |
| **`prod`**       | **Production** line. Promoting here runs the **production** pipeline. Protected — changes via PR.       |

`main` and `prod` stay protected so release history stays reviewable and
deployments stay predictable.

## End-to-end workflow

1. **Branch from `main`** — sync `main`, then create a feature branch.
2. **Develop and test locally** — run `npm run dev:staff` or
   `npm run dev:student` and use the development client (not Expo Go).
3. **Open a PR into `main`** — GitHub Actions CI (`.github/workflows/ci.yml`)
   runs format check, lint, and type-check once (they're route-agnostic —
   one `tsconfig`/`eslint` pass covers `src/routes/staff` and
   `src/routes/student`), then runs `expo export` once per route in a matrix job to
   catch route-specific bundling issues. Get review + green CI, then merge.
   - **What else runs:** the merge (a push to `main`) triggers the EAS Workflow
     **Deploy to preview** (`.eas/workflows/publish-preview-update.yml`). It
     fingerprints the project, reuses an existing native build when the
     fingerprint matches, otherwise builds with the **`preview`** profile, and
     publishes an OTA update to the **`preview`** branch when a matching build
     exists.
4. **Promote to production** — when preview is validated, open a PR from `main` →
   **`prod`** and merge after review.
   - **What runs:** the push to `prod` triggers **Deploy to production**
     (`.eas/workflows/deploy-to-production.yml`). Same fingerprint /
     get-build / build-or-update pattern using the **`production`** profile, OTA
     updates on the **`production`** channel, plus Android/iOS **submit** steps
     for new native builds (TestFlight / Play internal testing per `eas.json`).

## How "PR vs merge" relates to EAS

The EAS workflow files trigger on **`push`** to `main` or `prod`, not on "PR
opened":

- **Merging a PR** into `main` or `prod` updates the branch tip → Git sends a
  **push** event → the matching EAS workflow runs.
- **Opening a PR** alone does not deploy; it only runs the GitHub Actions CI
  checks.

So the operational rule is: **merging into `main` runs preview; merging into
`prod` runs production.**

> **Temporarily disabled:** the `on.push` triggers in both EAS Workflow files are
> commented out (Expo build quota exhausted). Merges to `main`/`prod` will not
> start builds until those triggers are restored.

## Distribution notes

- **Preview (`main`)** — internal distribution on the `preview` channel; no store
  submission. Good for internal QA and stakeholder OTA previews.
- **Production (`prod`)** — new native builds are submitted to the stores
  (TestFlight for iOS, Play internal testing for Android per
  `submit.production` in `eas.json`); otherwise an OTA update ships on the
  `production` channel.

## Publishing the build number for force-update

The in-app force-update check compares the installed build number against the
newest one published to the store, read from the backend's
`GET /get-app-version`. Keeping that number current is **automatic for Android
releases** and must not be done by hand.

`release-android.yml` runs `scripts/publish-app-version.mjs` after Google Play
accepts the build — the only moment the number becomes true. It posts the
shipped `versionCode` to the two production school servers,
`EXPO_PUBLIC_PUBLIC_SCHOOL_API_BASE_URL` and
`EXPO_PUBLIC_PRIVATE_SCHOOL_API_BASE_URL`, rather than a separate secret, so
the set cannot drift out of step with what a production install can actually
reach.

`EXPO_PUBLIC_API_BASE_URL` is deliberately excluded, even though it is set in
this workflow's environment for the native build itself. It is the staging
host — the app's own force-update check never queries it in a production
build either (see `isProductionBuild` in `src/lib/config/features.ts`), so
publishing there would put a production build number in front of staging for
no reason, and let a staging outage fail a production release job.

Before a school is selected, a production install asks **both** production
servers in parallel and takes the higher build number, reporting a
disagreement between them to Sentry rather than gating on it — they describe
one external fact (the newest build on the store listing), so a disagreement
means one deployment is stale, not that either answer is wrong.

The step fails the job if any deployment rejects it. That is deliberate: Play
has already published by then, so the release itself is out, but a green run
with a stale version endpoint is the exact silent failure this mechanism
exists to prevent. Re-running the step is safe — re-posting the same number is
a no-op on the backend — and the Discord message says explicitly that the
release shipped and only this update failed.

Requires the `APP_VERSION_PUBLISH_KEY` secret, which must match
`APP_VERSION_PUBLISH_KEY` on every backend deployment. A deployment missing it
answers `503` and fails the step.

### If the publish step is blocked by a WAF

`api.cyfamod.com` sits behind Cloudflare; `api.sprint-freight.com` does not.
On 2026-08-25 a Staff release published to Play and to sprint-freight, but
Cloudflare served the release runner an "attention required" interstitial
instead of passing the `POST` through, so that deployment kept serving the
previous build number.

The give-away is an HTML body where JSON belongs — the script names this
case explicitly rather than pasting the markup into the log. When it happens,
**nothing is wrong with the key, the payload, or the build number**: the
request never reached Laravel. What Cloudflare objects to is the origin of the
request, not its shape — the same `POST` succeeds from a developer laptop and
from `curl`, which is why it cannot be reproduced locally.

Fix it on the Cloudflare side, once: add a WAF custom rule that **skips** bot
protection for this endpoint. Either selector works —

- path: `http.request.uri.path eq "/api/v1/app-version"` and
  `http.request.method eq "POST"`, or
- user agent: `http.user_agent contains "cyfamod-release-bot"`

The endpoint is already protected by `APP_VERSION_PUBLISH_KEY`, so skipping
bot management there exposes nothing that the shared key does not already
guard. Allowlisting the self-hosted runner's egress IP works too, but breaks
whenever that address changes.

Note the read path is unaffected — `GET /get-app-version` passes Cloudflare
normally, so users are never impacted by this. Only the publish is blocked,
and the symptom is the update prompt failing to appear for that deployment.

Until the rule exists, post the number by hand with the `curl` below after
each release, substituting `android` and the versionCode the run reported.

### iOS is not automated — publish it by hand

There is no iOS release workflow (all three Android workflows are
Android-only, and there is no `ios/` prebuild), so nothing derives, posts, or
checks an iOS build number. Until an iOS pipeline exists, **every App Store
release needs this done manually, and nothing will tell you if you forget** —
the symptom is the update prompt silently never appearing for iOS users, which
is indistinguishable from everything working.

After a build is live on the App Store, read its build number from App Store
Connect (the `CFBundleVersion` of the release, not the `1.2.3` version name)
and post it to **each** backend deployment:

```bash
curl -sS -X POST "https://<api-host>/api/v1/app-version" \
  -H "Content-Type: application/json" \
  -H "X-App-Version-Key: $APP_VERSION_PUBLISH_KEY" \
  -d '{"app":"student","platform":"ios","build":12}'
```

`app` is `staff` or `student`. Re-sending the same number is a safe no-op, so
it is fine to run twice. The endpoint refuses to _lower_ a published build with
a `409` — add `"force":true` only to undo a number posted in error, which
otherwise leaves every user facing an update they cannot satisfy.

Until a number is posted, `GET /get-app-version` returns `404` for that
platform and the app skips the check silently rather than prompting. That is
the intended state for an app with no iOS release, so there is no harm in
leaving it unset until the first App Store build ships.

Two related iOS gaps, tracked in the same place: the `extra.storeUrls.ios`
placeholder in `app.config.ts` (`id000000000`) still needs the real App Store
ID before the modal's "Update Now" button works on iOS, and `APP_VERSION` is
unset under EAS, so an EAS-built iOS binary reports version name `1.0.0` —
harmless for a build-number comparison, but worth knowing. See
[plan/app-update-detection-spec.md](./plan/app-update-detection-spec.md).

## Secrets

Do not commit API keys, keystores, or provider tokens. Use EAS **environment
secrets** (referenced as `${{ env.SECRET_NAME }}` in workflows), GitHub
**Actions secrets**, and local env files that stay out of git.

## Where to look in the repo

- `.eas/workflows/publish-preview-update.yml` — preview pipeline (push to `main`).
- `.eas/workflows/deploy-to-production.yml` — production pipeline (push to `prod`).
- `.github/workflows/ci.yml` — PR checks (format, lint, typecheck, build).
- `.github/workflows/release-android.yml` — Play Store build and publish, plus
  the app-version publish step described above.
- `eas.json` — build/submit profile names and channels referenced by the
  workflows.

For Expo's docs, see [EAS Workflows](https://docs.expo.dev/eas/workflows/get-started/)
and [Development builds](https://docs.expo.dev/develop/development-builds/introduction/).

## Manual Android publishing

1. Open **Actions → Release — 1. Publish to Play Store → Run workflow**.
2. Select the branch and app (`staff`, `student`, or `all`). Leave the track
   blank to use each app's configured default, or enter a track override.
3. Leave `preflight_only` unchecked and click **Run workflow**.

The run validates the release, then automatically builds, signs, and uploads
it to the selected Play Store track. **Release — 2. Build and publish** runs
inside that same Actions run. No release-request PR or approval is needed.
Contributors need repository write access to start a manual run.

Check `preflight_only` to validate without publishing. PR events also validate
only. If preflight fails, publishing does not start. If a job fails, inspect
its log, fix the cause, and re-run the failed jobs. Play review and rollout
availability still depend on the selected track and Play Console settings.

Old release-request PRs are obsolete; close them without merging. They no
longer trigger publishing after this workflow change is merged.
