import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { notifySuccess } from "~/lib/utils/toast";
import AssessmentService from "./api";
import type {
  AssessmentComponent,
  ResultEntryFilters,
  ResultEntryStudent,
  SubmitResultsPayload,
} from "./types";

export function useGetAssessmentComponents() {
  return useQuery<AssessmentComponent[], Error>({
    queryKey: QUERY_KEYS.resultEntry.components,
    queryFn: AssessmentService.getComponents,
    enabled: isDemoModeEnabled,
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
    enabled: isDemoModeEnabled && enabled,
  });
}

export function useSubmitResults() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SubmitResultsPayload) =>
      AssessmentService.submitResults(payload),
    onSuccess: (_, variables) => {
      notifySuccess({ message: "Results saved successfully." });
      const { session, term, class: className, classArm, subject } =
        variables;
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.resultEntry.roster({
          session,
          term,
          class: className,
          classArm,
          subject,
        }),
      });
    },
  });
}
