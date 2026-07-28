import { cssInterop } from "nativewind";
import {
  KeyboardAvoidingView as BaseKeyboardAvoidingView,
  KeyboardAwareScrollView as BaseKeyboardAwareScrollView,
} from "react-native-keyboard-controller";

/**
 * `react-native-keyboard-controller`'s views, taught to accept `className`.
 *
 * These replace React Native's own keyboard components everywhere in the app:
 * from Android 15 the system no longer resizes the window when the IME opens
 * (edge-to-edge is mandatory at targetSdk 35), which is what RN's
 * `KeyboardAvoidingView` relies on, so it silently does nothing there.
 *
 * NativeWind only wires `className` → `style` for core React Native
 * components, so third-party ones have to be registered explicitly — without
 * this, every Tailwind class passed to a `Screen` would be dropped.
 */
export const KeyboardAvoidingView = cssInterop(BaseKeyboardAvoidingView, {
  className: "style",
});

export const KeyboardAwareScrollView = cssInterop(BaseKeyboardAwareScrollView, {
  className: "style",
  contentContainerClassName: "contentContainerStyle",
});
