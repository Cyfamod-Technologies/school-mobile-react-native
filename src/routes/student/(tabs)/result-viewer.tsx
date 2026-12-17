import { useCallback, useEffect, useState } from "react";
import { BackHandler, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { ResultPdfViewer } from "~/features/student/components/result-pdf-viewer";
import { isCachedResultUri } from "~/lib/utils/result-files";

/** Back always lands on Results — the only screen that opens this one — rather
 * than wherever the tab history happens to point. */
function goToResults() {
  router.navigate("./results");
}

/**
 * Full-screen viewer for a result the Results screen has already fetched.
 * Receives the cached file's URI as a route param; it never fetches, since
 * every fetch spends a use of the result PIN.
 */
export default function ResultViewerScreen() {
  const { uri, fileName, title } = useLocalSearchParams<{
    uri?: string;
    fileName?: string;
    title?: string;
  }>();
  // `undefined` while checking. The cache is the OS's to purge, so a URI
  // from earlier in the session may no longer point at anything.
  const [fileExists, setFileExists] = useState<boolean>();

  useEffect(() => {
    let cancelled = false;
    setFileExists(undefined);
    // Only files the Results screen fetched — never an arbitrary path from a
    // deep link (see `isCachedResultUri`).
    if (!uri || !isCachedResultUri(uri)) {
      setFileExists(false);
      return;
    }
    FileSystem.getInfoAsync(uri)
      .then((info) => !cancelled && setFileExists(info.exists))
      .catch(() => !cancelled && setFileExists(false));
    return () => {
      cancelled = true;
    };
  }, [uri]);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          goToResults();
          return true;
        },
      );
      return () => subscription.remove();
    }, []),
  );

  return (
    <Screen
      scroll={false}
      className="bg-muted"
      header={
        <View className="gap-2 pb-2">
          <BackButton
            onBeforeBack={() => {
              goToResults();
              return false;
            }}
          />
          <Text
            className="text-2xl font-bold text-foreground"
            numberOfLines={2}
          >
            {title || "Your result"}
          </Text>
        </View>
      }
    >
      {fileExists === false || !uri || !fileName ? (
        <Card className="gap-3 rounded-[28px] p-5">
          <Text className="text-lg font-bold text-foreground">
            This result is no longer open
          </Text>
          <Text className="text-sm text-muted-foreground">
            Go back to Results and open it again.
          </Text>
          <Button onPress={goToResults}>Back to Results</Button>
        </Card>
      ) : fileExists ? (
        // Keyed by URI so opening a different result starts from page one
        // with no leftover error state.
        <ResultPdfViewer key={uri} result={{ fileName, localUri: uri }} />
      ) : null}
    </Screen>
  );
}
