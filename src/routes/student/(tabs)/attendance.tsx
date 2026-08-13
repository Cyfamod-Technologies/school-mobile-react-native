import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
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
  clampMonth,
  currentMonth,
  formatMonthLabel,
  isDateWithin,
  monthOf,
  monthsInRange,
  recentMonths,
  shiftMonth,
  termBoundsFromError,
} from "~/features/attendance/utils";
import {
  useGetStudentDashboard,
  useStudentSessions,
} from "~/features/student/hooks";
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
  minMonth,
  maxMonth,
  onShift,
}: {
  month: string;
  minMonth?: string;
  maxMonth?: string;
  onShift: (amount: number) => void;
}) {
  const colors = useThemeColors();
  // Hidden rather than dimmed at a bound, matching the native date picker's
  // own behaviour on the Staff attendance screen: it doesn't offer an arrow
  // into a month the term doesn't reach, it just isn't there. A same-size
  // empty view holds the layout so the month label doesn't drift off-center.
  const atStart = !!minMonth && month <= minMonth;
  const atEnd = !!maxMonth && month >= maxMonth;

  return (
    <View className="flex-row items-center justify-between gap-3">
      {atStart ? (
        <View className="h-10 w-10" />
      ) : (
        <Pressable
          onPress={() => onShift(-1)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-70"
        >
          <Ionicons name="chevron-back" size={18} color={colors.foreground} />
        </Pressable>
      )}
      <Text className="text-base font-bold text-foreground">
        {formatMonthLabel(month)}
      </Text>
      {atEnd ? (
        <View className="h-10 w-10" />
      ) : (
        <Pressable
          onPress={() => onShift(1)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          className="h-10 w-10 items-center justify-center rounded-full bg-muted active:opacity-70"
        >
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.foreground}
          />
        </Pressable>
      )}
    </View>
  );
}

function CalendarGrid({
  month,
  daysByDate,
  termStartDate,
  termEndDate,
}: {
  month: string;
  daysByDate: Map<string, StudentAttendanceDay>;
  termStartDate?: string;
  termEndDate?: string;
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

            const date = calendarDateKey(month, day);
            const record = daysByDate.get(date);
            const style = STATUS_STYLE[record?.status ?? "none"];
            // The first and last months of a term are only partly in it.
            // Days either side are muted so an empty cell there reads as
            // "not part of this term" rather than "nobody marked you".
            const outsideTerm = !isDateWithin(date, termStartDate, termEndDate);

            return (
              <View
                key={day}
                className={`flex-1 items-center gap-0.5 rounded-xl border py-2 ${
                  outsideTerm ? "border-transparent bg-transparent" : style.cell
                }`}
                accessibilityLabel={`${day} ${formatMonthLabel(month)}: ${
                  outsideTerm
                    ? "Outside this term"
                    : record
                      ? ATTENDANCE_STATUS_LABEL[record.status]
                      : "No attendance recorded"
                }`}
              >
                <Text
                  className={`text-[11px] font-semibold ${
                    outsideTerm ? "text-muted-foreground/40" : "text-foreground"
                  }`}
                >
                  {day}
                </Text>
                <Text
                  className={`text-sm font-bold ${
                    outsideTerm ? "text-transparent" : style.text
                  }`}
                >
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
  const colors = useThemeColors();
  // Present when opened from an attendance push notification — see
  // `handleNotificationTap` in `~/features/notifications/push`. Read once,
  // in the initial-seed effect below; never re-read after that, so
  // navigating around within the screen afterward doesn't keep pinning it
  // back to the notification's date.
  const params = useLocalSearchParams<{
    sessionId?: string;
    termId?: string;
    month?: string;
  }>();
  const { data: dashboard, refetch: refetchDashboard } =
    useGetStudentDashboard();
  const {
    data: sessionsResult,
    isLoading: isLoadingSessions,
    refetch: refetchSessions,
  } = useStudentSessions();
  const sessions = useMemo(
    () => sessionsResult?.sessions ?? [],
    [sessionsResult],
  );

  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [month, setMonth] = useState(currentMonth);
  /**
   * Bounds the server corrected us with on a 422. They win over the term dates
   * from `/student/sessions`, so a stale or disagreeing session payload can't
   * walk the student back into the same rejection.
   */
  const [correctedBounds, setCorrectedBounds] = useState<{
    startDate?: string;
    endDate?: string;
  } | null>(null);

  /**
   * Lands the calendar on a month inside `term`, preferring today's so that
   * picking the current term opens where the student expects rather than on
   * the term's first month.
   *
   * Called on term change (including the initial seed below) only — never on
   * every render, or it would fight the stepper: the student is free to sit
   * on any month the term covers once landed there.
   */
  const jumpIntoTerm = (term?: { startDate?: string; endDate?: string }) => {
    setMonth(
      clampMonth(
        currentMonth(),
        monthOf(term?.startDate),
        monthOf(term?.endDate),
      ),
    );
  };

  // Seeded once the options land. A notification tap's session/term (route
  // params) wins over the dashboard's current period when it names one that
  // actually exists in the loaded list — falling through to the ordinary
  // "current period, else first" default otherwise, so the screen is never
  // left with nothing selected and no request to make.
  //
  // Also jumps the month into that term's range, same as a manual session/term
  // change does. Without this, `month` stays at today's real-world month,
  // which very rarely falls inside whatever term the student defaults into —
  // most terms are historical — and the very first request 422s before the
  // recovery effect below has a chance to correct it. A notification's own
  // month is used verbatim instead where one was given and the resolved term
  // actually covers it — landing on today's month for a tap about a specific
  // past attendance date would defeat the point of deep-linking here at all.
  useEffect(() => {
    if (sessions.length === 0 || sessionId) return;

    const paramSession = params.sessionId
      ? sessions.find((session) => session.id === params.sessionId)
      : undefined;
    const preferredSession =
      paramSession ??
      sessions.find((session) => session.id === dashboard?.currentSessionId) ??
      sessions[0];

    const paramTerm = params.termId
      ? preferredSession?.terms?.find((term) => term.id === params.termId)
      : undefined;
    const preferredTerm =
      paramTerm ??
      preferredSession?.terms?.find(
        (term) => term.id === dashboard?.currentTermId,
      ) ??
      preferredSession?.terms?.[0];

    setSessionId(preferredSession?.id ?? "");
    setTermId(preferredTerm?.id ?? "");

    const paramMonth = /^\d{4}-\d{2}$/.test(params.month ?? "")
      ? params.month
      : undefined;
    if (paramMonth) {
      // Clamped rather than used verbatim: still lands as close as possible
      // to the notification's date if the term's own dates disagree with it
      // (a correction landed after the push went out, say), rather than
      // requesting a month the backend would 422 on.
      setMonth(
        clampMonth(
          paramMonth,
          monthOf(preferredTerm?.startDate),
          monthOf(preferredTerm?.endDate),
        ),
      );
    } else {
      jumpIntoTerm(preferredTerm);
    }
  }, [
    dashboard?.currentSessionId,
    dashboard?.currentTermId,
    sessionId,
    sessions,
    params.sessionId,
    params.termId,
    params.month,
  ]);

  const terms = useMemo(
    () => sessions.find((session) => session.id === sessionId)?.terms ?? [],
    [sessions, sessionId],
  );

  const selectedTerm = useMemo(
    () => terms.find((term) => term.id === termId),
    [terms, termId],
  );

  const termStartDate = correctedBounds?.startDate ?? selectedTerm?.startDate;
  const termEndDate = correctedBounds?.endDate ?? selectedTerm?.endDate;
  const minMonth = monthOf(termStartDate);
  const maxMonth = monthOf(termEndDate);

  const {
    data: attendance,
    isPending,
    fetchStatus,
    error,
    refetch: refetchAttendance,
  } = useMyAttendance({ sessionId, termId, month });

  // Covers switching to this tab without ever backgrounding the app — the
  // app-foreground refetch (`refetchOnWindowFocus: "always"` on each hook)
  // only fires on an actual background/foreground transition. Same pattern
  // as the dashboard and results screens.
  useFocusEffect(
    useCallback(() => {
      refetchDashboard();
      refetchSessions();
      refetchAttendance();
    }, [refetchDashboard, refetchSessions, refetchAttendance]),
  );

  const daysByDate = useMemo(() => {
    const map = new Map<string, StudentAttendanceDay>();
    for (const day of attendance?.days ?? []) map.set(day.date, day);
    return map;
  }, [attendance]);

  const summary = attendance?.summary;
  /**
   * The response's own `attendanceEntryMode` is the authoritative read once
   * it lands — it's what actually produced this `summary`/`days` pair, not a
   * separate guess about the term. `selectedTerm.attendanceEntryMode` (from
   * `/student/sessions`) is what's available before that first response
   * arrives; unknown reads as `"daily"`, the feature's original behaviour.
   *
   * Per spec: never infer the mode from whether `days` happens to be empty —
   * an ordinary daily-mode term with nothing recorded yet looks the same.
   */
  const attendanceEntryMode =
    attendance?.attendanceEntryMode ??
    selectedTerm?.attendanceEntryMode ??
    "daily";
  const isManualMode = attendanceEntryMode === "manual";
  const toOptions = (items: { id: string; name: string }[]): SelectOption[] =>
    items.map((item) => ({ label: item.name, value: item.id }));

  /**
   * Months the term covers. The current selection is always included, so a
   * month reached before the bounds were known can never leave the Select
   * showing a blank. Falls back to a rolling year when the API sends no term
   * dates at all, which keeps the screen usable against an older build.
   */
  const monthOptions = useMemo(() => {
    const termMonths = monthsInRange(termStartDate, termEndDate);
    const base = termMonths.length > 0 ? termMonths : recentMonths(month);
    const withSelection = base.includes(month) ? base : [...base, month];

    return withSelection
      .sort()
      .map((value) => ({ label: formatMonthLabel(value), value }));
  }, [termStartDate, termEndDate, month]);

  /**
   * A rejected month still teaches us the real bounds. Adopt them, and pull
   * the calendar back inside so the student isn't left looking at a month the
   * server just refused.
   */
  useEffect(() => {
    const bounds = termBoundsFromError(error);
    if (!bounds) return;

    setCorrectedBounds(bounds);
    setMonth((current) =>
      clampMonth(current, monthOf(bounds.startDate), monthOf(bounds.endDate)),
    );
  }, [error]);

  // Bounds belong to a term, so a correction must not outlive the term it
  // came from.
  useEffect(() => {
    setCorrectedBounds(null);
  }, [termId]);

  const hasNoSessions = !isLoadingSessions && sessions.length === 0;
  /**
   * Skeletons only while something is genuinely in flight. A *disabled* query
   * (no session picked yet, or a non-student account, which this endpoint
   * can't answer) reports `isPending` for ever with `fetchStatus: "idle"` and
   * would otherwise leave the screen on skeletons with no request coming.
   */
  const isWaitingForData =
    isLoadingSessions || (isPending && fetchStatus === "fetching");

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 22 }}
      className="bg-muted"
      header={
        <View className="gap-2 pb-4">
          <BackButton />
          <Text className="text-3xl font-bold text-foreground">Attendance</Text>
          <Text className="text-sm text-muted-foreground">
            Your daily record for the selected term.
          </Text>
        </View>
      }
    >
      {hasNoSessions ? (
        <Card className="items-center gap-3 rounded-[28px] p-6">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-muted">
            <Ionicons
              name="calendar-outline"
              size={26}
              color={colors["muted-foreground"]}
            />
          </View>
          <Text className="text-center text-base font-bold text-foreground">
            No sessions yet
          </Text>
          <Text className="text-center text-sm leading-5 text-muted-foreground">
            Your school hasn&apos;t set up an academic session, so there is no
            attendance to show yet.
          </Text>
        </Card>
      ) : (
        <>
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
                jumpIntoTerm(nextTerms[0]);
              }}
              options={toOptions(sessions)}
              placeholder="Select session"
              disabled={isLoadingSessions}
            />
            <Select
              label="Term"
              value={termId}
              onValueChange={(value) => {
                setTermId(value);
                jumpIntoTerm(terms.find((term) => term.id === value));
              }}
              options={toOptions(terms)}
              placeholder="Select term"
              disabled={!sessionId || isLoadingSessions}
            />
            {/* Hidden in manual mode: there's no calendar for it to scroll
                to, and `month` still resolves to something valid in the
                background so the request behind the summary keeps working. */}
            {!isManualMode && (
              <Select
                label="Month"
                value={month}
                onValueChange={setMonth}
                options={monthOptions}
                placeholder="Select month"
              />
            )}
          </Card>

          {/* No inline error card here on purpose: the global query error
              handler already raises a popup for this query, and rendering the
              message in both places showed the same sentence twice. */}

          {isWaitingForData ? (
            <View className="flex-row flex-wrap gap-3">
              <Skeleton className="h-24 min-w-[46%] flex-1 rounded-[24px]" />
              <Skeleton className="h-24 min-w-[46%] flex-1 rounded-[24px]" />
            </View>
          ) : !summary ? null : (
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

          {isManualMode ? (
            <Card className="items-center gap-3 rounded-[28px] p-6">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-muted">
                <Ionicons
                  name="document-text-outline"
                  size={26}
                  color={colors["muted-foreground"]}
                />
              </View>
              <Text className="text-center text-base font-bold text-foreground">
                Manual attendance summary
              </Text>
              <Text className="text-center text-sm leading-5 text-muted-foreground">
                Your school records attendance manually for this term, so
                there&apos;s no daily calendar to show — the totals above are
                still accurate.
              </Text>
            </Card>
          ) : (
            <Card className="gap-4 rounded-[28px] p-5">
              <MonthStepper
                month={month}
                minMonth={minMonth}
                maxMonth={maxMonth}
                onShift={(amount) =>
                  setMonth((value) => shiftMonth(value, amount))
                }
              />

              {isWaitingForData ? (
                <Skeleton className="h-64 rounded-[24px]" />
              ) : (
                <CalendarGrid
                  month={month}
                  daysByDate={daysByDate}
                  termStartDate={termStartDate}
                  termEndDate={termEndDate}
                />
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
                A day with no mark means attendance wasn&apos;t recorded that
                day, it doesn&apos;t count as an absence.
              </Text>
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
