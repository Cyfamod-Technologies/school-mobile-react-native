# Mobile API Implementation Specification

Status: implementation-ready mapping  
Target: `cyfamod-tech-mobile` (staff and combined student/parent apps)  
Backend base path: `/api/v1`  
Source of truth: `cyfamod_api_catalog.xlsx` generated from `storage/api-docs/api-docs.json`

## Purpose

This document maps the existing mobile screens and feature services to the APIs available in the backend workbook. It distinguishes endpoints that can be wired now from backend contracts that are still missing.

The workbook contains 130 documented operations. The mobile app only needs the subset below for its current screens and near-term staff flow. API IDs refer to rows in the workbook and should be retained in implementation tickets and pull requests for traceability.

## Contract conventions

- Set `EXPO_PUBLIC_API_BASE_URL` to the backend origin, without duplicating `/api/v1` if feature services use paths beginning with `/api/v1`.
- Use `axiosInstance` for public login/version checks and `axiosPrivate` for every authenticated operation.
- Send `Authorization: Bearer <token>` through the existing interceptor.
- The backend login token shape must be normalized to the app's `Token` interface. The current app expects `{ access: string }`; confirm the actual Laravel response and adapt in `src/features/auth/api.ts` rather than leaking backend envelopes into screens.
- Convert UI camelCase fields to backend snake_case in API services and convert responses back to the app's typed models.
- IDs in API calls are UUIDs unless the endpoint says otherwise. Do not use display names such as `2024/2025`, `3rd`, `SS 1`, or admission numbers where the backend expects IDs.
- Treat `401` as an expired/invalid session, `403` as insufficient permission, `404` as missing data, and `422` as field validation errors.
- Most workbook response entries only document status and description. Before finalizing TypeScript types, capture representative payloads from a seeded API or add explicit OpenAPI response schemas.

## Current app-to-backend mismatches to fix first

| Current mobile call/model                                                  | Backend contract                                                                                     | Required change                                                                        |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `POST /auth/signin`                                                        | API-041 `POST /api/v1/login`                                                                         | Replace path and unwrap backend token response.                                        |
| `POST /auth/student/signin`                                                | API-104 `POST /api/v1/student/login`                                                                 | Send `admission_no`, not `admissionNumber`.                                            |
| `POST /auth/logout` with `{ token }`                                       | API-042 or API-105 logout                                                                            | Use bearer token; no request body is documented. Select logout by authenticated guard. |
| `GET /auth/me`                                                             | API-102 `GET /api/v1/staff/me`, API-106 `GET /api/v1/student/profile`, or API-129 `GET /api/v1/user` | Dispatch by audience/role. There is no single cross-role profile endpoint.             |
| `/auth/forgot-password`, `/auth/confirm-password`, `/auth/change-password` | Not present in workbook                                                                              | Do not wire these paths. See gaps section.                                             |
| `/get-app-version`                                                         | Not present in workbook                                                                              | Keep fail-open or add a backend endpoint.                                              |
| Mobile filters use names                                                   | Results/attendance use UUIDs                                                                         | Load reference data first and keep selected IDs in form state.                         |
| Student result form requires a PIN                                         | API-107 only documents `session_id` and `term_id`                                                    | Backend contract must clarify PIN validation. Do not silently drop the PIN.            |

## API inventory for the mobile app

### Shared authentication and session

#### API-041 — `POST /api/v1/login`

Used by: staff app login and possibly admin users in the staff build.

Request body:

```json
{
  "email": "user@school.example",
  "password": "secret"
}
```

Responses: `200`, `401`, `422`.

Implementation:

- Replace `AuthService.login()` path.
- Preserve the optional mobile `role` argument only for demo selection; the backend decides the authenticated role.
- After login, fetch API-102 for staff identity. If the account is an administrator, API-129 may also be needed for admin-specific profile fields.

#### API-042 — `POST /api/v1/logout`

Used by: authenticated school user/staff/admin logout. Bearer auth. Responses: `200`, `401`.

Implementation: replace `/auth/logout`; do not send the token in the body unless backend code explicitly requires it.

#### API-104 — `POST /api/v1/student/login`

Used by: student login.

Request body:

```json
{
  "admission_no": "STU-001",
  "password": "secret"
}
```

Responses: `200`, `422`.

Implementation: map `StudentLoginDTO.admissionNumber` to `admission_no`.

#### API-105 — `POST /api/v1/student/logout`

Used by: student logout. Bearer-authenticated student guard. Response: `200`.

#### Role-specific profile lookup

