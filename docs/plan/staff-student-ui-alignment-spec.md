# Staff App Student-Style UI Alignment Spec

> Correction: the tab/profile sections in this document are superseded by
> [Staff Tabs And Settings Profile Correction Spec](./staff-tabs-settings-profile-correction-spec.md).
> In the corrected direction, Students remains a visible tab, Profile moves
> under Settings, and More is not used.

## Goal

Update the staff app so it feels visually aligned with the completed student
app while keeping the staff app's own role model and workflows.

The staff app should use the same auth shell and dashboard visual language as
the student app, but it should not show the student/parent login switch. Staff
and admin users should access the same staff build through one email/password
login, and the app should determine the available experience from the signed-in
user details returned by the backend.

## Current Code Context

Relevant student files:

- `src/routes/student/(auth)/login.tsx`
- `src/routes/student/(tabs)/_layout.tsx`
- `src/routes/student/(tabs)/index.tsx`
- `src/routes/student/(tabs)/results.tsx`

Relevant staff files:

- `src/routes/staff/(auth)/login.tsx`
- `src/routes/staff/(tabs)/_layout.tsx`
- `src/routes/staff/(tabs)/index.tsx`
- `src/routes/staff/(tabs)/results/index.tsx`
- `src/routes/staff/(tabs)/students/index.tsx`
- `src/routes/staff/(tabs)/more/index.tsx`
- `src/routes/staff/(tabs)/more/profile.tsx`
- `src/routes/staff/(tabs)/more/settings.tsx`
- `src/features/auth/api.ts`
- `src/features/auth/hooks.ts`
- `src/features/auth/types.ts`
- `src/features/staff/api.ts`
- `src/features/staff/hooks.ts`
- `src/features/staff/types.ts`
- `src/features/staff/demo-data.ts`

Current observations:

- Student auth already uses the shared `AuthShell`, logo, auth-form field
  variant, and a polished card-on-gradient layout.
- Staff auth also uses `AuthShell`, but includes a "Keep me logged in"
  checkbox and generic copy that does not match the simplified student auth
  experience.
- Student dashboard uses a muted background, greeting header, circular avatar,
  orange gradient summary tiles, a rounded white assigned-subjects card, and a
  dark quick-action card.
- Staff dashboard already has useful data: current session, current term,
  assigned classes count, subjects count, profile, and assigned
  classes/subjects.
- Staff dashboard UI is currently more generic: small stat cards, a profile
  card, and an assigned classes card.
- Student tabs use a floating rounded tab bar. Staff tabs currently use
  `createTabScreenOptions`, which renders a more standard bottom tab bar and a
  different tab structure.
- Staff currently has Profile and Settings nested under a `more` route, but
  the target staff tab model does not include More.
- Staff Results already exists at `src/routes/staff/(tabs)/results/index.tsx`, so the
  dashboard quick action can route to the Results tab without introducing a new
  destination.

## Auth Requirements

### Staff/Admin Login

Use a single login form for all staff-app users:

- Email.
- Password.
- Forgot password link.
- Login button.
- Demo login button when demo mode is enabled.

Do not add a segmented switch. The student app needs a Student/Parent switch
because both roles use different login identifiers and flows. The staff app
should not ask users to choose Staff or Admin manually.

Recommended copy:

- Subtitle: `Sign in with your staff account`
- Button: `Login`

Remove or defer the current `Keep me logged in` checkbox unless there is a real
persistence behavior behind it. Token persistence already exists through secure
storage.

### Role Detection

After login, role should come from authenticated user details, not from a login
screen switch.

Needed type/API updates:

- Extend `User` in `src/features/auth/types.ts` with role/permissions fields
  once the backend shape is known.
- Candidate shape:

```ts
export type StaffAccountRole = "staff" | "admin";

export interface User {
  email: string;
  full_name?: string;
  role?: StaffAccountRole | string;
  permissions?: string[];
  children?: StudentSummary[];
}
```

- Keep `UserRole = "student" | "parent"` scoped to the student app's local
  switch behavior, or rename it if staff/admin persistence is later needed.
- Use `/auth/me` or the staff dashboard profile response to determine whether
  the signed-in user is staff or admin.

Open backend decision:

- Confirm whether staff/admin role is returned by `/auth/signin`, `/auth/me`,
  `/staff/dashboard`, or another endpoint.

## Staff Dashboard UI Requirements

The staff home page should preserve the same information currently shown, but
present it in the student dashboard style.

### Page Shell

Update `src/routes/staff/(tabs)/index.tsx` to use:

- `<Screen className="bg-muted">`
- Larger bottom padding so content clears the floating tab bar.
- `contentContainerStyle` spacing similar to student dashboard.

### Header

Replace the generic `Home` header with a personalized header:

- `Hello, {firstName}`
- Supporting text such as `Here is your teaching snapshot.`
- Circular avatar using `Avater` with staff profile name.
- Avatar press target should route to the staff profile screen:
  `/(tabs)/profile` or the equivalent direct staff profile tab route.

