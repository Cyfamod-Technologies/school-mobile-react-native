import { View, type ViewProps, type ViewStyle } from "react-native";
import { cn } from "~/lib/utils/helpers";

interface CardProps extends ViewProps {
  className?: string;
}

/**
 * Soft elevation used for every "floating" card/row surface (Card, menu
 * rows, etc.) instead of a visible border — reuse this rather than
 * hardcoding shadow props again.
 */
export const cardShadow: ViewStyle = {
  shadowColor: "#0F172A",
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

export function Card({ className, children, style, ...props }: CardProps) {
  return (
    <View
      className={cn("rounded-2xl bg-card p-4", className)}
      style={[cardShadow, style]}
      {...props}
    >
      {children}
    </View>
  );
}
