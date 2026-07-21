import { useQuery } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import ReferenceDataService from "./api";

export const useSessions = () =>
  useQuery({
    queryKey: QUERY_KEYS.reference.sessions,
    queryFn: ReferenceDataService.getSessions,
    staleTime: 5 * 60 * 1000,
  });

export const useTerms = (sessionId: string) =>
  useQuery({
    queryKey: QUERY_KEYS.reference.terms(sessionId),
    queryFn: () => ReferenceDataService.getTerms(sessionId),
    enabled: !!sessionId,
    staleTime: 5 * 60 * 1000,
  });

export const useClasses = (enabled = true) =>
  useQuery({
    queryKey: QUERY_KEYS.reference.classes,
    queryFn: ReferenceDataService.getClasses,
    enabled,
    staleTime: 5 * 60 * 1000,
  });

export const useClassArms = (classId: string) =>
  useQuery({
    queryKey: QUERY_KEYS.reference.arms(classId),
    queryFn: () => ReferenceDataService.getArms(classId),
    enabled: !!classId,
    staleTime: 5 * 60 * 1000,
  });

export const useSubjects = () =>
  useQuery({
    queryKey: QUERY_KEYS.reference.subjects,
    queryFn: ReferenceDataService.getSubjects,
    staleTime: 5 * 60 * 1000,
  });

export const useGradingScales = () =>
  useQuery({
    queryKey: QUERY_KEYS.reference.gradingScales,
    queryFn: ReferenceDataService.getGradingScales,
    staleTime: 5 * 60 * 1000,
  });
