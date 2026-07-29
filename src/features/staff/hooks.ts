import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { notifySuccess } from "~/lib/utils/toast";
import { handleApiError } from "~/lib/utils/error-handler";
import { useAuthStore } from "~/hooks/use-auth-store";
import { isDemoModeEnabled } from "~/lib/config/demo";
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

/** Copy shown when a subject-only teacher tries to open a student's details. */
export const CLASS_TEACHER_ONLY_NOTICE = {
  icon: "lock-closed-outline" as const,
  title: "Class teacher access only",
  description:
    "You're assigned to this class as a subject teacher. Only the class teacher can view a student's full profile.",
};

/**
 * Gates access to a student's details page/data to admins and the student's
 * class teacher — a staff member only assigned as a subject teacher for that
 * class/arm can't open it. Mirrors the backend's own rule in
 * `TeacherAssignmentScope::matchesContext`: the class must match, but the arm
 * only narrows the match when the *assignment* specifies one. An assignment
 * with no arm covers every arm of that class.
 */
export function useCanAccessStudentDetails() {
  const isAdmin = useIsAdmin();
  const { data: dashboard, isLoading } = useGetStaffDashboard();

  const canAccess = (student: {
    schoolClassId?: string;
    classArmId?: string;
  }) => {
    if (isAdmin || isDemoModeEnabled) return true;
    if (!student.schoolClassId) return false;
    return (dashboard?.classes ?? []).some(
      (staffClass) =>
        staffClass.isClassTeacher &&
        staffClass.classId === student.schoolClassId &&
        (!staffClass.classArmId ||
          staffClass.classArmId === student.classArmId),
    );
  };

  return {
    canAccess,
    isCheckReady: isAdmin || isDemoModeEnabled || !isLoading,
  };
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
    onError: (error) => {
      handleApiError(error);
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
