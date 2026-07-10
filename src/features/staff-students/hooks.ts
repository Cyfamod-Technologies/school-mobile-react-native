import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import StaffStudentService from "./api";
import type { StaffStudentDetail, StaffStudentFilters } from "./types";

export function useGetStaffStudents(filters: StaffStudentFilters) {
  return useQuery<StaffStudentDetail[], Error>({
    queryKey: QUERY_KEYS.staffStudents.table({ ...filters }),
    queryFn: () => StaffStudentService.getStudents(filters),
    enabled: isDemoModeEnabled,
  });
}

export function useGetStaffStudentDetail(admissionNumber: string) {
  return useQuery<StaffStudentDetail | null, Error>({
    queryKey: QUERY_KEYS.staffStudents.byId(admissionNumber),
    queryFn: () => StaffStudentService.getStudentDetail(admissionNumber),
    enabled: isDemoModeEnabled && !!admissionNumber,
  });
}
