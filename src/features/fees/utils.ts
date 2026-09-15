import type { BillStatus, PaymentStatus } from "./types";

export function formatNaira(value: string | number | null | undefined): string {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(amount);
}

export const BILL_STATUS_LABEL: Record<BillStatus, string> = {
  unpaid: "Unpaid",
  pending_verification: "Pending Verification",
  partially_paid: "Partially Paid",
  paid: "Paid",
  overpaid: "Overpaid",
};

export const BILL_STATUS_TONE: Record<
  BillStatus,
  "success" | "warning" | "destructive" | "default"
> = {
  unpaid: "destructive",
  pending_verification: "warning",
  partially_paid: "warning",
  paid: "success",
  overpaid: "default",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending_verification: "Pending Verification",
  verified: "Verified",
  rejected: "Rejected",
  reversed: "Reversed",
};

export const PAYMENT_STATUS_TONE: Record<
  PaymentStatus,
  "success" | "warning" | "destructive"
> = {
  pending_verification: "warning",
  verified: "success",
  rejected: "destructive",
  reversed: "destructive",
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  bank_transfer: "Bank Transfer",
  cash: "Cash",
  pos: "POS",
  cheque: "Cheque",
  online: "Online",
  other: "Other",
};

export const FEE_SOURCE_LABEL: Record<string, string> = {
  school: "All students",
  class: "Your class",
  class_arm: "Your class arm",
  student: "Assigned to you",
  manual: "Added by the school",
};
