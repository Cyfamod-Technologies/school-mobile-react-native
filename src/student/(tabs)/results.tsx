import { useMemo, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Select, type SelectOption } from "~/components/ui/select";
import { useThemeColors } from "~/lib/colors";
import {
  useDownloadStudentResult,
  useValidateStudentResult,
} from "~/features/student/hooks";
import type { StudentResultDownload } from "~/features/student/types";

const SESSION_OPTIONS: SelectOption[] = [
  { label: "2023/2024", value: "2023/2024" },
  { label: "2024/2025", value: "2024/2025" },
  { label: "2025/2026", value: "2025/2026" },
];

const TERM_OPTIONS: SelectOption[] = [
  { label: "1st", value: "1st" },
  { label: "2nd", value: "2nd" },
  { label: "3rd", value: "3rd" },
];

export default function ResultsScreen() {
  const colors = useThemeColors();
  const [session, setSession] = useState("2024/2025");
  const [term, setTerm] = useState("3rd");
  const [pin, setPin] = useState("");
  const [validatedResult, setValidatedResult] =
    useState<StudentResultDownload | null>(null);
  const validateResult = useValidateStudentResult();
  const downloadResult = useDownloadStudentResult();

  const canSubmit = useMemo(
    () => Boolean(session && term && pin.trim()),
    [pin, session, term],
  );

  const handleViewResult = () => {
    setValidatedResult(null);
    validateResult.mutate(
      { session, term, pin },
      {
        onSuccess: (result) => setValidatedResult(result),
      },
    );
  };

  const handleDownload = () => {
    if (!validatedResult) return;

    downloadResult.mutate(validatedResult, {
      onSuccess: (result) => {
        Alert.alert(
          "Download ready",
          `${result.fileName} is ready to download.`,
        );
      },
    });
  };

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <View className="gap-1">
        <Text className="text-3xl font-bold text-foreground">Results</Text>
        <Text className="text-sm text-muted-foreground">
          Enter your result PIN to validate and download your result.
        </Text>
      </View>

      <Card className="gap-5 rounded-[28px] p-5">
        <View className="bg-primary/20 h-14 w-14 items-center justify-center rounded-3xl">
          <Ionicons
            name="shield-checkmark-outline"
            size={26}
            color={colors.primary}
          />
        </View>

        <View className="gap-4">
          <Select
            label="Session"
            value={session}
            onValueChange={(value) => {
              setSession(value);
              setValidatedResult(null);
            }}
            options={SESSION_OPTIONS}
          />
          <Select
            label="Term"
            value={term}
            onValueChange={(value) => {
              setTerm(value);
              setValidatedResult(null);
            }}
            options={TERM_OPTIONS}
          />
          <Input
            label="Result PIN"
            value={pin}
            onChangeText={(value) => {
              setPin(value);
              setValidatedResult(null);
            }}
            placeholder="Enter result PIN"
            autoCapitalize="characters"
            hint="Get your PIN from the school or portal admin before checking your result."
            error={validateResult.error?.message}
          />
        </View>

        <Button
          onPress={handleViewResult}
          disabled={!canSubmit}
          loading={validateResult.isPending}
          className="bg-foreground"
          textClassName="text-background"
        >
          View Result
        </Button>
      </Card>

      {validatedResult && (
        <Card className="border-primary/40 bg-primary/10 gap-4 rounded-[28px] border p-5">
          <View className="flex-row items-center gap-3">
            <View className="h-11 w-11 items-center justify-center rounded-2xl bg-card">
              <Ionicons
                name="checkmark-circle"
                size={24}
                color={colors.success}
              />
            </View>
            <View className="flex-1">
              <Text className="text-base font-bold text-foreground">
                Result validated
              </Text>
              <Text className="text-sm text-muted-foreground">
                Your result is ready to download.
              </Text>
            </View>
          </View>

          <Button
            onPress={handleDownload}
            loading={downloadResult.isPending}
            icon={
              <Ionicons
                name="download-outline"
                size={18}
                color={colors.background}
              />
            }
            className="bg-foreground"
            textClassName="text-background"
          >
            Download Result
          </Button>
        </Card>
      )}
    </Screen>
  );
}
