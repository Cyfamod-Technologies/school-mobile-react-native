import { Image, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";

/**
 * A small logo + name strip indicating which school the signed-in user
 * belongs to. Meant to sit at the very top of a dashboard, above the
 * greeting — renders nothing until a school name is available so it never
 * flashes an empty row while the profile/branding request is in flight.
 */
export function SchoolBrandingBar({
  name,
  logoUrl,
}: {
  name?: string;
  logoUrl?: string;
}) {
  const colors = useThemeColors();

  if (!name) return null;

  return (
    <View className="mb-3 flex-row items-center gap-2.5">
      <View className="bg-primary/15 h-8 w-8 items-center justify-center overflow-hidden rounded-xl">
        {logoUrl ? (
          <Image
            source={{ uri: logoUrl }}
            className="h-full w-full"
            resizeMode="cover"
          />
        ) : (
          <Ionicons name="school-outline" size={16} color={colors.primary} />
        )}
      </View>
      <Text
        className="flex-1 text-sm font-bold text-foreground"
        numberOfLines={1}
      >
        {name}
      </Text>
    </View>
  );
}
