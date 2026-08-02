import { Image, type ImageSourcePropType, Text, View } from "react-native";
import Constants from "expo-constants";
import { useThemeColors } from "~/lib/colors";
import { cn } from "~/lib/utils/helpers";

export type LogoSize = "xs" | "sm" | "default" | "lg" | "xl";
export type LogoVariant = "default" | "icon";

interface LogoProps {
  size?: LogoSize;
  variant?: LogoVariant;
  reversed?: boolean;
  className?: string;
}

// Wordmark comes from app.config.ts's per-route `name`, so it's correct for
// whichever of the staff or student route trees this build targets.
const APP_NAME = Constants.expoConfig?.name ?? "App";
const APP_ROUTE =
  process.env.EXPO_PUBLIC_ROUTE === "student" ? "student" : "staff";
const BRAND_NAME = APP_NAME.replace(/\s+\((?:Dev|Preview)\)$/u, "")
  .replace(/\s+(?:Staff|Student)$/iu, "")
  .replace("-", " ");
const ROLE_NAME = APP_ROUTE.charAt(0).toUpperCase() + APP_ROUTE.slice(1);

const BRAND_ICONS: Record<typeof APP_ROUTE, ImageSourcePropType> = {
  // Static require calls let Metro fingerprint and bundle the image assets.
  staff:
    require("../../assets/brand/staff/icon-256.png") as ImageSourcePropType,
  student:
    require("../../assets/brand/student/icon-256.png") as ImageSourcePropType,
};

const sizes: Record<
  LogoSize,
  { icon: number; name: string; role: string; gap: string }
> = {
  xs: { icon: 28, name: "text-base", role: "text-xs", gap: "gap-1" },
  sm: { icon: 36, name: "text-lg", role: "text-xs", gap: "gap-1" },
  default: {
    icon: 48,
    name: "text-xl",
    role: "text-xs",
    gap: "gap-1.5",
  },
  lg: { icon: 90, name: "text-3xl", role: "text-xl", gap: "gap-2" },
  xl: { icon: 112, name: "text-4xl", role: "text-2xl", gap: "gap-3" },
};

export function Logo({
  size = "default",
  variant = "default",
  reversed = false,
  className,
}: LogoProps) {
  const dimensions = sizes[size];
  const isIconOnly = variant === "icon";
  const colors = useThemeColors();
  const nameColor = reversed
    ? colors["secondary-foreground"]
    : colors.secondary;
  const roleColor =
    reversed && APP_ROUTE === "staff"
      ? colors["secondary-foreground"]
      : colors.primary;

  return (
    <View
      className={cn(
        "flex-row items-center justify-center",
        // dimensions.gap,
        className,
      )}
      accessible
      accessibilityLabel={`${APP_NAME} logo`}
      accessibilityRole="image"
    >
      <Image
        source={BRAND_ICONS[APP_ROUTE]}
        resizeMode="contain"
        style={{ height: dimensions.icon, width: dimensions.icon }}
        accessibilityElementsHidden
      />

      {!isIconOnly && (
        <View className="items-start" accessibilityElementsHidden>
          <Text
            className={cn("font-sans-bold", dimensions.name)}
            style={{ color: nameColor }}
          >
            {BRAND_NAME}
          </Text>
          <Text
            className={cn("font-sans-semibold", dimensions.role)}
            style={{ color: roleColor }}
          >
            {ROLE_NAME}
          </Text>
        </View>
      )}
    </View>
  );
}
