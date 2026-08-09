import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useThemeColors } from "~/lib/colors";
import { useGetMyResultPins } from "~/features/result-pins/hooks";
import type { ResultPin } from "~/features/result-pins/types";
import {
  formatResultPinExpiry,
  formatResultPinUsage,
  resultPinStatusVariant,
} from "~/features/result-pins/utils";

/**
 * One PIN, laid out as a card rather than a table row: the web dashboard's
 * seven columns don't fit a phone, so session/term becomes the heading and the
 * rest reads as supporting detail under the PIN itself.
 */
function ResultPinCard({ resultPin }: { resultPin: ResultPin }) {
  const colors = useThemeColors();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(resultPin.pin);
    // Inline confirmation instead of a toast: the student's next move is to
    // paste the PIN, and an alert would sit on top of the screen they came for.
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="gap-3 rounded-[28px] p-5">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 text-base font-bold text-foreground">
          {resultPin.session.name} · {resultPin.term.name} term
        </Text>
        <Badge
          label={resultPin.status}
          variant={resultPinStatusVariant(resultPin.status)}
        />
      </View>

      <View className="flex-row items-center gap-3 rounded-2xl bg-muted px-4 py-3">
        <Text
          className="flex-1 text-lg font-bold tracking-widest text-foreground"
          selectable
        >
          {resultPin.pin}
        </Text>
        <Pressable
          onPress={handleCopy}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Copy PIN for ${resultPin.session.name} ${resultPin.term.name} term`}
          className="h-10 w-10 items-center justify-center rounded-full bg-card active:opacity-70"
        >
          <Ionicons
            name={copied ? "checkmark" : "copy-outline"}
            size={18}
            color={copied ? colors.primary : colors.foreground}
          />
        </Pressable>
      </View>

      <Text className="text-xs text-muted-foreground">
        {formatResultPinUsage(resultPin)} · {formatResultPinExpiry(resultPin)}
      </Text>
    </Card>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
}) {
  const colors = useThemeColors();

  return (
    <Card className="items-center gap-3 rounded-[28px] p-6">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-muted">
        <Ionicons name={icon} size={22} color={colors["muted-foreground"]} />
      </View>
      <Text className="text-lg font-bold text-foreground">{title}</Text>
      <Text className="text-center text-sm text-muted-foreground">
        {description}
      </Text>
    </Card>
  );
}

export default function ResultPinsScreen() {
  const {
    data: resultPins,
    isLoading,
    isError,
    refetch,
  } = useGetMyResultPins();

  // Covers switching to this tab without ever backgrounding the app — the
  // app-foreground refetch (`refetchOnWindowFocus: "always"` on the hook)
  // only fires on an actual background/foreground transition.
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 16 }}
      className="bg-muted"
      header={
        <View className="gap-2 pb-4">
          <BackButton />
          <Text className="text-3xl font-bold text-foreground">
            Result PINs
          </Text>
          <Text className="text-sm text-muted-foreground">
            PINs issued to you by your school are shown here. Use one to unlock
            a result download.
          </Text>
        </View>
      }
    >
      {isLoading ? (
        <>
          <Skeleton className="h-40 rounded-[28px]" />
          <Skeleton className="h-40 rounded-[28px]" />
        </>
      ) : isError ? (
        <Card className="items-center gap-3 rounded-[28px] p-6">
          <Text className="text-lg font-bold text-foreground">
            Could not load your PINs
          </Text>
          <Text className="text-center text-sm text-muted-foreground">
            Check your connection and try again.
          </Text>
          <Button onPress={() => refetch()}>Try again</Button>
        </Card>
      ) : !resultPins || resultPins.length === 0 ? (
        <EmptyState
          icon="key-outline"
          title="No PINs yet"
          description="Your school has not issued you a result PIN. Contact your school if you need one to download a result."
        />
      ) : (
        resultPins.map((resultPin) => (
          <ResultPinCard key={resultPin.id} resultPin={resultPin} />
        ))
      )}
    </Screen>
  );
}
