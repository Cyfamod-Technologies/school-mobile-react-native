# Student Flow

This plan covers the student experience after login. Auth is already acceptable
for now, so this document focuses on the screens and actions inside the student
app.

## Bottom navigation

The student app should have bottom navigation with these tabs:

- **Dashboard**
- **Results**
- **Profile**
- **Assignment**

The dashboard is the main page after login.

## Dashboard

The dashboard should give the student a quick summary of their current academic
placement and the main action they are likely to need.

### Academic summary

At the top of the dashboard, the student should see:

- Current session.
- Current term.
- Class.
- Class arm.
- Total subjects.

These should be displayed as clear summary cards so the student can quickly
confirm their current academic context.

### Assigned subjects

The dashboard should include another section showing the list of subjects the
student is assigned to.

Each subject can be shown as a compact item or chip. The section should make it
clear that the subjects belong to the student's current class and class arm.

### Quick action

The dashboard should include a quick action container.

The first quick action should be:

- **View Results**

Tapping **View Results** should take the student to the Results tab/page.

## Results

The Results page should let a student request and download a result after
validating the required details.

### Result request form

The page should show a form with:

- **Session** — select field with:
  - `2023/2024`
  - `2024/2025`
  - `2025/2026`
- **Term** — select field with:
  - `1st`
  - `2nd`
  - `3rd`
- **Result PIN** — text field.

The Result PIN field should show this helper text:

> Get your PIN from the school or portal admin before checking your result.

The form should have a primary button:

- **View Result**

### Validate result flow

1. Student selects a session.
2. Student selects a term.
3. Student enters the result PIN.
4. Student taps **View Result**.
5. App sends a request to validate the selected session, selected term, and
   result PIN.
6. If validation fails, the app shows a clear error and keeps the form visible.
7. If validation succeeds, the app displays a **Download Result** button.

### Download result flow

1. Student taps **Download Result**.
2. App sends a download request for the validated result.
3. App downloads the result returned by the backend.
4. App gives the student feedback that the download completed or failed.

The **Download Result** button should only be visible after the result details
have been successfully validated.

## Profile

The Profile page should show the student's profile information and allow the
student to edit their information, including their profile image.

### Profile view

The student should be able to view:

- Profile image.
- Admission number.
- Full name.
- Current session.
- Current term.
- Class.
- Class arm.
- Any other approved student bio-data fields.

The Profile page should include a settings button in the header/menu area.
Account/session actions should live on a separate Settings page, not directly
inside the Profile content.

### Edit profile flow

1. Student opens the Profile tab.
2. Student taps **Edit**.
3. App opens an editable profile form.
4. Student updates allowed profile fields.
5. Student can change or upload a profile image.
6. Student submits the form.
7. App saves the updated profile information.
8. App returns to the profile view or shows a success state.

Some academic fields may be visible but not editable if they are controlled by
the school, such as session, term, class, class arm, and admission number.

### Settings and logout flow

1. Student opens the Profile tab.
2. Student taps the settings button.
3. App opens the standalone Settings page.
4. Settings shows account/session options.
5. Logout is shown at the bottom as a destructive action.
6. Student taps **Log out**.
7. App clears the session and returns to login.

The Settings page should not be part of the bottom navigation. It should be
opened from Profile and should provide a back button that returns the student to
the Profile tab.

## Assignment

The Assignment tab is part of the student navigation, but it should not have a
full assignment workflow in this phase.

For now, the Assignment page should show a **Coming Soon** UI.

The coming soon screen should include:

- A clear title such as **Assignments Coming Soon**.
- A short message that assignment features are not available yet.
- A calm empty-state visual or icon.
- No assignment list, form, or fake placeholder data.

Future assignment purpose:

- Show assignments given to the student.
- Let the student inspect assignment details.
- Show due dates and status when available.

## Open questions

- Should the bottom navigation label be **Assignment** or **Assignments**?
- Which profile fields can students edit besides the profile image?
- Should profile updates apply immediately or require staff/admin approval?
- What file format does the result download return?
- Should the app preview the result before download, or only download it?
- Should result PIN validation expire after a period of time?
