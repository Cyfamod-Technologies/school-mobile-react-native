import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { notifySuccess } from "~/lib/utils/toast";
import { useAuthStore } from "~/hooks/use-auth-store";
import StaffService from "./api";
import {
  type StaffDashboard,
  type StaffProfile,
  type UpdateSchoolMediaParams,
} from "./types";

/** Whether the signed-in staff account is an admin (from the login role). */
export function useIsAdmin() {
  const staffRole = useAuthStore((state) => state.staffRole);
  return staffRole?.toLowerCase().includes("admin") ?? false;
}

export function useGetStaffDashboard() {
  // const isAdmin = useIsAdmin();
  return useQuery<StaffDashboard, Error>({
    queryKey: QUERY_KEYS.staffDashboard.root,
    queryFn: StaffService.getDashboard,
    // enabled: !isAdmin,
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
