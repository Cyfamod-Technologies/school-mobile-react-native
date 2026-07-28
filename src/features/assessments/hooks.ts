import { useMutation, useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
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

/**
 * Saves a single roster row while the teacher types, so it deliberately stays
 * silent: no success toast (it would fire on every debounce) and no roster
 * invalidation (the refetch would overwrite scores still being edited). The
 * screen reports per-row outcome with a status badge instead, which is also
 * why the global error handler is suppressed.
 */
export function useAutosaveResults() {
  return useMutation({
    mutationFn: (payload: SubmitResultsPayload) =>
      AssessmentService.submitResults(payload),
    meta: { suppressGlobalError: true },
    // There is no save button to fall back on, so ride out a flaky connection
    // rather than stranding the row on "Not saved".
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
  });
}
