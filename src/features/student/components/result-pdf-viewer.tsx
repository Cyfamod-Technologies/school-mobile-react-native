import { useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import PdfRendererView from "react-native-pdf-renderer";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";
import { getApiErrorMessage } from "~/lib/utils/error-handler";
import { notifySuccess } from "~/lib/utils/toast";
import { useSaveResultToDevice, useShareResult } from "../hooks";
import type { StudentResultDownload } from "../types";
import { getSavedResultMessage } from "../utils";

type RenderError = "password" | "invalid";

interface ResultPdfViewerProps {
  /** A result already fetched into the cache by `useDownloadStudentResult`.
   * The viewer never fetches: every fetch spends a use of the result PIN. */
  result: StudentResultDownload & { localUri: string };
}

/**
 * Shows a fetched result PDF inside the app — pinch or double-tap to zoom,
 * scroll between pages — with Download and Share underneath, so a student
 * can read their result without first finding a file in Downloads or Files.
 *
 * Rendering is native (`PdfRenderer` on Android, PDFKit on iOS) and works
 * from the local cached file, so it keeps working offline once fetched.
 */
export function ResultPdfViewer({ result }: ResultPdfViewerProps) {
  const colors = useThemeColors();
  const [page, setPage] = useState<{ current: number; total: number }>();
  const [renderError, setRenderError] = useState<RenderError>();
  const saveResultToDevice = useSaveResultToDevice();
  const shareResult = useShareResult();

  const handleSave = () => {
    saveResultToDevice.mutate(result, {
      onSuccess: () => notifySuccess({ message: getSavedResultMessage() }),
    });
  };

  const handleShare = () => shareResult.mutate(result.localUri);

  const actionError = saveResultToDevice.error ?? shareResult.error;

  return (
    <View className="flex-1 gap-4">
      {renderError ? (
        <Card className="gap-3 rounded-[28px] p-5">
          <Ionicons
            name="document-text-outline"
            size={26}
            color={colors.foreground}
          />
          <Text className="text-lg font-bold text-foreground">
            {renderError === "password"
              ? "This result is password-protected"
              : "This result couldn't be shown here"}
          </Text>
          <Text className="text-sm text-muted-foreground">
            Tap Share to open it in another app, or Download to keep a copy on
            your phone.
          </Text>
        </Card>
      ) : (
        // Rounded corners need a clipping wrapper: `borderRadius` on the
        // native PDF view itself is ignored on Android and can crash iOS.
        <View
          className="flex-1 overflow-hidden rounded-[28px] border border-border"
          style={{ backgroundColor: colors.muted }}
        >
          <PdfRendererView
            source={result.localUri}
            style={{ flex: 1, backgroundColor: colors.muted }}
            distanceBetweenPages={16}
            maxZoom={5}
            // Below the library's 2048 default: result slips are A4 text, and
            // low-memory Android phones are common among students.
            maxPageResolution={1536}
            onPageChange={(current, total) => setPage({ current, total })}
            onError={({ reason }) => setRenderError(reason)}
            testID="result-pdf-viewer"
          />
        </View>
      )}

      {page && !renderError && (
        <Text
          className="text-center text-xs text-muted-foreground"
          accessibilityLiveRegion="polite"
        >
          Page {page.current + 1} of {page.total} · Pinch or double-tap to zoom
        </Text>
      )}

      {actionError && (
        <Text className="text-sm text-destructive">
          {getApiErrorMessage(
            actionError,
            "Could not process your result. Please try again.",
          )}
        </Text>
      )}

      <View className="flex-row gap-3">
        <Button
          className="flex-1"
          onPress={handleSave}
          loading={saveResultToDevice.isPending}
          disabled={saveResultToDevice.isPending}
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
        <Button
          className="flex-1 bg-card"
          variant="outline"
          onPress={handleShare}
          loading={shareResult.isPending}
          disabled={shareResult.isPending}
          icon={
            <Ionicons
              name="share-outline"
              size={18}
              color={colors.foreground}
            />
          }
        >
          Share
        </Button>
      </View>
    </View>
  );
}
