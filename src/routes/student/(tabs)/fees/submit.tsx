import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { Card } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select } from "~/components/ui/select";
import DateTimeField from "~/components/forms/date-time-field";
import {
  PAYMENT_METHODS,
  submitPaymentSchema,
  type SubmitPaymentFormValues,
} from "~/features/fees/schemas";
import { useGetCurrentBill, useSubmitPayment } from "~/features/fees/hooks";
import { PAYMENT_METHOD_LABEL } from "~/features/fees/utils";
import { useThemeColors } from "~/lib/colors";

interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
}

const METHOD_OPTIONS = PAYMENT_METHODS.map((value) => ({
  value,
  label: PAYMENT_METHOD_LABEL[value] ?? value,
}));

const MAX_FILES = 3;

export default function SubmitPaymentScreen() {
  const colors = useThemeColors();
  const { data: bill } = useGetCurrentBill();
  const submitPayment = useSubmitPayment();
  const [files, setFiles] = useState<PickedFile[]>([]);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SubmitPaymentFormValues>({
    resolver: zodResolver(submitPaymentSchema),
    defaultValues: {
      amount: "",
      method: "bank_transfer",
      paidAt: "",
      payerReference: "",
      note: "",
    },
  });

  const addFiles = (picked: PickedFile[]) => {
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_FILES));
  };

  const handlePickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photo access needed",
        "Allow photo library access to attach your receipt.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: MAX_FILES - files.length,
    });

    if (result.canceled) return;

    addFiles(
      result.assets.map((asset, index) => ({
        uri: asset.uri,
        name: asset.fileName ?? `receipt-${Date.now()}-${index}.jpg`,
        mimeType: asset.mimeType ?? "image/jpeg",
      })),
    );
  };

  const handlePickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/*"],
      multiple: true,
      copyToCacheDirectory: true,
    });

    if (result.canceled) return;

    addFiles(
      result.assets.map((asset) => ({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType ?? "application/octet-stream",
      })),
    );
  };

  const removeFile = (uri: string) => {
    setFiles((prev) => prev.filter((file) => file.uri !== uri));
  };

  const onSubmit = handleSubmit((values) => {
    if (!bill) {
      Alert.alert(
        "No bill for this term",
        "There is no bill to pay against yet — check back once the school has published fees.",
      );
      return;
    }
    if (files.length === 0) {
      Alert.alert(
        "Attach evidence",
        "Attach your receipt or teller before submitting.",
      );
      return;
    }

    submitPayment.mutate(
      {
        amount: values.amount,
        method: values.method,
        paidAt: values.paidAt,
        sessionId: bill.sessionId,
        termId: bill.termId,
        payerReference: values.payerReference || undefined,
        note: values.note || undefined,
        evidenceUris: files,
      },
      {
        onSuccess: () => {
          reset();
          setFiles([]);
          router.replace("./fees/payments");
        },
      },
    );
  });

  return (
    <Screen
      header={
        <View className="flex-row items-center gap-3">
          <BackButton />
          <Text className="text-xl font-bold text-foreground">
            Submit Payment
          </Text>
        </View>
      }
    >
      <Card className="mb-4 p-4">
        <Text className="text-sm text-muted-foreground">
          Use this after you have paid into the school&apos;s account. Your
          balance stays the same until the school confirms the payment.
        </Text>
      </Card>

      <View className="gap-4">
        <Controller
          control={control}
          name="amount"
          render={({ field: { value, onChange, onBlur } }) => (
            <Input
              label="Amount Paid"
              keyboardType="decimal-pad"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.amount?.message}
              placeholder="0.00"
            />
          )}
        />

        <Controller
          control={control}
          name="method"
          render={({ field: { value, onChange } }) => (
            <Select
              label="Payment Method"
              value={value}
              onValueChange={(next) =>
                onChange(next as SubmitPaymentFormValues["method"])
              }
              options={METHOD_OPTIONS}
            />
          )}
        />

        <Controller
          control={control}
          name="paidAt"
          render={({ field: { value, onChange } }) => (
            <DateTimeField
              label="Date of Payment"
              value={value}
              onChange={onChange}
              error={errors.paidAt?.message}
              maximumDate={new Date()}
              dateOnly
            />
          )}
        />

        <Controller
          control={control}
          name="payerReference"
          render={({ field: { value, onChange, onBlur } }) => (
            <Input
              label="Transaction / Teller Number"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.payerReference?.message}
              placeholder="Optional"
            />
          )}
        />

        <View className="gap-2">
          <Text className="text-sm font-medium text-foreground">
            Upload Evidence
          </Text>
          <Text className="text-xs text-muted-foreground">
            Up to {MAX_FILES} files. JPG, PNG or PDF.
          </Text>

          <View className="flex-row gap-3">
            <Button
              variant="outline"
              size="sm"
              onPress={handlePickImage}
              className="flex-1"
            >
              <Ionicons
                name="image-outline"
                size={16}
                color={colors.foreground}
              />
              <Text className="ml-1 text-sm font-medium text-foreground">
                Photo
              </Text>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onPress={handlePickDocument}
              className="flex-1"
            >
              <Ionicons
                name="document-attach-outline"
                size={16}
                color={colors.foreground}
              />
              <Text className="ml-1 text-sm font-medium text-foreground">
                File
              </Text>
            </Button>
          </View>

          {files.length ? (
            <View className="gap-2">
              {files.map((file) => (
                <View
                  key={file.uri}
                  className="flex-row items-center justify-between rounded-2xl bg-muted px-4 py-3"
                >
                  <Text
                    className="flex-1 pr-2 text-sm text-foreground"
                    numberOfLines={1}
                  >
                    {file.name}
                  </Text>
                  <Button
                    variant="ghost"
                    size="icon"
                    onPress={() => removeFile(file.uri)}
                  >
                    <Ionicons
                      name="close"
                      size={16}
                      color={colors["muted-foreground"]}
                    />
                  </Button>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <Controller
          control={control}
          name="note"
          render={({ field: { value, onChange, onBlur } }) => (
            <Input
              label="Notes"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              multiline
              numberOfLines={3}
              placeholder="Optional"
            />
          )}
        />

        <Button
          loading={submitPayment.isPending}
          onPress={onSubmit}
          className="mt-2"
        >
          Submit Payment
        </Button>
      </View>
    </Screen>
  );
}
