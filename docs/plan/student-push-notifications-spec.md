# Student Push Notification Integration — Implementation Plan

Status: **plan only — nothing implemented.** Written against the actual
backend source (`cyfamod-sms-server`, commit `97aeacb`), not just the spec
document, so the payload shapes and constraints below are verified, not
assumed.

## Scope

Student app only (`src/routes/student`). The staff app has no equivalent
backend support — `student_devices`/`student_notifications` are keyed to
`Student`, and every new route sits under `auth:student` middleware. Nothing
here touches `src/routes/staff`.

The student app is also used by parent accounts viewing a child (`role ===
"parent"` in `useAuthStore`). Push registration and the notification list are
gated on `role === "student"` specifically — a parent session holds no
student bearer token, so `/student/devices` would 401 for one. This mirrors
the existing gate on `useGetMyResultPins`/`useMyAttendance`.

## Facts confirmed against the backend source

These matter because getting any of them wrong fails silently or breaks a
build variant no one is likely to test before release.

1. **The backend expects a raw FCM registration token, not an Expo push
   token.** `FcmClient::send` posts directly to
   `fcm.googleapis.com/v1/projects/{projectId}/messages:send` with the token
   supplied by the client. It is not going through Expo's push relay
   service. In `expo-notifications` terms, this means
   `getDevicePushTokenAsync()`, **not** `getExpoPushTokenAsync()` (which
   returns an `ExponentPushToken[...]` string FCM would reject or silently
   never deliver). Getting this wrong is the single most likely way this
   feature ships broken while looking like it works.
2. **The push already carries both a `notification` and a `data` block**
   (`FcmClient::send`), with `android.notification.channel_id:
"student_updates"` set server-side — confirming the doc's channel name.
   Because a `notification` block is present, Android auto-displays the
   system tray notification when the app is **backgrounded or killed**;
   client code only needs to construct a notification manually for the
   **foreground** case (`setNotificationHandler` in `expo-notifications`).
   This simplifies the foreground/background split from "handle three
   states" to "handle one state plus two tap-listeners."
3. **`data` values arrive as strings.** `FcmClient::send` casts every value
   with `(string)`, non-scalars get JSON-encoded. No need to coerce numbers
   or parse nested JSON except where a field is genuinely an encoded object
   (none of the current two notification types have one).
4. **Route names in the payload are `/result-pins` and `/attendance`**,
   matching the student app's actual hidden routes
   (`src/routes/student/(tabs)/result-pins.tsx`,
   `src/routes/student/(tabs)/attendance.tsx`) — confirmed, no translation
   needed.
5. **`POST /student/devices` self-heals device/token churn server-side.**
   `token` is globally unique; `device_id` is not. On store, the backend
   deletes any existing row sharing the same `device_id` but a different
   token, then upserts by token. This means the client's job is simply: call
   this endpoint with the current `(token, device_id)` pair whenever either
   is known to be current — on login and on token-refresh — and the backend
   reconciles the rest. No client-side "is this a new token" diffing needed.
6. **A `StudentNotification` row is created regardless of whether push
   delivery succeeds** (`StudentPushNotificationService::deliver` — the row
   is `firstOrCreate`d before any FCM send is attempted). So the in-app
   notification list (§5 below) is correct and independently useful even for
   a student with no registered device, or while
   `FIREBASE_NOTIFICATIONS_ENABLED=false` on the server (its current
   `.env.example` default). **Actual push delivery is a separate
   prerequisite this plan cannot satisfy from the client alone** — see
   Decisions, item 2.
7. **An invalid/expired token gets the device row deleted server-side**
   in the fire step (`UNREGISTERED`/`SENDER_ID_MISMATCH` → `$device->delete()`).
   The client should re-register opportunistically (see §3) rather than
   assume a token, once sent, stays valid forever.
8. **`GET /student/notifications`'s shape is
   `{ unread_count: number, notifications: <Laravel paginator> }`**, each
   item `{ id, type, title, body, data, sent_at, read_at, created_at }`.
   `unread_count` is a live count independent of pagination — exactly what
   the doc says to use for the badge.

## Dependencies to add

- `expo-notifications` — permissions, channel creation, token retrieval,
  foreground handler, tap listeners.
- `expo-device` — `Device.isDevice`, since push tokens are meaningless (and
  the request can throw) on an emulator/simulator without Google Play
  services. Gates registration to real hardware.
