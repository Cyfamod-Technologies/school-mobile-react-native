import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { cardShadow } from "~/components/ui/card";
import { useThemeColors } from "~/lib/colors";

type Icon = React.ComponentProps<typeof Ionicons>["name"];

/**
 * One inline figure inside a navy hero card (label under a bold value).
 * Shared by the staff and student home dashboards.
 */
export function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 gap-1">
      <Text
        className="text-base font-bold text-secondary-foreground"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {value}
      </Text>
      <Text className="text-xs font-medium text-white/70">{label}</Text>
    </View>
  );
}

/**
 * Rounded icon tile for the home "Quick actions" grid — a tinted icon chip
 * over a label, linking to a real destination.
 */
export function QuickAction({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: Icon;
  onPress: () => void;
}) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-1 items-center gap-2 rounded-2xl bg-card p-4 active:opacity-80"
      style={cardShadow}
    >
      <View className="bg-primary/15 h-12 w-12 items-center justify-center rounded-2xl">
        <Ionicons name={icon} size={22} color={colors.primary} />
      </View>
      <Text className="text-xs font-semibold text-foreground">{label}</Text>
    </Pressable>
  );
}
