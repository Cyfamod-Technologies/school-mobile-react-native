import { Image, Text, View } from "react-native";
import { cardShadow } from "~/components/ui/card";
import { cn, getInitials } from "~/lib/utils/helpers";

interface AvaterProps {
  src?: string;
  value?: string;
  texts?: (string | undefined)[];
  className?: string;
}

export function Avater({ src, value, texts, className }: AvaterProps) {
  const initials = texts?.length ? getInitials(...texts) : getInitials(value);

  return (
    <View
      className={cn(
        "bg-primary/80 h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-card",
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
        <Text className="text-base font-bold text-foreground">{initials}</Text>
      )}
    </View>
  );
}
