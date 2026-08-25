# Mobile API Implementation Specification

Status: implementation-ready mapping  
Target: `cyfamod-tech-mobile` (staff and combined student/parent apps)  
Backend base path: `/api/v1`  
Source of truth: backend `API_README.md`, generated from `storage/api-docs/api-docs.json`

## Purpose

This document maps the existing mobile screens and feature services to the APIs available in the backend API README. It distinguishes endpoints that can be wired now from backend contracts that are still missing.

The API README contains 130 documented operations. The mobile app only needs the subset below for its current screens and near-term staff flow. API IDs refer to the endpoint-index row order in the current API README and should be retained with the method and path in implementation tickets. If the generated index order changes, the method and path remain authoritative.

## Contract conventions

- Set `EXPO_PUBLIC_API_BASE_URL` to the complete versioned API base, for example `https://endpoint.bmp.com.ng/api/v1`. Feature-service paths are relative to this value and must not repeat `/api/v1`.
- Use `axiosInstance` for public login/version checks and `axiosPrivate` for every authenticated operation.
- Send `Authorization: Bearer <token>` through the existing interceptor.
- The backend login token shape must be normalized to the app's `Token` interface. The current app expects `{ access: string }`; confirm the actual Laravel response and adapt in `src/features/auth/api.ts` rather than leaking backend envelopes into screens.
- Convert UI camelCase fields to backend snake_case in API services and convert responses back to the app's typed models.
- IDs in API calls are UUIDs unless the endpoint says otherwise. Do not use display names such as `2024/2025`, `3rd`, `SS 1`, or admission numbers where the backend expects IDs.
- Treat `401` as an expired/invalid session, `403` as insufficient permission, `404` as missing data, and `422` as field validation errors.
- Most API README response entries only document status and description. Before finalizing TypeScript types, capture representative payloads from a seeded API or add explicit OpenAPI response schemas.
- Do not infer that an endpoint is suitable for mobile merely because it is documented. Confirm its authentication guard, tenant scope, and role permissions. In particular, school-management parent routes are not parent self-service routes.

## Current app-to-backend mismatches to fix first

