import { useState } from "react";
import { parseISO, format, isValid } from "date-fns";
import { Platform, View, Text, Pressable } from "react-native";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useThemeColors } from "~/lib/colors";
import { useThemeStore } from "~/lib/stores/theme-store";

export default function DateTimeField({
  label,
  value,
  onChange,
  error,
  hint,
  minimumDate,
  maximumDate,
  dateOnly = false,
}: {
  label: string;
  value: string; // "YYYY-MM-DD HH:mm" (or "YYYY-MM-DD" when dateOnly) or ""
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  /** Capture a date only (no time) — outputs "yyyy-MM-dd". */
  dateOnly?: boolean;
}) {
  const outputFormat = dateOnly ? "yyyy-MM-dd" : "yyyy-MM-dd HH:mm";
  const colors = useThemeColors();
  // The form stores the machine format the API wants; the field shows the
  // readable one, so an edit form reads like the display rows above it. A
  // value that won't parse is shown as-is rather than hidden.
  const displayValue = (() => {
    if (!value) return "";
    const parsed = parseISO(value.replace(" ", "T"));
    if (!isValid(parsed)) return value;
    return format(parsed, dateOnly ? "d MMM yyyy" : "d MMM yyyy, HH:mm");
  })();
  const { theme } = useThemeStore();
  const [show, setShow] = useState(false);
  const [mode, setMode] = useState<"date" | "time">("date");
  // Temp holds the date portion between the two picker steps on Android.
  const [tempDate, setTempDate] = useState<Date | null>(null);

  const currentDate = value
    ? (() => {
        try {
          return parseISO(value.replace(" ", "T"));
        } catch {
          return new Date();
        }
      })()
    : new Date();

  const openPicker = () => {
    setMode("date");
    setTempDate(null);
    setShow(true);
  };

  const handleChange = (_event: DateTimePickerEvent, selected?: Date) => {
    if (!selected) {
      setShow(false);
      return;
    }
    if (Platform.OS === "android" && !dateOnly) {
      if (mode === "date") {
        // On Android: first step is date, then open time picker
        setTempDate(selected);
        setMode("time");
        // Keep show=true to reopen for time
        setShow(false);
        // Small timeout so the dialog dismisses before reopening
        setTimeout(() => setShow(true), 50);
      } else {
        // Second step: merge saved date with selected time
        setShow(false);
        const base = tempDate ?? selected;
        const merged = new Date(
          base.getFullYear(),
          base.getMonth(),
          base.getDate(),
          selected.getHours(),
          selected.getMinutes(),
        );
        onChange(format(merged, outputFormat));
      }
    } else {
      // iOS (datetime/date) or Android date-only: single-step picker.
      setShow(false);
      onChange(format(selected, outputFormat));
    }
  };

  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      <Pressable onPress={openPicker}>
        <View
          pointerEvents="none"
          className={`h-12 flex-row items-center rounded-3xl border bg-transparent px-5 ${
            error ? "border-destructive" : "border-border"
          }`}
        >
          {value ? (
            <Text className="flex-1 text-base text-foreground">
              {displayValue}
            </Text>
          ) : (
            <Text className="flex-1 text-base text-muted-foreground">
              Tap to select
            </Text>
          )}
          <Ionicons
            name="calendar-outline"
            size={18}
            color={colors["muted-foreground"]}
          />
        </View>
      </Pressable>
      {error ? (
        <Text className="text-xs text-destructive">{error}</Text>
      ) : hint ? (
        <Text className="text-xs text-muted-foreground">{hint}</Text>
      ) : null}
      {show && (
        <DateTimePicker
          value={mode === "time" && tempDate ? tempDate : currentDate}
          mode={dateOnly ? "date" : Platform.OS === "ios" ? "datetime" : mode}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleChange}
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          themeVariant={theme === "dark" ? "dark" : "light"}
        />
      )}
    </View>
  );
}
