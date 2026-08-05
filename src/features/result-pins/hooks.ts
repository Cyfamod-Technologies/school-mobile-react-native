import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { useAuthStore } from "~/hooks/use-auth-store";
import { notifySuccess } from "~/lib/utils/toast";
import { handleApiError } from "~/lib/utils/error-handler";
import ResultPinService from "./api";
import type { GenerateResultPinPayload } from "./types";

export function useGetResultPins(studentId: string, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.resultPins.byStudent(studentId),
    queryFn: () => ResultPinService.getResultPins(studentId),
    enabled: enabled && !!studentId,
  });
}

/**
 * The signed-in student's own result PINs.
 *
 * Student role only. `GET /student/result-pins` resolves the student from the
 * token, so a parent account would get its own (empty) set rather than the
 * active child's — there is no child-scoped variant of this endpoint. The
 * dashboard entry point is hidden for parents to match.
 */
export function useGetMyResultPins() {
  const role = useAuthStore((s) => s.role);

  return useQuery({
    queryKey: QUERY_KEYS.resultPins.mine,
    queryFn: () => ResultPinService.getMyResultPins(),
    enabled: role === "student",
  });
}

export function useGenerateResultPin(studentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: GenerateResultPinPayload) =>
      ResultPinService.generateResultPin(studentId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.resultPins.byStudent(studentId),
      });
      notifySuccess({ message: "Result PIN generated successfully." });
    },
    onError: (error) => {
      handleApiError(error);
    },
  });
}

export function useInvalidateResultPin(studentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (resultPinId: string) =>
      ResultPinService.invalidateResultPin(resultPinId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.resultPins.byStudent(studentId),
      });
      notifySuccess({ message: "Result PIN invalidated." });
    },
    onError: (error) => {
      handleApiError(error);
    },
  });
}
