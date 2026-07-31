import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { handleApiError } from "~/lib/utils/error-handler";
import { notifySuccess } from "~/lib/utils/toast";
import SchoolService from "./api";

export function useGetSchoolBranding() {
  return useQuery({
    queryKey: QUERY_KEYS.school.branding,
    queryFn: SchoolService.getSchoolBranding,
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
