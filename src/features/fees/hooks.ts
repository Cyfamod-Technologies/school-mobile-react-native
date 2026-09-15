import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { useAuthStore } from "~/hooks/use-auth-store";
import { notifySuccess } from "~/lib/utils/toast";
import { handleApiError } from "~/lib/utils/error-handler";
import FeesService from "./api";
import type { StudentBill, SubmitPaymentParams } from "./types";

/**
 * A parent's active child, or `undefined` for the student role (self).
 * Same pattern as `useGetStudentDashboard` — kept local rather than shared
 * since fees has no dependency on the dashboard's own hook.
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

export function useGetCurrentBill() {
  const admissionNumber = useActiveChildAdmissionNumber();

  return useQuery<StudentBill | null, Error>({
    queryKey: QUERY_KEYS.fees.currentBill(admissionNumber),
    queryFn: () => FeesService.getCurrentBill(admissionNumber),
    // A payment just verified server-side should be reflected the moment
    // the student re-opens the app, not after a stale 5-minute window.
    refetchOnWindowFocus: "always",
  });
}

export function useGetBillHistory() {
  const admissionNumber = useActiveChildAdmissionNumber();

  return useQuery({
    queryKey: QUERY_KEYS.fees.billHistory(admissionNumber),
    queryFn: () => FeesService.getBillHistory(admissionNumber),
  });
}

export function useGetBill(billId: string | undefined) {
  return useQuery({
    queryKey: QUERY_KEYS.fees.bill(billId ?? ""),
    queryFn: () => FeesService.getBill(billId as string),
    enabled: !!billId,
  });
}

export function useGetPayments() {
  const admissionNumber = useActiveChildAdmissionNumber();

  return useQuery({
    queryKey: QUERY_KEYS.fees.payments(admissionNumber),
    queryFn: () => FeesService.getPayments(admissionNumber),
    refetchOnWindowFocus: "always",
  });
}

export function useGetPaymentAccounts() {
  const admissionNumber = useActiveChildAdmissionNumber();

  return useQuery({
    queryKey: QUERY_KEYS.fees.paymentAccounts(admissionNumber),
    queryFn: () => FeesService.getPaymentAccounts(admissionNumber),
    // The school's bank details rarely change; no need to refetch on focus.
    staleTime: 1000 * 60 * 10,
  });
}

export function useSubmitPayment() {
  const queryClient = useQueryClient();
  const admissionNumber = useActiveChildAdmissionNumber();

  return useMutation({
    mutationFn: (params: SubmitPaymentParams) =>
      FeesService.submitPayment(params),
    onSuccess: () => {
      notifySuccess({
        message: "Payment submitted",
        description:
          "It will show as paid once the school has verified it — your balance stays the same until then.",
      });
      // Both the bill (pending total changed) and payment history need a
      // fresh read; neither can be patched optimistically without risking
      // the server's own numbers.
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.fees.currentBill(admissionNumber),
      });
      void queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.fees.payments(admissionNumber),
      });
    },
    onError: (error) => handleApiError(error),
  });
}
