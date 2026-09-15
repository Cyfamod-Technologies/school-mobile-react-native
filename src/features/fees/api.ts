import { isDemoModeEnabled, demoDelay, demoError } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import {
  DEMO_BILL_HISTORY,
  DEMO_CURRENT_BILL,
  DEMO_PAYMENTS,
  DEMO_PAYMENT_ACCOUNTS,
} from "./demo-data";
import type {
  BillItem,
  BillStatus,
  BillTotals,
  Payment,
  PaymentAccountsResult,
  PaymentEvidenceFile,
  PaymentMethod,
  PaymentStatus,
  StudentBill,
  SubmitPaymentParams,
} from "./types";

interface BackendBillTotals {
  total?: string | null;
  verified_paid?: string | null;
  pending?: string | null;
  outstanding?: string | null;
  overpaid_amount?: string | null;
  status?: string | null;
}

interface BackendBillItem {
  id: string;
  name?: string | null;
  description?: string | null;
  source?: string | null;
  amount?: string | null;
  discount_amount?: string | null;
  surcharge_amount?: string | null;
  net_amount?: string | null;
  paid_amount?: string | null;
  is_removed?: boolean;
}

interface BackendStudentBill {
  id: string;
  session_id: string;
  term_id: string;
  totals?: BackendBillTotals | null;
  session?: { name?: string | null } | null;
  term?: { name?: string | null } | null;
  school_class?: { name?: string | null } | null;
  class_arm?: { name?: string | null } | null;
  items?: BackendBillItem[];
}

interface BackendEvidence {
  id: string;
  original_name?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
}

interface BackendPaymentAllocation {
  id: string;
  student_bill_item_id: string;
  amount?: string | null;
  fee_name?: string | null;
}

interface BackendPayment {
  id: string;
  reference: string;
  receipt_number?: string | null;
  payer_reference?: string | null;
  amount?: string | null;
  method?: string | null;
  paid_at?: string | null;
  note?: string | null;
  status?: string | null;
  rejection_reason?: string | null;
  reversal_reason?: string | null;
  verified_at?: string | null;
  session?: { name?: string | null } | null;
  term?: { name?: string | null } | null;
  evidence?: BackendEvidence[];
  allocations?: BackendPaymentAllocation[];
  unallocated_amount?: string | null;
}

interface BackendPaymentAccount {
  id: string;
  bank_name?: string | null;
  account_name?: string | null;
  account_number?: string | null;
  branch?: string | null;
  is_default?: boolean;
}

function mapTotals(totals?: BackendBillTotals | null): BillTotals {
  return {
    total: totals?.total ?? "0.00",
    verifiedPaid: totals?.verified_paid ?? "0.00",
    pending: totals?.pending ?? "0.00",
    outstanding: totals?.outstanding ?? "0.00",
    overpaidAmount: totals?.overpaid_amount ?? "0.00",
    status: (totals?.status as BillStatus) ?? "unpaid",
  };
}

function mapBillItem(item: BackendBillItem): BillItem {
  return {
    id: item.id,
    name: item.name ?? "Fee",
    description: item.description ?? null,
    source: (item.source as BillItem["source"]) ?? "manual",
    amount: item.amount ?? "0.00",
    discountAmount: item.discount_amount ?? "0.00",
    surchargeAmount: item.surcharge_amount ?? "0.00",
    netAmount: item.net_amount ?? "0.00",
    paidAmount: item.paid_amount ?? "0.00",
    isRemoved: Boolean(item.is_removed),
  };
}

function mapBill(bill: BackendStudentBill): StudentBill {
  return {
    id: bill.id,
    sessionId: bill.session_id,
    termId: bill.term_id,
    sessionName: bill.session?.name ?? "",
    termName: bill.term?.name ?? "",
    className: bill.school_class?.name ?? null,
    classArmName: bill.class_arm?.name ?? null,
    totals: mapTotals(bill.totals),
    items: (bill.items ?? []).map(mapBillItem),
  };
}

