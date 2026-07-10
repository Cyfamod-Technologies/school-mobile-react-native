import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { notifySuccess } from "~/lib/utils/toast";
import StaffService from "./api";
import type { StaffDashboard, StaffProfile } from "./types";

export function useGetStaffDashboard() {
  return useQuery<StaffDashboard, Error>({
    queryKey: QUERY_KEYS.staffDashboard.root,
    queryFn: StaffService.getDashboard,
    enabled: isDemoModeEnabled,
  });
}

export function useUpdateStaffProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: StaffProfile) => StaffService.updateProfile(data),
    onSuccess: () => {
      notifySuccess({ message: "Profile updated successfully." });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffDashboard.root,
      });
    },
  });
}
