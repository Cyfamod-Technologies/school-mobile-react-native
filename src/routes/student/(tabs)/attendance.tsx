import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { Card, cardShadow } from "~/components/ui/card";
import { Select, type SelectOption } from "~/components/ui/select";
import { Skeleton } from "~/components/ui/skeleton";
import { useMyAttendance } from "~/features/attendance/hooks";
import type {
  AttendanceStatus,
  StudentAttendanceDay,
} from "~/features/attendance/types";
import {
  ATTENDANCE_STATUS_LABEL,
  buildCalendarCells,
  calendarDateKey,
  currentMonth,
  formatMonthLabel,
  shiftMonth,
} from "~/features/attendance/utils";
import {
  useGetStudentDashboard,
  useStudentSessions,
} from "~/features/student/hooks";
import { getApiErrorMessage } from "~/lib/utils/error-handler";
import { useThemeColors } from "~/lib/colors";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * One entry per state a day can be in, including "no record" — an empty day
 * means attendance wasn't taken, which is not the same as an absence, and the
 * legend has to say so.
 */
const STATUS_STYLE: Record<
  AttendanceStatus | "none",
  { symbol: string; cell: string; text: string }
> = {
  present: {
    symbol: "✓",
    cell: "bg-success/15 border-success",
    text: "text-success",
  },
  absent: {
    symbol: "×",
    cell: "bg-destructive/15 border-destructive",
    text: "text-destructive",
  },
  late: {
    symbol: "L",
    cell: "bg-warning/15 border-warning",
    text: "text-warning",
  },
  excused: {
    symbol: "E",
    cell: "bg-primary/15 border-primary",
    text: "text-primary",
  },
  none: {
    symbol: "·",
    cell: "bg-muted border-border",
    text: "text-muted-foreground",
  },
};

const LEGEND: (AttendanceStatus | "none")[] = [
  "present",
  "absent",
  "late",
  "excused",
  "none",
];

function SummaryTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <View
      className="min-w-[46%] flex-1 gap-1 rounded-[24px] bg-card p-4"
      style={cardShadow}
    >
      <Text className={`text-2xl font-bold ${tone ?? "text-foreground"}`}>
        {value}
      </Text>
      <Text className="text-xs text-muted-foreground">{label}</Text>
    </View>
  );
}

