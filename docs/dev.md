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

## Shipping an iOS release (macOS runner)

`release-ios-macos.yml` builds the app with Xcode on a GitHub-hosted macOS
runner, signs it with your own distribution certificate and App Store
provisioning profile, and optionally uploads it to App Store Connect/TestFlight.
EAS is not involved. It is the only iOS release pipeline in GitHub Actions in
this repo; the Android workflows are Android-only, and the EAS Workflows in
`.eas/workflows/` stay retired. It is standalone: it does not go through the
Android release-request / approval flow (`release-android.yml`,
`handle-release-approval.yml`, `_publish-android.yml`).

One workflow, two apps. The `route` input is `staff` (`com.cyfamod.staff`),
`student` (`com.cyfamod.student`) or `both`; each app is its own matrix leg with
its own profile, App Store Connect app and build number. One-time setup
(certificate, profiles, API key, Firebase plist, secrets and variables) is in
[setup.md](./setup.md#ios-release-on-github-macos-runners--one-time-setup).

1. Promote: PR `main` → `prod`, review, merge. This ships nothing.
2. Make sure the release record for each app you are shipping exists under
   `docs/releases/<route>/`. The newest record's version becomes
   `CFBundleShortVersionString`. The build number (`CFBundleVersion`) is that
   app's App Store Connect highest existing build + 1, passed to `app.config.ts`
   as `APP_BUILD_NUMBER`.
3. **Run the preflight first.** Dispatch `release-ios-macos.yml` with the `route`
   you want and `preflight_only` checked (the default), from any branch. It runs
   on Ubuntu, uses no macOS minutes, and checks that every secret and variable
   is set (it names the exact per-app one, such as
   `IOS_PROVISIONING_PROFILE_BASE64_STUDENT`, when one is missing), that the
   distribution certificate and provisioning profile are valid, unexpired, an
   App Store profile for the team and that app's bundle id, and made with that
   certificate, and that the App Store Connect API key can see the app. For the
   student app it also requires the Firebase iOS plist
   (`FIREBASE_GOOGLE_SERVICE_INFO_PLIST_STUDENT`) and a profile that includes
   Push Notifications, so a student build cannot silently ship without push. It
   prints the build number a real run would use. Fix anything it reports before
   going on.
4. Dispatch again with the branch set to **`prod`** (or **`dev`**, to try a
   build before promoting) and `preflight_only` unchecked. Leave `submit_to_testflight` unchecked to get the signed IPA as a
   workflow artifact only (`cyfamod-<route>-ios-<sha>`, kept 14 days), or check
   it to upload the build to App Store Connect as well. The workflow runs the
   preflight again, builds on `macos-26` with the latest stable Xcode, verifies
   each IPA's bundle id, version and build number, uploads the artifact, then
   uploads to App Store Connect. A Discord message per app goes out when
   `DISCORD_BUILD_WEBHOOK_URL` is configured.
5. Hand-off to TestFlight and the App Store: after the upload, the build shows
   as **Processing** in App Store Connect under TestFlight, which can take a
   while. When processing finishes, add it to an internal testing group. To
   release to the store, create (or open) the app version in App Store Connect,
   select this build, complete the listing and submit for review there. The
   workflow never submits for review or releases anything to users.
6. Post the build number for the force-update check, by hand (see
   [iOS is not automated](#ios-is-not-automated--publish-it-by-hand) below).
   This workflow does not do it.

Run the preflight periodically, not just before a release: the certificate and
profiles expire after 12 months, and the preflight fails early when either has
expired. macOS runner minutes bill at 10x on private repositories, and `both`
runs two macOS builds, so a real run is worth a clean preflight first. With
`both`, one app's failing preflight also stops the other app's build.

EAS keeps its own remote build counter (`appVersionSource: "remote"`) that does
not know about builds uploaded from the macOS runner. This workflow reads App
Store Connect instead, so it is safe after an EAS iOS build, but an EAS
production build made after a macOS-runner upload can collide on a build number.
Pick one path per release line.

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

For a partial failure, run **Recover app version endpoint**
(`recover-app-version.yml`) in GitHub Actions with the app, platform, and
build number already accepted by the store. For the reported failure use
`student`, `android`, `22`, provided a newer build has not since shipped.
This workflow only retries the backend POSTs; it does not build or upload to Play.
Both deployments are retried safely, and a JSON report is kept as an artifact.
The script makes five attempts with increasing delays for network/server errors
and HTTP 429. Authentication and other non-transient 4xx errors fail immediately.
Network failures include transport codes such as `ENOTFOUND` (DNS),
`ETIMEDOUT` (connection timeout), or TLS certificate codes when available.
A transport failure alone does not establish that a WAF blocked the request.
For connection timeouts or unreachable routes, the publisher also tries an
IPv4-only HTTPS POST with its own 20-second deadline. This avoids an unusable
IPv6 path and gives IPv4 a full connection window. Certificate validation,
the original hostname, and the shared key remain required; redirects are not
followed. A successful alternate connection logs `IPv4 fallback connected`.
If both paths fail, the endpoint remains unpublished and the job stays failed:
check runner egress/firewall rules and the backend's DNS and port 443 reachability.
Retry the endpoint recovery workflow for the latest store-accepted build (for
this report: Student Android build 24, unless superseded). Do not rebuild or
re-upload the app merely to retry this POST.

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

`release-ios-macos.yml` builds and uploads iOS, but it does **not** post the
build number to the backend (only `release-android.yml`'s publish step does
that, and only for Android), so nothing posts or checks an iOS build number.
**Every App Store release needs this done manually, and nothing will tell you if
you forget** —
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

The iOS macOS-runner workflow needs, as repository secrets/variables (no GitHub
Environment): shared `IOS_DISTRIBUTION_CERT_BASE64`,
`IOS_DISTRIBUTION_CERT_PASSWORD`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`
(secrets) and `APPLE_TEAM_ID` (variable); per app
`IOS_PROVISIONING_PROFILE_BASE64_STAFF` / `_STUDENT` (secrets) and
`ASC_APP_ID_STAFF` / `_STUDENT` (variables); for the student app
`FIREBASE_GOOGLE_SERVICE_INFO_PLIST_STUDENT` (secret); plus the production build
secrets the Android release already uses. `DISCORD_BUILD_WEBHOOK_URL` is
optional there. See [setup.md](./setup.md#ios-release-on-github-macos-runners--one-time-setup).

## Where to look in the repo

- `.eas/workflows/publish-preview-update.yml` — preview pipeline (push to `main`).
- `.eas/workflows/deploy-to-production.yml` — production pipeline (push to `prod`).
- `.github/workflows/ci.yml` — PR checks (format, lint, typecheck, build).
- `.github/workflows/release-ios-macos.yml` — iOS release on a macOS runner
  (manual, `prod` only for a real build).
- `scripts/ios-asc.mjs` — App Store Connect API: app check and next build
  number (`scripts/ios-asc.test.mjs` tests it: `node --test scripts/ios-asc.test.mjs`).
- `scripts/ios-verify-signing.sh` — certificate and provisioning profile checks.
- `scripts/require-production-branch.mjs` — prod-branch guard used by the iOS
  workflow.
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