For admin accounts, copy can remain neutral:

- `Here is your school operations snapshot.`

### Summary Tiles

Create a staff version of the student `SummaryCard` pattern:

- Orange `LinearGradient` background.
- Rounded `[28px]` tile radius.
- Icon container with translucent white background.
- Uppercase label.
- Bold value.
- Two-column wrapping layout.
- Skeletons matching tile dimensions.

Staff tiles should show the current data:

- Current session: `data.currentSession`
- Current term: `data.currentTerm`
- Assigned classes: `data.assignedClassesCount`
- Subjects: `data.subjectsCount`
- Role: `data.profile.role`

If role text is too long, use `numberOfLines` and `adjustsFontSizeToFit`.

### Assigned Classes And Subjects

Replace the current generic assigned classes card with a student-style large
rounded card:

- Title: `Assigned classes`
- Count badge: `{data.assignedClassesCount} total`
- Subtitle: `Classes and subjects currently assigned to you.`
- For each class, show a compact row or section:
  - Class and arm, e.g. `SS 2 A`
  - Session
  - Subject chips using existing `Badge` or a local chip matching the student
    subject chip style.

This section should preserve all information from the current dashboard's
`data.classes` rendering.

### Profile Summary

The current dashboard shows name, email, and role in a dedicated Teacher
profile card. Keep this information visible, but it can be integrated more
lightly to avoid duplicating the header:

- Option A: Keep a rounded white `Profile summary` card below assigned classes.
- Option B: Put email and role as small metadata in the header area.

Recommended MVP: keep a `Profile summary` card, because it preserves the
current visible information with minimal risk.

### Quick Action

Add the same style quick-action card used on the student home page:

- Dark foreground background.
- Title: `Quick action`
- Body: `Enter or update student results for your assigned classes.`
- Button: `Open Results`
- Icon: `document-text-outline`
- Action: navigate to the staff Results tab.

Implementation detail:

- From staff dashboard, use `router.push("./results")` if it correctly lands
  on the Results tab.
- If nested navigation requires the tab root explicitly, use
  `router.push("/results" as Parameters<typeof router.push>[0])` or the
  project's established typed route workaround after verifying Expo Router's
  path resolution for the staff app.

## Staff Tab Bar Requirements

To match the student app screenshot, update `src/routes/staff/(tabs)/_layout.tsx` to
use the same floating rounded tab bar style as `src/routes/student/(tabs)/_layout.tsx`.

The staff app must use these bottom tabs in this exact order:

- Dashboard
- Results
- Assignments
- Profile
- Settings

Recommended route mapping:

- `index` -> `Dashboard`
- `results` -> `Results`
- `assignment` or `assignments` -> `Assignments`
- `profile` -> `Profile`
- `settings` -> `Settings`

This requires removing `Students` and `More` from the visible staff tab bar.
Existing student-management screens can remain available through dashboard
cards, profile/settings actions, or future role-based admin routes, but they
should not be visible as bottom tabs in this pass.

The staff `more` route is not needed in the target navigation and should not be
kept as a visible or hidden navigation dependency for Profile and Settings.
Move the useful Profile and Settings page code into direct tab routes, then
delete or stop routing through the old More stack:

- `src/routes/staff/(tabs)/more/profile.tsx` -> `src/routes/staff/(tabs)/profile.tsx`
- `src/routes/staff/(tabs)/more/settings.tsx` -> `src/routes/staff/(tabs)/settings.tsx`
- Remove `src/routes/staff/(tabs)/more/index.tsx` and
  `src/routes/staff/(tabs)/more/_layout.tsx` once nothing imports or navigates to
  them.

Add an assignments tab route if it does not already exist:

- `src/routes/staff/(tabs)/assignment.tsx` or `src/routes/staff/(tabs)/assignments.tsx`

Use the singular/plural route name that best matches the existing student app
convention. The visible tab label should be `Assignments`.

## Staff Assignments, Profile, And Settings Requirements

The staff Assignments, Profile, and Settings pages should mirror the student
app's equivalent pages in structure and visual language, adjusted only for staff
content.

Relevant student reference files:

- `src/routes/student/(tabs)/assignment.tsx`
- `src/routes/student/(tabs)/profile.tsx`
- `src/routes/student/(tabs)/settings.tsx`

### Assignments

Create a direct staff Assignments tab route with the same empty-state treatment
as the student Assignment page:

- Muted page background.
- Floating-tab-safe bottom padding.
- Centered rounded card.
- Icon tile.
- Title: `Assignments Coming Soon`
- Staff-focused message, for example:
  `Assigned class work and tasks will appear here once this feature is
available.`

Do not add placeholder assignment data unless a real staff assignments API is
available.

### Profile

Create a direct staff Profile tab route that mirrors the student Profile screen:

