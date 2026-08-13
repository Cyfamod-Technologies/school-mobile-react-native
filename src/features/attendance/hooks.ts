import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { useAuthStore } from "~/hooks/use-auth-store";
import {
  useCurrentAcademicPeriod,
  useGetStaffDashboard,
  useIsAdmin,
} from "~/features/staff/hooks";
import type { StaffClass } from "~/features/staff/types";
import AttendanceService from "./api";
import type {
  AttendanceContext,
  AttendanceModeInfo,
  AttendanceRosterStudent,
  SaveAttendanceParams,
  StudentAttendanceFilters,
  StudentAttendanceHistory,
} from "./types";

/**
 * The teacher's class-teacher assignments, which is exactly who may take
 * attendance — `StudentAttendanceController::store` checks
 * `allowsClassTeacherStudent`, so a subject teacher's POST is refused.
 *
 * Assignments from the school's *current* session are preferred, matching the
 * web client: an old assignment would let a teacher open a register the
 * backend then rejects, since teacher writes are forced onto the current
 * session and term. Where no assignment carries the current session (the
 * backend can omit `session` on an assignment), all class-teacher assignments
 * are offered rather than none — showing an empty screen to a real class
 * teacher is the worse failure.
 *
 * Admins are excluded on purpose: this is the class-teacher register, and an
 * admin has no class-teacher assignment to take it for. Attendance
 * administration stays on the web client.
 */
export function useClassTeacherAssignments() {
  const isAdmin = useIsAdmin();
  const { data: dashboard, isLoading } = useGetStaffDashboard();
  const { sessionId, isLoading: isLoadingPeriod } = useCurrentAcademicPeriod();

  const assignments = useMemo<StaffClass[]>(() => {
    if (isAdmin || !dashboard) return [];

    const classTeacherClasses = dashboard.classes.filter(
      (staffClass) => staffClass.isClassTeacher,
    );

    if (!sessionId) return classTeacherClasses;

    const currentSessionClasses = classTeacherClasses.filter(
      (staffClass) => staffClass.sessionId === sessionId,
    );

    return currentSessionClasses.length > 0
      ? currentSessionClasses
      : classTeacherClasses;
  }, [dashboard, isAdmin, sessionId]);

  return {
    assignments,
    /** Whether Attendance should be offered at all. */
    canTakeAttendance: assignments.length > 0,
    isLoading: isLoading || isLoadingPeriod,
  };
}

/**
 * One class register for one date. Disabled until a class and the school's
 * academic period are both known — an unscoped request would return another
 * class's students.
 */
export function useAttendanceRegister(
  context: AttendanceContext,
  enabled = true,
) {
  return useQuery<AttendanceRosterStudent[], Error>({
    queryKey: QUERY_KEYS.attendance.register(context),
    queryFn: () => AttendanceService.getRegister(context),
    enabled:
      enabled &&
      !!context.date &&
      !!context.sessionId &&
      !!context.termId &&
      !!context.classId,
  });
}

/**
 * A term's `daily`/`manual` attendance entry mode, fresher than whatever
 * `GET /school` cached on `useCurrentAcademicPeriod` — that value is enough
 * to render instantly, but this is the one to trust once it lands, and the
 * one to refetch after a locked-register 422 so the screen catches up to a
 * setting an admin just changed.
 */
export function useAttendanceMode(
  sessionId: string,
  termId: string,
  enabled = true,
) {
  return useQuery<AttendanceModeInfo, Error>({
    queryKey: QUERY_KEYS.attendance.mode({ sessionId, termId }),
    queryFn: () => AttendanceService.getMode({ sessionId, termId }),
    enabled: enabled && !!sessionId && !!termId,
  });
}

/**
 * Saves one student's status, writing the new status into the register cache
 * before the request resolves so the row responds to the tap immediately.
 *
 * Follows `docs/optimistic-updates.md` with one deliberate omission: there is
 * no `onSettled` invalidate. The register is up to 500 rows, and refetching
 * all of them on every tap would fight the teacher going down the list. The
 * rollback in `onError` already restores server truth — a single-entry
 * `updateOrCreate` has no result to reconcile beyond the status we sent.
 *
 * `suppressGlobalError` because the register shows a per-row failure state and
 * a retry; a global toast on top of that would be noise.
 */
export function useSaveAttendance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: AttendanceService.saveAttendance,
    meta: { suppressGlobalError: true },

    onMutate: async ({
      studentId,
      status,
      ...context
    }: SaveAttendanceParams) => {
      const key = QUERY_KEYS.attendance.register(context);
      await queryClient.cancelQueries({ queryKey: key });

      const previous = queryClient.getQueryData<AttendanceRosterStudent[]>(key);

      queryClient.setQueryData<AttendanceRosterStudent[]>(key, (current) =>
        (current ?? []).map((student) =>
          student.id === studentId
            ? { ...student, savedStatus: status }
            : student,
        ),
      );

      return { key, previous };
    },

    onError: (_error, _params, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.key, context.previous);
      }
    },
  });
}

/**
 * The signed-in student's own attendance for a session/term/month.
 *
 * Student role only. `GET /student/attendance` resolves the student from the
 * token, so a parent account would get its own (empty) record rather than the
 * active child's — there is no child-scoped variant. The dashboard entry point
 * is hidden for parents to match, the same way result PINs are.
 */
export function useMyAttendance(
  filters: StudentAttendanceFilters,
  enabled = true,
) {
  const role = useAuthStore((s) => s.role);

  return useQuery<StudentAttendanceHistory, Error>({
    queryKey: QUERY_KEYS.attendance.mine(filters),
    queryFn: () => AttendanceService.getMyAttendance(filters),
    enabled:
      enabled &&
      role === "student" &&
      !!filters.sessionId &&
      !!filters.termId &&
      !!filters.month,
    // A register taken minutes ago should show on the next visit, not after
    // a staleTime lapse — same stance as the student's result PINs.
    refetchOnWindowFocus: "always",
  });
}
