import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import StaffService from "./api";
import type { StaffDashboard } from "./types";

export function useGetStaffDashboard() {
  return useQuery<StaffDashboard, Error>({
    queryKey: QUERY_KEYS.staffDashboard.root,
    queryFn: StaffService.getDashboard,
    enabled: isDemoModeEnabled,
  });
}
