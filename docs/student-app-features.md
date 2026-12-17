# Student App — Planned Features

This is a feature spec for the **student** app (`src/routes/student`), derived from
reviewing a reference school-management product's student dashboard. It
describes what the mobile app should eventually support — it is not an
implementation guide, and none of this is built yet. The reference's visual
design and its "school™" branding were not copied; only the underlying
information architecture (what a student needs to see and do) is captured
here.

Students authenticate with an **admission number + password**, not email —
see [architecture.md](architecture.md#routing) and
[code-style.md](code-style.md) for the current auth implementation. Nothing
below assumes email is available for a student.

## Profile / Bio-data

A read view (and a limited edit view) of the student's own record:

- Admission number, full name, session, term, class, and class arm.
- Profile photo.
- "Update Bio-data" as an explicit action separate from the main profile
  view, matching the reference's "view first, edit deliberately" pattern —
  most bio-data (admission number, class, class arm) should likely be
  read-only from the student's side, with only a small set of fields
  (contact info, photo) actually editable. Which fields are editable is a
  backend/policy decision, not a UI one — flag it for the API contract.

## Subjects

A list of subjects assigned to the student's current class for the active
session/term (the reference shows this as a large tag/chip list, e.g.
"Chemistry", "Government", "Biology"). This is read-only from the student's
side — subject assignment happens on the staff/admin side.

## Results

A results view scoped to the student's own record:

- Per-term, per-session results.
- Likely needs a session/term switcher once historical results exist, not
  just the current term.
- Read-only; no student-side editing of results.
- **View Result** opens the PDF in an in-app viewer (zoom, page through,
  Download and Share). **Download Result** saves it to Downloads (Android) or
  Files → On My iPhone (iOS). Both reuse one fetch, so one result costs one
  PIN use — see
  [Student In-App Result Viewer Spec](./plan/student-in-app-result-viewer-spec.md).

## Quick actions

The reference dashboard surfaces two primary actions prominently: **Update
Bio-data** and **View Results**. The student app's home/dashboard should
keep this "two clear things to do" simplicity rather than growing into a
dense multi-widget dashboard — students are 12–18 and the app should stay
easy to scan.

## What this needs (partially stubbed for demo purposes)

A `src/features/student/` module now exists (`api.ts`, `demo-data.ts`,
`hooks.ts`, `types.ts`), but it's **demo-mode only** — `getDashboard()`
returns fixture data from `demo-data.ts` when `EXPO_PUBLIC_DEMO_MODE=true`
(see [setup.md](setup.md#demo-mode)) and otherwise throws, since there's no
real backend yet. `src/routes/student/(tabs)/index.tsx` renders this fixture data
in demo mode and falls back to a styled placeholder otherwise.

Results aren't part of the demo fixture yet (only profile + subjects). Once
a real backend contract exists, extend the same module rather than
restructuring it:

- `api.ts` — add the real axios call to each method (see
  `src/features/auth/api.ts` for the demo-branch pattern to keep), plus a
  `getResults()` call.
- `hooks.ts` — add `useGetResults()` alongside `useGetStudentDashboard()`,
  with query keys added to `src/lib/utils/query-keys.ts`.
- `types.ts` — extend `StudentDashboard` / add result record types.
- `schemas.ts` — add once any bio-data fields become editable.
