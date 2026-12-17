# Student In-App Result Viewer Spec

Status: **implemented 2026-12-17** (release records `student/v1.8.0-b30`,
`staff/v1.4.7-b35`). Tested in demo builds on the iOS simulator and an
Android emulator; not yet on a physical device or against the real backend.
See
[What shipped](#what-shipped) for where it differs from the plan below.

## The reported problem

Two schools reported that students (and parents using a student login) can't
find their result after downloading it in the app. On web, "View" opens the
result in the browser, where it can still be downloaded. In the app, the only
action is **Download**, which writes a PDF somewhere on the device:

- **Android** — the Storage Access Framework picker the first time, then the
  chosen `Download` folder
  ([`saveToDeviceSilently`](../../src/features/student/api.ts)).
- **iOS** — the app's Documents folder, visible only under _Files → On My
  iPhone → (app name)_.

Neither place is obvious, the outcome differs per device, and the student
needs a separate PDF app to open the file. The request is to let students
**view the result inside the app** (read, zoom, change page) and keep
**download** as a separate, optional action for offline use.

## How it works today

[`results.tsx`](<../../src/routes/student/(tabs)/results.tsx>) → Session, Term,
PIN → **Download** →
[`StudentService.downloadResult`](../../src/features/student/api.ts):

1. `POST /student/results/preview` (only when a PIN was entered), to get the
   API's own error message for a bad PIN.
2. `GET /student/results/download.pdf` via `FileSystem.downloadAsync` into the
   cache directory.
3. An `AlertModal` offers **Save to Phone** or **Share**, both reusing the one
   cached file.

### Finding: each download uses the PIN twice

The code comment on `previewResult` says it validates "without consuming a
use". It doesn't. On the backend, both `previewResult` and
`downloadResultPdf` call `validateResultPinAccess`, which runs
`$pin->increment('use_count')`
(`StudentAuthController.php`, school-be-laravel). So one tap of **Download**
spends **two** PIN uses. A PIN with `max_usage = 4` runs out after two app
downloads.

This matters for the viewer: if _View_ and _Download_ each fetched the PDF,
one student checking then saving their result would spend four uses.

### Finding: the web HTML endpoint skips the PIN

`GET /student/results/download` (HTML, used by the web portal after
`preview`) sits outside the `auth:student` group, resolves the student from
the bearer token itself, and **never checks the PIN**. Any signed-in student
token can fetch any of its own term results without a PIN. This is not
introduced by this feature, but it rules that endpoint out as the source for
the in-app viewer (see [Rejected approaches](#rejected-approaches)).

## Proposed UX

Results screen, after Session / Term / PIN:

- **View Result** (primary) — opens a full-screen in-app viewer.
- **Download Result** (secondary) — saves to the device as today, then shows
  a toast with where it went and an **Open** action.

Viewer screen:

- Pinch and double-tap zoom, vertical scroll across pages, a "Page 1 of 2"
  indicator.
- Header actions: **Download** (save to device) and **Share**.
- Loading state while rendering; on a render failure, an error card with
  **Share / open in another app** as the fallback so the student is never
  stuck.

**One fetch per result.** Whichever button is tapped first fetches the PDF
once into the cache; the other button (and the viewer's header actions) reuse
that file for the same session + term. Changing session or term clears it.
This keeps it at one PIN use per result, no matter how many times the
student views or saves.

## Implementation plan (mobile)

1. **Add the PDF renderer.** `react-native-pdf` +
   `react-native-blob-util`, with their Expo config plugins in
   [`app.config.ts`](../../app.config.ts). Before committing to it, confirm
   the installed version supports the New Architecture
   (`newArchEnabled: true`) on RN 0.81 / Expo 54; if it doesn't, use a
   PDFKit / `PdfRenderer`-based alternative instead. Renders from the local
   `file://` URI already in the cache — no network access from the viewer.
2. **Cache the fetched file per session + term.** Refactor
   `useDownloadStudentResult` so the result screen holds the last
   `StudentResultDownload` keyed by `{session, term}` and a `fetchIfNeeded`
   helper both buttons call.
3. **Viewer route.** New `src/routes/student/(tabs)/result-viewer.tsx`
   registered with `href: null` (same pattern as `result-pins`), taking
   `localUri`, `fileName` and a title (e.g. "Second Term · 2025/2026").
   The rendering component goes in
   `src/features/student/components/result-pdf-viewer.tsx`, using `Screen`,
   `Button` and `useThemeColors`.
4. **Results screen.** Replace the single **Download** button and the
   _Save to Phone / Share_ `AlertModal` with **View Result** and **Download
   Result**. Update the subtitle copy ("Enter your result PIN to view or
   download your result.").
5. **Download feedback.** After a save, the toast says where the file went and
   offers **Open**, which goes to the in-app viewer — the student never has
   to hunt in Files.
6. **Cleanup.** Delete cached result PDFs on logout (shared family devices).
7. **Demo mode.** `downloadResult` returns no `localUri` in demo mode; bundle a
   small sample PDF so the viewer can be shown in demos and store review.
8. **Docs and release records.** Update
   [`student-app-features.md`](../student-app-features.md) and add new records
   under `docs/releases/student/` and `docs/releases/staff/` per
   [AGENTS.md](../../AGENTS.md#release-records).

### Release impact

This adds a native module. `runtimeVersion` uses the `appVersion` policy, so
it **cannot ship as an OTA update** — it needs a version bump and new store
builds of the student app. Older binaries keep the current download-only flow.

## PIN double-count — fix options

| Option                                                                                                                          | Where       | Effect                                        |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------------------- |
| A. Make `preview` validate without incrementing (or add a `validate` endpoint)                                                  | Backend     | One use per fetch for app and web. Cleanest.  |
| B. Skip `preview` in the app; on a non-2xx from `download.pdf`, read the body `downloadAsync` wrote and show its JSON `message` | Mobile only | One use per fetch for the app; web unchanged. |

Option B keeps the work inside the mobile repo. Option A also fixes web, but
needs a backend change and a check of how the web portal relies on `preview`
counting a use.

**Decided 2026-12-17: option B**, implemented ahead of the viewer
(`StudentService.downloadResult`; release records `student/v1.7.6-b29` and
`staff/v1.4.6-b34`). Doing it needed one more change: `download.pdf` is now
requested with `Accept: application/json, application/pdf`. Laravel renders
errors as JSON only when JSON is the first accepted type; with
`application/pdf` alone, a rejected PIN became a redirect that
`downloadAsync` followed to an HTML page with status 200. Non-PDF responses
are now rejected too.

## Rejected approaches

- **WebView pointed at the PDF.** iOS renders PDFs in a WebView; Android's
  WebView doesn't. Needs `react-native-webview` plus a bundled pdf.js — more
  moving parts than a native renderer.
- **Render the backend's HTML result (`/student/results/download`) in a
  WebView.** That endpoint skips the PIN, and it uses a different template
  (`result-bulk`) from the PDF (`student-result-pdf`), so what students view
  would differ from what they download.
- **Open the PDF in an external viewer (intent / Quick Look).** Still leaves
  the app, behaves differently per device, and fails on Android phones with
  no PDF app installed — the original complaint.

## Open decisions

1. ~~Fix the PIN double-count with option A (backend) or B (mobile-only)?~~
   Option B, done.
2. Raise the PIN-free HTML endpoint as a separate backend security issue?
3. Ship as the next student-app version (native build required)? Records
   are prepared as `v1.8.0`.

## What shipped

- **Library: `react-native-pdf-renderer`**, not `react-native-pdf`. It uses
  only the platform engines (Android `PdfRenderer`, iOS PDFKit), supports the
  New Architecture on RN ≥ 0.80, and needs no config plugin. The current
  `react-native-blob-util` (needed by `react-native-pdf`) requires RN ≥ 0.84,
  and the current `@config-plugins/react-native-pdf` requires Expo ≥ 56.
- **Viewer:** `src/routes/student/(tabs)/result-viewer.tsx` (tab bar hidden;
  Back and Android hardware back return to Results) and
  `src/features/student/components/result-pdf-viewer.tsx`. If the PDF can't
  render, an error card points to Share/Download instead.
- **One fetch:** the Results screen reuses the fetched file for the selected
  session + term, after checking it still exists in the cache.
- **Download feedback:** a "Result saved" dialog with where it went and a
  **View Result** button, instead of a toast with Open.
- **Cache:** results are fetched into `cache/results/`
  (`src/lib/utils/result-files.ts`), which `performLogout` deletes.
- **Viewer input:** the viewer only opens `*.pdf` files directly inside
  `cache/results/` (`isCachedResultUri`), since its route can be opened by
  deep link with any `uri`.
- **Double tap:** a synchronous in-flight guard keeps two quick taps from
  starting two fetches (two PIN uses).
- **Demo mode:** copies `assets/demo/sample-result.pdf` into the cache.
- **Android limits** (from the library): PDF text can't be selected and
  screen readers can't read the page contents.

## Test plan

- Android and iOS physical devices; a one-page and a multi-page result.
- PIN required and PIN not required schools.
- View → Download → Share on one fetch: `use_count` goes up exactly once.
- Airplane mode after fetching: viewer still opens the cached file.
- Dark mode, rotation, small screens; logout clears cached PDFs.