function mapPayment(payment: BackendPayment): Payment {
  return {
    id: payment.id,
    reference: payment.reference,
    receiptNumber: payment.receipt_number ?? null,
    payerReference: payment.payer_reference ?? null,
    amount: payment.amount ?? "0.00",
    method: (payment.method as PaymentMethod) ?? "other",
    paidAt: payment.paid_at ?? null,
    note: payment.note ?? null,
    status: (payment.status as PaymentStatus) ?? "pending_verification",
    rejectionReason: payment.rejection_reason ?? null,
    reversalReason: payment.reversal_reason ?? null,
    verifiedAt: payment.verified_at ?? null,
    sessionName: payment.session?.name ?? null,
    termName: payment.term?.name ?? null,
    evidence: (payment.evidence ?? []).map((file): PaymentEvidenceFile => ({
      id: file.id,
      originalName: file.original_name ?? "Evidence",
      mimeType: file.mime_type ?? "application/octet-stream",
      sizeBytes: file.size_bytes ?? 0,
    })),
    allocations: payment.allocations?.map((allocation) => ({
      id: allocation.id,
      studentBillItemId: allocation.student_bill_item_id,
      amount: allocation.amount ?? "0.00",
      feeName: allocation.fee_name ?? null,
    })),
    unallocatedAmount: payment.unallocated_amount ?? undefined,
  };
}

/**
 * Parent child access mirrors StudentService.getDashboard: the backend
 * resolves fees from the bearer token's own student, with no per-child
 * scoping yet, so an admissionNumber for a non-active child is refused the
 * same way the dashboard call already is.
 */
function assertOwnChild(admissionNumber?: string) {
  if (admissionNumber) {
    throw new Error("Parent child access is not available on the server yet.");
  }
}

