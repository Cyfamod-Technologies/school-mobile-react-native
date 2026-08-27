import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { handleApiError } from "~/lib/utils/error-handler";
import { notifySuccess } from "~/lib/utils/toast";
import SchoolService from "./api";

export function useGetSchoolBranding() {
  return useQuery({
    queryKey: QUERY_KEYS.school.branding,
    queryFn: SchoolService.getSchoolBranding,
    // `staleTime` is 30 minutes because logo/name rarely change, but this
    // response also carries `currentSession`/`currentTerm` — the field
    // `useInvalidateDashboardOnSessionChange` (features/staff/hooks.ts)
    // watches to catch a school advancing its session, and the field
    // `useCurrentAcademicPeriod` hands out as ground truth to every staff
    // screen. Neither override forced this query to actually refetch while
    // the app stayed foregrounded, so a staff member could sit on a stale
    // session for the full 30 minutes — the same bug fixed on the student
    // side in `useGetStudentDashboard` (features/student/hooks.ts), just
    // with a longer window. `"always"` plus polling closes it here too.
    refetchOnWindowFocus: "always",
    refetchInterval: 1000 * 60 * 2,
    staleTime: 30 * 60 * 1000,
  });
}

export function useGetResultPageSettings(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.school.resultPageSettings,
    queryFn: SchoolService.getResultPageSettings,
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateResultPageSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: SchoolService.updateResultPageSettings,
    onSuccess: (settings) => {
      queryClient.setQueryData(QUERY_KEYS.school.resultPageSettings, settings);
      notifySuccess({ message: "Result settings updated." });
    },
    onError: (error) => {
      handleApiError(error);
    },
  });
}
