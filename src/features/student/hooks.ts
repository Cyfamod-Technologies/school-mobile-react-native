import { useEffect, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { useAuthStore } from "~/hooks/use-auth-store";
import { useGetProfile } from "~/features/auth/hooks";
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
    enabled: role !== "parent" || (isDemoModeEnabled && !!admissionNumber),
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
  return useMutation({
    mutationFn: StudentService.validateResult,
  });
}

export function useStudentSessions() {
  return useQuery({
    queryKey: ["student", "sessions"],
    queryFn: StudentService.getSessions,
  });
}

export function useDownloadStudentResult() {
  return useMutation({
    mutationFn: StudentService.downloadResult,
  });
}
