# Staff Student Detail Read-Only Spec

## Purpose

Plan the student detail page shown in the staff app when a staff member taps a
student from the Students tab.

This page is **read-only** for staff. Staff can view student information needed
for teaching, class management, and attendance context, but they must not be
able to update student bio-data or academic placement from this screen.

## Current Code Context

Relevant files:

- `src/routes/staff/(tabs)/students/index.tsx`
- `src/routes/staff/(tabs)/students/[admissionNumber].tsx`
- `src/features/staff-students/types.ts`
- `src/features/staff-students/api.ts`
- `src/features/staff-students/hooks.ts`
- `src/features/staff-students/demo-data.ts`

Current detail fields available in `StaffStudentDetail`:

- `admissionNumber`
- `fullName`
- `class`
- `classArm`
- `parentName`
- `session`
- `status`
- `email`
- `phone`
- `address`
- `guardianName`
- `guardianPhone`

## Read-Only Rules

Staff must not be able to update student information from this page.

Do not include:

- Edit buttons.
- Save buttons.
- Form inputs for student fields.
- Image upload controls.
- Approval-request submission.
- Inline editable rows.

Allowed actions:

- Go back to the Students list.
- View student information.
- Navigate to related read-only or workflow pages in the future, such as
  attendance history or assignment records.

Any future correction/update flow should be handled by an admin or through a
separate approved request process, not this read-only staff detail page.

## Page Structure

Use the same visual language as the student app and staff profile detail:

- Muted page background.
- Top back button.
- Centered student identity header.
- Large rounded white cards.
- Rounded muted info rows with icons.
- No editable controls.

Recommended screen order:

1. Back button.
2. Student identity header.
3. Academic summary card.
4. Contact information card.
5. Parent/guardian card.
6. Optional assigned/academic context card when data exists.
7. Optional read-only attendance/status card when data exists.

## Information To Show

### 1. Student Identity Header

Purpose: immediately confirm which student the staff member is viewing.

Show:

- Avatar or initials.
- Full name.
- Admission number.
- Status badge, e.g. `Active` or `Inactive`.

Optional future fields:

- Profile image.
- Gender.
- Date of birth or age, if staff are allowed to view it.

Do not show an edit affordance on the avatar.

### 2. Academic Summary

Purpose: show the student's current academic placement.

Show:

- Current class.
- Class arm.
- Current session.
- Current term, when available.
- Admission number, if not already prominent enough in the header.
- Student status.

Recommended labels:

- `Class`
- `Class arm`
- `Session`
- `Term`
- `Admission number`
- `Status`

Current data supports:

- `class`
- `classArm`
- `session`
- `admissionNumber`
- `status`

Needed future field:

- `term`

### 3. Contact Information

Purpose: give staff school-approved contact context without making it editable.

Show:

- Student email.
- Student phone.
- Address.

Recommended labels:

- `Email`
- `Phone`
- `Address`

Current data supports:

- `email`
- `phone`
- `address`

Privacy note:

- Only show fields that staff are permitted to view. If any contact fields are
  restricted by role later, hide the row rather than showing empty or locked UI.

### 4. Parent / Guardian Information

Purpose: show linked household contact context.

Show:

- Linked parent name.
- Guardian name.
- Guardian phone.

Recommended labels:

- `Linked parent`
- `Guardian`
- `Guardian phone`

Current data supports:

- `parentName`
- `guardianName`
- `guardianPhone`

Display rules:

- If `parentName` is null, show `Not linked`.
- If guardian fields are missing later, show `Not provided`.

### 5. Assigned Subjects Or Class Subjects

Purpose: help staff understand the student's current learning context.

Show when available:

- Subjects assigned to the student's current class and arm.

Recommended layout:

- Rounded card titled `Subjects`.
- Subtitle: `Subjects for the student's current class and arm.`
- Subject chips, matching the student dashboard chip style.
- Count badge, e.g. `8 total`.

Needed future field:

```ts
subjects?: string[];
```

This section should be hidden until the backend or demo data provides subject
data.

