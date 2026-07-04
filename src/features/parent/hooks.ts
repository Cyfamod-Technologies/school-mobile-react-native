import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { isDemoModeEnabled } from "~/lib/config/demo";
import ParentService from "./api";
import type { ParentDashboard } from "./types";

export function useGetParentDashboard() {
  return useQuery<ParentDashboard, Error>({
    queryKey: QUERY_KEYS.parentDashboard.root,
    queryFn: ParentService.getDashboard,
    enabled: isDemoModeEnabled,
  });
}
