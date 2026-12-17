import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { notifySuccess } from "~/lib/utils/toast";
import { handleApiError } from "~/lib/utils/error-handler";
import { useAuthStore } from "~/hooks/use-auth-store";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { useGetSchoolBranding } from "~/features/school/hooks";
import StaffService from "./api";
import {
  type StaffDashboard,
  type StaffProfile,
  type UpdateSchoolMediaParams,
} from "./types";

/** Whether the signed-in staff account is an admin (from the login role). */
export function useIsAdmin() {
  const staffRole = useAuthStore((state) => state.staffRole);
  return staffRole?.toLowerCase().includes("admin") ?? false;
}

export function useGetStaffDashboard() {
  const { data: school } = useGetSchoolBranding();
  const sessionId = school?.currentSession?.id;
  return useQuery<StaffDashboard, Error>({
    queryKey: QUERY_KEYS.staffDashboard.root,
    queryFn: StaffService.getDashboard,
    refetchOnWindowFocus: "always",
    select: (dashboard) => {
      const currentSessionId = sessionId || dashboard.currentSessionId;
      // Never infer the current session from the first historical allocation.
      const classes = currentSessionId
        ? dashboard.classes.filter(
            (assignment) => assignment.sessionId === currentSessionId,
          )
        : [];
      return {
        ...dashboard,
        classes,
        assignedClassesCount: classes.length,
        subjectsCount: new Set(classes.flatMap((item) => item.taughtSubjectIds))
          .size,
      };
    },
  });
}

/**
 * The school's active session/term for the signed-in staff member.
 *
 * `GET /school` is the authoritative source — it's the endpoint
 * `useInvalidateDashboardOnSessionChange` below watches to detect the school
 * switching its current session, so its `currentSession`/`currentTerm` must
 * be read first here too, the same way the student dashboard trusts a single
 * `current_session`/`current_term` field rather than merging two endpoints.
 * `/staff/dashboard`'s own `currentSession`/`currentTerm` (and, for a
 * teacher, `current_term` is entirely absent — see `SchoolBranding`'s
 * docstring) is only a fallback for whichever of those two calls hasn't
 * resolved yet. Both queries are already fetched by the staff tabs, and
 * TanStack dedupes on the query key, so this adds no extra request.
 *
 * `termId` gates result entry — treat an empty one as "not ready", not as a
 * filter value.
 */
export function useCurrentAcademicPeriod() {
  const { data: dashboard, isLoading: isLoadingDashboard } =
    useGetStaffDashboard();
  const { data: school, isLoading: isLoadingSchool } = useGetSchoolBranding();

  const sessionId = school?.currentSession?.id || dashboard?.currentSessionId;
  const termId = school?.currentTerm?.id || dashboard?.currentTermId;

  return {
    sessionId: sessionId ?? "",
    sessionName:
      school?.currentSession?.name || dashboard?.currentSession || "",
    termId: termId ?? "",
    termName: school?.currentTerm?.name || dashboard?.currentTerm || "",
    // Only `GET /school` carries these — `/staff/dashboard` returns no term at
    // all for a teacher. Undefined when the API build predates them, which
    // callers must read as "no bound known", not as an empty term.
    termStartDate: school?.currentTerm?.startDate,
    termEndDate: school?.currentTerm?.endDate,
    // Same source, same caveat: undefined on an API build that predates the
    // setting. Callers should treat that as "daily" (the feature's original,
    // only behaviour), not as "locked" — see `useAttendanceMode` for a
    // fresher read once a session/term are known.
    attendanceEntryMode: school?.currentTerm?.attendanceEntryMode,
    isLoading: isLoadingDashboard || isLoadingSchool,
  };
}

/**
 * `/staff/dashboard`'s `classes`/assignments are cached under a single
 * unscoped query key with no invalidation trigger of their own, so a school
 * switching its current session server-side wouldn't otherwise show up
 * until the query's own staleTime lapses. `GET /school` is what surfaces
 * that change first (see `useCurrentAcademicPeriod`), so watch it here and
 * force a dashboard refetch the moment its session id moves.
 */
export function useInvalidateDashboardOnSessionChange() {
  const { data: school } = useGetSchoolBranding();
  const queryClient = useQueryClient();
  const lastSessionId = useRef<string | undefined>(undefined);

  useEffect(() => {
    const sessionId = school?.currentSession?.id;
    if (!sessionId) return;
    if (
      lastSessionId.current !== undefined &&
      lastSessionId.current !== sessionId
    ) {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffDashboard.root,
      });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reference.classes });
    }
    lastSessionId.current = sessionId;
  }, [school?.currentSession?.id, queryClient]);
}

/** Copy shown when a subject-only teacher tries to open a student's details. */
export const CLASS_TEACHER_ONLY_NOTICE = {
  icon: "lock-closed-outline" as const,
  title: "Class teacher access only",
  description:
    "You're assigned to this class as a subject teacher. Only the class teacher can view a student's full profile.",
};

