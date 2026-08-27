import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { useAuthStore } from "~/hooks/use-auth-store";
import { useGetProfile } from "~/features/auth/hooks";
import { notifySuccess } from "~/lib/utils/toast";
import { handleApiError } from "~/lib/utils/error-handler";
import StudentService from "./api";
import type { StudentDashboard, StudentSessionsResult } from "./types";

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
    // The dashboard's session/term comes from the school's current
    // session/term, which staff can advance at any time — a student sitting
    // on a stale copy for up to 5 minutes (the default staleTime) would keep
    // seeing the old session. `"always"` forces a refetch on app-foreground
    // regardless of staleness, same as `useStudentSessions` below.
    refetchOnWindowFocus: "always",
    // Staff has `useInvalidateDashboardOnSessionChange`, which watches a
    // separate, already-fetched `GET /school` call to catch a session switch
    // immediately. Students have no equivalent lightweight endpoint — this
    // dashboard call *is* the only source of `currentSessionId`/`subjects`
    // — so a student who stays foregrounded through a session switch (never
    // triggering the app-foreground refetch above) would otherwise keep
    // serving the previous session's data for the full 5-minute staleTime.
    // Polling on a timer closes that gap. `refetchIntervalInBackground`
    // defaults to false, and `focusManager` is wired to `AppState` above, so
    // this only fires while the app is actually foregrounded.
    refetchInterval: 1000 * 60 * 2,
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

export function useStudentSessions() {
  const role = useAuthStore((s) => s.role);
  const admissionNumber = useActiveChildAdmissionNumber();

  return useQuery<StudentSessionsResult, Error>({
    queryKey: QUERY_KEYS.studentSessions.root,
    queryFn: StudentService.getSessions,
    enabled:
      role === "student" ||
      (role === "parent" && isDemoModeEnabled && Boolean(admissionNumber)),
    // `requirePinForPdfDownload` is a school-wide admin toggle — a student
    // sitting on a stale copy for up to 5 minutes (the default staleTime)
    // could see the wrong PIN requirement. `"always"` (vs. `true`) forces a
    // refetch on app-foreground regardless of staleness.
    refetchOnWindowFocus: "always",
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
    // Sentry-only label — download goes through `expo-file-system` directly
    // (see `StudentService.downloadResult`), bypassing axios entirely, so a
    // failure here is never a "Network Error"/timeout the shared reporter
    // would need to second-guess against connectivity — it's a bad
    // response, a missing cache dir, or a device-storage problem.
    meta: { errorTag: "result_download" },
    onError: (error) => {
      handleApiError(error);
    },
  });
}

/**
 * Persists a PDF already fetched by `useDownloadStudentResult` to a location
 * the student can find again later. A separate, explicit action so a fetch
 * doesn't imply a save — the student chooses this from the post-download
 * "Save to Phone / Share" prompt.
 */
export function useSaveResultToDevice() {
  return useMutation({
    mutationFn: (result: Parameters<typeof StudentService.saveToDevice>[0]) =>
      StudentService.saveToDevice(result),
    // Sentry-only label — isolates Storage Access Framework / Documents-
    // folder failures (permission denied, no space, an iOS sandbox quirk)
    // from the generic "mutation_error" bucket, since these are inherently
    // device-specific rather than backend-caused.
    meta: { errorTag: "result_save_to_device" },
    onError: (error) => {
      handleApiError(error);
    },
  });
}

/**
 * Opens the share sheet for a PDF already fetched by `useDownloadStudentResult`
 * — a separate, explicit action so sharing never happens as a side effect
 * of saving.
 */
export function useShareResult() {
  return useMutation({
    mutationFn: (localUri: string) => StudentService.shareResult(localUri),
    // Sentry-only label — same reasoning as `useSaveResultToDevice`: a
    // share-sheet failure is a device/OS condition, not a backend one.
    meta: { errorTag: "result_share" },
    onError: (error) => {
      handleApiError(error);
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
    // Not an optimistic update (see docs/optimistic-updates.md — account
    // changes like this are explicitly the kind of high-stakes, non-idempotent
    // action that should wait for the server response rather than guess at
    // it). This still writes the *confirmed* response straight into the
    // dashboard cache — the same pattern `useUpdateStudentProfile` below
    // already uses — so callers reading from the query don't have to wait
    // out an extra invalidate-triggered refetch to see their own change.
    onSuccess: (parent) => {
      queryClient.setQueryData<StudentDashboard>(
        QUERY_KEYS.studentDashboard.byChild(undefined),
        (old) =>
          old
            ? {
                ...old,
                profile: {
                  ...old.profile,
                  guardianFirstName: parent.firstName,
                  guardianMiddleName: parent.middleName ?? "",
                  guardianLastName: parent.lastName,
                  guardianPhone: parent.phone,
                  email: parent.email ?? "",
                },
              }
            : old,
      );
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.studentParent.root,
      });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.users.me("student"),
      });
      notifySuccess({ message: "Guardian details updated successfully." });
    },
    onError: (error) => {
      handleApiError(error);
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
      handleApiError(error);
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