- `expo-crypto` — `Crypto.randomUUID()` for the one-time-per-install
  `device_id`. Small, already in the Expo SDK family used throughout this
  project (`expo-secure-store`, `expo-image-picker`, etc.), no new
  ecosystem to vet.

No `@react-native-firebase/*` packages — `expo-notifications`' own Android
implementation applies the Google Services Gradle plugin during prebuild
once `android.googleServicesFile` is set in `app.config.ts`; a separate
Firebase SDK isn't needed for token + receive.

## `google-services.json` handling

The provided file is tied to one Firebase Android app, identified by
`package_name`. This project ships **three different Android
`applicationId`s per build profile** (`app.config.ts`'s `getUniqueIdentifier`):

| Profile     | Package                       |
| ----------- | ----------------------------- |
| production  | `com.cyfamod.student`         |
| preview     | `com.cyfamod.student.preview` |
| development | `com.cyfamod.student.dev`     |

The file placed at repo root (`google-services.json`, gitignored) currently
has one `client[]` entry, `com.cyfamod.student`. All three packages have now
been registered in the same Firebase project (`easlow-e5eef`) — a follow-up
file with all three `client[]` entries will replace this one before a
dev/preview native rebuild. The code makes no distinction between build
profiles; `android.googleServicesFile` just points at whatever file is on
disk at build time, so nothing here needs updating when the fuller file
arrives — only a native rebuild does.

The file's location:
`android/` is gitignored (this project uses the Expo managed/prebuild
workflow — no committed native project) — the file itself is supplied
through `app.config.ts`'s `android.googleServicesFile` field, which accepts
a path. Added `google-services.json` to `.gitignore`, documented as a manual
local step in `docs/setup.md` (same treatment as `.env` itself). Also caught
while writing that doc: an EAS cloud build checks out a fresh clone, so the
gitignored file simply doesn't exist there — `app.config.ts` now prefers
`process.env.GOOGLE_SERVICES_JSON` (the path EAS mounts a file-type env var
at) over the local path, and `docs/setup.md` documents the
`eas env:set --name GOOGLE_SERVICES_JSON --type file ...` command that
uploads it. That upload is a one-time step someone with EAS project access
needs to run (documented, not run by me).

## Data layer — `src/features/notifications/`

New feature module, following this codebase's existing
`types.ts`/`api.ts`/`hooks.ts`/`demo-data.ts`/`utils.ts` split (same shape as
`src/features/attendance`).

**`types.ts`**

```
NotificationType = "result_pin" | "attendance"
// Open union rather than exhaustive — an unknown future type must not crash
// the list or the tap router, just render generically / no-op the route.

StudentNotification {
  id, type: string, title, body,
  data: Record<string, string>,   // raw, typed per-notification-type at the point of use
  sentAt?: string, readAt?: string, createdAt: string
}

NotificationsPage { unreadCount: number; notifications: StudentNotification[]; hasMore: boolean }
```

**`api.ts`** — `NotificationService`:

- `getNotifications({ page?, unreadOnly? })` → `GET /student/notifications`
- `markRead(notificationId)` → `PUT /student/notifications/{id}/read`
- `markAllRead()` → `PUT /student/notifications/read-all`
- `registerDevice({ token, deviceId, platform, appVersion })` → `POST /student/devices`
- `unregisterDevice({ token })` → `DELETE /student/devices`

All demo-mode-guarded (`isDemoModeEnabled`) per this codebase's convention —
canned notification list, register/unregister as instant no-ops.

**`hooks.ts`**:

- `useNotifications(unreadOnly?)` — paginated query, `role === "student"`
  gated, `refetchOnWindowFocus: "always"` (matches
  `useGetMyResultPins`/`useMyAttendance`'s stance: a push landed seconds ago
  should show up without a stale-time wait).
- `useUnreadNotificationCount()` — thin wrapper for the badge, reading
  `unread_count` from the same cached query rather than a second network
  call.
- `useMarkNotificationRead()` / `useMarkAllNotificationsRead()` — optimistic
  per `docs/optimistic-updates.md`: flip `readAt` (and decrement
  `unreadCount`) in the cache immediately, roll back on error.
- `useRegisterDevice()` / `useUnregisterDevice()` — plain mutations, no
  optimistic cache write (nothing in the UI reflects device registration
  directly).

**`src/lib/device-id.ts`** (new, alongside the existing
`src/lib/secure-storage.ts`):

- `getOrCreateDeviceId()`: reads a persisted UUID from `expo-secure-store`
  (web falls back to `localStorage`, matching `secure-storage.ts`'s existing
  pattern exactly); generates one with `Crypto.randomUUID()` and persists it
  if absent. Called once and cached in memory for the process lifetime.

## Native/runtime layer — `src/features/notifications/push.ts` + a bootstrap component

**`push.ts`** — platform-gated (`Platform.OS !== "web"` and
`Device.isDevice`, both must hold or every function no-ops):

- `ensureNotificationChannel()` — Android only,
  `Notifications.setNotificationChannelAsync("student_updates", {...})`.
  Idempotent; safe to call on every app start.
- `requestPermission()` — `Notifications.requestPermissionsAsync()`, only
  called after login (asking before the student has even signed in reads as
  presumptuous, and there's nothing to register a token _for_ yet).
- `getDevicePushToken()` — `Notifications.getDevicePushTokenAsync()` (the
  raw FCM token — see confirmed fact #1 above, not
  `getExpoPushTokenAsync()`).
- `registerCurrentDevice()` — orchestrates: permission → device id → push
  token → `NotificationService.registerDevice(...)`, swallowing errors
  (registration failing should never block login or crash the app; it's a
  best-effort background step).

**`src/components/push-notification-bootstrap.tsx`** (new, mounted in
`src/routes/student/_layout.tsx` alongside `OfflineBanner`/
`ForceUpdateModal`/`OTAUpdateHandler` — same "always-mounted, does its own
thing" shape those already use):

- On mount: `ensureNotificationChannel()` (cheap, always safe).
- Watches `role === "student"` (from `useAuthStore`) — on becoming true,
  calls `registerCurrentDevice()`. This covers login **and** covers the
  self-heal case from confirmed fact #7 (a token invalidated server-side
  gets silently dropped; the next time this component re-evaluates —
  app relaunch while still logged in — it re-registers).
- `Notifications.addPushTokenListener()` — token refresh in the sense
  Expo's docs mean it (OS-level token rotation), calls
  `registerCurrentDevice()` again with the new token.
- `Notifications.setNotificationHandler()` — foreground display config
  (`shouldShowAlert: true` equivalent for SDK 54's handler shape).
- `Notifications.addNotificationReceivedListener()` — on any receipt
  (foreground), invalidate `QUERY_KEYS.notifications` so the list/badge is
  current without waiting for the student to open the list screen. Matches
  spec §6.3 ("refresh the notification list when a push is received").
- `Notifications.addNotificationResponseReceivedListener()` (tap while
  running/backgrounded) **and** `Notifications.getLastNotificationResponseAsync()`
  (cold start from a killed state, checked once on mount) — both funnel into
  one `handleNotificationTap(data)` function.
- `AppState` listener — on the app becoming `"active"`, invalidate
  `QUERY_KEYS.notifications` (spec §6.3's other trigger: "or when the app
  becomes active").

**`handleNotificationTap(data)`** (in `push.ts`, exported so it's testable
without the bootstrap component):

```
switch (data.type) {
  case "result_pin":
    router.push("/result-pins");
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.resultPins.mine });
    break;
  case "attendance": {
    router.push({
      pathname: "/attendance",
      params: { sessionId: data.session_id, termId: data.term_id, month: data.date?.slice(0, 7) },
    });
    // Attendance screen reads these as an initial-selection override —
    // see UI layer note below.
    break;
  }
  default:
    // Unknown type: no crash, no navigation. The notification still exists
    // in the list if the student wants to look at it there.
}
```

Always invalidates rather than trusting cached data — spec §6.4 ("Always
fetch the latest data from the API after opening a notification"); the
per-type query invalidation above is how that's satisfied without a manual
refetch call racing the screen's own mount-time fetch.

## UI layer changes

- **Attendance screen** (`src/routes/student/(tabs)/attendance.tsx`) needs
  to accept an optional initial session/term/month from route params (via
  `useLocalSearchParams`), applied once on mount in place of the existing
  "seed from dashboard's current period" effect — same shape, different
  source. Only touches the seeding logic; the manual/daily-mode handling
  and term-bounded calendar built earlier are unaffected.
- **Result PINs screen** — no param handling needed, it already fetches on
  mount; the tap handler's job is just to navigate there and invalidate the
  cache so that mount-time fetch is fresh.
- **Notification bell + badge** — a new icon in the dashboard header (no
  existing bell/notification UI anywhere in this app currently). Badge count
  from `useUnreadNotificationCount()`, hidden at zero, capped display (e.g.
  "9+") matching whatever numeral-badge convention exists elsewhere in this
  design system (I'll check `src/components/ui/badge.tsx` usage precedent
  before implementing — none of the current badge usages are a numeral
  counter, so this may need a small new variant).
- **Notification list screen** (new route,
  `src/routes/student/(tabs)/notifications.tsx`, hidden from the tab bar
  like `result-pins.tsx`/`attendance.tsx` — reached from the bell): list with
  pull-to-refresh, tap-to-mark-read-and-navigate (reusing
  `handleNotificationTap`), a "Mark all read" action, and the same
  hasNoSessions-style empty state pattern used elsewhere in this app for "no
  notifications yet."

## Login/logout wiring

- **`useStudentLogin`** (`src/features/auth/hooks.ts`): after
  `setRole("student")`, no explicit call needed if the bootstrap component's
  `role` watcher handles it — but registration depends on the student route
  layout being mounted, which happens after `router.replace("/(tabs)")`
  fires. This should work given the watcher pattern, but is the one spot
  worth confirming empirically once building starts (a race between the
  replace-navigation and the bootstrap component's effect firing).
- **`useLogout`**: currently generic across student/parent/staff roles.
  Before the network call, if `role === "student"`, resolve the current FCM
  token (`getDevicePushToken()`, best-effort — a null result is fine, DELETE
  is a courtesy either way per spec §3, and the failure mode is just a
  stale device row the server prunes on next failed send per confirmed fact
  #7) and call `NotificationService.unregisterDevice({ token })`, awaited
  before `AuthService.logout(role)`. Wrapped so a failure here never blocks
  logout itself — being logged out with one stale device row is a far
  smaller problem than being unable to log out at all.

## What this plan deliberately does not attempt

- **iOS.** The spec, the provided file, and this codebase's current EAS
  build profiles are Android-first for this feature (`google-services.json`
  is Android-only; iOS push needs a separate APNs setup this ticket doesn't
  mention). I'd scope this pass to Android and flag iOS as a follow-up
  rather than guess at APNs configuration that wasn't asked for.
- **Actually receiving a push in this environment.** As in the attendance
  work, there is no way to run the compiled app or a device build from this
  session — no preview server, no simulator with Firebase configured. Every
  piece of this can be typechecked/linted/built (`expo export`), but "a real
  push arrives and taps correctly" can only be verified on an actual EAS
  dev-client build on a physical Android device, which needs doing outside
  this session.

## Decisions (resolved)

1. **`google-services.json` coverage** — the file provided has one
   `client[]` entry, `com.cyfamod.student` (production only). Registered
   at repo root, gitignored (`google-services.json`), referenced from
   `app.config.ts`'s `android.googleServicesFile`. Option **(a)** was
   chosen: the `.dev`/`.preview` Android apps have been registered in the
   same Firebase project (`easlow-e5eef`) — an updated file covering all
   three will replace this one before a dev/preview native build is made.
   **Because the file is read at native build time, not JS runtime, no
   environment gating belongs in the code** — the same registration logic
   runs unconditionally on every build profile; it's a rebuild (EAS or
   local) that makes a given profile's config actually current, not a
   runtime check. Confirmed: testing the `development` profile requires
   rebuilding the dev client (`eas build --profile development-student` or
   a local build) rather than just `expo start` against the existing
   installed client, since that binary predates the Firebase registration.
2. **Backend push delivery** (`FIREBASE_NOTIFICATIONS_ENABLED`) — not yet
   confirmed. Still worth checking before a testing cycle is spent on what
   might be a server config gap rather than a client bug; not a blocker for
   writing the client code, since registration and the in-app notification
   list work independently of whether push delivery is actually enabled
   server-side.
3. **Bell/badge placement** — proceeding with the dashboard header as
   planned; revisit if a specific design surfaces later.

## Release records

Both apps get a record — not an open question, this is settled by precedent
already in this repo (`docs/releases/student/v1.2.2-b11-20260810.md` was
written as a no-change record when a Staff-only change touched no Student
code at all). This plan's `useLogout` change lands in
`src/features/auth/hooks.ts`, which is shared between apps even though the
new branch is gated on `role === "student"` and behaviorally inert for
staff — AGENTS.md's rule is explicit that shared-code changes get a record
in both apps regardless. Staff's record will say plainly that nothing
user-facing changed and why.
