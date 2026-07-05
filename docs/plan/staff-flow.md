# Staff Flow

This plan focuses on the staff experience after login. Auth is already
acceptable for now, so this document starts from what staff should be able to do
inside the app.

## Planning goal

The staff app should help teachers and school staff complete frequent academic
work quickly, especially work tied to assigned classes, class arms, subjects,
students, attendance, and results.

Admin-only work should be planned separately later. This file is for staff flow,
not the full admin system.

## Staff home plan

The staff home screen should answer:

- What classes or class arms am I assigned to?
- What subjects am I responsible for?
- What work needs my attention today?
- What actions can I take from my role?

Recommended sections:

- Staff profile summary.
- Assigned classes summary.
- Assigned subjects summary.
- Pending tasks.
- Quick actions.

## Core staff features

The first staff plan should cover:

- **Assigned classes** — view class and class arm assignments.
- **Assigned subjects** — view subjects connected to each class.
- **Student roster** — view students in an assigned class.
- **Attendance** — mark or review attendance where permitted.
- **Score entry** — enter or update scores where permitted.
- **Result submission** — submit scores/results for review or publishing.
- **Profile** — view staff bio-data and role information.

## Assigned classes flow

1. Staff opens **Classes**.
2. App shows assigned classes and class arms.
3. Staff selects a class.
4. App shows class details, subjects, and student roster.
5. Staff selects an action such as attendance, scores, or subject details.

## Attendance flow

1. Staff selects class, class arm, date, and subject if attendance is
   subject-based.
2. App loads the student roster.
3. Staff marks each student.
4. App shows unsaved changes clearly.
5. Staff reviews and submits.
6. App confirms saved attendance.

Open decision: should attendance be class-level, subject-level, or both?

## Score entry flow

1. Staff selects class, class arm, subject, session, term, and assessment type.
2. App loads the eligible student list.
3. Staff enters scores.
4. App validates score ranges.
5. Staff saves draft or submits.
6. App shows submission status.

Open decision: can staff publish directly, or should admin approve first?

## Suggested staff navigation

Recommended post-login navigation:

- **Home** — assigned work summary and pending tasks.
- **Classes** — assigned classes, class arms, rosters, and class actions.
- **Subjects** — assigned subjects and subject-specific actions.
- **Tasks** — attendance, score drafts, submissions, and returned work.
- **Profile** — staff profile, settings, app info, logout.

## Not planned yet

These should wait for admin planning:

- Full school setup.
- Class creation.
- Subject creation.
- Staff management.
- Student admission.
- Fee setup.
- Role and permission management.
- Result publishing rules.

## Open questions

- Which roles count as staff in the first app release?
- What actions can each staff role perform?
- Are attendance and score entry available offline?
- Can teachers edit submitted scores?
- What approval states should score/result submission support?
- Does every staff member have assigned classes, assigned subjects, or both?
