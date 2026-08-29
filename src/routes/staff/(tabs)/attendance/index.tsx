import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { BackButton } from "~/components/back-button";
import { AlertModal } from "~/components/ui/alert-modal";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";
import DateTimeField from "~/components/forms/date-time-field";
import {
  useAttendanceMode,
  useAttendanceRegister,
  useClassTeacherAssignments,
  useSaveAttendance,
} from "~/features/attendance/hooks";
import type {
  AttendanceContext,
  AttendanceRosterStudent,
  MarkableStatus,
} from "~/features/attendance/types";
import {
  ATTENDANCE_STATUS_LABEL,
  clampDate,
  earliestDate,
  formatAttendanceDate,
  isAttendanceModeLockedError,
  termBoundsFromError,
  toLocalDate,
  todayLocal,
} from "~/features/attendance/utils";
import { useCurrentAcademicPeriod } from "~/features/staff/hooks";
import type { StaffClass } from "~/features/staff/types";
import { getApiErrorMessage } from "~/lib/utils/error-handler";
import { formatTermName } from "~/lib/utils/helpers";
import { useThemeColors } from "~/lib/colors";

/** Per-row save state. The status itself lives in the register cache. */
type RowState = { saving?: boolean; error?: string };

function EmptyNotice({
  icon,
  title,
  description,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
}) {
  const colors = useThemeColors();

  return (
    <Card className="items-center gap-3 rounded-[28px] p-6">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-muted">
        <Ionicons name={icon} size={26} color={colors["muted-foreground"]} />
      </View>
      <Text className="text-center text-base font-bold text-foreground">
        {title}
      </Text>
      <Text className="text-center text-sm leading-5 text-muted-foreground">
        {description}
      </Text>
    </Card>
  );
}

function ReadOnlyRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 gap-1.5">
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      <View className="h-12 justify-center rounded-3xl border border-border px-5">
        <Text className="text-base text-muted-foreground" numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function ClassChoice({
  staffClass,
  selected,
  onPress,
}: {
  staffClass: StaffClass;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const label = [staffClass.className, staffClass.arm]
    .filter(Boolean)
    .join(" ");

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`Take attendance for ${label}`}
      className={`flex-row items-center gap-3 rounded-[24px] border-2 p-4 active:opacity-70 ${
        selected ? "bg-primary/10 border-primary" : "border-border bg-card"
      }`}
    >
      <View
        className={`h-10 w-10 items-center justify-center rounded-2xl ${
          selected ? "bg-primary" : "bg-muted"
        }`}
      >
        <Ionicons
          name="school-outline"
          size={20}
          color={selected ? colors["primary-foreground"] : colors.foreground}
        />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-bold text-foreground">
          {label || "Unnamed class"}
        </Text>
        <Text className="text-xs text-muted-foreground">
          {staffClass.classSection
            ? `${staffClass.classSection} · ${staffClass.session}`
            : staffClass.session || "Session not set"}
        </Text>
      </View>
      {selected && (
        <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
      )}
    </Pressable>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex-1 items-center gap-0.5 rounded-[20px] bg-muted px-2 py-3">
      <Text className="text-lg font-bold text-foreground">{value}</Text>
      <Text className="text-[11px] text-muted-foreground">{label}</Text>
    </View>
  );
}

