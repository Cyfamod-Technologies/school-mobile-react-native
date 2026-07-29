import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO } from "date-fns";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";
import { Modal } from "~/components/ui/modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Select, type SelectOption } from "~/components/ui/select";
import { Skeleton } from "~/components/ui/skeleton";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { useSessions, useTerms } from "~/features/reference-data/hooks";
import {
  useGenerateResultPin,
  useGetResultPins,
  useInvalidateResultPin,
} from "~/features/result-pins/hooks";
import type { ResultPin } from "~/features/result-pins/types";
import {
  resultPinRequestSchema,
  type ResultPinRequestFormValues,
} from "~/features/staff-students/schemas";

const toOptions = (items?: { id: string; name: string }[]): SelectOption[] =>
  (items ?? []).map((item) => ({ label: item.name, value: item.id }));

function formatDate(value?: string) {
  if (!value) return "—";
  try {
    return format(parseISO(value), "d MMM yyyy");
  } catch {
    return value;
  }
}

function maskPin(pin: string) {
  if (pin.length <= 4) return pin;
  return `${pin.slice(0, 2)}${"•".repeat(pin.length - 4)}${pin.slice(-2)}`;
}

function statusVariant(status: string) {
  if (status === "active") return "success" as const;
  if (status === "invalidated" || status === "expired") {
    return "destructive" as const;
  }
  return "outline" as const;
}

function ResultPinRow({
  resultPin,
  onInvalidate,
  isInvalidating,
}: {
  resultPin: ResultPin;
  onInvalidate: () => void;
  isInvalidating: boolean;
}) {
  const colors = useThemeColors();
  const [revealed, setRevealed] = useState(false);

  const confirmInvalidate = () => {
    Alert.alert(
      "Invalidate PIN",
      "This PIN will stop working immediately. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Invalidate", style: "destructive", onPress: onInvalidate },
      ],
    );
  };

  return (
    <View className="gap-3 rounded-3xl bg-muted px-4 py-3">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="text-base font-bold text-foreground">
          {resultPin.session.name} · {resultPin.term.name} term
        </Text>
        <Badge
          label={resultPin.status}
          variant={statusVariant(resultPin.status)}
        />
      </View>
      <Text className="text-base font-bold tracking-widest text-foreground">
        {revealed ? resultPin.pin : maskPin(resultPin.pin)}
      </Text>
      <Text className="text-xs text-muted-foreground">
        Updated {formatDate(resultPin.updatedAt)} ·{" "}
        {resultPin.expiresAt
          ? `Expires ${formatDate(resultPin.expiresAt)}`
          : "No expiry"}
      </Text>
      <View className="flex-row gap-2">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 bg-card"
          onPress={() => setRevealed((value) => !value)}
          icon={
            <Ionicons
              name={revealed ? "eye-off-outline" : "eye-outline"}
              size={16}
              color={colors.foreground}
            />
          }
        >
          {revealed ? "Hide" : "Show"}
        </Button>
        {resultPin.status === "active" && (
          <Button
            variant="outline"
            size="sm"
            className="flex-1 border-destructive"
            textClassName="text-destructive"
            loading={isInvalidating}
            onPress={confirmInvalidate}
            icon={
              <Ionicons
                name="ban-outline"
                size={16}
                color={colors.destructive}
              />
            }
          >
            Invalidate
          </Button>
        )}
      </View>
    </View>
  );
}

export default function ResultPinSheet({
  visible,
  studentId,
  onClose,
}: {
  visible: boolean;
  studentId: string;
  onClose: () => void;
}) {
  const [generating, setGenerating] = useState(false);
  const {
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { isValid },
  } = useForm<ResultPinRequestFormValues>({
    resolver: zodResolver(resultPinRequestSchema),
    mode: "onChange",
    defaultValues: { sessionId: "", termId: "" },
  });
  const { sessionId, termId } = watch();

  const { data: sessions } = useSessions();
  const { data: terms } = useTerms(sessionId);
  const { data: resultPins, isLoading } = useGetResultPins(studentId, visible);
  const { mutate: generatePin, isPending: isGenerating } =
    useGenerateResultPin(studentId);
  const { mutate: invalidatePin, isPending: isInvalidating } =
    useInvalidateResultPin(studentId);

  const handleClose = () => {
    setGenerating(false);
    reset({ sessionId: "", termId: "" });
    onClose();
  };

  const handleGenerate = handleSubmit((values) => {
    generatePin(values, {
      onSuccess: () => {
        setGenerating(false);
        reset({ sessionId: "", termId: "" });
      },
    });
  });

  return (
    <Modal
      visible={visible}
      title="Result PIN"
      description="Linked to the selected session and term."
      onClose={handleClose}
      footer={
        generating ? (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => setGenerating(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              disabled={!isValid}
              loading={isGenerating}
              onPress={handleGenerate}
            >
              Generate
            </Button>
          </View>
        ) : (
          <Button onPress={() => setGenerating(true)}>Generate PIN</Button>
        )
      }
    >
      {generating ? (
        <View className="gap-3">
          <Select
            label="Session"
            value={sessionId}
            onValueChange={(value) => {
              setValue("sessionId", value, { shouldValidate: true });
              setValue("termId", "", { shouldValidate: true });
            }}
            options={toOptions(sessions)}
            placeholder="Select session"
          />
          <Select
            label="Term"
            value={termId}
            onValueChange={(value) =>
              setValue("termId", value, { shouldValidate: true })
            }
            options={toOptions(terms)}
            placeholder="Select term"
            disabled={!sessionId}
          />
        </View>
      ) : isLoading ? (
        <View className="gap-3">
          <Skeleton className="h-24 rounded-3xl" />
          <Skeleton className="h-24 rounded-3xl" />
        </View>
      ) : !resultPins || resultPins.length === 0 ? (
        <ProfileInfoRow
          label="Result PINs"
          value=""
          icon="key-outline"
          emptyLabel="No result PINs generated yet"
        />
      ) : (
        <View className="gap-3">
          {resultPins.map((resultPin) => (
            <ResultPinRow
              key={resultPin.id}
              resultPin={resultPin}
              isInvalidating={isInvalidating}
              onInvalidate={() => invalidatePin(resultPin.id)}
            />
          ))}
        </View>
      )}
    </Modal>
  );
}