- Muted page background.
- Centered avatar/header area.
- Large rounded `Personal info` card.
- Rounded muted info rows with icons.
- Edit mode in the same card layout.
- Staff fields from `StaffProfile`, including name, email, phone, gender,
  address, qualifications, employment start date, and role where appropriate.

Staff profile edits currently apply directly through `useUpdateStaffProfile`.
Do not show the student's `Awaiting admin approval` pattern unless staff edits
also move to an approval flow.

### Settings

Create a direct staff Settings tab route that mirrors the student Settings
screen:

- Muted page background.
- Title: `Settings`.
- Rounded `Account` card with rows for Profile and Session.
- Logout card at the bottom with the same destructive logout treatment.
- Staff-specific copy, for example:
  - Profile row: `Manage your staff bio-data from the Profile tab.`
  - Session row: `You are signed in on this device.`

Settings should not live under a More menu.

## Staff/Admin Role-Based View Requirements

The first pass should not build a full admin dashboard. It should make the
staff dashboard role-aware without breaking the current staff view.

Minimum behavior:

- Staff/teacher users see the current staff data in the new student-style UI.
- Admin users can sign in through the same form.
- Admin users should see role-appropriate copy and should not see misleading
  "assigned to you" language if their dashboard data is school-wide.

Needed data decisions:

- Are admin users returned by the same `StaffDashboard` shape?
- Should admin dashboard counts mean assigned counts or school-wide counts?
- Should admins use the same five visible tabs, or should admin-only screens be
  reached from Dashboard/Settings until a separate admin tab model is planned?

Recommended MVP copy behavior:

- If `profile.role` includes `admin`, use:
  - Header subtitle: `Here is your school operations snapshot.`
  - Classes section subtitle: `Classes and subjects currently available.`
  - Quick action body: `Open result tools for student records.`
- Otherwise use staff/teacher copy.

## Component Reuse Opportunities

To avoid duplicating student dashboard styling, consider extracting shared
dashboard primitives after the staff UI is working:

- `DashboardSummaryCard`
- `DashboardChip`
- `DashboardQuickActionCard`
- Floating tab screen options helper

Recommended order:

1. Implement staff UI directly in `src/routes/staff/(tabs)/index.tsx` using the
   student patterns.
2. If duplication is noticeable and stable, extract shared components into
   `src/components/dashboard/`.
3. Update student dashboard to use extracted components only if the extraction
   is low-risk.

Do not refactor the student dashboard as part of the first staff UI pass unless
needed.

## Implementation Checklist

1. Update `src/routes/staff/(auth)/login.tsx`.
   - Remove the unused/unsupported keep-logged-in UI.
   - Keep one email/password form.
   - Align subtitle and spacing with the student auth screen.

2. Update staff auth/user typing.
   - Add staff/admin role fields when backend response shape is confirmed.
   - Avoid adding a staff/admin manual switch.

3. Update `src/routes/staff/(tabs)/_layout.tsx`.
   - Use the floating rounded tab bar style from the student tab layout.
   - Set the visible tabs, in order, to Dashboard, Results, Assignments,
     Profile, Settings.
   - Remove Students and More from the visible tab bar.
   - Do not keep More as the path for Profile or Settings.

4. Update `src/routes/staff/(tabs)/index.tsx`.
   - Use muted background and student-style spacing.
   - Add personalized header and avatar.
   - Replace generic stat cards with orange gradient summary tiles.
   - Restyle assigned classes/subjects into a large rounded white section.
   - Keep profile details visible.
   - Add a dark quick-action card that opens Results.

5. Update demo data if needed.
   - Add admin-like sample data only if demo mode needs to show admin copy.
   - Keep current staff demo data working.

6. Add or move direct staff tab screens.
   - Add Assignments as a direct tab screen mirroring the student Assignment
     page.
   - Move Profile from the More stack into a direct Profile tab screen and
     mirror the student Profile UI.
   - Move Settings from the More stack into a direct Settings tab screen and
     mirror the student Settings UI.
   - Remove the More stack once direct routes are wired.

7. Verify navigation.
   - Login routes to staff tabs.
   - Avatar opens staff profile.
   - Quick action opens Results.
   - Assignments, Profile, and Settings open as direct tabs.
   - Tab presses reset to tab roots as expected.

8. Run checks.
   - `npm run format:check`
   - `npm run lint`
   - `npm run typecheck`
   - `npm run build`

## Out Of Scope

- Full admin dashboard.
- Admin-only setup flows.
- Staff management.
- Role and permission editor.
- Backend endpoint design beyond documenting the needed response fields.
- Reworking the completed student app UI.

## Open Questions

- What exact roles can log into the staff app: `staff`, `teacher`, `admin`,
  `super_admin`, or something else?
- Which endpoint is the source of truth for staff/admin role and permissions?
- Should admin users share the same four tabs in this phase?
- Should the staff quick action always open Results, or should admins get a
  different primary action?
- Should the Assignments route file use `assignment.tsx` for consistency with
  the student app route, or `assignments.tsx` for consistency with the visible
  tab label?
