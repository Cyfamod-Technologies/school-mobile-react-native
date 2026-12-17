# Product Flow Plans

This folder captures mobile app flow planning before implementation. Use these
docs to agree on product scope, navigation, role boundaries, and MVP sequencing.

## App packaging direction

The long-term product direction is **2 shipped apps**:

- **Parent + Student app** — one app for household users. Students and parents
  have different permissions and entry points, but share the same install.
- **Staff + Admin app** — one app for school operators. Teachers, staff, and
  admins share the same install, with role-based navigation and actions.

For now, planning is focused on the **student** and **staff** experiences after
login. Auth is considered acceptable in its current flow and is intentionally
out of scope for these planning docs.

## Current planning docs

- [Student Flow](./student-flow.md)
- [Staff Flow](./staff-flow.md)
- [Staff App Student-Style UI Alignment Spec](./staff-student-ui-alignment-spec.md)
- [Staff Tabs And Settings Profile Correction Spec](./staff-tabs-settings-profile-correction-spec.md)
- [Staff Alignment, Profile Back, And iOS Input Fix Spec](./staff-alignment-back-input-fix-spec.md)
- [Staff Student Detail Read-Only Spec](./staff-student-detail-readonly-spec.md)
- [App Update Detection Spec](./app-update-detection-spec.md) — why the update
  modal never fires, and the options for fixing it (decision pending)
- [Student In-App Result Viewer Spec](./student-in-app-result-viewer-spec.md) —
  view results in the app instead of only downloading them (proposed)
