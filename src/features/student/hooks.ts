import { useMutation, useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import StudentService from "./api";
import type { StudentDashboard } from "./types";

export function useGetStudentDashboard() {
  return useQuery<StudentDashboard, Error>({
    queryKey: QUERY_KEYS.studentDashboard.root,
    queryFn: StudentService.getDashboard,
    enabled: isDemoModeEnabled,
  });
}

export function useValidateStudentResult() {
  return useMutation({
    mutationFn: StudentService.validateResult,
  });
}

export function useDownloadStudentResult() {
  return useMutation({
    mutationFn: StudentService.downloadResult,
  });
}