function StudentRow({
  student,
  rowState,
  onMark,
}: {
  student: AttendanceRosterStudent;
  rowState?: RowState;
  onMark: (status: MarkableStatus) => void;
}) {
  const status = student.savedStatus;
  // Late/excused can't be set from here, so neither button reads as chosen —
  // the badge carries the real status until the teacher overrides it.
  const isPresent = status === "present";
  const isAbsent = status === "absent";
  const isOtherStatus = status === "late" || status === "excused";
  const saving = rowState?.saving ?? false;

  return (
    <View className="gap-3 rounded-[24px] bg-card p-4" style={cardShadow}>
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-0.5">
          <Text className="text-sm font-semibold text-foreground">
            {student.fullName}
          </Text>
          <Text className="text-xs text-muted-foreground">
            {student.admissionNumber || "No admission number"}
          </Text>
        </View>
        {saving ? (
          <Badge dot label="Saving" variant="warning" />
        ) : rowState?.error ? (
          <Badge dot label="Not saved" variant="destructive" />
        ) : status ? (
          <Badge
            dot
            label={ATTENDANCE_STATUS_LABEL[status]}
            variant={
              status === "absent"
                ? "destructive"
                : status === "present"
                  ? "success"
                  : "warning"
            }
          />
        ) : (
          <Badge label="Not marked" variant="outline" />
        )}
      </View>

      <View className="flex-row gap-2">
        <Button
          variant={isPresent ? "default" : "outline"}
          size="sm"
          className="flex-1"
          disabled={saving}
          onPress={() => onMark("present")}
        >
          Present
        </Button>
        <Button
          variant={isAbsent ? "destructive" : "outline"}
          size="sm"
          className="flex-1"
          disabled={saving}
          onPress={() => onMark("absent")}
        >
          Absent
        </Button>
      </View>

      {isOtherStatus && (
        <Text className="text-xs leading-5 text-muted-foreground">
          Already marked {ATTENDANCE_STATUS_LABEL[status].toLowerCase()}.
          Choosing Present or Absent replaces it.
        </Text>
      )}
      {rowState?.error && (
        <Text className="text-xs leading-5 text-destructive">
          {rowState.error} Tap again to retry.
        </Text>
      )}
    </View>
  );
}