| Current mobile call/model                                                  | Backend contract                                                                                                             | Required change                                                                                  |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `POST /auth/signin`                                                        | API-070 `POST /api/v1/login`                                                                                                 | Replace path and unwrap backend token response.                                                  |
| `POST /auth/student/signin`                                                | API-097 `POST /api/v1/student/login`                                                                                         | Send `admission_no`, not `admissionNumber`.                                                      |
| `POST /auth/logout` with `{ token }`                                       | API-071 or API-098 logout                                                                                                    | Use bearer token; no request body is documented. Select logout by authenticated guard.           |
| `GET /auth/me`                                                             | API-092 `GET /api/v1/staff/me`, API-099 `GET /api/v1/student/profile`, or API-074 `GET /api/v1/user`                         | Dispatch by audience/role. There is no single cross-role profile endpoint.                       |
| `/auth/forgot-password`, `/auth/confirm-password`, `/auth/change-password` | Actual server routes are `POST /api/v1/password/forgot`, `POST /api/v1/password/reset`, and staff `PUT /api/v1/staff/me`     | Use the actual routes; reset requires `email`, `token`, `password`, and `password_confirmation`. |
| `/get-app-version`                                                         | Not present in API README                                                                                                    | Add the endpoint; contract is under [App version](#app-version). Fails open until it exists.     |
| Mobile filters use names                                                   | Results/attendance use UUIDs                                                                                                 | Load reference data first and keep selected IDs in form state.                                   |
| Student result form requires a PIN                                         | The live routes include `POST /api/v1/student/results/preview` for PIN validation and `GET /api/v1/student/results/download` | Validate with `pin_code` first, then download with the selected session and term IDs.            |

## API inventory for the mobile app

### Shared authentication and session

#### API-070 — `POST /api/v1/login`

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
- After login, fetch API-092 for staff identity. If the account is an administrator, API-074 may also be needed for admin-specific profile fields.

#### API-071 — `POST /api/v1/logout`

Used by: authenticated school user/staff/admin logout. Bearer auth. Responses: `200`, `401`.

Implementation: replace `/auth/logout`; do not send the token in the body unless backend code explicitly requires it.

#### API-097 — `POST /api/v1/student/login`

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

#### API-098 — `POST /api/v1/student/logout`

Used by: student logout. Bearer-authenticated student guard. Response: `200`.

#### Role-specific profile lookup

| API     | Endpoint                      | Mobile usage                                                                                          |
| ------- | ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| API-092 | `GET /api/v1/staff/me`        | Staff profile and settings. Responses `200`, `401`.                                                   |
| API-099 | `GET /api/v1/student/profile` | Student identity, academic placement, and dashboard profile. Responses `200`, `401`.                  |
| API-074 | `GET /api/v1/user`            | School administrator profile if admin support remains inside the staff build. Responses `200`, `401`. |
| API-075 | `PUT /api/v1/user`            | Update the school administrator profile from the staff build. Responses `200`, `401`, `422`.          |

`AuthService.getProfile()` must select one of these endpoints from the authenticated audience. Do not infer this from the build route alone when the student build is hosting a parent mode.

### Staff app

#### Dashboard

API-128 — `GET /api/v1/staff/dashboard`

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

The API README does not define the response schema. Verify the live response before removing demo fallback. Prefer adapting the response in `StaffService`, not in `DashboardScreen`.

#### Staff profile and password

API-092 — `GET /api/v1/staff/me` loads the profile.

API-093 — `PUT /api/v1/staff/me` updates any supplied fields:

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
- The app's current `changePassword()` endpoint is unnecessary for staff once API-093 is wired.

If an administrator is signed into the staff build, use API-074 for profile lookup and API-075 for profile updates instead of assuming the account has a staff record. Keep the two DTO adapters separate because the API README does not guarantee that API-075 accepts the same fields as API-093.

#### Reference selectors for result entry and student filters

| API     | Endpoint                                              | Parameters                                                                                               | Use                                                                               |
| ------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| API-001 | `GET /api/v1/sessions`                                | none                                                                                                     | Replace hard-coded session options.                                               |
| API-006 | `GET /api/v1/sessions/{id}/terms`                     | path `id` required                                                                                       | Replace hard-coded term options.                                                  |
| API-017 | `GET /api/v1/classes`                                 | none                                                                                                     | Replace hard-coded class options.                                                 |
| API-022 | `GET /api/v1/classes/{classId}/arms`                  | path `classId` required                                                                                  | Load arms after class selection.                                                  |
| API-027 | `GET /api/v1/classes/{classId}/arms/{armId}/sections` | Stale generated documentation; the current controller returns HTTP `410` and the route is not registered | Do not integrate. Remove section selectors until a replacement API is introduced. |
| API-032 | `GET /api/v1/settings/class-teachers`                 | API README-defined filters                                                                               | Resolve teacher-to-class assignments if API-128 does not embed them.              |
| API-120 | `GET /api/v1/settings/subjects`                       | `search`, `sortBy`, `sortDirection`, `per_page` optional                                                 | Subject search/catalog.                                                           |
| API-116 | `GET /api/v1/settings/subject-assignments`            | `subject_id`, `school_class_id`, `class_arm_id`, `class_section_id`, `search`, `per_page` optional       | Subjects available for the selected class/arm.                                    |
| API-124 | `GET /api/v1/settings/subject-teacher-assignments`    | API README-defined filters                                                                               | Restrict subject choices to the signed-in teacher.                                |
| API-011 | `GET /api/v1/settings/assessment-components`          | `subject_id`, `search` optional                                                                          | Replace demo CA/exam components and max-score metadata.                           |
| API-048 | `GET /api/v1/grades/scales`                           | none documented                                                                                          | Map totals to grades/comments where the result UI shows derived grades.           |

Create dedicated query keys for sessions, terms, classes, arms, subjects, teacher assignments, assessment components, and grading scales. Query dependencies should be enabled only after their upstream ID is selected.

#### Student roster and detail

API-104 — `GET /api/v1/students`

Query parameters:

- `search` — name or admission number
- `school_class_id` — class filter
- `parent_id` — optional parent filter

Responses: `200`, `401`.

Used by: `StaffStudentService.getStudents()` and result-entry roster loading.

API-106 — `GET /api/v1/students/{id}`

Path: student UUID, not admission number. Responses: `200`, `401`, `404`.

Used by: staff student detail screen.

Implementation notes:

- Change the student detail route or store the UUID alongside `admissionNumber`; API-106 cannot be called with the current route parameter unless the backend accepts admission numbers despite its contract.
- The current UI has `session` and `classArm` filters that API-104 does not document. Either filter client-side from a sufficiently complete result or extend the backend query contract.
- Attendance summaries, notes, subjects, and parent display data are not guaranteed by API-106's undocumented response schema. Confirm or fetch them separately. API-094 can supply attendance records, but its documented contract only exposes `per_page`; a `student_id` filter or summary endpoint is required before it can reliably populate the student-detail attendance card. No notes endpoint is documented.

#### Result entry

API-061 — `GET /api/v1/results`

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

API-062 — `POST /api/v1/results/batch`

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

API-094 — `GET /api/v1/attendance/students` lists attendance; the API README documents only optional `per_page`. Response `200`.

API-095 — `POST /api/v1/attendance/students` records attendance. Request fields:

- required `date`
- optional `session_id`, `term_id`, `school_class_id`, `class_arm_id`, `class_section_id`
- optional single-record `student_id`, `status`, `metadata`
- optional batch `entries[]` with student/status data

Responses: `200`, `422`.

API-096 — `DELETE /api/v1/attendance/students/{id}` removes an attendance record. Responses: `200`, `404`.

The mobile attendance screen is not implemented yet. When built, prefer the batch `entries` form and confirm the allowed status enum from backend validation.

#### Assignment tabs

No documented homework/class-assignment API exists for either the staff Assignment tab or the student Assignment tab. API-116 `GET /api/v1/settings/subject-assignments` describes subject-to-class configuration; it is not an assignment feed and must not be wired to those screens.

Keep both tabs in an explicit empty/coming-soon state or demo mode until the backend provides contracts for assignment listing, detail, creation, submission, attachment handling, due dates, and grading/status.

### Student app

#### Dashboard and profile

API-099 — `GET /api/v1/student/profile` is the primary source for both `StudentService.getDashboard()` and the Profile tab.

The current `StudentDashboard` also expects `subjects: string[]`. If the profile response does not include subjects, obtain them using the returned class/arm IDs:

1. API-116 `GET /api/v1/settings/subject-assignments` filtered by class and arm.
2. API-120 `GET /api/v1/settings/subjects` only when subject details are not embedded in assignments.

Compose the two responses in `StudentService.getDashboard()` and keep screens unaware of the split.

#### Session and term selectors

Use API-001 and API-006 to replace the hard-coded session and term labels on the Results tab. Store the UUID as the option value and the human-readable name as the label.

#### Result download

API-100 — `GET /api/v1/student/results/download`

Required query parameters:

- `session_id` UUID
- `term_id` UUID

Responses: `200`, `401`, `422`. The documented response may be a file or a payload.

Implementation requirements:

- Determine `Content-Type` and `Content-Disposition` from a real response.
- If it returns PDF bytes, request `responseType: "arraybuffer"`, write to the Expo file system, and share/open the local URI.
- If it returns a signed URL, map it to `StudentResultDownload` and download separately.
- The mobile form currently requires a result PIN, but API-100 does not document a `pin` parameter or a separate validation endpoint. This is a blocking contract gap; do not claim validation succeeded without server validation.

#### Student profile editing

The app submits profile changes for admin approval. No edit-request APIs exist in the API README. A direct update route is also absent from the API README, even though backend route code may contain `POST /api/v1/student/profile/update`.

Keep `EditRequestService` in demo mode until the backend exposes documented create/status/review endpoints, or revise the product decision to use a documented direct-update contract.

### Parent mode in the student app

The API README contains school-admin CRUD for parent records (API-054 through API-058), but it does not contain:

- parent login
- parent logout
- authenticated parent profile
- current parent's children
- parent dashboard
- parent access to a selected child's profile, subjects, or results

Therefore the current `ParentService.getDashboard()`, parent `AuthService.login()` behavior, and student-build child switcher cannot be safely wired from the API README.

Do not use API-054 `GET /api/v1/parents` as a parent self-service endpoint; it is an authenticated school management listing and can expose other families' data.

The backend needs a separate parent guard and self-scoped routes. See proposed contracts below.

### App version

`GET /get-app-version` is not in the API README. `AppVersionService` fails open until the backend adds it. The mobile side is already written against this contract:

```text
GET /get-app-version?app=student&platform=android
```

| Query param | Values               | Notes                                                    |
| ----------- | -------------------- | -------------------------------------------------------- |
| `app`       | `staff` \| `student` | Resolved from `extra.route`. Parent mode uses `student`. |
| `platform`  | `ios` \| `android`   | From `Platform.OS`.                                      |

```json
{
  "build": 9
}
```

`build` is the **build number** of the latest release published to that app's store listing on that platform — Android `versionCode`, iOS `CFBundleVersion` — not a `MAJOR.MINOR.PATCH` version name.

This is deliberate. `app.config.ts` derives the version name from `APP_VERSION`, which EAS does not set, so every EAS build reports `1.0.0`; a version-name comparison could never detect an update. The build number is what EAS increments (`autoIncrement: true`).

All four combinations of `app` and `platform` carry independent sequences, because Staff and Student ship as separate listings and EAS tracks each platform's number separately. The endpoint must be public — the check runs before login.

Anything other than a positive integer `build` is treated as "could not tell" and the check is skipped, so a malformed response degrades to no modal rather than to a modal the user cannot dismiss.

## Additional API audit findings

The following documented operations were missing from the earlier mobile mapping. Their disposition is explicit so future work does not accidentally ignore them or wire administrative endpoints into self-service screens.

| API(s)          | Endpoint(s)                                           | Disposition                                                                                                                                                            |
| --------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API-027         | `GET /api/v1/classes/{classId}/arms/{armId}/sections` | Do not integrate: it is stale generated documentation, the current controller returns `410`, and no route is registered.                                               |
| API-032         | `GET /api/v1/settings/class-teachers`                 | Conditional staff integration. Use when API-128 does not return assigned classes.                                                                                      |
| API-048         | `GET /api/v1/grades/scales`                           | Add to result presentation when the mobile UI derives grades, remarks, or pass/fail labels. Score-entry maximums still come from API-011.                              |
| API-075         | `PUT /api/v1/user`                                    | Add for administrator profile editing inside the staff build; do not send admin accounts to API-093.                                                                   |
| API-084–API-086 | `/api/v1/attendance/staff` operations                 | Defer. These manage staff attendance and are not substitutes for teacher self check-in or student attendance. Add only with an administrator UI and permission review. |
| API-094         | `GET /api/v1/attendance/students`                     | Already used by the attendance plan, but insufficient for the student-detail summary until the backend documents a student filter or summary response.                 |
| API-109–API-113 | Student skill-rating and skill-type operations        | Defer until the staff app has a skill-rating workflow. These are school-user operations, not authenticated student self-service endpoints.                             |
| API-114–API-115 | Student term-summary read/update                      | Defer until principal/teacher comment editing is added. API-114 may later enrich staff student detail after permission and response-schema confirmation.               |
| API-129         | `GET /api/v1/students/{student}/results/print`        | Candidate for staff-side single-student result preview/share. It requires a student UUID and school-user auth; it does not replace API-100 for student self-service.   |
| API-130         | `GET /api/v1/results/bulk/print`                      | Keep out of the current mobile UI. Reconsider only if class-level bulk PDF export becomes a staff requirement.                                                         |
| API-050–API-053 | Country, state, LGA, and blood-group lookups          | Defer until student bio-data forms expose these fields. Use lookup IDs rather than free-text values when added.                                                        |

The remaining omitted operations are school setup or administration workflows—session/class CRUD, fee setup, school settings, staff CRUD, promotion, result-PIN administration, RBAC, and catalog maintenance—and remain intentionally out of scope for the current mobile screens.

## Required backend contract additions

These are blockers for existing non-demo UI, not optional enhancements.

### Password recovery

Document and expose the backend routes already suggested by server route code:

- `POST /api/v1/password/forgot` with `{ email }`
- `POST /api/v1/password/reset` with the actual token/OTP and password fields

For signed-in staff password changes, API-093 is sufficient. Define equivalent self-service password changes for parent accounts if needed. Students currently have no self-service reset UI.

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

1. Add required `pin` to API-100 and return/download only after validation; or
2. Add `POST /api/v1/student/results/validate` returning a short-lived download token, then pass that token to API-100.

The second option maps most closely to the existing “View Result” then “Download Result” UI.

### Student dashboard response

Either document API-099 as a complete dashboard payload containing profile, placement, and subjects, or add `GET /api/v1/student/dashboard`. The response should match or deliberately replace `StudentDashboard`.

### Homework and class assignments

Add audience-scoped contracts before enabling the existing Assignment tabs. At minimum, define:

- staff list/create/update assignment endpoints scoped to the teacher's classes and subjects
- student/parent list and detail endpoints scoped to the authenticated learner or selected child
- submission status, due date, attachment, and grading response fields

Do not repurpose API-116 subject assignments; that resource configures which subjects belong to classes.

### Missing response schemas

Add OpenAPI schemas/examples for API-061, API-062, API-070, API-074, API-075, API-092, API-093, API-097 through API-100, API-104, API-106, and API-128. These are the highest-value mobile contracts and currently expose mostly status descriptions in the API README.

## Feature service implementation map

| Mobile service         | Method                                         | API mapping                                 |
| ---------------------- | ---------------------------------------------- | ------------------------------------------- |
| `AuthService`          | `login`                                        | API-070                                     |
| `AuthService`          | `studentLogin`                                 | API-097                                     |
| `AuthService`          | `logout`                                       | API-071 or API-098 by guard                 |
| `AuthService`          | `getProfile`                                   | API-092, API-099, or API-074 by audience    |
| `AuthService`          | `forgotPassword` / `resetPassword`             | blocked: absent from API README             |
| `AuthService`          | `changePassword`                               | API-093 for staff; otherwise blocked        |
| `StaffService`         | `getDashboard`                                 | API-128                                     |
| `StaffService`         | `updateProfile`                                | API-093                                     |
| `AdminProfileService`  | `getProfile` / `updateProfile`                 | API-074 / API-075                           |
| `ReferenceDataService` | sessions/terms/classes/arms                    | API-001, API-006, API-017, API-022          |
| `ReferenceDataService` | subjects/teacher assignments/components/scales | API-120, API-116, API-124, API-011, API-048 |
| `StaffStudentService`  | `getStudents`                                  | API-104 plus selector IDs                   |
| `StaffStudentService`  | `getStudentDetail`                             | API-106 using student UUID                  |
| `AssessmentService`    | `getComponents`                                | API-011                                     |
| `AssessmentService`    | `getRoster`                                    | API-104 + API-061                           |
| `AssessmentService`    | `submitResults`                                | API-062                                     |
| `StudentService`       | `getDashboard`                                 | API-099 + API-116/API-120 if needed         |
| `StudentService`       | `validateResult`                               | blocked: PIN validation absent              |
| `StudentService`       | `downloadResult`                               | API-100 after contract clarification        |
| `ParentService`        | `getDashboard`                                 | blocked: parent self-service absent         |
| `EditRequestService`   | `submit` / `getPending`                        | blocked: edit-request APIs absent           |
| `AppVersionService`    | `getMinRequiredVersion`                        | blocked/fail-open: endpoint absent          |
| `AssignmentService`    | staff/student assignment methods               | blocked: homework assignment APIs absent    |

## Suggested implementation sequence

1. Align base URL and auth paths; normalize login responses and implement role-specific logout/profile selection.
2. Wire API-128, API-092, and API-093 to complete the staff dashboard/profile flow.
3. Add reference-data services for sessions, terms, classes, arms, subjects, teacher assignments, components, and grading scales; remove hard-coded selector arrays. Exclude the retired sections route.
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

The API README includes broader school administration APIs—school registration/settings, fee setup, role/permission management, CRUD for classes/subjects/staff/students, promotions, result PIN administration, skill ratings, and term comments. They should not be added to the staff app or combined student/parent app merely because they exist. Add them only when a mobile product flow and permission model require them.
