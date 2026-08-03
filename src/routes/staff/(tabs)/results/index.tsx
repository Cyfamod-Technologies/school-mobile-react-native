import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { View, Text } from "react-native";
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
import { useGetStaffDashboard } from "~/features/staff/hooks";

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

  // Debounced saves fire outside React's render cycle, so they read the latest
  // scores from a ref rather than a captured `scores` snapshot.
  const scoresRef = useRef<ScoreEntries>({});
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const seededContextRef = useRef<string | null>(null);

  const { data: dashboard, isLoading: isLoadingDashboard } =
    useGetStaffDashboard();
  const sessionId = dashboard?.currentSessionId ?? "";
  const termId = dashboard?.currentTermId ?? "";
  const { data: classes } = useClasses();
  const { data: classArms } = useClassArms(classId);
  const { data: subjects } = useSubjects();
  const { data: components } = useGetAssessmentComponents(subjectId);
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

  const canLoad =
    !!sessionId && !!termId && !!classId && !!classArmId && !!subjectId;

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

  // Timers outlive the rows that scheduled them, so drop any still armed.
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of Object.values(timers)) clearTimeout(timer);
    };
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

    clearTimeout(timersRef.current[key]);
    timersRef.current[key] = setTimeout(() => {
      delete timersRef.current[key];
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
          Load students for the selected context and enter scores — each row
          saves on its own as you type.
        </Text>
      </View>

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
              value={dashboard?.currentSession ?? "Not set"}
              editable={false}
              accessibilityLabel="Current session"
            />
            <Input
              containerClassName="flex-1"
              label="Current term"
              value={dashboard?.currentTerm ?? "Not set"}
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
            label="Class Arm"
            value={classArmId}
            onValueChange={setClassArmId}
            options={toOptions(classArms)}
            placeholder="Select arm"
            disabled={!classId}
          />
        </View>
        <Select
          label="Subject"
          value={subjectId}
          onValueChange={setSubjectId}
          options={toOptions(subjects)}
          placeholder="Select subject"
        />

        <Button
          disabled={!canLoad}
          loading={isLoading}
          onPress={handleLoadStudents}
        >
          Load Students
        </Button>
      </Card>

      {activeFilters && (
        <View className="gap-3">
          {isLoading ? (
            <>
              <Skeleton className="h-20 rounded-2xl" />
              <Skeleton className="h-20 rounded-2xl" />
            </>
          ) : !roster || roster.length === 0 ? (
            <Card>
              <Text className="text-center text-sm text-muted-foreground">
                No students found for this class and arm.
              </Text>
            </Card>
          ) : (
            <>
              {roster.map((student) => {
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
