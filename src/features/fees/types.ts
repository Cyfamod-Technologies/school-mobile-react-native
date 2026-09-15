/**
 * A student's fees, bills and payments, as the mobile student/parent app
 * consumes them. Money always stays a string end-to-end (the backend sends
 * decimal amounts as strings) so nothing round-trips through a float.
 */

export type BillStatus =
  "unpaid" | "pending_verification" | "partially_paid" | "paid" | "overpaid";

export type PaymentStatus =
  "pending_verification" | "verified" | "rejected" | "reversed";

export type PaymentMethod =
  "bank_transfer" | "cash" | "pos" | "cheque" | "online" | "other";

export interface BillTotals {
  total: string;
  verifiedPaid: string;
  /** Submitted but not yet checked by the school. Never counted as paid. */
  pending: string;
  outstanding: string;
  overpaidAmount: string;
  status: BillStatus;
}

export interface BillItem {
  id: string;
  name: string;
  description: string | null;
  /** Which scope this fee came from — the same worked example the web
   * admin uses: school-wide, class, class-arm, or assigned to the student
   * individually. */
  source: "school" | "class" | "class_arm" | "student" | "manual";
  amount: string;
  discountAmount: string;
  surchargeAmount: string;
  netAmount: string;
  paidAmount: string;
  isRemoved: boolean;
}

export interface StudentBill {
  id: string;
  sessionId: string;
  termId: string;
  sessionName: string;
  termName: string;
  className: string | null;
  classArmName: string | null;
  totals: BillTotals;
  items: BillItem[];
}

export interface PaymentEvidenceFile {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

/** Which of the student's own fees a payment was applied to -- part of the
 * "Payment Details" drill-in (spec §2/§5), not just an admin concern. */
export interface PaymentAllocation {
  id: string;
  studentBillItemId: string;
  amount: string;
  feeName: string | null;
}

export interface Payment {
  id: string;
  reference: string;
  receiptNumber: string | null;
  payerReference: string | null;
  amount: string;
  method: PaymentMethod;
  paidAt: string | null;
  note: string | null;
  status: PaymentStatus;
  rejectionReason: string | null;
  reversalReason: string | null;
  verifiedAt: string | null;
  sessionName: string | null;
  termName: string | null;
  evidence: PaymentEvidenceFile[];
  /** Present on the single-payment detail fetch; omitted from the list to
   * keep Payment History light. */
  allocations?: PaymentAllocation[];
  unallocatedAmount?: string;
}

export interface PaymentAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string | null;
  isDefault: boolean;
}

export interface PaymentAccountsResult {
  accounts: PaymentAccount[];
  /** What the school asks a payer to put in the transfer narration. */
  paymentReference: string;
}

export interface SubmitPaymentParams {
  amount: string;
  method: PaymentMethod;
  paidAt: string;
  sessionId: string;
  termId: string;
  payerReference?: string;
  bankDetailId?: string;
  note?: string;
  evidenceUris: { uri: string; name: string; mimeType: string }[];
}
