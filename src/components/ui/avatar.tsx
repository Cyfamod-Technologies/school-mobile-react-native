import { Image, Text, View } from "react-native";
import { cardShadow } from "~/components/ui/card";
import { cn, getInitials } from "~/lib/utils/helpers";

type AvatarSize = "sm" | "default" | "lg";

interface AvatarProps {
  src?: string;
  value?: string;
  texts?: (string | undefined)[];
  size?: AvatarSize;
  className?: string;
}

// The image fills the container (`h-full w-full`), so each size only needs to
// set the container box and the initials text scale.
const sizeStyles: Record<AvatarSize, { container: string; text: string }> = {
  sm: { container: "h-8 w-8", text: "text-xs" },
  default: { container: "h-12 w-12", text: "text-base" },
  lg: { container: "h-16 w-16", text: "text-xl" },
};

export function Avatar({
  src,
  value,
  texts,
  size = "default",
  className,
}: AvatarProps) {
  const initials = texts?.length ? getInitials(...texts) : getInitials(value);
  const { container, text } = sizeStyles[size];

  return (
    <View
      className={cn(
        "bg-primary/80 items-center justify-center overflow-hidden rounded-full border-2 border-card",
        container,
        className,
      )}
      style={cardShadow}
    >
      {src ? (
        <Image
          source={{ uri: src }}
          className="h-full w-full"
          resizeMode="cover"
        />
      ) : (
        <Text className={cn("font-bold text-foreground", text)}>
          {initials}
        </Text>
      )}
    </View>
  );
}
