import type { ReactNode } from "react";
import {
  Modal as RNModal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { KeyboardAvoidingView } from "~/components/ui/keyboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeColors } from "~/lib/colors";

/**
 * Tallest the card may grow, as a share of the screen. Long content scrolls
 * inside it instead — a dialog that runs edge to edge reads as a screen, and
 * the backdrop is what tells you this is a layer on top of one.
 */
const MAX_HEIGHT_RATIO = 0.8;

interface ModalProps {
  visible: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
}

/**
 * Centred modal dialog: a card floating over a dimmed backdrop, fading in and
 * out with the backdrop. Tapping outside the card or the close button
 * dismisses it.
 */
export function Modal({
  visible,
  title,
  description,
  children,
  footer,
  onClose,
}: ModalProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* This is the *only* thing in the dialog that reacts to the keyboard:
          `padding` shrinks the available space by the keyboard height and the
          card re-centres in what's left, so the card moves as one piece.
          Deliberately a plain ScrollView below rather than a keyboard-aware one
          — a second component compensating for the same keyboard fights this
          one (see the ScrollView comment). */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <View
          className="flex-1 justify-center bg-black/50 px-5"
          style={{
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Close dialog"
            onPress={onClose}
          />
          <View
            className="w-full self-center rounded-3xl bg-card px-5 pb-5 pt-5"
            // `flexShrink` matters as much as the cap: when the keyboard
            // shrinks the backdrop below the cap, the card follows it down
            // instead of overflowing off-screen.
            style={{
              maxHeight: windowHeight * MAX_HEIGHT_RATIO,
              maxWidth: 480,
              flexShrink: 1,
            }}
            accessibilityViewIsModal
          >
            <View className="mb-5 flex-row items-start justify-between gap-4">
              <View className="flex-1 gap-1">
                <Text className="text-xl font-bold text-foreground">
                  {title}
                </Text>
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

            {/* Plain ScrollView on purpose. A KeyboardAwareScrollView pads its
                content by the full keyboard height and scrolls the focused
                field up — correct on a full-screen route, wrong here, where the
                KeyboardAvoidingView above has already lifted the card clear of
                the keyboard. Stacked, the two turn that padding into blank
                space that stretches the card to fill the screen and makes the
                fields jump while you type. */}
            <ScrollView
              style={{ flexGrow: 0, flexShrink: 1 }}
              contentContainerStyle={{
                gap: 12,
                paddingBottom: footer ? 20 : 0,
              }}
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
      </KeyboardAvoidingView>
    </RNModal>
  );
}
