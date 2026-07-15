# Staff Alignment, Profile Back, And iOS Input Fix Spec

## Purpose

Fix three polish issues in the staff app:

- Students filter and assigned-class card alignment.
- Staff profile back button behavior.
- iOS-only input text vertical alignment.

This document is implementation-facing and should be used together with
`staff-tabs-settings-profile-correction-spec.md`.

## Relevant Files

- `src/routes/staff/(tabs)/students/index.tsx`
- `src/routes/staff/(tabs)/index.tsx`
- `src/routes/staff/(tabs)/settings.tsx`
- `src/routes/staff/(tabs)/profile.tsx`
- `src/routes/staff/(tabs)/_layout.tsx`
- `src/components/ui/input.tsx`
- `src/components/forms/form-field.tsx`
- `src/components/ui/select.tsx`

## Issue 1: Students Filter Alignment

The Students screen filter card currently looks visually cramped on smaller
mobile widths.

Observed problems from the screenshot:

- The filter card is generally aligned with the student-style rounded UI, but
  the select controls do not have enough horizontal room.
- `2024/2025` wraps into two lines.
- `All Classes` wraps into two lines.
- The three select controls feel uneven and crowded.
- Labels are okay, but the controls below them should be easier to scan.

### Requirements

Keep Students as a visible bottom tab.

Update the Students filter section so it remains polished on narrow devices:

- Keep the large `Students` title and subtitle.
- Keep the rounded white filter card.
- Keep search at the top of the card.
- Prevent select values from wrapping awkwardly.
- Use a responsive layout rather than forcing three equal columns on every
  width.

Recommended layout:

- Search input occupies full width.
- First row: Session and Class as two columns.
- Second row: Class Arm as full width, or use two columns only when screen
  width is wide enough.

Alternative acceptable layout:

- Stack all three selects vertically on compact widths.
- Use two or three columns only on wider screens.

Text behavior:

- Select trigger text should use `numberOfLines={1}`.
- Long selected values can shrink slightly or truncate with ellipsis.
- Avoid line breaks inside select values.

### Select Component Consideration

If wrapping is caused by `src/components/ui/select.tsx`, update the select value
text instead of applying one-off fixes everywhere:

- Add `numberOfLines={1}` to the selected value text.
- Consider `ellipsizeMode="tail"`.
- Keep the chevron fixed-width so the text cannot collide with it.
- Consider a stable `minHeight` for the trigger.

### Acceptance Criteria

- On iPhone-width screens, `2024/2025` and `All Classes` no longer wrap.
- Filter controls align cleanly inside the card.
- Search, filters, result count, and student rows still work.
- No regression to the student app or auth selects.

## Issue 2: Assigned Classes Card Alignment

The Assigned classes card is close to the target style but needs refinement.

Observed problems from the screenshot:

- The card content is readable, but spacing can become uneven when subject
  names wrap or when rows contain different subject counts.
- Subject labels are shown as plain text inside muted class containers.
- There should be more consistent rhythm between class title, session, and
  subjects.

### Requirements

Update the assigned classes section on the staff dashboard:

- Keep the large rounded white card.
- Keep title `Assigned classes`.
- Keep count badge, e.g. `4 total`.
- Keep subtitle `Classes and subjects currently assigned to you.`
- Keep one rounded muted container per assigned class.
- Preserve current data: class name, arm, session, and all subjects.

Recommended row layout:

- Top row:
  - Left: class and arm, e.g. `SS 2 A`.
  - Right: session, e.g. `2024/2025`.
- Subjects:
  - Use wrapped chips, or plain text with consistent row/column spacing.
  - Prefer chips if the visual matches the student assigned-subjects section.
- Use stable padding and gaps so cards with one subject and cards with many
  subjects still feel related.

### Acceptance Criteria

- Class title and session align consistently in every class item.
- Subject names wrap cleanly without crowding.
- Card remains readable on narrow screens.
- Existing dashboard summary and quick action remain intact.

## Issue 3: Profile Back Button

The staff profile detail page has a back button, but tapping it currently
returns to the Dashboard instead of the page that opened it.

Current likely cause:

- `src/routes/staff/(tabs)/profile.tsx` is registered as a hidden `Tabs.Screen`.
- Opening profile from Settings with `router.push("./profile")` enters another
  tab route, not a normal detail route.
