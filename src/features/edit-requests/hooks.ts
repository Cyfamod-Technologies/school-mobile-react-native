import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { notifySuccess } from "~/lib/utils/toast";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import EditRequestService from "./api";
import type { SubmitEditRequestPayload } from "./types";

export function useGetPendingEditRequest(admissionNumber?: string) {
  return useQuery({
    queryKey: QUERY_KEYS.editRequests.byChild(admissionNumber),
    queryFn: () => EditRequestService.getPending(admissionNumber as string),
    enabled: isDemoModeEnabled && !!admissionNumber,
  });
}

export function useSubmitEditRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: SubmitEditRequestPayload) =>
      EditRequestService.submit(payload),
    onSuccess: (_, variables) => {
      notifySuccess({
        message: "Your changes were submitted for admin approval.",
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.editRequests.byChild(
          variables.targetAdmissionNumber,
        ),
      });
    },
  });
}
