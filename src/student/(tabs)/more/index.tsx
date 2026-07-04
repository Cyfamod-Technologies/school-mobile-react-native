import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { useThemeColors } from "~/lib/colors";
import { cardShadow } from "~/components/ui/card";

interface MenuItemProps {
  label: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
}

function MenuItem({ label, description, icon, onPress }: MenuItemProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-4 rounded-2xl bg-card p-4 active:opacity-70"
      style={cardShadow}
    >
      <View className="bg-primary/15 h-10 w-10 items-center justify-center rounded-full">
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-semibold text-foreground">{label}</Text>
        <Text className="text-xs text-muted-foreground">{description}</Text>
      </View>
      <Ionicons
        name="chevron-forward"
        size={16}
        color={colors["muted-foreground"]}
      />
    </Pressable>
  );
}

export default function MoreMenuScreen() {
  return (
    <Screen contentContainerStyle={{ gap: 12 }}>
      <Text className="mb-2 text-2xl font-semibold text-foreground">More</Text>

      <MenuItem
        label="Settings"
        description="Profile, theme, and account"
        icon="settings-outline"
        onPress={() => router.push("/(tabs)/more/settings")}
      />
    </Screen>
  );
}