### 6. Attendance Snapshot

Purpose: provide quick context without turning the page into an attendance
workflow.

Show when available:

- Attendance percentage.
- Present count.
- Absent count.
- Last attendance date.

Recommended layout:

- Rounded card titled `Attendance`.
- Small metric rows or compact stat cards.
- Optional action later: `View attendance`, leading to a dedicated read-only or
  workflow page.

Needed future field:

```ts
attendanceSummary?: {
  percentage: number;
  presentCount: number;
  absentCount: number;
  lastMarkedAt?: string;
};
```

This section should be hidden until real data exists.

### 7. Notes Or Flags

Purpose: show important read-only school context when provided.

Show when available:

- Medical note indicator.
- Learning support note indicator.
- Administrative flags that staff are allowed to see.

Recommended layout:

- Rounded card titled `Notes`.
- Keep copy concise.
- Avoid exposing sensitive notes unless permissions are explicit.

Needed future field:

```ts
notes?: {
  label: string;
  value: string;
  visibility: "staff" | "admin";
}[];
```

## Data Model Recommendation

Extend `StaffStudentDetail` gradually. Keep current fields working while adding
optional fields for future sections.

Candidate shape:

```ts
export interface StaffStudentDetail extends StaffStudentSummary {
  email: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  term?: string;
  gender?: string;
  dateOfBirth?: string;
  profileImageUrl?: string;
  subjects?: string[];
  attendanceSummary?: {
    percentage: number;
    presentCount: number;
    absentCount: number;
    lastMarkedAt?: string;
  };
  notes?: {
    label: string;
    value: string;
    visibility: "staff" | "admin";
  }[];
}
```

Use optional fields so the UI can hide sections that are not ready.

## UI Requirements

Header:

- Back button at the top.
- Initials/profile image circle.
- Student name.
- Admission number.
- Status badge.

Cards:

- Use `Card` with `rounded-[28px] p-5`.
- Use muted rounded rows for individual fields.
- Keep row labels small and muted.
- Keep values bold enough for scanning.
- Use Ionicons for row icons.

Spacing:

- Use `Screen` with `className="bg-muted"`.
- Use `contentContainerStyle={{ paddingBottom: 128, gap: 22 }}` if the tab bar
  can overlap the page.
- Keep skeleton states visually matched to final cards.

Empty/missing values:

- Use human-readable fallbacks:
  - `Not linked`
  - `Not provided`
  - `Not available`
- Hide whole optional sections when no meaningful data exists.

## Navigation Requirements

From Students list:

- Tapping a student row opens `src/routes/staff/(tabs)/students/[admissionNumber].tsx`.
- The row press should pass the selected student's `admissionNumber` as the
  dynamic route parameter.
- Each list item should remain a clear press target with active feedback.
- Navigation should preserve enough context that the back action returns the
  staff member to the Students tab/list, not Dashboard.
- Back should return to the Students list with current filters preserved where
  possible.

On detail page:

- Use a visible back button.
- Prefer normal stack back behavior inside the `students` stack.
- Do not redirect to Dashboard.

## Acceptance Criteria

- Staff can view student detail from the Students list.
- Tapping any student row in the Students tab routes to that specific student's
  detail page.
- The detail page loads by `admissionNumber`.
- Detail page is read-only.
- No edit/save/form controls appear for student information.
- Page clearly shows identity, academic summary, contact information, and
  parent/guardian information using current data.
- Optional future sections render only when data exists.
- Back returns to the Students list.
- Layout matches the student-style rounded, muted-background UI.

## Results Are Out Of Scope

The staff app already has a Results page. Student result viewing, result entry,
and result status should remain there, not on the student detail page.

Do not add:

- Latest result cards.
- Result history.
- Result status.
- Enter-result or view-result actions.

## Open Questions

- Should staff see student contact information for every role, or only selected
  roles?
- Should staff see date of birth, gender, or medical notes?
- Should attendance summaries appear in the first implementation or wait for
  backend support?
- Should there be a quick action such as `View attendance`, or should this page
  remain purely informational?
