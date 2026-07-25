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
import { BioDataRequiredModal } from "~/components/bio-data-required-modal";
import { useThemeColors } from "~/lib/colors";
import {
  useDownloadStudentResult,
  useGetStudentDashboard,
  useStudentSessions,
  useValidateStudentResult,
} from "~/features/student/hooks";
import {
  resultRequestSchema,
  type ResultRequestFormValues,
} from "~/features/student/schemas";
import {
  isBioDataComplete,
  type StudentResultDownload,
} from "~/features/student/types";
import { useAuthStore } from "~/hooks/use-auth-store";
import { isDemoModeEnabled } from "~/lib/config/demo";

export default function ResultsScreen() {
  const colors = useThemeColors();
  const role = useAuthStore((state) => state.role);
  const [validatedResult, setValidatedResult] =
    useState<StudentResultDownload | null>(null);
  const [bioDataModalDismissed, setBioDataModalDismissed] = useState(false);
  const validateResult = useValidateStudentResult();
  const downloadResult = useDownloadStudentResult();
  const { data: sessions } = useStudentSessions();
  const { data: dashboard } = useGetStudentDashboard();
  const bioDataComplete = dashboard
    ? isBioDataComplete(dashboard.profile)
    : true;

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { isValid },
  } = useForm<ResultRequestFormValues>({
    resolver: zodResolver(resultRequestSchema),
    mode: "onChange",
    defaultValues: {
      session: "",
      term: "",
      pin: "",
    },
  });

  const watchedValues = watch();
  const sessionOptions = (sessions ?? []).map((session) => ({
    label: session.name,
    value: session.id,
  }));
  const termOptions =
    sessions
      ?.find((session) => session.id === watchedValues.session)
      ?.terms.map((term) => ({ label: term.name, value: term.id })) ?? [];

  useEffect(() => {
    setValidatedResult(null);
  }, [watchedValues.session, watchedValues.term, watchedValues.pin]);

  useEffect(() => {
    setValue("term", "", { shouldValidate: true });
  }, [watchedValues.session, setValue]);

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

  if (!role) {
    return (
      <Screen className="bg-muted">
        <Card className="rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            Loading results…
          </Text>
        </Card>
      </Screen>
    );
  }

  if (role === "parent" && !isDemoModeEnabled) {
    return (
      <Screen
        contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
        className="bg-muted"
      >
        <View className="gap-1">
          <Text className="text-3xl font-bold text-foreground">Results</Text>
          <Text className="text-sm text-muted-foreground">
            View a linked child&apos;s term results.
          </Text>
        </View>
        <Card className="gap-3 rounded-[28px] p-5">
          <Ionicons
            name="lock-closed-outline"
            size={26}
            color={colors.foreground}
          />
          <Text className="text-lg font-bold text-foreground">
            Parent result access is not available yet
          </Text>
          <Text className="text-sm text-muted-foreground">
            Result preview and download are currently protected by the student
            login guard. A parent-scoped result endpoint is required before this
            screen can safely load a child&apos;s result.
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <BioDataRequiredModal
        visible={!bioDataComplete && !bioDataModalDismissed}
        onClose={() => setBioDataModalDismissed(true)}
      />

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
            options={sessionOptions}
            placeholder="Select session"
          />
          <SelectField
            control={control}
            name="term"
            label="Term"
            options={termOptions}
            placeholder="Select term"
            disabled={!watchedValues.session}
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
          disabled={!isValid || Boolean(validatedResult) || validateResult.isPending}
          loading={validateResult.isPending}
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

          {validatedResult.results?.length ? (
            <View className="gap-3">
              {validatedResult.results.map((result, index) => (
                <View
                  key={`${result.subject}-${index}`}
                  className="gap-2 rounded-[22px] bg-card p-4"
                >
                  <View className="flex-row items-center justify-between gap-3">
                    <Text className="flex-1 text-sm font-bold text-foreground">
                      {result.subject}
                    </Text>
                    <Text className="text-lg font-bold text-foreground">
                      {result.total ?? "—"}
                    </Text>
                  </View>
                  <View className="flex-row flex-wrap gap-2">
                    {result.components.map((component) => (
                      <View
                        key={component.id}
                        className="rounded-full bg-muted px-3 py-1.5"
                      >
                        <Text className="text-xs text-muted-foreground">
                          {component.label}: {component.score ?? "—"}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text className="text-sm text-muted-foreground">
              No result rows were returned for this session and term.
            </Text>
          )}

          {downloadResult.error && (
            <Text className="text-sm text-destructive">
              {downloadResult.error.message}
            </Text>
          )}

          <Button
            onPress={handleDownload}
            loading={downloadResult.isPending}
            icon={
              <Ionicons
                name="download-outline"
                size={18}
                color={colors["primary-foreground"]}
              />
            }
          >
            Download Result
          </Button>
        </Card>
      )}
    </Screen>
  );
}
