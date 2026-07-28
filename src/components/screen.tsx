import type { ReactNode } from "react";
import {
  View,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
} from "~/components/ui/keyboard";
import { cn } from "~/lib/utils/helpers";

type ScreenVariant = "screen" | "detail";

interface ScreenProps extends Omit<ScrollViewProps, "contentContainerStyle"> {
  children: ReactNode;
  /**
   * "screen" — a top-level screen with no navigation header; adds top safe-area
   * padding. "detail" — a screen rendered under a stack header; skips the top
   * inset since the header already offsets the content. Defaults to "screen".
   */
  variant?: ScreenVariant;
  /** Render a static (non-scrolling) container instead of a ScrollView. */
  scroll?: boolean;
  /** Apply the default horizontal padding + vertical gap. Defaults to true. */
  padded?: boolean;
  /** Class names for the outer container. */
  className?: string;
  /** Extra styles merged onto (and able to override) the default content styles. */
  contentContainerStyle?: StyleProp<ViewStyle>;
  /**
   * Optional fixed content rendered above the scrollable area — stays
   * pinned in place while `children` scrolls underneath it. Receives the
   * same top safe-area inset and horizontal padding the screen would
   * otherwise apply to its first scrollable child.
   */
  header?: ReactNode;
}

// Default spacing — tweak here once and every Screen updates.
const H_PADDING = 20;
const CONTENT_GAP = 16;
const SCREEN_TOP = 12;
const DETAIL_TOP = 16;
const BOTTOM = 24;
/** Breathing room left between the keyboard and the focused input. */
const KEYBOARD_OFFSET = 24;

/**
 * A reusable scroll container with safe-area-aware defaults, so screens don't
 * re-implement insets/padding each time. Every default is overridable via
 * props (`padded`, `contentContainerStyle`, `className`, and any ScrollView
 * prop), and `scroll={false}` swaps in a static View.
 *
 * @example
 * // Top-level tab screen
 * <Screen>...</Screen>
 *
 * // Detail screen under a stack header, custom spacing
 * <Screen variant="detail" contentContainerStyle={{ gap: 24 }}>...</Screen>
 *
 * // Non-scrolling, edge-to-edge
 * <Screen scroll={false} padded={false}>...</Screen>
 */
export function Screen({
  children,
  variant = "screen",
  scroll = true,
  padded = true,
  className,
  contentContainerStyle,
  header,
  ...rest
}: ScreenProps) {
  const insets = useSafeAreaInsets();

  const topInset = (
    variant === "detail" ? DETAIL_TOP : insets.top + SCREEN_TOP
  ) as number;

  const defaultContentStyle: ViewStyle = {
    // The header (when present) already consumes the top safe-area inset,
    // so the scrollable content only needs the normal content gap above it.
    paddingTop: header ? CONTENT_GAP : topInset,
    paddingBottom: insets.bottom + BOTTOM,
    ...(padded ? { paddingHorizontal: H_PADDING, gap: CONTENT_GAP } : {}),
  };

  const body = !scroll ? (
    // Static screens can't scroll a focused input into view, so the container
    // itself shrinks by the keyboard height instead. It has to wrap (rather
    // than style) the content view: `behavior="padding"` drives `paddingBottom`
    // itself and would otherwise clobber the safe-area padding below.
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <View
        className={cn("flex-1 bg-background", !header && className)}
        style={[{ flex: 1 }, defaultContentStyle, contentContainerStyle]}
      >
        {children}
      </View>
    </KeyboardAvoidingView>
  ) : (
    <KeyboardAwareScrollView
      className={cn("flex-1 bg-background", !header && className)}
      contentContainerStyle={[defaultContentStyle, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={KEYBOARD_OFFSET}
      {...rest}
    >
      {children}
    </KeyboardAwareScrollView>
  );

  const content = !header ? (
    body
  ) : (
    <View className={cn("flex-1 bg-background", className)}>
      <View
        style={{
          paddingTop: topInset,
          ...(padded ? { paddingHorizontal: H_PADDING } : {}),
        }}
      >
        {header}
      </View>
      {body}
    </View>
  );

  // Keyboard avoidance lives on `body` (KeyboardAwareScrollView for scrolling
  // screens, KeyboardAvoidingView for static ones) rather than wrapping the
  // whole screen, so a pinned `header` stays put while the content moves.
  return content;
}
