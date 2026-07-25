import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { notifySuccess } from "~/lib/utils/toast";
import StaffService from "./api";
import type {
  StaffDashboard,
  StaffProfile,
  UpdateSchoolMediaParams,
} from "./types";

export function isAdminRole(role: string) {
  return role.toLowerCase().includes("admin");
}

export function useGetStaffDashboard() {
  return useQuery<StaffDashboard, Error>({
    queryKey: QUERY_KEYS.staffDashboard.root,
    queryFn: StaffService.getDashboard,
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

export function useUpdateSchoolMedia() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: UpdateSchoolMediaParams) =>
      StaffService.updateSchoolMedia(params),
    onSuccess: (profile, { kind }) => {
      notifySuccess({
        message:
          kind === "logo"
            ? "School logo updated successfully."
            : "School signature updated successfully.",
      });
      queryClient.setQueryData<StaffDashboard>(
        QUERY_KEYS.staffDashboard.root,
        (current) => (current ? { ...current, profile } : current),
      );
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.staffDashboard.root,
      });
    },
  });
}
