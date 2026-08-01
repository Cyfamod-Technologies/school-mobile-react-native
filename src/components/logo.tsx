import { Image, type ImageSourcePropType, View } from "react-native";
import Constants from "expo-constants";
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

const BRAND_ASSETS: Record<
  typeof APP_ROUTE,
  {
    icon: ImageSourcePropType;
    lockup: ImageSourcePropType;
    reversedLockup: ImageSourcePropType;
  }
> = {
  staff: {
    // Static require calls let Metro fingerprint and bundle the image assets.
    icon: require("../../assets/brand/staff/icon-256.png") as ImageSourcePropType,
    lockup:
      require("../../assets/brand/staff/horizontal-logo-lockup.png") as ImageSourcePropType,
    reversedLockup:
      require("../../assets/brand/staff/horizontal-logo-lockup-reversed.png") as ImageSourcePropType,
  },
  student: {
    icon: require("../../assets/brand/student/icon-256.png") as ImageSourcePropType,
    lockup:
      require("../../assets/brand/student/horizontal-logo-lockup.png") as ImageSourcePropType,
    reversedLockup:
      require("../../assets/brand/student/horizontal-logo-lockup-reversed.png") as ImageSourcePropType,
  },
};

const LOCKUP_ASPECT_RATIO = 1142 / 311;

const sizes: Record<LogoSize, number> = {
  xs: 24,
  sm: 32,
  default: 40,
  lg: 56,
  xl: 76,
};

export function Logo({
  size = "default",
  variant = "default",
  reversed = false,
  className,
}: LogoProps) {
  const height = sizes[size];
  const isIconOnly = variant === "icon";
  const assets = BRAND_ASSETS[APP_ROUTE];
  const source = isIconOnly
    ? assets.icon
    : reversed
      ? assets.reversedLockup
      : assets.lockup;

  return (
    <View
      className={cn("items-center justify-center", className)}
      accessible
      accessibilityLabel={`${APP_NAME} logo`}
      accessibilityRole="image"
    >
      <Image
        source={source}
        resizeMode="contain"
        style={{
          height,
          width: isIconOnly ? height : height * LOCKUP_ASPECT_RATIO,
        }}
      />
    </View>
  );
}
