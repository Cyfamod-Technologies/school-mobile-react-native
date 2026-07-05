import { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Screen } from "~/components/screen";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";
import {
  useDownloadStudentResult,
  useValidateStudentResult,
} from "~/features/student/hooks";
import {
  resultRequestSchema,
  type ResultRequestFormValues,
} from "~/features/student/schemas";
import type { StudentResultDownload } from "~/features/student/types";

const SESSION_OPTIONS = [
  { label: "2023/2024", value: "2023/2024" },
  { label: "2024/2025", value: "2024/2025" },
  { label: "2025/2026", value: "2025/2026" },
];

const TERM_OPTIONS = [
  { label: "1st", value: "1st" },
  { label: "2nd", value: "2nd" },
  { label: "3rd", value: "3rd" },
];

export default function ResultsScreen() {
  const colors = useThemeColors();
  const [validatedResult, setValidatedResult] =
    useState<StudentResultDownload | null>(null);
  const validateResult = useValidateStudentResult();
  const downloadResult = useDownloadStudentResult();

  const {
    control,
    handleSubmit,
    watch,
    formState: { isValid },
  } = useForm<ResultRequestFormValues>({
    resolver: zodResolver(resultRequestSchema),
    mode: "onChange",
    defaultValues: {
      session: "2024/2025",
      term: "3rd",
      pin: "",
    },
  });

  const watchedValues = watch();

  useEffect(() => {
    setValidatedResult(null);
  }, [watchedValues.session, watchedValues.term, watchedValues.pin]);

  const handleViewResult = (values: ResultRequestFormValues) => {
    validateResult.mutate(values, {
      onSuccess: (result) => setValidatedResult(result),
    });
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

        <View className="gap-4">
          <SelectField
            control={control}
            name="session"
            label="Session"
            options={SESSION_OPTIONS}
          />
          <SelectField
            control={control}
            name="term"
            label="Term"
            options={TERM_OPTIONS}
          />
          <FormField
            control={control}
            name="pin"
            type="text"
            label="Result PIN"
            placeholder="Enter result PIN"
            autoCapitalize="characters"
            hint="Get your PIN from the school or portal admin before checking your result."
          />
        </View>

        {validateResult.error && (
          <Text className="text-sm text-destructive">
            {validateResult.error.message}
          </Text>
        )}

        <Button
          onPress={handleSubmit(handleViewResult)}
          disabled={!isValid}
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
