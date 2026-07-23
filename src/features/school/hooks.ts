import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import SchoolService from "./api";

export function useGetSchoolBranding() {
  return useQuery({
    queryKey: QUERY_KEYS.school.branding,
    queryFn: SchoolService.getSchoolBranding,
    staleTime: 30 * 60 * 1000,
  });
}
