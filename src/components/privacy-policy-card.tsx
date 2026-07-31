import { Linking, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";
import { PRIVACY_POLICY_URL } from "~/lib/utils/constants";
import { notifyError } from "~/lib/utils/toast";

/** A visible in-app route to the public policy required for Google Play. */
export function PrivacyPolicyCard() {
  const colors = useThemeColors();

  const openPrivacyPolicy = async () => {
    try {
      const supported = await Linking.canOpenURL(PRIVACY_POLICY_URL);
      if (!supported) throw new Error("Unsupported privacy policy URL");
      await Linking.openURL(PRIVACY_POLICY_URL);
    } catch {
      notifyError({
        message: "Unable to open the privacy policy.",
        description: "Please try again later.",
      });
    }
  };

  return (
    <Card className="gap-3 rounded-[28px] p-5">
      <View className="gap-1">
        <Text className="text-lg font-bold text-foreground">Privacy policy</Text>
        <Text className="text-sm text-muted-foreground">
          See how Cyfamod-SMS Staff and Cyfamod-SMS Student handle information.
        </Text>
      </View>
      <Button
        variant="outline"
        onPress={openPrivacyPolicy}
        icon={
          <Ionicons
            name="open-outline"
            size={18}
            color={colors.foreground}
          />
        }
      >
        Read privacy policy
      </Button>
    </Card>
  );
}
