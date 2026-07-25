import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { useAuthStore } from "~/hooks/use-auth-store";
import { useGetProfile } from "~/features/auth/hooks";
import { notifyError, notifySuccess } from "~/lib/utils/toast";
import StudentService from "./api";
import type { StudentDashboard } from "./types";

/**
 * A parent's active child, or `undefined` for the student role (self).
 * Centralizes the role/active-child lookup so every data hook scopes
 * consistently to "whichever child the parent currently has selected".
 */
function useActiveChildAdmissionNumber() {
  const role = useAuthStore((s) => s.role);
  const activeChildAdmissionNumber = useAuthStore(
    (s) => s.activeChildAdmissionNumber,
  );
  return role === "parent"
    ? (activeChildAdmissionNumber ?? undefined)
    : undefined;
}

export function useGetStudentDashboard() {
  const role = useAuthStore((s) => s.role);
  const admissionNumber = useActiveChildAdmissionNumber();

  return useQuery<StudentDashboard, Error>({
    queryKey: QUERY_KEYS.studentDashboard.byChild(admissionNumber),
    queryFn: () => StudentService.getDashboard(admissionNumber),
    enabled:
      role === "student" ||
      (role === "parent" && isDemoModeEnabled && !!admissionNumber),
  });
}

/**
 * Surfaces a parent's children and keeps the active-child selection in sync,
 * defaulting to the first child the first time the list loads. No-op for
 * the student role (returns an empty children list).
 */
export function useParentChildren() {
  const role = useAuthStore((s) => s.role);
  const activeChildAdmissionNumber = useAuthStore(
    (s) => s.activeChildAdmissionNumber,
  );
  const setActiveChild = useAuthStore((s) => s.setActiveChild);
  const { data: profile } = useGetProfile(role === "parent");

  const children = useMemo(
    () => (role === "parent" ? (profile?.children ?? []) : []),
    [profile?.children, role],
  );

  useEffect(() => {
    if (
      role === "parent" &&
      children.length > 0 &&
      !activeChildAdmissionNumber
    ) {
      setActiveChild(children[0].admissionNumber);
    }
  }, [role, children, activeChildAdmissionNumber, setActiveChild]);

  return { children, activeChildAdmissionNumber, setActiveChild };
}

export function useValidateStudentResult() {
  const role = useAuthStore((s) => s.role);

  return useMutation({
    mutationFn: (
      params: Parameters<typeof StudentService.validateResult>[0],
    ) => {
      if (role === "parent" && !isDemoModeEnabled) {
        throw new Error(
          "Parent result access is not available on the server yet.",
        );
      }
      return StudentService.validateResult(params);
    },
  });
}

export function useStudentSessions() {
  const role = useAuthStore((s) => s.role);
  const admissionNumber = useActiveChildAdmissionNumber();

  return useQuery({
    queryKey: QUERY_KEYS.studentSessions.root,
    queryFn: StudentService.getSessions,
    enabled:
      role === "student" ||
      (role === "parent" && isDemoModeEnabled && Boolean(admissionNumber)),
  });
}

export function useDownloadStudentResult() {
  const role = useAuthStore((s) => s.role);

  return useMutation({
    mutationFn: (
      result: Parameters<typeof StudentService.downloadResult>[0],
    ) => {
      if (role === "parent" && !isDemoModeEnabled) {
        throw new Error(
          "Parent result access is not available on the server yet.",
        );
      }
      return StudentService.downloadResult(result);
    },
    onError: (error) => {
      notifyError({
        message: error.message || "Could not download your result.",
      });
    },
  });
}

export function useGetStudentParent() {
  const role = useAuthStore((s) => s.role);

  return useQuery({
    queryKey: QUERY_KEYS.studentParent.root,
    queryFn: StudentService.getParent,
    enabled: role === "student",
  });
}

export function useUpdateStudentParent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: StudentService.updateParent,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentParent.root,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.users.me("student"),
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentDashboard.root,
      });
      notifySuccess({ message: "Guardian details updated successfully." });
    },
    onError: (error) => {
      notifyError({
        message: error.message || "Could not update guardian details.",
      });
    },
  });
}

export function useUpdateStudentProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: StudentService.updateProfile,
    onSuccess: (dashboard) => {
      queryClient.setQueryData(
        QUERY_KEYS.studentDashboard.byChild(undefined),
        dashboard,
      );
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentParent.root,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.users.me("student"),
      });
      notifySuccess({ message: "Profile updated successfully." });
    },
    onError: (error) => {
      notifyError({ message: error.message || "Could not update profile." });
    },
  });
}

export function useStudentCountries() {
  const role = useAuthStore((s) => s.role);

  return useQuery({
    queryKey: QUERY_KEYS.studentReference.countries,
    queryFn: StudentService.getCountries,
    enabled: role === "student",
    staleTime: Infinity,
  });
}

export function useStudentStates(countryId?: string) {
  const role = useAuthStore((s) => s.role);

  return useQuery({
    queryKey: QUERY_KEYS.studentReference.states(countryId),
    queryFn: () => StudentService.getStates(countryId),
    enabled: role === "student",
    staleTime: Infinity,
  });
}

export function useStudentLgas(stateId?: string) {
  const role = useAuthStore((s) => s.role);

  return useQuery({
    queryKey: QUERY_KEYS.studentReference.lgas(stateId ?? ""),
    queryFn: () => StudentService.getLgas(stateId as string),
    enabled: role === "student" && Boolean(stateId),
    staleTime: Infinity,
  });
}

export function useStudentBloodGroups() {
  const role = useAuthStore((s) => s.role);

  return useQuery({
    queryKey: QUERY_KEYS.studentReference.bloodGroups,
    queryFn: StudentService.getBloodGroups,
    enabled: role === "student",
    staleTime: Infinity,
  });
}
