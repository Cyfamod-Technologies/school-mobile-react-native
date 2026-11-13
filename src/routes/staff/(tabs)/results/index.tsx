import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "~/components/screen";
import { Input } from "~/components/ui/input";
import { Select, type SelectOption } from "~/components/ui/select";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Skeleton } from "~/components/ui/skeleton";
import {
  useAutosaveResults,
  useGetAssessmentComponents,
  useGetResultEntryRoster,
} from "~/features/assessments/hooks";
import type {
  AssessmentComponent,
  ResultEntryFilters,
  ResultEntryStudent,
} from "~/features/assessments/types";
import {
  useClassArms,
  useClasses,
  useSubjects,
} from "~/features/reference-data/hooks";
import type { ReferenceOption } from "~/features/reference-data/types";
import {
  useCanEditResults,
  useCurrentAcademicPeriod,
  useTeachableSubjectIds,
} from "~/features/staff/hooks";
import { useDebouncedValue } from "~/hooks/use-debounced-value";
import { useThemeColors } from "~/lib/colors";
import { formatTermName } from "~/lib/utils/helpers";

const toOptions = (items?: ReferenceOption[]): SelectOption[] =>
  (items ?? []).map((item) => ({ label: item.name, value: item.id }));

type ScoreEntries = Record<string, Record<string, string>>;

/** How long a row stays quiet after the last keystroke before it saves. */
const AUTOSAVE_DELAY = 800;

type SaveStatus = "pending" | "saved" | "error" | "invalid";

const STATUS_BADGE: Record<
  SaveStatus,
  { label: string; variant: ComponentProps<typeof Badge>["variant"] }
> = {
  pending: { label: "Pending", variant: "warning" },
  saved: { label: "Saved", variant: "success" },
  error: { label: "Not saved", variant: "destructive" },
  invalid: { label: "Check scores", variant: "destructive" },
};

/** Empty is allowed (not yet scored); anything present must be a real score. */
const isValidScore = (value: string | undefined, maxScore: number) => {
  if (value == null || value === "") return true;
  const score = Number(value);
  return Number.isFinite(score) && score >= 0 && score <= maxScore;
};

