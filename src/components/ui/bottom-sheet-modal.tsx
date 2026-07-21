import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors } from "~/lib/colors";

interface BottomSheetModalProps {
  visible: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
}

export function BottomSheetModal({
  visible,
  title,
  description,
  children,
  footer,
  onClose,
}: BottomSheetModalProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/50">
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Close bottom sheet"
          onPress={onClose}
        />
        <View
          className="rounded-t-[32px] bg-card px-5 pt-3"
          style={{
            maxHeight: "88%",
            paddingBottom: Math.max(insets.bottom, 16),
          }}
          accessibilityViewIsModal
        >
          <View className="mb-4 items-center">
            <View className="h-1.5 w-12 rounded-full bg-border" />
          </View>

          <View className="mb-5 flex-row items-start justify-between gap-4">
            <View className="flex-1 gap-1">
              <Text className="text-xl font-bold text-foreground">{title}</Text>
              {description ? (
                <Text className="text-sm text-muted-foreground">
                  {description}
                </Text>
              ) : null}
            </View>
            <Pressable
              className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
            >
              <Ionicons name="close" size={22} color={colors.foreground} />
            </Pressable>
          </View>

          <ScrollView
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ gap: 12, paddingBottom: footer ? 20 : 8 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
          >
            {children}
          </ScrollView>

          {footer ? (
            <View className="border-t border-border bg-card pt-3">
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
