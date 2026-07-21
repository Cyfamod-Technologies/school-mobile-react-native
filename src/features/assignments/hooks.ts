import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { notifySuccess } from "~/lib/utils/toast";
import { useAuthStore } from "~/hooks/use-auth-store";
import AssignmentService from "~/features/assignments/api";
import type {
  AssignmentAttachment,
  AssignmentFormValues,
  StudentAssignmentListFilter,
  TeacherAssignmentListFilter,
} from "~/features/assignments/types";

function useAssignmentAdmissionNumber() {
  const role = useAuthStore((state) => state.role);
  const activeChildAdmissionNumber = useAuthStore(
    (state) => state.activeChildAdmissionNumber,
  );

  return {
    admissionNumber:
      role === "parent" ? (activeChildAdmissionNumber ?? undefined) : undefined,
    enabled:
      role === "student" ||
      (role === "parent" && Boolean(activeChildAdmissionNumber)),
  };
}

export function useTeacherAssignmentOptions() {
  return useQuery({
    queryKey: QUERY_KEYS.assignments.teacherOptions,
    queryFn: AssignmentService.getTeacherOptions,
    staleTime: Infinity,
  });
}

export function useTeacherAssignments(
  filter: TeacherAssignmentListFilter,
  enabled = true,
) {
  return useQuery({
    queryKey: QUERY_KEYS.assignments.teacherList(filter),
    queryFn: () => AssignmentService.getTeacherAssignments({ filter }),
    enabled,
  });
}

export function useTeacherAssignment(id: string) {
  return useQuery({
    queryKey: QUERY_KEYS.assignments.detail(id),
    queryFn: () => AssignmentService.getTeacherAssignment(id),
    enabled: Boolean(id),
  });
}

export function useCreateTeacherAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (values: AssignmentFormValues) =>
      AssignmentService.createTeacherAssignment(values),
    onSuccess: () => {
      notifySuccess({ message: "Assignment published successfully." });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.assignments.all,
      });
    },
  });
}

export function useUpdateTeacherAssignment(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (values: AssignmentFormValues) =>
      AssignmentService.updateTeacherAssignment({ id, values }),
    onSuccess: () => {
      notifySuccess({ message: "Assignment updated successfully." });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.assignments.all,
      });
    },
  });
}

export function useDeleteTeacherAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: AssignmentService.deleteTeacherAssignment,
    onSuccess: () => {
      notifySuccess({ message: "Assignment deleted." });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.assignments.all,
      });
    },
  });
}

export function useAssignmentSubmissions(assignmentId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.assignments.submissions(assignmentId),
    queryFn: () => AssignmentService.getAssignmentSubmissions(assignmentId),
    enabled: Boolean(assignmentId),
  });
}

export function useAssignmentSubmission(
  assignmentId: string,
  submissionId: string,
) {
  return useQuery({
    queryKey: QUERY_KEYS.assignments.submission(assignmentId, submissionId),
    queryFn: () =>
      AssignmentService.getAssignmentSubmission(assignmentId, submissionId),
    enabled: Boolean(assignmentId && submissionId),
  });
}

export function useStudentAssignments(filter: StudentAssignmentListFilter) {
  const { admissionNumber, enabled } = useAssignmentAdmissionNumber();

  return useQuery({
    queryKey: QUERY_KEYS.assignments.studentList(admissionNumber, filter),
    queryFn: () =>
      AssignmentService.getStudentAssignments({ admissionNumber, filter }),
    enabled,
  });
}

export function useStudentAssignment(assignmentId: string) {
  const { admissionNumber, enabled } = useAssignmentAdmissionNumber();

  return useQuery({
    queryKey: QUERY_KEYS.assignments.studentDetail(
      admissionNumber,
      assignmentId,
    ),
    queryFn: () =>
      AssignmentService.getStudentAssignment(assignmentId, admissionNumber),
    enabled: enabled && Boolean(assignmentId),
  });
}

export function useSubmitStudentAssignment(assignmentId: string) {
  const queryClient = useQueryClient();
  const { admissionNumber } = useAssignmentAdmissionNumber();

  return useMutation({
    mutationFn: (attachments: AssignmentAttachment[]) =>
      AssignmentService.submitStudentAssignment({
        admissionNumber,
        assignmentId,
        attachments,
      }),
    onSuccess: () => {
      notifySuccess({ message: "Assignment submitted successfully." });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.assignments.all });
    },
  });
}