const FeesService = {
  /** The student's bill for their current session/term, or null if the
   * school has not published fees for this term yet -- not an error. */
  getCurrentBill: async (
    admissionNumber?: string,
  ): Promise<StudentBill | null> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return admissionNumber ? null : DEMO_CURRENT_BILL;
    }

    assertOwnChild(admissionNumber);

    const { data } = await axiosPrivate.get<{
      data: BackendStudentBill | null;
      totals?: BackendBillTotals;
    }>("/student/fees/bill");

    if (!data.data) {
      return null;
    }

    return mapBill(data.data);
  },

  getBillHistory: async (admissionNumber?: string): Promise<StudentBill[]> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return admissionNumber ? [] : DEMO_BILL_HISTORY;
    }

    assertOwnChild(admissionNumber);

    const { data } = await axiosPrivate.get<{ data: BackendStudentBill[] }>(
      "/student/fees/bills",
    );
    return (data.data ?? []).map(mapBill);
  },

  getBill: async (billId: string): Promise<StudentBill> => {
    if (isDemoModeEnabled) {
      await demoDelay(300);
      const found = [DEMO_CURRENT_BILL, ...DEMO_BILL_HISTORY].find(
        (b) => b.id === billId,
      );
      if (!found) demoError(404, "Bill not found.");
      return found;
    }

    const { data } = await axiosPrivate.get<{ data: BackendStudentBill }>(
      `/student/fees/bills/${billId}`,
    );
    return mapBill(data.data);
  },

  getPayments: async (admissionNumber?: string): Promise<Payment[]> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return admissionNumber ? [] : DEMO_PAYMENTS;
    }

    assertOwnChild(admissionNumber);

    const { data } = await axiosPrivate.get<{ data: BackendPayment[] }>(
      "/student/fees/payments",
    );
    return (data.data ?? []).map(mapPayment);
  },

  /** The "Payment Details" drill-in (spec §2/§5): evidence and which fees a
   * payment was applied to, on top of what Payment History already shows. */
  getPayment: async (paymentId: string): Promise<Payment> => {
    if (isDemoModeEnabled) {
      await demoDelay(300);
      const found = DEMO_PAYMENTS.find((payment) => payment.id === paymentId);
      if (!found) demoError(404, "Payment not found.");
      return found;
    }

    const { data } = await axiosPrivate.get<{ data: BackendPayment }>(
      `/student/fees/payments/${paymentId}`,
    );
    return mapPayment(data.data);
  },

  getPaymentAccounts: async (
    admissionNumber?: string,
  ): Promise<PaymentAccountsResult> => {
    if (isDemoModeEnabled) {
      await demoDelay(300);
      return DEMO_PAYMENT_ACCOUNTS;
    }

    assertOwnChild(admissionNumber);

    const { data } = await axiosPrivate.get<{
      data: BackendPaymentAccount[];
      payment_reference: string;
    }>("/student/fees/payment-accounts");

    return {
      accounts: (data.data ?? []).map((account) => ({
        id: account.id,
        bankName: account.bank_name ?? "",
        accountName: account.account_name ?? "",
        accountNumber: account.account_number ?? "",
        branch: account.branch ?? null,
        isDefault: Boolean(account.is_default),
      })),
      paymentReference: data.payment_reference,
    };
  },

  submitPayment: async (params: SubmitPaymentParams): Promise<Payment> => {
    if (isDemoModeEnabled) {
      await demoDelay(900);
      return {
        id: `demo-payment-${Date.now()}`,
        reference: `CYF-DEMO-${Math.floor(Math.random() * 100000)}`,
        receiptNumber: null,
        payerReference: params.payerReference ?? null,
        amount: params.amount,
        method: params.method,
        paidAt: params.paidAt,
        note: params.note ?? null,
        status: "pending_verification",
        rejectionReason: null,
        reversalReason: null,
        verifiedAt: null,
        sessionName: null,
        termName: null,
        evidence: params.evidenceUris.map((file, index) => ({
          id: `demo-evidence-${index}`,
          originalName: file.name,
          mimeType: file.mimeType,
          sizeBytes: 0,
        })),
      };
    }

    if (params.evidenceUris.length === 0) {
      throw new Error(
        "Attach at least one receipt or teller before submitting.",
      );
    }

    const form = new FormData();
    form.append("amount", params.amount);
    form.append("method", params.method);
    form.append("paid_at", params.paidAt);
    form.append("session_id", params.sessionId);
    form.append("term_id", params.termId);
    if (params.payerReference)
      form.append("payer_reference", params.payerReference);
    if (params.bankDetailId) form.append("bank_detail_id", params.bankDetailId);
    if (params.note) form.append("note", params.note);

    params.evidenceUris.forEach((file) => {
      // React Native's fetch/FormData accepts this {uri, name, type} shape
      // directly; it is not a real Blob but axios/RN's networking layer
      // knows how to stream it.
      form.append("evidence[]", {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as unknown as Blob);
    });

    const { data } = await axiosPrivate.post<{ data: BackendPayment }>(
      "/student/fees/payments",
      form,
      { headers: { "Content-Type": "multipart/form-data" } },
    );

    return mapPayment(data.data);
  },

  /** Downloads a verified payment's receipt to a local file and returns its
   * URI, ready for `expo-sharing` to hand to the OS share sheet. */
  downloadReceipt: async (paymentId: string): Promise<string> => {
    if (isDemoModeEnabled) {
      demoError(501, "Receipts are not available in demo mode.");
    }

    const FileSystem = await import("expo-file-system/legacy");
    const { getApiBaseUrl } = await import("~/lib/config/api-base-url");
    const { getToken } = await import("~/lib/secure-storage");

    const baseUrl = await getApiBaseUrl();
    const token = await getToken();
    const destination = `${FileSystem.cacheDirectory}receipt-${paymentId}.pdf`;

    const result = await FileSystem.downloadAsync(
      `${baseUrl}/student/fees/payments/${paymentId}/receipt.pdf`,
      destination,
      { headers: token ? { Authorization: `Bearer ${token}` } : undefined },
    );

    if (result.status !== 200) {
      throw new Error("Unable to download this receipt.");
    }

    return result.uri;
  },
};

export default FeesService;
