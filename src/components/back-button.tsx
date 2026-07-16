import { Pressable, Text } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";

export interface BackButtonProps {
  returnTo?: string;
}

/**
 * Shared application back control. Keep navigation behavior and visual styling
 * here so every screen using it stays consistent as the design evolves.
 */
export function BackButton({ returnTo }: BackButtonProps) {
  const colors = useThemeColors();

  const handleBack = () => {
    if (returnTo === "settings") {
      router.replace("/settings" as Parameters<typeof router.replace>[0]);
    } else if (returnTo === "dashboard") {
      router.replace("/" as Parameters<typeof router.replace>[0]);
    } else {
      router.back();
    }
  };

  return (
    <Pressable
      onPress={handleBack}
      className="flex-row items-center gap-1 active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel="Go back"
      hitSlop={8}
    >
      <Ionicons name="chevron-back" size={24} color={colors.foreground} />
      <Text className="text-base font-semibold text-foreground">Back</Text>
    </Pressable>
  );
}