| API     | Endpoint                      | Mobile usage                                                                                          |
| ------- | ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| API-102 | `GET /api/v1/staff/me`        | Staff profile and settings. Responses `200`, `401`.                                                   |
| API-106 | `GET /api/v1/student/profile` | Student identity, academic placement, and dashboard profile. Responses `200`, `401`.                  |
| API-129 | `GET /api/v1/user`            | School administrator profile if admin support remains inside the staff build. Responses `200`, `401`. |

`AuthService.getProfile()` must select one of these endpoints from the authenticated audience. Do not infer this from the build route alone when the student build is hosting a parent mode.

### Staff app

#### Dashboard

API-101 — `GET /api/v1/staff/dashboard`

Used by: `src/features/staff/api.ts#getDashboard`, staff Home, assigned class and subject summaries. Bearer auth. Responses: `200`, `403`.

Expected mobile mapping:

```ts
interface StaffDashboard {
  currentSession: string;
  currentTerm: string;
  assignedClassesCount: number;
  subjectsCount: number;
  profile: StaffProfile;
  classes: StaffClass[];
}
```

The workbook does not define the response schema. Verify the live response before removing demo fallback. Prefer adapting the response in `StaffService`, not in `DashboardScreen`.

#### Staff profile and password

API-102 — `GET /api/v1/staff/me` loads the profile.

API-103 — `PUT /api/v1/staff/me` updates any supplied fields:

- `full_name`
- `email`
- `phone`
- `address`
- `qualifications`
- `gender`
- `employment_start_date`
- `old_password`
- `password`
- `password_confirmation`

Responses: `200`, `401`, `422`.

Implementation:

- Map mobile `name` to `full_name` and `employmentStartDate` to `employment_start_date`.
- Use the same endpoint for the current Change Password card: map `currentPassword` to `old_password`, `newPassword` to `password`, and include `password_confirmation`.
- The app's current `changePassword()` endpoint is unnecessary for staff once API-103 is wired.

#### Reference selectors for result entry and student filters

| API     | Endpoint                                           | Parameters                                                                                         | Use                                                     |
| ------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| API-060 | `GET /api/v1/sessions`                             | none                                                                                               | Replace hard-coded session options.                     |
| API-065 | `GET /api/v1/sessions/{id}/terms`                  | path `id` required                                                                                 | Replace hard-coded term options.                        |
| API-007 | `GET /api/v1/classes`                              | none                                                                                               | Replace hard-coded class options.                       |
| API-009 | `GET /api/v1/classes/{classId}/arms`               | path `classId` required                                                                            | Load arms after class selection.                        |
| API-092 | `GET /api/v1/settings/subjects`                    | `search`, `sortBy`, `sortDirection`, `per_page` optional                                           | Subject search/catalog.                                 |
| API-084 | `GET /api/v1/settings/subject-assignments`         | `subject_id`, `school_class_id`, `class_arm_id`, `class_section_id`, `search`, `per_page` optional | Subjects available for the selected class/arm.          |
| API-088 | `GET /api/v1/settings/subject-teacher-assignments` | workbook-defined filters                                                                           | Restrict subject choices to the signed-in teacher.      |
| API-067 | `GET /api/v1/settings/assessment-components`       | `subject_id`, `search` optional                                                                    | Replace demo CA/exam components and max-score metadata. |

Create dedicated query keys for sessions, terms, classes, arms, subjects, teacher assignments, and assessment components. Query dependencies should be enabled only after the parent ID is selected.

#### Student roster and detail

API-108 — `GET /api/v1/students`

Query parameters:

- `search` — name or admission number
- `school_class_id` — class filter
- `parent_id` — optional parent filter

Responses: `200`, `401`.

Used by: `StaffStudentService.getStudents()` and result-entry roster loading.

API-111 — `GET /api/v1/students/{id}`

Path: student UUID, not admission number. Responses: `200`, `401`, `404`.

Used by: staff student detail screen.

Implementation notes:

- Change the student detail route or store the UUID alongside `admissionNumber`; API-111 cannot be called with the current route parameter unless the backend accepts admission numbers despite its contract.
- The current UI has `session` and `classArm` filters that API-108 does not document. Either filter client-side from a sufficiently complete result or extend the backend query contract.
- Attendance summaries, notes, subjects, and parent display data are not guaranteed by API-111's undocumented response schema. Confirm or fetch them separately.

#### Result entry

API-055 — `GET /api/v1/results`

Optional query parameters:

- `student_id`
- `subject_id`
- `session_id`
- `term_id`
- `assessment_component_id`
- `school_class_id`
- `class_arm_id`
- `class_section_id`
- `min_score`
- `max_score`

Responses: `200`, `401`.

Use this to prefill existing scores after loading the roster.

API-056 — `POST /api/v1/results/batch`