/**
 * Gates access to a student's details page/data to admins and the student's
 * class teacher — a staff member only assigned as a subject teacher for that
 * class/arm can't open it.
 *
 * Both the class *and* the arm must match the student's, so a class teacher of
 * JSS 1 A cannot open a JSS 1 B student. This relies on `/staff/dashboard`
 * populating `class_arm` on each assignment; it used to come back `null`, which
 * would make this deny every student in the teacher's own class.
 *
 * Deliberately stricter than the backend's
 * `TeacherAssignmentScope::matchesContext`, where a null arm on the assignment
 * still matches every arm of the class. Being stricter than the API is safe —
 * it can only withhold access, never grant it.
 *
 * This is a courtesy pre-check, not the security boundary —
 * `StudentController::show` independently 403s a teacher who isn't the
 * student's class teacher. So it denies only on *positive* evidence of denial:
 * until the assignments are loaded (or if the request for them failed) there is
 * nothing to check against, and denying then would put every student behind the
 * access modal. `TeacherAssignmentScope` takes the same stance, returning true
 * whenever it has no assignment data to judge by.
 */
export function useCanAccessStudentDetails() {
  const isAdmin = useIsAdmin();
  const { data: dashboard, isLoading } = useGetStaffDashboard();

  const canAccess = (student: {
    schoolClassId?: string;
    classArmId?: string;
  }) => {
    if (isAdmin || isDemoModeEnabled) return true;
    // No assignments yet — let the request through and let the API rule on it.
    // An *empty* `classes` is a real answer (no class-teacher role) and still
    // denies below; only a missing dashboard is indecisive.
    if (!dashboard) return true;
    if (!student.schoolClassId) return false;
    // The assignment maps a missing arm to "" and the student maps one to
    // undefined, so normalise before comparing — otherwise "neither side has an
    // arm" would read as a mismatch.
    const arm = (value?: string) => value ?? "";
    return dashboard.classes.some(
      (staffClass) =>
        staffClass.isClassTeacher &&
        staffClass.classId === student.schoolClassId &&
        arm(staffClass.classArmId) === arm(student.classArmId),
    );
  };

  return {
    canAccess,
    isCheckReady: isAdmin || isDemoModeEnabled || !isLoading,
  };
}

/**
 * Gates result-entry editing to admins and staff actually assigned the given
 * subject in that class/arm — a class teacher isn't automatically allowed to
 * edit results for subjects they don't teach.
 *
 * Matched on subject *id*, not name. The dashboard's `subjects` array is a
 * display list: for a class teacher `summarizeAssignments` folds in every
 * subject on the class (flagged `is_subject_teacher: false`), so matching a
 * name against it made a class teacher editable on their whole class — the
 * opposite of the rule above. `taughtSubjectIds` carries only the flagged
 * entries.
 *
 * An assignment with no arm covers every arm of the class, matching the
 * backend's `TeacherAssignmentScope::matchesContext` (a null `class_arm_id`
 * there skips the arm comparison). Requiring an exact arm match denied a
 * subject teacher assigned across a whole class.
 *
 * Deliberately stricter than the backend on one point: `allowsStudentSubject`
 * falls back to a class-teacher allocation when no subject assignment matches,
 * so the API *will* accept scores from a class teacher for a subject they
 * don't teach. This hook doesn't offer that, so the UI reflects the intended
 * rule; closing it properly is a backend change.
 *
 * Same "courtesy pre-check" stance as `useCanAccessStudentDetails`: this only
 * withholds edit access on positive evidence of denial, never blocks while
 * assignment data hasn't loaded yet, and real enforcement is still expected
 * server-side.
 */
export function useCanEditResults(
  classId: string,
  classArmId: string,
  subjectId: string,
) {
  const isAdmin = useIsAdmin();
  const { data: dashboard, isLoading } = useGetStaffDashboard();

  const canEditArm = (armId: string) => {
    if (isAdmin || isDemoModeEnabled) return true;
    if (!dashboard || !classId || !subjectId) return true;
    return dashboard.classes.some(
      (staffClass) =>
        staffClass.classId === classId &&
        (!staffClass.classArmId || staffClass.classArmId === armId) &&
        staffClass.taughtSubjectIds.includes(subjectId),
    );
  };
  const canEdit = classArmId
    ? canEditArm(classArmId)
    : isAdmin ||
      isDemoModeEnabled ||
      !dashboard ||
      dashboard.classes.some(
        (staffClass) =>
          staffClass.classId === classId &&
          staffClass.taughtSubjectIds.includes(subjectId),
      );

  return { canEdit, canEditArm, isCheckReady: !isLoading };
}

export function useUpdateStaffProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: StaffProfile) => StaffService.updateProfile(data),
    onSuccess: (profile) => {
      notifySuccess({ message: "Profile updated successfully." });
      // Write the resolved profile in synchronously — `invalidateQueries`
      // alone only starts a background refetch, so a caller reading the
      // cache right after this mutation settles (e.g. to clear a "picking
      // photo" local-preview state) would still see the pre-upload photo.
      queryClient.setQueryData<StaffDashboard>(
        QUERY_KEYS.staffDashboard.root,
        (current) => (current ? { ...current, profile } : current),
      );
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffDashboard.root,
      });
    },
    onError: (error) => {
      handleApiError(error);
    },
  });
}

export function useUpdateSchoolMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: UpdateSchoolMediaParams) =>
      StaffService.updateSchoolMedia(params),
    onSuccess: (profile, { kind }) => {
      notifySuccess({
        message:
          kind === "logo"
            ? "School logo updated successfully."
            : "School signature updated successfully.",
      });
      queryClient.setQueryData<StaffDashboard>(
        QUERY_KEYS.staffDashboard.root,
        (current) => (current ? { ...current, profile } : current),
      );
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffDashboard.root,
      });
    },
  });
}
