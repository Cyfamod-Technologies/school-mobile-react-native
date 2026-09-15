import { Text, View } from "react-native";
import { router } from "expo-router";
import { Screen } from "~/components/screen";
import { Card, cardShadow } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { useGetCurrentBill } from "~/features/fees/hooks";
import {
  BILL_STATUS_LABEL,
  BILL_STATUS_TONE,
  FEE_SOURCE_LABEL,
  formatNaira,
} from "~/features/fees/utils";

function TotalTile({
  label,
  value,
  tone,
  hint,
}: {
  label: string;
  value: string;
  tone?: string;
  hint?: string;
}) {
  return (
    <View
      className="min-w-[46%] flex-1 gap-1 rounded-[24px] bg-card p-4"
      style={cardShadow}
    >
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className={`text-xl font-bold ${tone ?? "text-foreground"}`}>
        {value}
      </Text>
      {hint ? (
        <Text className="text-[11px] text-muted-foreground">{hint}</Text>
      ) : null}
    </View>
  );
}

export default function FeesScreen() {
  const { data: bill, isLoading, isError } = useGetCurrentBill();

  if (isLoading) {
    return (
      <Screen>
        <Text className="text-2xl font-bold text-foreground">
          Fees &amp; Payments
        </Text>
        <Skeleton className="mt-4 h-40 w-full rounded-3xl" />
        <Skeleton className="mt-4 h-24 w-full rounded-3xl" />
      </Screen>
    );
  }

  if (isError) {
    return (
      <Screen>
        <Text className="text-2xl font-bold text-foreground">
          Fees &amp; Payments
        </Text>
        <Card className="mt-4 p-5">
          <Text className="text-sm text-muted-foreground">
            Unable to load your fees right now. Pull down to try again.
          </Text>
        </Card>
      </Screen>
    );
  }

  const totals = bill?.totals;
  const visibleItems = (bill?.items ?? []).filter((item) => !item.isRemoved);

  return (
    <Screen>
      <View className="gap-1">
        <Text className="text-2xl font-bold text-foreground">
          Fees &amp; Payments
        </Text>
        {bill ? (
          <Text className="text-sm text-muted-foreground">
            {bill.sessionName} &middot; {bill.termName}
            {bill.className ? ` • ${bill.className}` : ""}
            {bill.classArmName ? ` ${bill.classArmName}` : ""}
          </Text>
        ) : null}
      </View>

      {!bill || !totals ? (
        <Card className="mt-4 p-5">
          <Text className="text-sm text-muted-foreground">
            Your school has not published fees for this term yet.
          </Text>
        </Card>
      ) : (
        <>
          <View className="mt-4">
            <Badge
              label={BILL_STATUS_LABEL[totals.status]}
              variant={BILL_STATUS_TONE[totals.status]}
            />
          </View>

          <Card className="mt-3 p-5">
            <Text className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              Bill Breakdown
            </Text>
            {visibleItems.length ? (
              <View className="gap-3">
                {visibleItems.map((item) => (
                  <View
                    key={item.id}
                    className="flex-row items-start justify-between"
                  >
                    <View className="flex-1 pr-3">
                      <Text className="text-sm font-medium text-foreground">
                        {item.name}
                      </Text>
                      <Text className="text-xs text-muted-foreground">
                        {FEE_SOURCE_LABEL[item.source] ?? item.source}
                      </Text>
                    </View>
                    <Text className="text-sm font-semibold text-foreground">
                      {formatNaira(item.netAmount)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text className="text-sm text-muted-foreground">
                No fee lines on this bill.
              </Text>
            )}
          </Card>

          <View className="mt-4 flex-row flex-wrap gap-3">
            <TotalTile label="Total Bill" value={formatNaira(totals.total)} />
            <TotalTile
              label="Paid"
              value={formatNaira(totals.verifiedPaid)}
              tone="text-success"
            />
            <TotalTile
              label="Pending Verification"
              value={formatNaira(totals.pending)}
              tone="text-warning"
              hint="Not yet confirmed by the school"
            />
            <TotalTile
              label="Outstanding"
              value={formatNaira(totals.outstanding)}
              tone="text-destructive"
            />
          </View>

          <View className="mt-5 gap-3">
            <Button onPress={() => router.push("./fees/submit")}>
              Submit Payment Evidence
            </Button>
            <Button
              variant="outline"
              onPress={() => router.push("./fees/payment-info")}
            >
              Where To Pay
            </Button>
          </View>
        </>
      )}

      <View className="mt-6 flex-row gap-3">
        <Button
          variant="ghost"
          className="flex-1"
          onPress={() => router.push("./fees/history")}
        >
          Bill History
        </Button>
        <Button
          variant="ghost"
          className="flex-1"
          onPress={() => router.push("./fees/payments")}
        >
          Payment History
        </Button>
      </View>
    </Screen>
  );
}
