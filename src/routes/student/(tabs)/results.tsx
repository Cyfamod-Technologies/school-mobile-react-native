import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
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
import {
  useDownloadStudentResult,
  useGetStudentDashboard,
  useSaveResultToDevice,
  useStudentSessions,
} from "~/features/student/hooks";
import {
  createResultRequestSchema,
  type ResultRequestFormValues,
} from "~/features/student/schemas";
import {
  isBioDataComplete,
  type StudentResultDownload,
} from "~/features/student/types";
import {
  formatFullName,
  getSavedResultMessage,
} from "~/features/student/utils";
import { formatTermName } from "~/lib/utils/helpers";
import { useAuthStore } from "~/hooks/use-auth-store";
import { isDemoModeEnabled } from "~/lib/config/demo";

export default function ResultsScreen() {
  const colors = useThemeColors();
  const role = useAuthStore((state) => state.role);
  const [bioDataModalDismissed, setBioDataModalDismissed] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [pendingAction, setPendingAction] = useState<"view" | "download">();
  // Set synchronously on the first tap. `busy` only disables the buttons on
  // the next render, and the form validates asynchronously, so a quick double
  // tap would otherwise start two fetches — two PIN uses for one result.
  const fetchInFlight = useRef(false);
  const downloadResult = useDownloadStudentResult();
  const saveResultToDevice = useSaveResultToDevice();
  const { data: sessionsResult } = useStudentSessions();
  const sessions = sessionsResult?.sessions;
  // Default to `true` (the backend's own default) until the setting loads,
  // so the PIN is never treated as optional before we actually know that.
  const requirePin = sessionsResult?.requirePinForPdfDownload ?? true;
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

  // The result fetched for the session + term currently selected, if any.
  // Read from the mutation's own variables, so picking a different session
  // or term stops matching on its own — nothing to reset by hand.
  const fetchedResult =
    downloadResult.data?.localUri &&
    downloadResult.variables?.session === watchedValues.session &&
    downloadResult.variables?.term === watchedValues.term
      ? { ...downloadResult.data, localUri: downloadResult.data.localUri }
      : undefined;

  const selectedLabels = (values: ResultRequestFormValues) => {
    const selectedSession = sessions?.find(
      (session) => session.id === values.session,
    );
    const selectedTerm = selectedSession?.terms.find(
      (term) => term.id === values.term,
    );
    return { sessionName: selectedSession?.name, termName: selectedTerm?.name };
  };

  const viewerTitle = (values: ResultRequestFormValues) => {
    const { sessionName, termName } = selectedLabels(values);
    return [termName ? formatTermName(termName) : undefined, sessionName]
      .filter(Boolean)
      .join(" · ");
  };

  // View and Download share one fetch. The backend counts every
  // `download.pdf` call as one use of the PIN, so whichever button is tapped
  // first fetches the result and every later View/Download/Share for the
  // same session + term reuses that file instead of spending another use.
  // The cache is the OS's to purge, so the file is checked before reuse; a
  // purged one is fetched again (the one case that spends another use).
  const withFetchedResult = async (
    values: ResultRequestFormValues,
    action: "view" | "download",
    then: (result: StudentResultDownload & { localUri: string }) => void,
  ) => {
    if (fetchInFlight.current) return;
    fetchInFlight.current = true;
    if (fetchedResult) {
      const info = await FileSystem.getInfoAsync(fetchedResult.localUri).catch(
        () => undefined,
      );
      if (info?.exists) {
        fetchInFlight.current = false;
        then(fetchedResult);
        return;
      }
    }
    setPendingAction(action);
    downloadResult.mutate(
      {
        ...values,
        studentName: dashboard ? formatFullName(dashboard.profile) : undefined,
        ...selectedLabels(values),
      },
      {
        onSuccess: (result) => {
          if (result.localUri) then({ ...result, localUri: result.localUri });
        },
        onSettled: () => {
          fetchInFlight.current = false;
          setPendingAction(undefined);
        },
      },
    );
  };

  const openViewer = (
    result: StudentResultDownload & { localUri: string },
    title: string,
  ) => {
    router.push({
      pathname: "./result-viewer",
      params: { uri: result.localUri, fileName: result.fileName, title },
    });
  };

  const handleView = (values: ResultRequestFormValues) =>
    withFetchedResult(values, "view", (result) =>
      openViewer(result, viewerTitle(values)),
    );

  const handleDownload = (values: ResultRequestFormValues) =>
    withFetchedResult(values, "download", (result) =>
      saveResultToDevice.mutate(result, {
        onSuccess: () => setShowSaved(true),
      }),
    );

  const handleViewSaved = () => {
    setShowSaved(false);
    if (fetchedResult) openViewer(fetchedResult, viewerTitle(watchedValues));
  };

  const busy = downloadResult.isPending || saveResultToDevice.isPending;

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
              ? "Enter your result PIN to view or download your result."
              : "Select a session and term to view or download your result."}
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

        {(downloadResult.error || saveResultToDevice.error) && (
          <Text className="text-sm text-destructive">
            {getApiErrorMessage(
              downloadResult.error ?? saveResultToDevice.error,
              "Could not process your result. Please try again.",
            )}
          </Text>
        )}

        <View className="gap-3">
          <Button
            onPress={handleSubmit(handleView)}
            disabled={!isValid || busy}
            loading={pendingAction === "view"}
            icon={
              <Ionicons
                name="eye-outline"
                size={18}
                color={colors["primary-foreground"]}
              />
            }
          >
            View Result
          </Button>
          <Button
            variant="outline"
            className="bg-card"
            onPress={handleSubmit(handleDownload)}
            disabled={!isValid || busy}
            loading={
              pendingAction === "download" || saveResultToDevice.isPending
            }
            icon={
              <Ionicons
                name="download-outline"
                size={18}
                color={colors.foreground}
              />
            }
          >
            Download Result
          </Button>
        </View>
      </Card>

      <AlertModal
        visible={showSaved}
        icon="checkmark-circle-outline"
        title="Result saved"
        description={getSavedResultMessage()}
        actionLabel="View Result"
        onAction={handleViewSaved}
        secondaryLabel="Done"
        onSecondary={() => setShowSaved(false)}
      />
    </Screen>
  );
}
