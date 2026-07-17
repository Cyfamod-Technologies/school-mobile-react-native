import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { cardShadow } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";

interface SectionCardProps {
  title: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
}

export function SectionCard({
  title,
  description,
  icon,
  onPress,
}: SectionCardProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      className="flex-row items-center gap-4 rounded-[28px] bg-card p-5 active:opacity-70"
      style={cardShadow}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={onPress}
    >
      <View className="bg-primary/15 h-12 w-12 items-center justify-center rounded-2xl">
        <Ionicons name={icon} size={24} color={colors.primary} />
      </View>
      <View className="flex-1 gap-1">
        <Text className="text-base font-bold text-foreground">{title}</Text>
        <Text className="text-sm leading-5 text-muted-foreground">
          {description}
        </Text>
      </View>
      <View className="h-9 w-9 items-center justify-center rounded-full bg-muted">
        <Ionicons name="chevron-forward" size={18} color={colors.foreground} />
      </View>
    </Pressable>
  );
}