Request body:

```json
{
  "session_id": "uuid",
  "term_id": "uuid",
  "assessment_component_id": "uuid",
  "entries": [
    {
      "student_id": "uuid",
      "subject_id": "uuid",
      "score": 75,
      "remarks": "optional",
      "assessment_component_id": "uuid",
      "session_id": "uuid",
      "term_id": "uuid"
    }
  ]
}
```

Responses: `200`, `422`.

The mobile `SubmitResultsPayload` currently sends one row with a `scores` map. Transform it into one backend entry per student/component score. Send IDs, not admission numbers or labels. Validate each score against the selected component's maximum before mutation.

#### Attendance (planned staff flow)

API-004 — `GET /api/v1/attendance/students` lists attendance; workbook documents only optional `per_page`. Response `200`.

API-005 — `POST /api/v1/attendance/students` records attendance. Request fields:

- required `date`
- optional `session_id`, `term_id`, `school_class_id`, `class_arm_id`, `class_section_id`
- optional single-record `student_id`, `status`, `metadata`
- optional batch `entries[]` with student/status data

Responses: `200`, `422`.

API-006 — `DELETE /api/v1/attendance/students/{id}` removes an attendance record. Responses: `200`, `404`.

The mobile attendance screen is not implemented yet. When built, prefer the batch `entries` form and confirm the allowed status enum from backend validation.

### Student app

#### Dashboard and profile

API-106 — `GET /api/v1/student/profile` is the primary source for both `StudentService.getDashboard()` and the Profile tab.

The current `StudentDashboard` also expects `subjects: string[]`. If the profile response does not include subjects, obtain them using the returned class/arm IDs:

1. API-084 `GET /api/v1/settings/subject-assignments` filtered by class and arm.
2. API-092 `GET /api/v1/settings/subjects` only when subject details are not embedded in assignments.

Compose the two responses in `StudentService.getDashboard()` and keep screens unaware of the split.

#### Session and term selectors

Use API-060 and API-065 to replace the hard-coded session and term labels on the Results tab. Store the UUID as the option value and the human-readable name as the label.

#### Result download

API-107 — `GET /api/v1/student/results/download`

Required query parameters:

- `session_id` UUID
- `term_id` UUID

Responses: `200`, `401`, `422`. The documented response may be a file or a payload.

Implementation requirements:

- Determine `Content-Type` and `Content-Disposition` from a real response.
- If it returns PDF bytes, request `responseType: "arraybuffer"`, write to the Expo file system, and share/open the local URI.
- If it returns a signed URL, map it to `StudentResultDownload` and download separately.
- The mobile form currently requires a result PIN, but API-107 does not document a `pin` parameter or a separate validation endpoint. This is a blocking contract gap; do not claim validation succeeded without server validation.

#### Student profile editing

The app submits profile changes for admin approval. No edit-request APIs exist in the workbook. A direct update route is also absent from the workbook, even though backend route code may contain `POST /api/v1/student/profile/update`.

Keep `EditRequestService` in demo mode until the backend exposes documented create/status/review endpoints, or revise the product decision to use a documented direct-update contract.

### Parent mode in the student app

The workbook contains school-admin CRUD for parent records (API-043 through API-047), but it does not contain:

- parent login
- parent logout
- authenticated parent profile
- current parent's children
- parent dashboard
- parent access to a selected child's profile, subjects, or results

Therefore the current `ParentService.getDashboard()`, parent `AuthService.login()` behavior, and student-build child switcher cannot be safely wired from the workbook.

Do not use API-043 `GET /api/v1/parents` as a parent self-service endpoint; it is an authenticated school management listing and can expose other families' data.

The backend needs a separate parent guard and self-scoped routes. See proposed contracts below.

### App version

`GET /get-app-version` is not in the workbook. Keep `AppVersionService` fail-open until the backend adds a public endpoint returning at minimum:

```json
{
  "version": "1.2.0"
}
```

For three independently published apps, the preferred contract also accepts `platform` and `audience` and returns store URLs or minimum/recommended versions per app.

## Required backend contract additions

These are blockers for existing non-demo UI, not optional enhancements.

### Password recovery

Document and expose the backend routes already suggested by server route code:

- `POST /api/v1/password/forgot` with `{ email }`
- `POST /api/v1/password/reset` with the actual token/OTP and password fields

For signed-in staff password changes, API-103 is sufficient. Define equivalent self-service password changes for parent accounts if needed. Students currently have no self-service reset UI.

### Parent self-service

Recommended minimum:

