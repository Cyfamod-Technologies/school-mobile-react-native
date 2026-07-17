import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";

interface ProfileInfoRowProps {
  label: string;
  value?: string | null;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  emptyLabel?: string;
}

export function ProfileInfoRow({
  label,
  value,
  icon,
  emptyLabel = "Not provided",
}: ProfileInfoRowProps) {
  const colors = useThemeColors();
  const normalizedValue = value?.trim();
  const hasValue = Boolean(normalizedValue);

  return (
    <View className="flex-row items-center gap-3 rounded-3xl bg-muted px-4 py-3">
      <Ionicons name={icon} size={20} color={colors.foreground} />
      <View className="flex-1 gap-0.5">
        <Text className="text-xs text-muted-foreground">{label}</Text>
        {hasValue ? (
          <Text className="text-base font-semibold text-foreground">
            {normalizedValue}
          </Text>
        ) : (
          <View className="mt-1 self-start rounded-full bg-card px-2.5 py-1">
            <Text className="text-xs font-semibold text-muted-foreground">
              {emptyLabel}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
