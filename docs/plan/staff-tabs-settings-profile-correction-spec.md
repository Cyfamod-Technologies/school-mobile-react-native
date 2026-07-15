# Staff Tabs And Settings Profile Correction Spec

## Purpose

This document corrects the tab and profile-routing direction from
`staff-student-ui-alignment-spec.md`.

The staff app should keep the **Students** tab. The **More** route is still not
needed, but **Profile** should not be a bottom tab. Staff profile access should
live inside **Settings** as a tappable profile card, and that card should open a
detailed profile view with a back button to Settings.

This spec supersedes the tab/profile portions of
`staff-student-ui-alignment-spec.md`.

## Correct Staff Tab Order

The staff bottom tab bar should use the same floating visual style as the
student app, but with these tabs in this exact order:

- Dashboard
- Results
- Students
- Assignments
- Settings

Route mapping:

- `src/routes/staff/(tabs)/index.tsx` -> `Dashboard`
- `src/routes/staff/(tabs)/results/index.tsx` -> `Results`
- `src/routes/staff/(tabs)/students/index.tsx` -> `Students`
- `src/routes/staff/(tabs)/assignment.tsx` -> `Assignments`
- `src/routes/staff/(tabs)/settings.tsx` -> `Settings`

Important corrections:

- Do not remove the Students tab.
- Do not keep a More tab.
- Do not keep Profile as a bottom tab.
- If `src/routes/staff/(tabs)/profile.tsx` remains, it should be hidden from the tab
  bar and opened from Settings, or moved under a Settings stack.

## Students Tab Requirements

The Students tab should remain visible because staff need direct access to
student lists and student details.

Update the Students UI to match the student app's visual system:

- Muted page background.
- Floating-tab-safe bottom padding.
- Large, confident page title.
- Rounded filter/search surfaces.
- Rounded list rows/cards using the same radius and spacing language as the
  student dashboard/profile cards.
- Existing data and behavior should remain:
  - Search students.
  - Filter by session, class, and class arm.
  - Open student detail route.
  - Show status badges.

Student detail routes can remain under:

- `src/routes/staff/(tabs)/students/[admissionNumber].tsx`

The student detail page should also be restyled toward the same rounded,
muted-background UI language when touched.

## Settings Requirements

Settings should mirror the student Settings page structure while becoming the
staff account hub.

Use:

- Muted page background.
- Title: `Settings`.
- Rounded `Account` card.
- Staff profile card at the top of the Account section.
- Session row.
- Optional appearance/theme row if the feature flag is enabled.
- Logout card at the bottom with the same destructive button treatment as the
  student app.

## Staff Profile Card In Settings

Add a tappable profile card container inside Settings.

The card should show:

- Avatar or initials.
- Staff first name and last name where possible.
- Email or role as supporting text.
- A chevron or clear affordance that it opens details.

Name handling:

- Use `profile.name` from `StaffProfile`.
- Derive first and last name from the full name for display.
- If only one name is present, show that name.
- If no name is available, fall back to `Staff`.

Interaction:

- Tapping the profile card opens the staff profile detail view.
- The profile card should use the same rounded card/row style as the student
  Profile and Settings screens.

Recommended route:

- Keep `src/routes/staff/(tabs)/profile.tsx` as a hidden tab screen with
  `options={{ href: null }}` in the staff tab layout, then navigate to it from
  Settings.

Alternative route:

- Create a settings stack and move the detail view to
  `src/routes/staff/(tabs)/settings/profile.tsx`.

Recommended MVP: hidden `profile` tab route, because it is the smallest change
from the current file structure.

## Staff Profile Detail Requirements

The profile detail view should mirror the student Profile component UI, adapted
for staff data.

Required layout:

- Muted page background.
- A top back button that returns to Settings.
- Centered avatar/initials header.
- Staff name as the main title.
- Staff email or role as supporting text.
- Large rounded `Personal info` card.
- Rounded muted info rows with icons.
- Edit mode in the same card layout.
- Save button styled like the student profile primary action.

Back behavior:

- Back button should return to Settings.
- Use `router.back()` if the page is only opened from Settings.
- Use `router.replace("./settings")` or the appropriate typed route if a
  deterministic return to Settings is preferred.

Staff fields:

- Full name.
- Email.
- Phone.
- Gender.
- Address.
- Qualifications.
- Employment start date.
- Role.

Profile editing:

- Staff profile edits can continue using `useUpdateStaffProfile`.
- Do not use the student's approval banner unless staff edits are moved to an
  approval workflow.
- Password change can either stay in the profile detail view or move to
  Settings. For closer student parity, Settings should own account/session
  actions, while Profile owns staff bio-data.

## Assignments Requirements

The Assignments tab should remain direct and visible.

Mirror the student Assignment page:

- Muted page background.
- Centered rounded card.
- Icon tile.
- Title: `Assignments Coming Soon`.
- Staff-specific message:
  `Assigned class work and tasks will appear here once this feature is
available.`

Do not add fake assignment data.

## Dashboard Requirements

The Dashboard can still follow the student-style dashboard direction from the
previous spec:

- Greeting header.
- Avatar or initials.
- Orange gradient summary cards.
- Assigned classes/subjects section.
- Dark quick-action card.

Update the avatar/profile interaction:

- If the dashboard avatar is tappable, it should open the same profile detail
  view that Settings opens.
- The profile detail view should still have a back button. If opened from
  Dashboard, back should return to Dashboard; if opened from Settings, back
  should return to Settings.

## Implementation Checklist

1. Update `src/routes/staff/(tabs)/_layout.tsx`.
   - Visible tabs in order: Dashboard, Results, Students, Assignments,
     Settings.
   - Remove More from visible tabs.
   - Hide Profile from the tab bar if keeping `src/routes/staff/(tabs)/profile.tsx`.

2. Update `src/routes/staff/(tabs)/settings.tsx`.
   - Add a tappable profile card in the Account card.
   - Show avatar/initials, first/last name, and supporting email or role.
   - Navigate to the profile detail view on press.
   - Keep session, theme, and logout UI aligned with the student Settings
     screen.

3. Update `src/routes/staff/(tabs)/profile.tsx`.
   - Treat it as a detail page opened from Settings, not a visible tab.
   - Add a back button.
   - Keep the student Profile visual structure.
   - Use staff fields and `useUpdateStaffProfile`.

4. Update `src/routes/staff/(tabs)/students/index.tsx`.
   - Keep it as a visible tab.
   - Restyle toward the student app's rounded muted-background UI.
   - Preserve search/filter/detail behavior.

5. Update `src/routes/staff/(tabs)/assignment.tsx`.
   - Keep it as a visible tab.
   - Mirror the student Assignment empty state.

6. Remove or ignore the old More route.
   - `src/routes/staff/(tabs)/more` is not part of the corrected navigation.
   - Only delete files after confirming no route imports or navigation calls
     still depend on them.

7. Verify navigation.
   - Staff tabs show Dashboard, Results, Students, Assignments, Settings.
   - Students is visible in the bottom tab bar.
   - Profile is not visible in the bottom tab bar.
   - Settings profile card opens profile detail.
   - Profile back button returns correctly.
   - Dashboard quick action opens Results.

8. Run checks.
   - `npm run format:check`
   - `npm run lint`
   - `npm run typecheck`
   - `npm run build`

## Open Questions

- Should password change live in Settings or in the profile detail page?
- Should dashboard avatar open profile detail, or should profile only be opened
  from Settings?
- Should the staff profile route stay as a hidden tab route, or move into a
  nested Settings stack later?
