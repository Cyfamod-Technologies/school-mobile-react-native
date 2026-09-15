import { useState } from "react";
import { Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { Card, cardShadow } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { useGetPaymentAccounts } from "~/features/fees/hooks";
import { notifySuccess } from "~/lib/utils/toast";
import { useThemeColors } from "~/lib/colors";

export default function PaymentInfoScreen() {
  const { data, isLoading } = useGetPaymentAccounts();
  const colors = useThemeColors();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (accountId: string, accountNumber: string) => {
    await Clipboard.setStringAsync(accountNumber);
    setCopiedId(accountId);
    notifySuccess({ message: "Account number copied" });
    setTimeout(
      () => setCopiedId((current) => (current === accountId ? null : current)),
      2000,
    );
  };

  return (
    <Screen
      header={
        <View className="flex-row items-center gap-3">
          <BackButton />
          <Text className="text-xl font-bold text-foreground">
            Where To Pay
          </Text>
        </View>
      }
    >
      {isLoading ? (
        <View className="gap-3">
          <Skeleton className="h-32 w-full rounded-3xl" />
        </View>
      ) : data && data.accounts.length ? (
        <View className="gap-3">
          {data.accounts.map((account) => (
            <View
              key={account.id}
              className="gap-2 rounded-3xl bg-card p-4"
              style={cardShadow}
            >
              <View className="flex-row items-center gap-2">
                <Text className="text-sm font-bold text-foreground">
                  {account.bankName}
                </Text>
                {account.isDefault ? (
                  <View className="bg-primary/15 rounded-full px-2 py-0.5">
                    <Text className="text-[10px] font-semibold text-primary">
                      Preferred
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text className="text-sm text-muted-foreground">
                {account.accountName}
              </Text>
              <Text className="text-2xl font-bold tracking-wide text-foreground">
                {account.accountNumber}
              </Text>
              <Button
                variant="outline"
                size="sm"
                className="mt-1 self-start"
                icon={
                  <Ionicons
                    name={
                      copiedId === account.id ? "checkmark" : "copy-outline"
                    }
                    size={16}
                    color={colors.foreground}
                  />
                }
                onPress={() => handleCopy(account.id, account.accountNumber)}
              >
                {copiedId === account.id ? "Copied" : "Copy Account Number"}
              </Button>
            </View>
          ))}

          {data.paymentReference ? (
            <Card className="gap-1 p-4">
              <Text className="text-xs font-semibold uppercase text-muted-foreground">
                Payment Reference
              </Text>
              <Text className="text-sm text-foreground">
                Put this in the transfer narration so the school can match your
                payment:
              </Text>
              <Text className="mt-1 text-base font-bold text-foreground">
                {data.paymentReference}
              </Text>
            </Card>
          ) : null}
        </View>
      ) : (
        <Card className="p-5">
          <Text className="text-sm text-muted-foreground">
            Your school has not published its payment details yet.
          </Text>
        </Card>
      )}
    </Screen>
  );
}
