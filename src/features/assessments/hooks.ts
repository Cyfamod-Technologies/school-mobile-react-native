import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { useClasses, useSubjects } from "~/features/reference-data/hooks";
import { useGetStaffDashboard, useIsAdmin } from "~/features/staff/hooks";
import { resultEntryClasses, resultEntrySubjects } from "./subject-options";
import AssessmentService from "./api";
import type {
  AssessmentComponent,
  AssessmentComponentFilters,
  ResultEntryFilters,
  ResultEntryStudent,
  SubmitResultsPayload,
} from "./types";

/**
 * The mutation payload carries the roster filters plus the rows being saved.
 * Only the filters form the roster's query key, so `results` has to be
 * dropped or the key won't match the cache entry the screen reads from.
 */
const rosterFiltersOf = ({
  sessionId,
  termId,
  classId,
  classArmId,
  subjectId,
}: ResultEntryFilters) => ({
  sessionId,
  termId,
  classId,
  classArmId,
  subjectId,
});

export function useResultEntryClasses(sessionId: string) {
  const isAdmin = useIsAdmin();
  const classes = useClasses(isAdmin);
  const dashboard = useGetStaffDashboard();
  return {
    data: resultEntryClasses(
      classes.data ?? [],
      dashboard.data?.classes ?? [],
      sessionId,
      isAdmin,
    ),
    isLoading: isAdmin ? classes.isLoading : dashboard.isLoading,
    isError: isAdmin ? classes.isError : dashboard.isError,
  };
}

export function useResultEntrySubjects(
  sessionId: string,
  classId: string,
  classArmId: string,
) {
  const isAdmin = useIsAdmin();
  const subjects = useSubjects();
  const dashboard = useGetStaffDashboard();
  const assigned = useQuery({
    queryKey: QUERY_KEYS.resultEntry.subjects(sessionId, classId, classArmId),
    queryFn: () =>
      AssessmentService.getAssignedSubjectIds(sessionId, classId, classArmId),
    enabled: !!sessionId && !!classId,
  });

  return {
    data: resultEntrySubjects(
      subjects.data ?? [],
      (dashboard.data?.classes ?? []).filter(
        (assignment) => assignment.sessionId === sessionId,
      ),
      classId,
      classArmId,
      isAdmin,
      assigned.data ?? [],
    ),
    isLoading:
      subjects.isLoading ||
      assigned.isFetching ||
      (!isAdmin && dashboard.isLoading),
    isError:
      subjects.isError || assigned.isError || (!isAdmin && dashboard.isError),
  };
}

export function useGetAssessmentComponents(
  filters: AssessmentComponentFilters,
) {
  return useQuery<AssessmentComponent[], Error>({
    queryKey: QUERY_KEYS.resultEntry.components(filters),
    queryFn: () => AssessmentService.getComponents(filters),
    enabled: !!filters.subjectId && !!filters.sessionId && !!filters.termId,
    // An empty response must not hide score inputs for the rest of the login
    // after an administrator configures this subject's assessments.
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    meta: { suppressGlobalError: true },
  });
}

/**
 * `sessionId` is required, not optional: both requests behind this roster
 * (`/students` and `/results`) return every session's rows when it is
 * missing. The screen's Load button already gates on it, so this is the
 * backstop for any other caller.
 */
export function useGetResultEntryRoster(
  filters: ResultEntryFilters,
  enabled: boolean,
) {
  return useQuery<ResultEntryStudent[], Error>({
    queryKey: QUERY_KEYS.resultEntry.roster({ ...filters }),
    queryFn: () => AssessmentService.getRoster(filters),
    enabled: enabled && !!filters.sessionId,
  });
}

/**
 * Saves a single roster row while the teacher types, so it deliberately stays
 * silent: no success toast, since it would fire on every debounce. The screen
 * reports per-row outcome with a status badge instead, which is also why the
 * global error handler is suppressed.
 *
 * Writes optimistically into the roster cache. The screen seeds its inputs
 * from that cache once per filter context, so without this a teacher who
 * leaves the context and comes back within the 5-minute `staleTime` re-seeds
 * from the pre-save roster and sees their score vanish despite a "Saved"
 * badge.
 */
export function useAutosaveResults() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SubmitResultsPayload) =>
      AssessmentService.submitResults(payload),
    meta: { suppressGlobalError: true },
    // There is no save button to fall back on, so ride out a flaky connection
    // rather than stranding the row on "Not saved".
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),

    onMutate: async (payload) => {
      const rosterKey = QUERY_KEYS.resultEntry.roster(rosterFiltersOf(payload));

      // Stop an in-flight roster refetch from landing on top of this write.
      await queryClient.cancelQueries({ queryKey: rosterKey });

      const previous =
        queryClient.getQueryData<ResultEntryStudent[]>(rosterKey);

      queryClient.setQueryData<ResultEntryStudent[]>(rosterKey, (old) =>
        old?.map((student) => {
          const row = payload.results.find(
            (result) => result.studentId === student.id,
          );
          return row
            ? {
                ...student,
                scores: {
                  ...student.scores,
                  ...Object.fromEntries(
                    Object.entries(row.scores).map(([id, value]) => [
                      id,
                      value ?? undefined,
                    ]),
                  ),
                },
              }
            : student;
        }),
      );

      return { rosterKey, previous };
    },

    onError: (_error, payload, context) => {
      if (!context?.previous) return;

      // Restore only the components this save touched. Autosave rows overlap,
      // so restoring the whole snapshot would also revert a different row that
      // saved successfully while this one was still in flight.
      queryClient.setQueryData<ResultEntryStudent[]>(context.rosterKey, (old) =>
        old?.map((student) => {
          const row = payload.results.find(
            (result) => result.studentId === student.id,
          );
          if (!row) return student;

          const before = context.previous?.find(
            (snapshot) => snapshot.id === student.id,
          );
          const scores = { ...student.scores };
          for (const componentId of Object.keys(row.scores)) {
            scores[componentId] = before?.scores[componentId];
          }
          return { ...student, scores };
        }),
      );
    },

    onSettled: (_data, _error, _payload, context) => {
      if (!context) return;

      // Mark stale without refetching now — an immediate refetch would
      // overwrite scores the teacher is still typing. The roster refetches the
      // next time this context is opened, which is exactly the case that was
      // showing pre-save values.
      queryClient.invalidateQueries({
        queryKey: context.rosterKey,
        refetchType: "none",
      });
    },
  });
}
