import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { notifySuccess } from "~/lib/utils/toast";
import AssessmentService from "./api";
import type {
  AssessmentComponent,
  ResultEntryFilters,
  ResultEntryStudent,
  SubmitResultsPayload,
} from "./types";

export function useGetAssessmentComponents(subjectId?: string) {
  return useQuery<AssessmentComponent[], Error>({
    queryKey: QUERY_KEYS.resultEntry.components(subjectId),
    queryFn: () => AssessmentService.getComponents(subjectId),
    enabled: !!subjectId,
    staleTime: Infinity,
  });
}

export function useGetResultEntryRoster(
  filters: ResultEntryFilters,
  enabled: boolean,
) {
  return useQuery<ResultEntryStudent[], Error>({
    queryKey: QUERY_KEYS.resultEntry.roster({ ...filters }),
    queryFn: () => AssessmentService.getRoster(filters),
    enabled,
  });
}

export function useSubmitResults() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SubmitResultsPayload) =>
      AssessmentService.submitResults(payload),
    onSuccess: (_, variables) => {
      notifySuccess({ message: "Results saved successfully." });
      const { sessionId, termId, classId, classArmId, subjectId } = variables;
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.resultEntry.roster({
          sessionId,
          termId,
          classId,
          classArmId,
          subjectId,
        }),
      });
    },
  });
}