export default function StaffAttendanceScreen() {
  const period = useCurrentAcademicPeriod();
  const {
    assignments,
    canTakeAttendance,
    isLoading: isLoadingAssignments,
  } = useClassTeacherAssignments();

  const [date, setDate] = useState(todayLocal);
  const [contextKey, setContextKey] = useState("");
  /**
   * A message from the server worth interrupting for: either the date fell
   * outside the term, or the register just got locked to manual mode. One
   * popup shape for both, since they're the same kind of event — something
   * changed under the teacher mid-session and needs explaining.
   */
  const [serverNotice, setServerNotice] = useState<{
    title: string;
    message: string;
  } | null>(null);
  /**
   * Bounds the server corrected us with on a 422. They win over `GET /school`,
   * so a disagreeing or stale school payload can't walk the teacher into the
   * same rejection twice.
   */
  const [correctedBounds, setCorrectedBounds] = useState<{
    startDate?: string;
    endDate?: string;
  } | null>(null);
  const [activeContext, setActiveContext] = useState<AttendanceContext | null>(
    null,
  );
  const [rowStates, setRowStates] = useState<Record<string, RowState>>({});
  const [search, setSearch] = useState("");

  const colors = useThemeColors();

  const selected = useMemo(
    () =>
      assignments.find((staffClass) => staffClass.contextKey === contextKey) ??
      null,
    [assignments, contextKey],
  );

  const { data: register, isLoading: isLoadingRegister } =
    useAttendanceRegister(
      activeContext ?? {
        date: "",
        sessionId: "",
        termId: "",
        classId: "",
      },
      !!activeContext,
    );
  const { mutate: saveAttendance } = useSaveAttendance();

  const periodReady = !!period.sessionId && !!period.termId;

  /**
   * `useAttendanceMode` is the fresher of the two reads (a dedicated
   * endpoint, refetchable), `period.attendanceEntryMode` (from `GET /school`,
   * already fetched for the term dates) is what's available instantly before
   * it resolves. Unknown reads as `"daily"` — the feature's original,
   * only behaviour — so a school on an API build that predates this setting,
   * or a moment before either read lands, isn't wrongly locked out.
   */
  const { data: modeInfo, refetch: refetchMode } = useAttendanceMode(
    period.sessionId,
    period.termId,
  );
  const attendanceEntryMode =
    modeInfo?.attendanceEntryMode ?? period.attendanceEntryMode ?? "daily";
  const isManualMode = attendanceEntryMode === "manual";

  const termStartDate = correctedBounds?.startDate ?? period.termStartDate;
  const termEndDate = correctedBounds?.endDate ?? period.termEndDate;
  /**
   * The register can't be taken before the term starts, after it ends, or
   * ahead of today — the backend refuses all three. `earliestDate` ignores an
   * absent term end, so an API build that sends no term dates still caps at
   * today rather than allowing everything.
   */
  const latestAllowedDate = earliestDate(termEndDate, todayLocal()) as string;

  // Today falls outside the term during a holiday; opening on a date the
  // backend would reject is worse than opening on the nearest one it accepts.
  useEffect(() => {
    setDate((current) => clampDate(current, termStartDate, latestAllowedDate));
  }, [termStartDate, latestAllowedDate]);

  const counts = useMemo(() => {
    const rows = register ?? [];
    return {
      total: rows.length,
      marked: rows.filter((student) => !!student.savedStatus).length,
      present: rows.filter((student) => student.savedStatus === "present")
        .length,
      absent: rows.filter((student) => student.savedStatus === "absent").length,
    };
  }, [register]);

  const filteredRegister = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return register;
    return (register ?? []).filter(
      (student) =>
        student.fullName.toLowerCase().includes(query) ||
        student.admissionNumber.toLowerCase().includes(query),
    );
  }, [register, search]);

  const handleLoad = () => {
    if (!selected || !periodReady) return;
    setRowStates({});
    setSearch("");
    setActiveContext({
      date,
      sessionId: period.sessionId,
      termId: period.termId,
      classId: selected.classId,
      classArmId: selected.classArmId || undefined,
      classSectionId: selected.classSectionId,
    });
  };

  const handleMark = (studentId: string, status: MarkableStatus) => {
    if (!activeContext) return;

    setRowStates((current) => ({
      ...current,
      [studentId]: { saving: true },
    }));

    saveAttendance(
      { ...activeContext, studentId, status },
      {
        onSuccess: () => {
          setRowStates((current) => ({
            ...current,
            [studentId]: { saving: false },
          }));
        },
        onError: (error) => {
          const message = getApiErrorMessage(
            error,
            "Could not save attendance.",
          );

          // Either of these is a whole-register problem, not one row's —
          // every other tap would fail the same way. Surface it as a popup
          // and correct the state that caused it, so the teacher isn't left
          // fighting the same rejection on the next tap.
          if (isAttendanceModeLockedError(error)) {
            // The mode refetch is what actually recovers the screen: once it
            // resolves to "manual", the whole Setup/Register flow below is
            // replaced by the locked notice — this popup just explains why
            // the tap that triggered it didn't save.
            setServerNotice({ title: "Daily Register locked", message });
            void refetchMode();
          } else {
            const bounds = termBoundsFromError(error);
            if (bounds) {
              setCorrectedBounds(bounds);
              setServerNotice({ title: "Date outside the term", message });
              setDate((current) =>
                clampDate(
                  current,
                  bounds.startDate,
                  earliestDate(bounds.endDate, todayLocal()),
                ),
              );
            }
          }

          setRowStates((current) => ({
            ...current,
            [studentId]: { saving: false, error: message },
          }));
        },
      },
    );
  };

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 20 }}
      className="bg-muted"
      header={
        <View className="gap-2 pb-4">
          <BackButton />
          <Text className="text-3xl font-bold text-foreground">Attendance</Text>
          <Text className="text-sm text-muted-foreground">
            Mark the daily register for your class.
          </Text>
        </View>
      }
    >
      {isLoadingAssignments ? (
        <>
          <Skeleton className="h-32 rounded-[28px]" />
          <Skeleton className="h-20 rounded-[24px]" />
        </>
      ) : !canTakeAttendance ? (
        <EmptyNotice
          icon="lock-closed-outline"
          title="Attendance isn't available"
          description="Only a class teacher can take attendance. No class-teacher assignment was found for your account this session."
        />
      ) : !periodReady ? (
        <EmptyNotice
          icon="calendar-outline"
          title="No current session or term"
          description="Ask an administrator to set the school's current session and term before taking attendance."
        />
      ) : isManualMode ? (
        <EmptyNotice
          icon="lock-closed-outline"
          title="Daily Register locked"
          description="Daily Register is locked because Manual Summary is selected for this term."
        />
      ) : !activeContext ? (
        <>
          <Card className="gap-4 rounded-[28px] p-5">
            <View className="flex-row gap-3">
              <ReadOnlyRow label="Session" value={period.sessionName || "—"} />
              <ReadOnlyRow
                label="Term"
                value={formatTermName(period.termName) || "—"}
              />
            </View>

            <DateTimeField
              label="Date"
              value={date}
              onChange={setDate}
              dateOnly
              // Bounded to what the backend will actually accept: no earlier
              // than the term's first day, and no later than the term's last
              // day or today, whichever comes first. Keeping the picker and
              // the API in agreement is what stops the rejected-date popup
              // ever being needed.
              minimumDate={toLocalDate(termStartDate)}
              maximumDate={toLocalDate(latestAllowedDate)}
              hint={
                termStartDate
                  ? `Any day from ${formatAttendanceDate(termStartDate)} to ${formatAttendanceDate(latestAllowedDate)}.`
                  : "Today or an earlier day."
              }
            />
          </Card>

          <View className="gap-3">
            <Text className="text-sm font-semibold text-muted-foreground">
              Your classes
            </Text>
            {assignments.map((staffClass) => (
              <ClassChoice
                key={staffClass.contextKey}
                staffClass={staffClass}
                selected={staffClass.contextKey === contextKey}
                onPress={() => setContextKey(staffClass.contextKey)}
              />
            ))}
          </View>

          <Button disabled={!selected} onPress={handleLoad}>
            Load students
          </Button>
        </>
      ) : (
        <>
          <Card className="gap-4 rounded-[28px] p-5">
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1 gap-0.5">
                <Text className="text-xl font-bold text-foreground">
                  {[selected?.className, selected?.arm]
                    .filter(Boolean)
                    .join(" ") || "Class"}
                </Text>
                <Text className="text-sm text-muted-foreground">
                  {formatAttendanceDate(activeContext.date)} ·{" "}
                  {formatTermName(period.termName)}
                </Text>
              </View>
              <Button
                variant="outline"
                size="sm"
                onPress={() => setActiveContext(null)}
                icon={
                  <Ionicons
                    name="swap-horizontal-outline"
                    size={16}
                    color={colors.foreground}
                  />
                }
              >
                Change
              </Button>
            </View>

            <View className="flex-row gap-2">
              <StatTile label="Students" value={counts.total} />
              <StatTile label="Marked" value={counts.marked} />
              <StatTile label="Present" value={counts.present} />
              <StatTile label="Absent" value={counts.absent} />
            </View>

            {(register?.length ?? 0) > 0 && (
              <Input
                placeholder="Search by name or admission number..."
                value={search}
                onChangeText={setSearch}
              />
            )}
          </Card>

          {isLoadingRegister ? (
            <>
              <Skeleton className="h-32 rounded-[24px]" />
              <Skeleton className="h-32 rounded-[24px]" />
            </>
          ) : !register || register.length === 0 ? (
            <EmptyNotice
              icon="people-outline"
              title="No students to mark"
              description="No active students were found in this class for the current session."
            />
          ) : !filteredRegister || filteredRegister.length === 0 ? (
            <Card className="rounded-[24px] p-5">
              <Text className="text-center text-sm text-muted-foreground">
                No students match &quot;{search}&quot;.
              </Text>
            </Card>
          ) : (
            filteredRegister.map((student) => (
              <StudentRow
                key={student.id}
                student={student}
                rowState={rowStates[student.id]}
                onMark={(status) => handleMark(student.id, status)}
              />
            ))
          )}
        </>
      )}

      <AlertModal
        visible={!!serverNotice}
        icon="calendar-outline"
        title={serverNotice?.title ?? ""}
        description={serverNotice?.message ?? ""}
        actionLabel="OK"
        onAction={() => setServerNotice(null)}
        onClose={() => setServerNotice(null)}
      />
    </Screen>
  );
}
