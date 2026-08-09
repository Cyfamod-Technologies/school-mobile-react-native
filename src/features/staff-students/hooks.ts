import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { notifySuccess } from "~/lib/utils/toast";
import { handleApiError } from "~/lib/utils/error-handler";
import StaffStudentService from "./api";
import type {
  StaffStudentDetail,
  StaffStudentFilters,
  StudentSkillRating,
  StudentSkillRatingFilters,
  StudentSkillType,
  SubmitStudentSkillRatingsPayload,
  TermSummary,
  TermSummaryFilters,
  UpdateParentPayload,
  UpdateStaffStudentPayload,
  UpdateTermSummaryPayload,
} from "./types";

/**
 * `sessionId` gates the query rather than defaulting to "no filter": the
 * school's current session arrives a tick after mount (it comes from
 * `useCurrentAcademicPeriod`), and firing without it returns the roster
 * across every session the student has ever been enrolled in — then caches
 * that unscoped result under its own key.
 */
export function useGetStaffStudents(
  filters: StaffStudentFilters,
  enabled = true,
) {
  return useQuery<StaffStudentDetail[], Error>({
    queryKey: QUERY_KEYS.staffStudents.table({ ...filters }),
    queryFn: () => StaffStudentService.getStudents(filters),
    enabled: enabled && !!filters.sessionId,
  });
}

export function useGetStaffStudentDetail(studentId: string) {
  return useQuery<StaffStudentDetail | null, Error>({
    queryKey: QUERY_KEYS.staffStudents.byId(studentId),
    queryFn: () => StaffStudentService.getStudentDetail(studentId),
    enabled: !!studentId,
  });
}

export function useGetStudentSkillTypes(studentId: string, enabled: boolean) {
  return useQuery<StudentSkillType[], Error>({
    queryKey: QUERY_KEYS.staffStudents.skillTypes(studentId),
    queryFn: () => StaffStudentService.getSkillTypes(studentId),
    enabled: enabled && !!studentId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useGetStudentSkillRatings(
  filters: StudentSkillRatingFilters,
  enabled: boolean,
) {
  return useQuery<StudentSkillRating[], Error>({
    queryKey: QUERY_KEYS.staffStudents.skillRatings({ ...filters }),
    queryFn: () => StaffStudentService.getSkillRatings(filters),
    enabled:
      enabled && !!filters.studentId && !!filters.sessionId && !!filters.termId,
  });
}

export function useSubmitStudentSkillRatings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SubmitStudentSkillRatingsPayload) =>
      StaffStudentService.submitSkillRatings(payload),
    onSuccess: (_, variables) => {
      notifySuccess({ message: "Skill ratings saved successfully." });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffStudents.skillRatings({
          studentId: variables.studentId,
          sessionId: variables.sessionId,
          termId: variables.termId,
        }),
      });
    },
    onError: (error) => {
      handleApiError(error);
    },
  });
}

export function useGetTermSummary(
  filters: TermSummaryFilters,
  enabled: boolean,
) {
  return useQuery<TermSummary, Error>({
    queryKey: QUERY_KEYS.staffStudents.termSummary({ ...filters }),
    queryFn: () => StaffStudentService.getTermSummary(filters),
    enabled:
      enabled && !!filters.studentId && !!filters.sessionId && !!filters.termId,
  });
}

export function useUpdateTermSummary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateTermSummaryPayload) =>
      StaffStudentService.updateTermSummary(payload),
    onSuccess: (_, variables) => {
      // Shared by TermCommentsSheet and AttendanceSheet — both save through
      // this same TermSummary record, just different fields on it.
      notifySuccess({ message: "Saved successfully." });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffStudents.termSummary({
          studentId: variables.studentId,
          sessionId: variables.sessionId,
          termId: variables.termId,
        }),
      });
    },
    onError: (error) => {
      handleApiError(error);
    },
  });
}

export function useUpdateStaffStudent(studentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateStaffStudentPayload) =>
      StaffStudentService.updateStudent(studentId, payload),
    onSuccess: () => {
      notifySuccess({ message: "Student information saved." });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffStudents.byId(studentId),
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffStudents.all,
      });
    },
    onError: (error) => {
      handleApiError(error);
    },
  });
}

export function useUpdateParent(studentId: string, parentId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateParentPayload) => {
      if (!parentId) {
        return Promise.reject(
          new Error("No guardian is linked to this student."),
        );
      }
      return StaffStudentService.updateParent(parentId, payload);
    },
    onSuccess: () => {
      notifySuccess({ message: "Guardian information saved." });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffStudents.byId(studentId),
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffStudents.all,
      });
    },
    onError: (error) => {
      handleApiError(error);
    },
  });
}
