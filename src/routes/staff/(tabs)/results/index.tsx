import { useEffect, useMemo, useState } from "react";
import { View, Text } from "react-native";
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
import { DEMO_SUBJECT_OPTIONS } from "~/features/assessments/demo-data";
import type { ResultEntryFilters } from "~/features/assessments/types";

const SESSION_OPTIONS: SelectOption[] = [
  { label: "2023/2024", value: "2023/2024" },
  { label: "2024/2025", value: "2024/2025" },
];

const TERM_OPTIONS: SelectOption[] = [
  { label: "1st", value: "1st" },
  { label: "2nd", value: "2nd" },
  { label: "3rd", value: "3rd" },
];

const CLASS_OPTIONS: SelectOption[] = [
  { label: "Primary 3", value: "Primary 3" },
  { label: "SS 1", value: "SS 1" },
  { label: "SS 2", value: "SS 2" },
  { label: "SS 3", value: "SS 3" },
];

const CLASS_ARM_OPTIONS: SelectOption[] = [
  { label: "Main", value: "Main" },
  { label: "A", value: "A" },
  { label: "B", value: "B" },
];

type ScoreEntries = Record<string, Record<string, string>>;

export default function ResultEntryScreen() {
  const [session, setSession] = useState("2024/2025");
  const [term, setTerm] = useState("3rd");
  const [classFilter, setClassFilter] = useState("");
  const [classArm, setClassArm] = useState("");
  const [subject, setSubject] = useState("");
  const [activeFilters, setActiveFilters] = useState<ResultEntryFilters | null>(
    null,
  );
  const [scores, setScores] = useState<ScoreEntries>({});

  const { data: components } = useGetAssessmentComponents();
  const { data: roster, isLoading } = useGetResultEntryRoster(
    activeFilters ?? {
      session: "",
      term: "",
      class: "",
      classArm: "",
      subject: "",
    },
    !!activeFilters,
  );
  const { mutate: submitResults, isPending: isSaving } = useSubmitResults();

  const canLoad = !!classFilter && !!classArm && !!subject;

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
      session,
      term,
      class: classFilter,
      classArm,
      subject,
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

    const results = roster.map((student) => {
      const studentScores = scores[student.admissionNumber] ?? {};
      const parsed: Record<string, number> = {};
      for (const [componentId, value] of Object.entries(studentScores)) {
        const num = Number(value);
        if (value !== "" && !Number.isNaN(num)) parsed[componentId] = num;
      }
      return { admissionNumber: student.admissionNumber, scores: parsed };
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
        <Text className="text-2xl font-bold text-foreground">Result Entry</Text>
        <Text className="text-sm text-muted-foreground">
          Load students for the selected context, enter scores, and save.
        </Text>
      </View>

      <Card className="gap-3">
        <View className="flex-row gap-3">
          <Select
            className="flex-1"
            label="Session"
            value={session}
            onValueChange={setSession}
            options={SESSION_OPTIONS}
          />
          <Select
            className="flex-1"
            label="Term"
            value={term}
            onValueChange={setTerm}
            options={TERM_OPTIONS}
          />
        </View>
        <View className="flex-row gap-3">
          <Select
            className="flex-1"
            label="Class"
            value={classFilter}
            onValueChange={setClassFilter}
            options={CLASS_OPTIONS}
            placeholder="Select class"
          />
          <Select
            className="flex-1"
            label="Class Arm"
            value={classArm}
            onValueChange={setClassArm}
            options={CLASS_ARM_OPTIONS}
            placeholder="Select arm"
          />
        </View>
        <Select
          label="Subject"
          value={subject}
          onValueChange={setSubject}
          options={DEMO_SUBJECT_OPTIONS}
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

                  <View className="flex-row gap-3">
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
