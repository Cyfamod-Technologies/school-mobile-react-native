# Student App — Planned Features

This is a feature spec for the **student** app (`src/student`), derived from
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

## Quick actions

The reference dashboard surfaces two primary actions prominently: **Update
Bio-data** and **View Results**. The student app's home/dashboard should
keep this "two clear things to do" simplicity rather than growing into a
dense multi-widget dashboard — students are 12–18 and the app should stay
easy to scan.

## What this needs (not yet in the codebase)

Everything above needs a real backend contract before it can be built. Once
endpoints exist, this should become a `src/features/student/` module
following the existing `src/features/<domain>` pattern (see
[architecture.md](architecture.md) and [code-style.md](code-style.md)):

- `api.ts` — service calls (profile, subjects, results).
- `hooks.ts` — TanStack Query hooks (`useGetStudentProfile`,
  `useGetSubjects`, `useGetResults`, etc.), with query keys added to
  `src/lib/utils/query-keys.ts`.
- `types.ts` — response/domain types for profile, subject, and result
  records.
- `schemas.ts` — Zod schemas for whichever bio-data fields become editable.

Until then, `src/student/(tabs)/index.tsx` stays a styled placeholder (see
[folder-structure.md](folder-structure.md)) rather than a dashboard wired to
fake data.
