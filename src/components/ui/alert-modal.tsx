import { Modal, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "~/components/ui/button";
import { useThemeColors } from "~/lib/colors";

interface AlertModalProps {
  visible: boolean;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description?: string;
  actionLabel: string;
  onAction: () => void;
  /** Renders a second, outline-styled button above the primary action. */
  secondaryLabel?: string;
  onSecondary?: () => void;
  /** Backdrop / hardware-back dismiss. Defaults to onSecondary, if provided. */
  onClose?: () => void;
}

export function AlertModal({
  visible,
  icon = "alert-circle-outline",
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  onClose,
}: AlertModalProps) {
  const colors = useThemeColors();
  const handleClose = onClose ?? onSecondary;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <View className="flex-1 items-center justify-center bg-black/60 px-6">
        <View className="w-full max-w-sm rounded-2xl border border-border bg-card p-7">
          <View className="mb-5 items-center">
            <View className="h-16 w-16 items-center justify-center rounded-full bg-muted">
              <Ionicons name={icon} size={32} color={colors.primary} />
            </View>
          </View>

          <Text className="mb-2 text-center text-xl font-bold text-foreground">
            {title}
          </Text>

          {description ? (
            <Text className="mb-7 text-center text-sm leading-5 text-muted-foreground">
              {description}
            </Text>
          ) : null}

          <Button onPress={onAction} className="mb-3 w-full">
            {actionLabel}
          </Button>

          {secondaryLabel ? (
            <Button variant="outline" className="w-full" onPress={onSecondary}>
              {secondaryLabel}
            </Button>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
