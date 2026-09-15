import { useState } from "react";
import { Text, View } from "react-native";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { Card, cardShadow } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { useGetPayments } from "~/features/fees/hooks";
import FeesService from "~/features/fees/api";
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  PAYMENT_STATUS_TONE,
  formatNaira,
} from "~/features/fees/utils";
import { handleApiError } from "~/lib/utils/error-handler";
import type { Payment } from "~/features/fees/types";

function PaymentCard({ payment }: { payment: Payment }) {
  const [sharing, setSharing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState<Payment | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const handleShareReceipt = async () => {
    setSharing(true);
    try {
      const uri = await FeesService.downloadReceipt(payment.id);
      const Sharing = await import("expo-sharing");
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "application/pdf" });
      }
    } catch (error) {
      handleApiError(error);
    } finally {
      setSharing(false);
    }
  };

  const handleToggleDetail = async () => {
    if (expanded) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    if (detail) {
      return;
    }
    setLoadingDetail(true);
    try {
      setDetail(await FeesService.getPayment(payment.id));
    } catch (error) {
      handleApiError(error);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <View className="gap-2 rounded-3xl bg-card p-4" style={cardShadow}>
      <View className="flex-row items-start justify-between">
        <View className="flex-1 pr-3">
          <Text className="text-sm font-bold text-foreground">
            {formatNaira(payment.amount)}
          </Text>
          <Text className="text-xs text-muted-foreground">
            {PAYMENT_METHOD_LABEL[payment.method] ?? payment.method}
            {payment.paidAt ? ` • ${payment.paidAt}` : ""}
          </Text>
          <Text className="mt-1 text-xs text-muted-foreground">
            Ref: {payment.reference}
          </Text>
          {payment.receiptNumber ? (
            <Text className="text-xs text-muted-foreground">
              Receipt: {payment.receiptNumber}
            </Text>
          ) : null}
        </View>
        <Badge
          label={PAYMENT_STATUS_LABEL[payment.status]}
          variant={PAYMENT_STATUS_TONE[payment.status]}
        />
      </View>

      {payment.rejectionReason ? (
        <Text className="text-xs text-destructive">
          {payment.rejectionReason}
        </Text>
      ) : null}
      {payment.reversalReason ? (
        <Text className="text-xs text-muted-foreground">
          {payment.reversalReason}
        </Text>
      ) : null}

      <View className="mt-1 flex-row gap-2">
        <Button variant="outline" size="sm" onPress={handleToggleDetail}>
          {expanded ? "Hide Details" : "Details"}
        </Button>
        {payment.status === "verified" ? (
          <Button
            variant="outline"
            size="sm"
            loading={sharing}
            onPress={handleShareReceipt}
          >
            Download Receipt
          </Button>
        ) : null}
      </View>

      {expanded ? (
        <View className="mt-1 gap-2 border-t border-border pt-2">
          {loadingDetail || !detail ? (
            <Text className="text-xs text-muted-foreground">Loading...</Text>
          ) : (
            <>
              {detail.payerReference ? (
                <View>
                  <Text className="text-xs font-semibold text-foreground">
                    Transaction / Reference Number
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {detail.payerReference}
                  </Text>
                </View>
              ) : null}
              {detail.note ? (
                <View>
                  <Text className="text-xs font-semibold text-foreground">
                    Notes
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {detail.note}
                  </Text>
                </View>
              ) : null}
              <View>
                <Text className="text-xs font-semibold text-foreground">
                  Evidence
                </Text>
                {detail.evidence.length ? (
                  detail.evidence.map((file) => (
                    <Text
                      key={file.id}
                      className="text-xs text-muted-foreground"
                    >
                      {file.originalName}
                    </Text>
                  ))
                ) : (
                  <Text className="text-xs text-muted-foreground">
                    None attached.
                  </Text>
                )}
              </View>
              <View>
                <Text className="text-xs font-semibold text-foreground">
                  Applied To
                </Text>
                {detail.allocations && detail.allocations.length ? (
                  <>
                    {detail.allocations.map((allocation) => (
                      <View
                        key={allocation.id}
                        className="flex-row justify-between"
                      >
                        <Text className="text-xs text-muted-foreground">
                          {allocation.feeName ?? "Fee"}
                        </Text>
                        <Text className="text-xs text-muted-foreground">
                          {formatNaira(allocation.amount)}
                        </Text>
                      </View>
                    ))}
                    {detail.unallocatedAmount &&
                    Number(detail.unallocatedAmount) > 0 ? (
                      <View className="flex-row justify-between">
                        <Text className="text-xs text-muted-foreground">
                          Not yet applied to a fee
                        </Text>
                        <Text className="text-xs text-muted-foreground">
                          {formatNaira(detail.unallocatedAmount)}
                        </Text>
                      </View>
                    ) : null}
                  </>
                ) : (
                  <Text className="text-xs text-muted-foreground">
                    {detail.status === "verified"
                      ? "Not yet allocated to a specific fee."
                      : "Applied once the school verifies this payment."}
                  </Text>
                )}
              </View>
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

export default function PaymentHistoryScreen() {
  const { data: payments, isLoading } = useGetPayments();

  return (
    <Screen
      header={
        <View className="flex-row items-center gap-3">
          <BackButton />
          <Text className="text-xl font-bold text-foreground">
            Payment History
          </Text>
        </View>
      }
    >
      {isLoading ? (
        <View className="gap-3">
          <Skeleton className="h-28 w-full rounded-3xl" />
          <Skeleton className="h-28 w-full rounded-3xl" />
        </View>
      ) : payments && payments.length ? (
        <View className="gap-3">
          {payments.map((payment) => (
            <PaymentCard key={payment.id} payment={payment} />
          ))}
        </View>
      ) : (
        <Card className="p-5">
          <Text className="text-sm text-muted-foreground">
            No payments recorded yet.
          </Text>
        </Card>
      )}
    </Screen>
  );
}
