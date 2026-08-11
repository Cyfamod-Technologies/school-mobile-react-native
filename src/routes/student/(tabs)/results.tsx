import { useCallback, useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Screen } from "~/components/screen";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { AlertModal } from "~/components/ui/alert-modal";
import { BioDataRequiredModal } from "~/components/bio-data-required-modal";
import { useThemeColors } from "~/lib/colors";
import { getApiErrorMessage } from "~/lib/utils/error-handler";
import { notifySuccess } from "~/lib/utils/toast";
import {
  useDownloadStudentResult,
  useGetStudentDashboard,
  useSaveResultToDevice,
  useShareResult,
  useStudentSessions,
} from "~/features/student/hooks";
import {
  createResultRequestSchema,
  type ResultRequestFormValues,
} from "~/features/student/schemas";
import { isBioDataComplete } from "~/features/student/types";
import { formatFullName } from "~/features/student/utils";
import { useAuthStore } from "~/hooks/use-auth-store";
import { isDemoModeEnabled } from "~/lib/config/demo";

export default function ResultsScreen() {
  const colors = useThemeColors();
  const role = useAuthStore((state) => state.role);
  const [bioDataModalDismissed, setBioDataModalDismissed] = useState(false);
  const [showDownloadOptions, setShowDownloadOptions] = useState(false);
  const downloadResult = useDownloadStudentResult();
  const saveResultToDevice = useSaveResultToDevice();
  const shareResult = useShareResult();
  const { data: sessionsResult, refetch: refetchSessions } =
    useStudentSessions();
  const sessions = sessionsResult?.sessions;
  // Default to `true` (the backend's own default) until the setting loads,
  // so the PIN is never treated as optional before we actually know that.
  const requirePin = sessionsResult?.requirePinForPdfDownload ?? true;

  // Covers switching to this tab without ever backgrounding the app — the
  // app-foreground refetch (`refetchOnWindowFocus: "always"` on the hook)
  // only fires on an actual background/foreground transition.
  useFocusEffect(
    useCallback(() => {
      refetchSessions();
    }, [refetchSessions]),
  );
  const { data: dashboard } = useGetStudentDashboard();
  const bioDataComplete = dashboard
    ? isBioDataComplete(dashboard.profile)
    : true;

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    trigger,
    formState: { isValid },
  } = useForm<ResultRequestFormValues>({
    resolver: zodResolver(createResultRequestSchema(requirePin)),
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
    setValue("term", "", { shouldValidate: true });
  }, [watchedValues.session, setValue]);

  // Re-validate once the real setting arrives — it may replace the
  // conservative "PIN required" default the form started with.
  useEffect(() => {
    trigger("pin");
  }, [requirePin, trigger]);

  const savedMessage =
    Platform.OS === "ios"
      ? "Saved. Find it in the Files app under On My iPhone."
      : "Saved to your Downloads folder.";

  // "Download" fetches the result; the student then picks what to do with
  // that one fetch — neither choice re-hits the backend, since the backend
  // counts each download as one use of the PIN.
  const handleDownload = (values: ResultRequestFormValues) => {
    const selectedSession = sessions?.find(
      (session) => session.id === values.session,
    );
    const selectedTerm = selectedSession?.terms.find(
      (term) => term.id === values.term,
    );
    downloadResult.mutate(
      {
        ...values,
        studentName: dashboard ? formatFullName(dashboard.profile) : undefined,
        sessionName: selectedSession?.name,
        termName: selectedTerm?.name,
      },
      {
        onSuccess: () => setShowDownloadOptions(true),
      },
    );
  };

  const handleSaveToPhone = () => {
    setShowDownloadOptions(false);
    if (!downloadResult.data) return;
    saveResultToDevice.mutate(downloadResult.data, {
      onSuccess: () => notifySuccess({ message: savedMessage }),
    });
  };

  const handleShare = () => {
    setShowDownloadOptions(false);
    if (!downloadResult.data?.localUri) return;
    shareResult.mutate(downloadResult.data.localUri);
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

      <View className="flex-row items-start justify-between gap-4">
        <View className="flex-1 gap-1">
          <Text className="text-3xl font-bold text-foreground">Results</Text>
          <Text className="text-sm text-muted-foreground">
            {requirePin
              ? "Enter your result PIN to download your result."
              : "Select a session and term to download your result."}
          </Text>
        </View>
        {/* Labelled rather than a bare key icon: on its own the icon didn't
            say where it went, and this is how a student finds the PIN the
            field below is asking them for. */}
        {requirePin && (
          <Button
            variant="outline"
            size="sm"
            className="bg-card"
            onPress={() => router.push("./result-pins")}
            icon={
              <Ionicons
                name="key-outline"
                size={16}
                color={colors.foreground}
              />
            }
          >
            My PINs
          </Button>
        )}
      </View>

      <Card className="gap-4 rounded-28 p-5">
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
          {requirePin && (
            <FormField
              control={control}
              name="pin"
              type="text"
              label="Result PIN"
              placeholder="Enter result PIN"
              autoCapitalize="characters"
              hint="Get your PIN from the school or portal admin before checking your result."
            />
          )}
        </View>

        {(downloadResult.error ||
          saveResultToDevice.error ||
          shareResult.error) && (
          <Text className="text-sm text-destructive">
            {getApiErrorMessage(
              downloadResult.error ??
                saveResultToDevice.error ??
                shareResult.error,
              "Could not process your result. Please try again.",
            )}
          </Text>
        )}

        <Button
          onPress={handleSubmit(handleDownload)}
          disabled={!isValid || downloadResult.isPending}
          loading={downloadResult.isPending}
          icon={
            <Ionicons
              name="download-outline"
              size={18}
              color={colors["primary-foreground"]}
            />
          }
        >
          Download
        </Button>
      </Card>

      <AlertModal
        visible={showDownloadOptions}
        icon="checkmark-circle-outline"
        title="Result ready"
        description="What would you like to do with it?"
        actionLabel="Save to Phone"
        onAction={handleSaveToPhone}
        secondaryLabel="Share"
        onSecondary={handleShare}
        onClose={() => setShowDownloadOptions(false)}
      />
    </Screen>
  );
}
