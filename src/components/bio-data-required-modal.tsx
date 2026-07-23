import { Modal, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";

type Href = Parameters<typeof router.push>[0];

/**
 * Shown when a student tries to view/download results before completing
 * the bio-data fields (date of birth, gender, nationality, state/LGA of
 * origin, blood group) required by the result endpoints. Dismissable —
 * unlike UnauthorizedModal this isn't a session-integrity problem, just a
 * missing-data gate — but the CTA routes straight to the fix.
 */
export function BioDataRequiredModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const colors = useThemeColors();

  if (!visible) return null;

  const handleCompleteProfile = () => {
    onClose();
    router.push("/profile" as Href);
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/60 px-6">
        <View className="w-full max-w-sm rounded-2xl border border-border bg-card p-7">
          <View className="mb-5 items-center">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Ionicons
                name="person-add-outline"
                size={32}
                color={colors.primary}
              />
            </View>
          </View>

          <Text className="mb-2 text-center text-xl font-bold text-foreground">
            Complete Your Bio-Data
          </Text>

          <Text className="mb-7 text-center text-sm leading-5 text-muted-foreground">
            Please complete your bio-data (date of birth, gender, nationality,
            state/LGA of origin, and blood group) before viewing your
            results.
          </Text>

          <TouchableOpacity
            onPress={handleCompleteProfile}
            activeOpacity={0.85}
            className="mb-3 w-full items-center rounded-xl bg-primary py-3.5"
          >
            <Text className="text-sm font-bold text-primary-foreground">
              Complete Profile
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.7}
            className="w-full items-center rounded-xl border border-border py-3.5"
          >
            <Text className="text-sm font-semibold text-muted-foreground">
              Not Now
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
