import { Image, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";
import { plainText } from "~/lib/utils/helpers";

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
  // Bilingual schools store the name as "English<br>Arabic". Each part gets its
  // own single-line <Text> rather than one two-line <Text>: with a shared
  // clamp, a long English name that wraps would consume both lines and push the
  // Arabic out entirely. Per-line clamping guarantees every script stays visible
  // and lets each line follow its own writing direction.
  const nameLines = plainText(name).split("\n").filter(Boolean);

  if (!nameLines.length) return null;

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
      <View className="flex-1">
        {nameLines.map((line, index) => (
          <Text
            key={`${index}-${line}`}
            className="text-sm font-bold text-foreground"
            numberOfLines={1}
          >
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}