- In this shape, `router.back()` can fall back to the tab navigator's default
  route, which is Dashboard.

### Requirements

Back should return to the previous staff page:

- If profile was opened from Settings, back returns to Settings.
- If profile was opened from Dashboard avatar, back returns to Dashboard.
- If profile is opened from another future location, back should return there.

### Recommended Fix

Use explicit return routing for the profile detail page.

Settings profile card:

- Navigate to profile with a return target, for example:

```ts
router.push({
  pathname: "/profile",
  params: { returnTo: "settings" },
} as Parameters<typeof router.push>[0]);
```

Dashboard avatar, if tappable:

```ts
router.push({
  pathname: "/profile",
  params: { returnTo: "dashboard" },
} as Parameters<typeof router.push>[0]);
```

Profile back button:

- Read `returnTo` from local search params.
- Route deterministically:
  - `settings` -> `router.replace("./settings")` or the typed equivalent.
  - `dashboard` -> `router.replace("./")` or the typed equivalent.
- If `returnTo` is missing, use `router.back()` only when a back entry exists;
  otherwise replace to Settings as the safest account-hub fallback.

### Preferred Navigation Shape

Longer term, move profile detail out of the tab navigator:

- Keep visible tabs: Dashboard, Results, Students, Assignments, Settings.
- Put profile detail in a stack route instead of a hidden tab route.
- This makes it behave like a detail page rather than a tab destination.

If keeping `src/routes/staff/(tabs)/profile.tsx` as a hidden tab route for MVP, use the
explicit `returnTo` approach above.

### Acceptance Criteria

- Settings -> profile -> back returns to Settings.
- Dashboard avatar -> profile -> back returns to Dashboard.
- Back never unexpectedly redirects to Dashboard when profile was opened from
  Settings.
- Android hardware back behavior remains acceptable.

## Issue 4: iOS Input Vertical Alignment

The input text is not vertically centered on iOS. The screenshot shows the text
and cursor sitting visually off-center inside a rounded input.

Current likely cause in `src/components/ui/input.tsx`:

- The outer input container uses `items-center` and `min-h-12`.
- The `TextInput` uses `py-0`.
- iOS applies text metrics differently from Android.
- The current iOS-only `lineHeight: 20` may not align well with the container
  height and font size.

### Requirements

Fix the shared input component so single-line text is vertically centered on
iOS without breaking Android or multiline inputs.

Recommended approach:

- Give single-line inputs an explicit stable height or min height.
- Use matching `lineHeight` and vertical padding that center text visually on
  iOS.
- Keep multiline inputs top-aligned.
- Avoid relying on Android-only `textAlignVertical` for iOS.

Implementation notes:

- Adjust `inputContainerVariants` and/or `inputTextVariants`.
- Consider separate single-line and multiline text styles.
- For single-line inputs, consider:
  - container `min-h-14` if the visual target is the screenshot height.
  - `TextInput` `height: "100%"` or explicit height.
  - remove `py-0` if it prevents iOS from centering glyphs.
  - iOS-specific `paddingTop`/`paddingBottom` only if necessary.
- Keep auth inputs visually unchanged or verify them after the shared change.

### Acceptance Criteria

- On iOS, text and cursor appear vertically centered in:
  - staff profile form fields.
  - student profile form fields.
  - auth form fields.
- Multiline inputs remain top-aligned.
- Android inputs do not regress.
- Placeholder and entered text align the same way.
- Password fields with end adornments still align correctly.

## Verification Plan

Run checks after implementation:

- `npm run format:check`
- `npm run lint`
- `npm run typecheck`
- `npm run build`

Manual visual checks:

- Staff Students tab on a narrow iOS viewport/device.
- Staff Dashboard assigned classes section.
- Staff Settings -> profile detail -> back.
- Dashboard avatar -> profile detail -> back, if dashboard avatar opens
  profile.
- Staff profile edit form on iOS, especially `Full name`.
- At least one password field with the visibility icon.

## Out Of Scope

- Changing backend data shapes.
- Adding real assignments data.
- Removing the Students tab.
- Replacing the full tab/navigation model beyond what is needed to make
  profile back behavior correct.
