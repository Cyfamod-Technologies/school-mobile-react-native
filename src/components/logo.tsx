import { View, Text } from "react-native";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { cn } from "~/lib/utils/helpers";
import { useThemeColors } from "~/lib/colors";

export type LogoSize = "xs" | "sm" | "default" | "lg" | "xl";
export type LogoVariant = "default" | "icon";

interface LogoProps {
  size?: LogoSize;
  variant?: LogoVariant;
  className?: string;
  textClassName?: string;
}

// Wordmark comes from app.config.ts's per-route `name`, so it's correct for
// whichever of the staff or student route trees this build targets.
const APP_NAME = Constants.expoConfig?.name ?? "App";

const sizes: Record<LogoSize, { icon: number; badge: number; text: string }> = {
  xs: { icon: 12, badge: 24, text: "text-base" },
  sm: { icon: 16, badge: 32, text: "text-lg" },
  default: { icon: 20, badge: 40, text: "text-2xl" },
  lg: { icon: 28, badge: 56, text: "text-3xl" },
  xl: { icon: 40, badge: 76, text: "text-4xl" },
};

export function Logo({
  size = "default",
  variant = "default",
  className,
  textClassName,
}: LogoProps) {
  const { icon: iconSize, badge: badgeSize, text: textSize } = sizes[size];
  const isIconOnly = variant === "icon";
  const colors = useThemeColors();

  return (
    <View
      className={cn("flex-col items-center gap-2", className)}
      accessible
      accessibilityLabel={`${APP_NAME} logo`}
      accessibilityRole="image"
    >
      <View
        className="items-center justify-center rounded-full bg-primary"
        style={{ width: badgeSize, height: badgeSize }}
      >
        <Ionicons
          name="school"
          size={iconSize}
          color={colors["primary-foreground"]}
        />
      </View>
      {/* {!isIconOnly && (
        <Text
          className={cn("font-bold text-secondary", textSize, textClassName)}
          accessibilityElementsHidden
        >
          {APP_NAME}
        </Text>
      )} */}
    </View>
  );
}
