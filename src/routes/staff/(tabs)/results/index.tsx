import { useEffect, useMemo, useState } from "react";
import { Alert, View, Text } from "react-native";
import { Screen } from "~/components/screen";
import { Input } from "~/components/ui/input";
import { Select, type SelectOption } from "~/components/ui/select";
import { Button } from "~/components/ui/button";
import { Card, cardShadow } from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { Skeleton } from "~/components/ui/skeleton";
import {
  useGetAssessmentComponents,
  useGetResultEntryRoster,
  useSubmitResults,
} from "~/features/assessments/hooks";
import type { ResultEntryFilters } from "~/features/assessments/types";
import {
  useClassArms,
  useClasses,
  useSessions,
  useSubjects,
  useTerms,
} from "~/features/reference-data/hooks";
import type { ReferenceOption } from "~/features/reference-data/types";

const toOptions = (items?: ReferenceOption[]): SelectOption[] =>
  (items ?? []).map((item) => ({ label: item.name, value: item.id }));

type ScoreEntries = Record<string, Record<string, string>>;

export default function ResultEntryScreen() {
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [classId, setClassId] = useState("");
  const [classArmId, setClassArmId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [activeFilters, setActiveFilters] = useState<ResultEntryFilters | null>(
    null,
  );
  const [scores, setScores] = useState<ScoreEntries>({});

  const { data: sessions } = useSessions();
  const { data: terms } = useTerms(sessionId);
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
  const { mutate: submitResults, isPending: isSaving } = useSubmitResults();

  const canLoad =
    !!sessionId && !!termId && !!classId && !!classArmId && !!subjectId;

  useEffect(() => {
    if (!roster) return;
    const next: ScoreEntries = {};
    for (const student of roster) {
      next[student.admissionNumber] = {};
      for (const [componentId, value] of Object.entries(student.scores)) {
        if (value !== undefined) {
          next[student.admissionNumber][componentId] = String(value);
        }
      }
    }
    setScores(next);
  }, [roster]);

  const handleLoadStudents = () => {
    setActiveFilters({
      sessionId,
      termId,
      classId,
      classArmId,
      subjectId,
    });
  };

  const handleScoreChange = (
    admissionNumber: string,
    componentId: string,
    value: string,
  ) => {
    setScores((prev) => ({
      ...prev,
      [admissionNumber]: { ...prev[admissionNumber], [componentId]: value },
    }));
  };

  const handleSave = () => {
    if (!activeFilters || !roster) return;

    for (const student of roster) {
      for (const component of components ?? []) {
        const value = scores[student.admissionNumber]?.[component.id];
        if (value == null || value === "") continue;
        const score = Number(value);
        if (Number.isNaN(score) || score < 0 || score > component.maxScore) {
          Alert.alert(
            "Invalid score",
            `${student.fullName}'s ${component.label} score must be between 0 and ${component.maxScore}.`,
          );
          return;
        }
      }
    }

    const results = roster.map((student) => {
      const studentScores = scores[student.admissionNumber] ?? {};
      const parsed: Record<string, number> = {};
      for (const [componentId, value] of Object.entries(studentScores)) {
        const num = Number(value);
        if (value !== "" && !Number.isNaN(num)) parsed[componentId] = num;
      }
      return { studentId: student.id, scores: parsed };
    });

    submitResults({ ...activeFilters, results });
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
          Load students for the selected context, enter scores, and save.
        </Text>
      </View>

      <Card className="rounded-28 gap-4 p-5">
        <View className="flex-row gap-3">
          <Select
            className="flex-1"
            label="Session"
            value={sessionId}
            onValueChange={(value) => {
              setSessionId(value);
              setTermId("");
            }}
            options={toOptions(sessions)}
            placeholder="Select session"
          />
          <Select
            className="flex-1"
            label="Term"
            value={termId}
            onValueChange={setTermId}
            options={toOptions(terms)}
            placeholder="Select term"
            disabled={!sessionId}
          />
        </View>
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
              {roster.map((student) => (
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
                    <Badge
                      label={student.status}
                      variant={
                        student.status === "Active" ? "success" : "outline"
                      }
                    />
                  </View>

                  <View className="flex-col gap-3">
                    {(components ?? []).map((component) => (
                      <View key={component.id} className="flex-1 gap-1">
                        <Text className="text-xs text-muted-foreground">
                          {component.label} (/{component.maxScore})
                        </Text>
                        <Input
                          keyboardType="numeric"
                          placeholder="0"
                          value={
                            scores[student.admissionNumber]?.[component.id] ??
                            ""
                          }
                          onChangeText={(value) =>
                            handleScoreChange(
                              student.admissionNumber,
                              component.id,
                              value,
                            )
                          }
                        />
                      </View>
                    ))}
                  </View>

                  <Text className="text-xs font-semibold text-foreground">
                    Total: {totalForStudent(student.admissionNumber)}
                  </Text>
                </View>
              ))}

              <Button loading={isSaving} onPress={handleSave}>
                Save Results
              </Button>
            </>
          )}
        </View>
      )}
    </Screen>
  );
}
