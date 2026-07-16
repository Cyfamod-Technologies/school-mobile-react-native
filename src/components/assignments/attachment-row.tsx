import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";
import { formatFileSize } from "~/features/assignments/utils";
import type { AssignmentAttachment } from "~/features/assignments/types";

function attachmentIcon(mimeType: string) {
  if (mimeType.startsWith("image/")) return "image-outline" as const;
  if (mimeType.includes("pdf")) return "document-text-outline" as const;
  return "document-attach-outline" as const;
}

export function AttachmentRow({
  attachment,
  onRemove,
  onPress,
}: {
  attachment: AssignmentAttachment;
  onRemove?: () => void;
  onPress?: () => void;
}) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="flex-row items-center gap-3 rounded-[22px] bg-muted p-3"
    >
      <View className="h-11 w-11 items-center justify-center rounded-2xl bg-card">
        <Ionicons
          name={attachmentIcon(attachment.mimeType)}
          size={21}
          color={colors.primary}
        />
      </View>
      <View className="flex-1 gap-0.5">
        <Text
          className="text-sm font-semibold text-foreground"
          numberOfLines={1}
        >
          {attachment.name}
        </Text>
        <Text className="text-xs text-muted-foreground">
          {formatFileSize(attachment.sizeBytes)}
        </Text>
      </View>
      {onRemove ? (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          accessibilityLabel={`Remove ${attachment.name}`}
        >
          <Ionicons name="close-circle" size={22} color={colors.destructive} />
        </Pressable>
      ) : (
        <Ionicons
          name={onPress ? "open-outline" : "checkmark-circle-outline"}
          size={20}
          color={colors["muted-foreground"]}
        />
      )}
    </Pressable>
  );
}