- `POST /api/v1/parent/login`
- `POST /api/v1/parent/logout`
- `GET /api/v1/parent/profile`
- `GET /api/v1/parent/children`
- `GET /api/v1/parent/children/{student}/dashboard`
- `GET /api/v1/parent/children/{student}/results/download`

Every child route must verify the authenticated parent/student relationship server-side.

### Profile edit approval

Recommended minimum:

- `POST /api/v1/profile-edit-requests`
- `GET /api/v1/profile-edit-requests/pending?student_id={uuid}`
- admin review endpoints outside the mobile scope

Support multipart upload or a separate signed-upload flow for profile images. The mobile picker returns a local URI that cannot be sent as a JSON `photo_url` without upload.

### Result PIN validation

Choose one contract:

1. Add required `pin` to API-107 and return/download only after validation; or
2. Add `POST /api/v1/student/results/validate` returning a short-lived download token, then pass that token to API-107.

The second option maps most closely to the existing “View Result” then “Download Result” UI.

### Student dashboard response

Either document API-106 as a complete dashboard payload containing profile, placement, and subjects, or add `GET /api/v1/student/dashboard`. The response should match or deliberately replace `StudentDashboard`.

### Missing response schemas

Add OpenAPI schemas/examples for API-041, API-101 through API-107, API-108, API-111, API-055, and API-056. These are the highest-value mobile contracts and currently expose mostly status descriptions in the workbook.

## Feature service implementation map

| Mobile service        | Method                             | API mapping                              |
| --------------------- | ---------------------------------- | ---------------------------------------- |
| `AuthService`         | `login`                            | API-041                                  |
| `AuthService`         | `studentLogin`                     | API-104                                  |
| `AuthService`         | `logout`                           | API-042 or API-105 by guard              |
| `AuthService`         | `getProfile`                       | API-102, API-106, or API-129 by audience |
| `AuthService`         | `forgotPassword` / `resetPassword` | blocked: absent from workbook            |
| `AuthService`         | `changePassword`                   | API-103 for staff; otherwise blocked     |
| `StaffService`        | `getDashboard`                     | API-101                                  |
| `StaffService`        | `updateProfile`                    | API-103                                  |
| `StaffStudentService` | `getStudents`                      | API-108 plus selector IDs                |
| `StaffStudentService` | `getStudentDetail`                 | API-111 using student UUID               |
| `AssessmentService`   | `getComponents`                    | API-067                                  |
| `AssessmentService`   | `getRoster`                        | API-108 + API-055                        |
| `AssessmentService`   | `submitResults`                    | API-056                                  |
| `StudentService`      | `getDashboard`                     | API-106 + API-084/API-092 if needed      |
| `StudentService`      | `validateResult`                   | blocked: PIN validation absent           |
| `StudentService`      | `downloadResult`                   | API-107 after contract clarification     |
| `ParentService`       | `getDashboard`                     | blocked: parent self-service absent      |
| `EditRequestService`  | `submit` / `getPending`            | blocked: edit-request APIs absent        |
| `AppVersionService`   | `getMinRequiredVersion`            | blocked/fail-open: endpoint absent       |

## Suggested implementation sequence

1. Align base URL and auth paths; normalize login responses and implement role-specific logout/profile selection.
2. Wire API-101, API-102, and API-103 to complete the staff dashboard/profile flow.
3. Add reference-data services for sessions, terms, classes, arms, subjects, assignments, and components; remove hard-coded selector arrays.
4. Wire staff student list/detail using UUIDs and document any missing filters/embedded relations.
5. Wire results read/batch save with DTO transformations and score validation.
6. Wire student login/profile and compose subjects into the dashboard.
7. Resolve the result PIN/download contract, then implement native file download.
8. Add parent self-service, edit-request, password recovery, and app-version backend contracts before disabling demo mode for those features.
9. Add attendance screens only after the allowed status values, batch response, and offline behavior are decided.

## Definition of done for each API integration

- API service uses the correct Axios instance and exact `/api/v1` path.
- Request DTO converts UI names/labels to backend snake_case IDs.
- Response is validated or safely adapted into a strict feature type.
- Hook uses a centralized query key and invalidates dependent data after mutations.
- Loading, empty, `401`, `403`, `404`, and `422` states are visible and actionable.
- Demo branch remains available only where intentionally supported.
- Unit tests cover DTO mapping; integration tests cover at least success, validation error, and unauthorized behavior.
- No screen imports Axios or backend response envelopes directly.

## Out of scope for the current mobile UI

The workbook includes broader school administration APIs—school registration/settings, fee setup, role/permission management, CRUD for classes/subjects/staff/students, promotions, result PIN administration, skill ratings, and term comments. They should not be added to the staff, student, or parent app merely because they exist. Add them only when a mobile product flow and permission model require them.
