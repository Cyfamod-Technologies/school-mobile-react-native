import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { Card, cardShadow } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Skeleton } from "~/components/ui/skeleton";
import { useGetBillHistory } from "~/features/fees/hooks";
import {
  BILL_STATUS_LABEL,
  BILL_STATUS_TONE,
  formatNaira,
} from "~/features/fees/utils";
import { useThemeColors } from "~/lib/colors";
import type { StudentBill } from "~/features/fees/types";

function BillCard({ bill }: { bill: StudentBill }) {
  const [expanded, setExpanded] = useState(false);
  const colors = useThemeColors();
  const totals = bill.totals;
  const visibleItems = bill.items.filter((item) => !item.isRemoved);

  return (
    <View className="rounded-3xl bg-card p-4" style={cardShadow}>
      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        className="flex-row items-center justify-between"
        accessibilityRole="button"
      >
        <View className="flex-1 pr-3">
          <Text className="text-sm font-bold text-foreground">
            {bill.sessionName} &mdash; {bill.termName}
          </Text>
          <Text className="mt-1 text-xs text-muted-foreground">
            Total {formatNaira(totals.total)} &middot; Paid{" "}
            {formatNaira(totals.verifiedPaid)} &middot; Outstanding{" "}
            {formatNaira(totals.outstanding)}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <Badge
            label={BILL_STATUS_LABEL[totals.status]}
            variant={BILL_STATUS_TONE[totals.status]}
          />
          <Ionicons
            name={expanded ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors["muted-foreground"]}
          />
        </View>
      </Pressable>

      {expanded ? (
        <View className="mt-3 gap-2 border-t border-border pt-3">
          {visibleItems.length ? (
            visibleItems.map((item) => (
              <View key={item.id} className="flex-row justify-between">
                <Text className="text-sm text-foreground">{item.name}</Text>
                <Text className="text-sm font-medium text-foreground">
                  {formatNaira(item.netAmount)}
                </Text>
              </View>
            ))
          ) : (
            <Text className="text-sm text-muted-foreground">
              No fee lines recorded.
            </Text>
          )}
        </View>
      ) : null}
    </View>
  );
}

export default function BillHistoryScreen() {
  const { data: bills, isLoading } = useGetBillHistory();

  return (
    <Screen
      header={
        <View className="flex-row items-center gap-3">
          <BackButton />
          <Text className="text-xl font-bold text-foreground">
            Bill History
          </Text>
        </View>
      }
    >
      {isLoading ? (
        <View className="gap-3">
          <Skeleton className="h-24 w-full rounded-3xl" />
          <Skeleton className="h-24 w-full rounded-3xl" />
        </View>
      ) : bills && bills.length ? (
        <View className="gap-3">
          {bills.map((bill) => (
            <BillCard key={bill.id} bill={bill} />
          ))}
        </View>
      ) : (
        <Card className="p-5">
          <Text className="text-sm text-muted-foreground">
            No bills on record yet.
          </Text>
        </Card>
      )}
    </Screen>
  );
}