function MonthStepper({
  month,
  onShift,
}: {
  month: string;
  onShift: (amount: number) => void;
}) {
  const colors = useThemeColors();

  return (
    <View className="flex-row items-center justify-between gap-3">
      <Pressable
        onPress={() => onShift(-1)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-70"
      >
        <Ionicons name="chevron-back" size={18} color={colors.foreground} />
      </Pressable>
      <Text className="text-base font-bold text-foreground">
        {formatMonthLabel(month)}
      </Text>
      <Pressable
        onPress={() => onShift(1)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Next month"
        className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-70"
      >
        <Ionicons name="chevron-forward" size={18} color={colors.foreground} />
      </Pressable>
    </View>
  );
}

function CalendarGrid({
  month,
  daysByDate,
}: {
  month: string;
  daysByDate: Map<string, StudentAttendanceDay>;
}) {
  const cells = useMemo(() => buildCalendarCells(month), [month]);

  return (
    <View className="gap-2">
      <View className="flex-row">
        {WEEKDAYS.map((weekday) => (
          <Text
            key={weekday}
            className="flex-1 text-center text-[11px] font-semibold text-muted-foreground"
          >
            {weekday}
          </Text>
        ))}
      </View>

      {/* Chunked into rows of seven rather than one wrapping row: a wrap would
          re-flow if any cell grew, and the weekday columns must stay aligned. */}
      {Array.from({ length: cells.length / 7 }, (_, week) => (
        <View key={week} className="flex-row gap-1">
          {cells.slice(week * 7, week * 7 + 7).map((day, index) => {
            if (day === null) {
              return <View key={`empty-${index}`} className="flex-1" />;
            }

            const record = daysByDate.get(calendarDateKey(month, day));
            const style = STATUS_STYLE[record?.status ?? "none"];

            return (
              <View
                key={day}
                className={`flex-1 items-center gap-0.5 rounded-xl border py-2 ${style.cell}`}
                accessibilityLabel={`${day} ${formatMonthLabel(month)}: ${
                  record
                    ? ATTENDANCE_STATUS_LABEL[record.status]
                    : "No attendance recorded"
                }`}
              >
                <Text className="text-[11px] font-semibold text-foreground">
                  {day}
                </Text>
                <Text className={`text-sm font-bold ${style.text}`}>
                  {style.symbol}
                </Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export default function StudentAttendanceScreen() {
  const { data: dashboard } = useGetStudentDashboard();
  const { data: sessionsResult, isLoading: isLoadingSessions } =
    useStudentSessions();
  const sessions = useMemo(
    () => sessionsResult?.sessions ?? [],
    [sessionsResult],
  );

  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [month, setMonth] = useState(currentMonth);

  // Seeded once the options land: prefer the student's own current session and
  // term, falling back to the first of each so the screen is never left with
  // nothing selected and no request to make.
  useEffect(() => {
    if (sessions.length === 0 || sessionId) return;

    const preferredSession =
      sessions.find((session) => session.id === dashboard?.currentSessionId) ??
      sessions[0];
    const preferredTerm =
      preferredSession?.terms?.find(
        (term) => term.id === dashboard?.currentTermId,
      ) ?? preferredSession?.terms?.[0];

    setSessionId(preferredSession?.id ?? "");
    setTermId(preferredTerm?.id ?? "");
  }, [
    dashboard?.currentSessionId,
    dashboard?.currentTermId,
    sessionId,
    sessions,
  ]);

  const terms = useMemo(
    () => sessions.find((session) => session.id === sessionId)?.terms ?? [],
    [sessions, sessionId],
  );

  const {
    data: attendance,
    isLoading,
    error,
  } = useMyAttendance({ sessionId, termId, month });

  const daysByDate = useMemo(() => {
    const map = new Map<string, StudentAttendanceDay>();
    for (const day of attendance?.days ?? []) map.set(day.date, day);
    return map;
  }, [attendance]);

  const summary = attendance?.summary;
  const toOptions = (items: { id: string; name: string }[]): SelectOption[] =>
    items.map((item) => ({ label: item.name, value: item.id }));

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
    >
      <BackButton returnTo="dashboard" />

      <View className="gap-1">
        <Text className="text-3xl font-bold text-foreground">Attendance</Text>
        <Text className="text-sm text-muted-foreground">
          Your daily record for the selected term.
        </Text>
      </View>

      <Card className="gap-4 rounded-[28px] p-5">
        <Select
          label="Session"
          value={sessionId}
          onValueChange={(value) => {
            setSessionId(value);
            // The old term belongs to the old session — clearing it here
            // stops a request going out with a mismatched pair, which the
            // backend 404s on its `where session_id` lookup.
            const nextTerms =
              sessions.find((session) => session.id === value)?.terms ?? [];
            setTermId(nextTerms[0]?.id ?? "");
          }}
          options={toOptions(sessions)}
          placeholder="Select session"
          disabled={isLoadingSessions}
        />
        <Select
          label="Term"
          value={termId}
          onValueChange={setTermId}
          options={toOptions(terms)}
          placeholder="Select term"
          disabled={!sessionId || isLoadingSessions}
        />
      </Card>

      {error ? (
        <Card className="rounded-[28px] p-5">
          <Text className="text-sm text-destructive">
            {getApiErrorMessage(error, "Could not load your attendance.")}
          </Text>
        </Card>
      ) : null}

      {isLoading || !summary ? (
        <View className="flex-row flex-wrap gap-3">
          <Skeleton className="h-24 min-w-[46%] flex-1 rounded-[24px]" />
          <Skeleton className="h-24 min-w-[46%] flex-1 rounded-[24px]" />
        </View>
      ) : (
        <View className="flex-row flex-wrap gap-3">
          <SummaryTile
            label="Attendance"
            value={`${summary.percentage}%`}
            tone="text-primary"
          />
          <SummaryTile
            label="Recorded days"
            value={String(summary.recordedDays)}
          />
          <SummaryTile
            label="Present"
            value={String(summary.present)}
            tone="text-success"
          />
          <SummaryTile
            label="Absent"
            value={String(summary.absent)}
            tone="text-destructive"
          />
        </View>
      )}

      <Card className="gap-4 rounded-[28px] p-5">
        <MonthStepper
          month={month}
          onShift={(amount) => setMonth((value) => shiftMonth(value, amount))}
        />

        {isLoading ? (
          <Skeleton className="h-64 rounded-[24px]" />
        ) : (
          <CalendarGrid month={month} daysByDate={daysByDate} />
        )}

        <View className="flex-row flex-wrap gap-2">
          {LEGEND.map((status) => {
            const style = STATUS_STYLE[status];
            return (
              <View
                key={status}
                className={`flex-row items-center gap-1.5 rounded-full border px-3 py-1.5 ${style.cell}`}
              >
                <Text className={`text-xs font-bold ${style.text}`}>
                  {style.symbol}
                </Text>
                <Text className="text-xs font-medium text-foreground">
                  {status === "none"
                    ? "Not recorded"
                    : ATTENDANCE_STATUS_LABEL[status]}
                </Text>
              </View>
            );
          })}
        </View>

        <Text className="text-xs leading-5 text-muted-foreground">
          A day with no mark means attendance wasn&apos;t recorded that day, it
          doesn&apos;t count as an absence.
        </Text>
      </Card>
    </Screen>
  );
}
