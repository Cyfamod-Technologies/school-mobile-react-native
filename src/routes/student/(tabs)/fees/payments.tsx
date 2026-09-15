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

      {payment.status === "verified" ? (
        <Button
          variant="outline"
          size="sm"
          className="mt-1 self-start"
          loading={sharing}
          onPress={handleShareReceipt}
        >
          Download Receipt
        </Button>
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