export default function ResultEntryScreen() {
  const [classId, setClassId] = useState("");
  const [classArmId, setClassArmId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [activeFilters, setActiveFilters] = useState<ResultEntryFilters | null>(
    null,
  );
  const [scores, setScores] = useState<ScoreEntries>({});
  const [saveStatus, setSaveStatus] = useState<Record<string, SaveStatus>>({});
  const [rosterSearch, setRosterSearch] = useState("");
  const debouncedRosterSearch = useDebouncedValue(rosterSearch);

  // Debounced saves fire outside React's render cycle, so they read the latest
  // scores from a ref rather than a captured `scores` snapshot.
  const scoresRef = useRef<ScoreEntries>({});
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  // Mirrors timersRef's keys so a still-armed timer can be flushed instead of
  // just cleared when the screen unmounts mid-debounce (see the cleanup
  // effect below) — same per-key context handleScoreChange already closes
  // over for the timeout callback.
  const pendingSavesRef = useRef<
    Record<
      string,
      {
        student: ResultEntryStudent;
        filters: ResultEntryFilters;
        entryComponents: AssessmentComponent[];
      }
    >
  >({});
  const seededContextRef = useRef<string | null>(null);

  const {
    sessionId,
    termId,
    sessionName,
    termName,
    isLoading: isLoadingDashboard,
  } = useCurrentAcademicPeriod();
  const { data: classes } = useClasses();
  const {
    data: classArms,
    isLoading: isLoadingArms,
    isError: isArmsError,
  } = useClassArms(classId);
  const { data: subjects } = useSubjects();
  const {
    data: components,
    isLoading: isLoadingComponents,
    isError: isComponentsError,
    refetch: refetchComponents,
  } = useGetAssessmentComponents(subjectId);
  const { data: roster, isLoading } = useGetResultEntryRoster(
    activeFilters ?? {
      sessionId: "",
      termId: "",
      classId: "",
      classArmId: "",
      subjectId: "",
    },
    !!activeFilters,
  );
  const { mutate: autosaveResults } = useAutosaveResults();
  const colors = useThemeColors();

  // Only the subjects this teacher teaches in the current session for the
  // chosen class/arm — `null` (admin) leaves the list alone.
  const teachableSubjectIds = useTeachableSubjectIds(classId, classArmId);
  const availableSubjects = teachableSubjectIds
    ? (subjects ?? []).filter((subject) => teachableSubjectIds.has(subject.id))
    : subjects;

  // The list depends on the class and arm, so a subject picked under one
  // selection mustn't linger after the teacher switches to another.
  useEffect(() => {
    if (
      subjectId &&
      teachableSubjectIds &&
      !teachableSubjectIds.has(subjectId)
    ) {
      setSubjectId("");
    }
  }, [subjectId, teachableSubjectIds]);

  const subjectName =
    subjects?.find((subject) => subject.id === subjectId)?.name ?? "";
  const { canEdit } = useCanEditResults(classId, classArmId, subjectId);
  const className = classes?.find((item) => item.id === classId)?.name ?? "";
  const classArmName =
    classArms?.find((item) => item.id === classArmId)?.name ?? "";

  // Arms are optional: plenty of classes have none. The picker stays on screen
  // either way, and says so when there's nothing to choose, rather than
  // vanishing or opening onto an empty list.
  const hasArms = (classArms?.length ?? 0) > 0;
  const armPlaceholder = !classId
    ? "Select class first"
    : isLoadingArms
      ? "Loading arms…"
      : isArmsError
        ? "Couldn't load arms"
        : hasArms
          ? "All arms"
          : "No arms for this class";

  const canLoad = !!sessionId && !!termId && !!classId && !!subjectId;

  const filteredRoster = useMemo(() => {
    const query = debouncedRosterSearch.trim().toLowerCase();
    if (!query) return roster;
    return (roster ?? []).filter(
      (student) =>
        student.fullName.toLowerCase().includes(query) ||
        student.admissionNumber.toLowerCase().includes(query),
    );
  }, [roster, debouncedRosterSearch]);

  useEffect(() => {
    if (!roster || !activeFilters) return;
    // Seed once per filter context. A background refetch landing mid-entry must
    // not overwrite scores the teacher is still typing.
    const contextKey = JSON.stringify(activeFilters);
    if (seededContextRef.current === contextKey) return;
    seededContextRef.current = contextKey;

    const next: ScoreEntries = {};
    for (const student of roster) {
      next[student.admissionNumber] = {};
      for (const [componentId, value] of Object.entries(student.scores)) {
        if (value !== undefined) {
          next[student.admissionNumber][componentId] = String(value);
        }
      }
    }
    scoresRef.current = next;
    setScores(next);
    setSaveStatus({});
  }, [roster, activeFilters]);

  // Timers outlive the rows that scheduled them. A still-armed timer means an
  // edit hasn't saved yet — flush it immediately instead of just clearing it,
  // or navigating away within the debounce window would silently drop it.
  useEffect(() => {
    const timers = timersRef.current;
    const pending = pendingSavesRef.current;
    return () => {
      for (const [key, timer] of Object.entries(timers)) {
        clearTimeout(timer);
        const save = pending[key];
        if (save) saveStudent(save.student, save.filters, save.entryComponents);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadStudents = () => {
    setActiveFilters({
      sessionId,
      termId,
      classId,
      classArmId,
      subjectId,
    });
  };

  const handleChangeContext = () => {
    setActiveFilters(null);
    setRosterSearch("");
  };

  const saveStudent = (
    student: ResultEntryStudent,
    filters: ResultEntryFilters,
    entryComponents: AssessmentComponent[],
  ) => {
    const key = student.admissionNumber;
    const entered = scoresRef.current[key] ?? {};
    const parsed: Record<string, number> = {};

    for (const component of entryComponents) {
      const value = entered[component.id];
      if (!isValidScore(value, component.maxScore)) {
        setSaveStatus((prev) => ({ ...prev, [key]: "invalid" }));
        return;
      }
      if (value == null || value === "") continue;
      parsed[component.id] = Number(value);
    }

    // Everything cleared — nothing to send, and the API has no delete semantics.
    if (Object.keys(parsed).length === 0) {
      setSaveStatus((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }

    autosaveResults(
      { ...filters, results: [{ studentId: student.id, scores: parsed }] },
      {
        onSuccess: () => setSaveStatus((prev) => ({ ...prev, [key]: "saved" })),
        onError: () => setSaveStatus((prev) => ({ ...prev, [key]: "error" })),
      },
    );
  };

  const handleScoreChange = (
    student: ResultEntryStudent,
    componentId: string,
    value: string,
  ) => {
    if (!canEdit) return;
    const key = student.admissionNumber;
    const next: ScoreEntries = {
      ...scoresRef.current,
      [key]: { ...scoresRef.current[key], [componentId]: value },
    };
    scoresRef.current = next;
    setScores(next);

    if (!activeFilters) return;
    setSaveStatus((prev) => ({ ...prev, [key]: "pending" }));

    // Capture the context this score was typed in — the teacher may switch
    // subject or class before the timer fires, and the row belongs to the old one.
    const filters = activeFilters;
    const entryComponents = components ?? [];
    pendingSavesRef.current[key] = { student, filters, entryComponents };

    clearTimeout(timersRef.current[key]);
    timersRef.current[key] = setTimeout(() => {
      delete timersRef.current[key];
      delete pendingSavesRef.current[key];
      saveStudent(student, filters, entryComponents);
    }, AUTOSAVE_DELAY);
  };

  const totalForStudent = useMemo(
    () => (admissionNumber: string) => {
      const studentScores = scores[admissionNumber] ?? {};
      return Object.values(studentScores).reduce((sum, value) => {
        const num = Number(value);
        return sum + (Number.isNaN(num) ? 0 : num);
      }, 0);
    },
    [scores],
  );

  return (
    <Screen
      contentContainerStyle={{ paddingBottom: 128, gap: 16 }}
      className="bg-muted"
    >
      <View className="gap-1">
        <Text className="text-3xl font-bold text-foreground">Result Entry</Text>
        <Text className="text-sm text-muted-foreground">
          Load students for the selected context and enter scores. Each row
          saves on its own as you type.
        </Text>
      </View>

      {!activeFilters && (
        <Card className="gap-4 rounded-28 p-5">
          {isLoadingDashboard ? (
            <View className="flex-row gap-3">
              <Skeleton className="h-[70px] flex-1 rounded-3xl" />
              <Skeleton className="h-[70px] flex-1 rounded-3xl" />
            </View>
          ) : (
            <View className="flex-row gap-3">
              <Input
                containerClassName="flex-1"
                label="Current session"
                value={sessionName || "Not set"}
                editable={false}
                accessibilityLabel="Current session"
              />
              <Input
                containerClassName="flex-1"
                label="Current term"
                value={formatTermName(termName) || "Not set"}
                editable={false}
                accessibilityLabel="Current term"
              />
            </View>
          )}
          {!isLoadingDashboard && (!sessionId || !termId) ? (
            <Text className="text-xs text-destructive">
              Ask an administrator to set the school&apos;s current session and
              term before entering results.
            </Text>
          ) : null}
          <View className="flex-row gap-3">
            <Select
              className="flex-1"
              label="Class"
              value={classId}
              onValueChange={(value) => {
                setClassId(value);
                setClassArmId("");
              }}
              options={toOptions(classes)}
              placeholder="Select class"
            />
            <Select
              className="flex-1"
              label="Class Arm (optional)"
              value={classArmId}
              onValueChange={setClassArmId}
              options={toOptions(classArms)}
              placeholder={armPlaceholder}
              disabled={!hasArms}
            />
          </View>
          <Select
            label="Subject"
            value={subjectId}
            onValueChange={setSubjectId}
            options={toOptions(availableSubjects)}
            placeholder={
              teachableSubjectIds && !classId
                ? "Select a class first"
                : "Select subject"
            }
            disabled={!!teachableSubjectIds && !classId}
          />
          {teachableSubjectIds && classId && availableSubjects?.length === 0 ? (
            <Text className="text-xs text-muted-foreground">
              You&apos;re not assigned to teach any subject in this class this
              session.
            </Text>
          ) : null}

          <Button
            disabled={!canLoad}
            loading={isLoading}
            onPress={handleLoadStudents}
          >
            Load Students
          </Button>
        </Card>
      )}

      {activeFilters && (
        <View className="gap-3">
          <Card className="gap-3 rounded-28 p-4">
            <View className="flex-row items-center justify-between gap-3">
              <View className="flex-1 gap-0.5">
                <Text className="text-sm font-semibold text-foreground">
                  {[className, classArmName].filter(Boolean).join(" ")} •{" "}
                  {subjectName}
                </Text>
                <Text className="text-xs text-muted-foreground">
                  {sessionName} • {formatTermName(termName)}
                </Text>
              </View>
              <Button
                variant="outline"
                size="sm"
                onPress={handleChangeContext}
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

            {roster && roster.length > 0 && (
              <Input
                placeholder="Search by name or admission number..."
                value={rosterSearch}
                onChangeText={setRosterSearch}
              />
            )}
          </Card>

          {!canEdit && (
            <View className="flex-row items-center gap-3 !rounded-2xl border border-zinc-300 bg-zinc-100 p-4 shadow-none">
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-card">
                <Ionicons name="eye-outline" size={22} color={colors.primary} />
              </View>
              <View className="flex-1 gap-0.5">
                <Text className="text-sm font-bold text-foreground">
                  View only
                </Text>
                <Text className="text-xs leading-5 text-muted-foreground">
                  You&apos;re not assigned to teach this subject in this
                  class/arm, so results are shown for viewing only.
                </Text>
              </View>
            </View>
          )}
          {isLoading || isLoadingComponents ? (
            // Both requests must land before any card renders — a card shown
            // while the components are still loading has no score boxes.
            <>
              <Skeleton className="h-20 rounded-2xl" />
              <Skeleton className="h-20 rounded-2xl" />
            </>
          ) : isComponentsError ? (
            <Card className="items-center gap-3">
              <Text className="text-center text-sm text-muted-foreground">
                Couldn&apos;t load the score fields for this subject.
              </Text>
              <Button
                variant="outline"
                size="sm"
                onPress={() => refetchComponents()}
              >
                Try again
              </Button>
            </Card>
          ) : (components ?? []).length === 0 ? (
            <Card>
              <Text className="text-center text-sm text-muted-foreground">
                No score fields (assessment components) are set up for this
                subject yet. Ask an administrator to add them.
              </Text>
            </Card>
          ) : !roster || roster.length === 0 ? (
            <Card>
              <Text className="text-center text-sm text-muted-foreground">
                No students found for this class{classArmId ? " and arm" : ""}.
              </Text>
            </Card>
          ) : !filteredRoster || filteredRoster.length === 0 ? (
            <Card>
              <Text className="text-center text-sm text-muted-foreground">
                No students match &quot;{rosterSearch}&quot;.
              </Text>
            </Card>
          ) : (
            <>
              {filteredRoster.map((student) => {
                const status = saveStatus[student.admissionNumber];
                return (
                  <View
                    key={student.admissionNumber}
                    className="gap-3 rounded-2xl bg-card p-4"
                    style={cardShadow}
                  >
                    <View className="flex-row items-center justify-between">
                      <View className="gap-0.5">
                        <Text className="text-sm font-semibold text-foreground">
                          {student.fullName}
                        </Text>
                        <Text className="text-xs text-muted-foreground">
                          {student.admissionNumber}
                        </Text>
                      </View>
                      {status ? (
                        <Badge
                          dot
                          label={STATUS_BADGE[status].label}
                          variant={STATUS_BADGE[status].variant}
                        />
                      ) : null}
                    </View>

                    <View className="flex-col gap-3">
                      {(components ?? []).map((component) => {
                        const value =
                          scores[student.admissionNumber]?.[component.id] ?? "";
                        return (
                          <View key={component.id} className="flex-1 gap-1">
                            <Text className="text-xs text-muted-foreground">
                              {component.label} (/{component.maxScore})
                            </Text>
                            <Input
                              keyboardType="numeric"
                              placeholder="0"
                              value={value}
                              editable={canEdit}
                              error={
                                isValidScore(value, component.maxScore)
                                  ? undefined
                                  : `Enter a score between 0 and ${component.maxScore}`
                              }
                              onChangeText={(next) =>
                                handleScoreChange(student, component.id, next)
                              }
                            />
                          </View>
                        );
                      })}
                    </View>

                    <Text className="text-xs font-semibold text-foreground">
                      Total: {totalForStudent(student.admissionNumber)}
                    </Text>
                  </View>
                );
              })}
            </>
          )}
        </View>
      )}
    </Screen>
  );
}
