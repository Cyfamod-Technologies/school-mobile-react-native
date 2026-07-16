import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import StaffStudentService from "./api";
import type { StaffStudentDetail, StaffStudentFilters } from "./types";

export function useGetStaffStudents(filters: StaffStudentFilters) {
  return useQuery<StaffStudentDetail[], Error>({
    queryKey: QUERY_KEYS.staffStudents.table({ ...filters }),
    queryFn: () => StaffStudentService.getStudents(filters),
  });
}

export function useGetStaffStudentDetail(studentId: string) {
  return useQuery<StaffStudentDetail | null, Error>({
    queryKey: QUERY_KEYS.staffStudents.byId(studentId),
    queryFn: () => StaffStudentService.getStudentDetail(studentId),
    enabled: !!studentId,
  });
}
