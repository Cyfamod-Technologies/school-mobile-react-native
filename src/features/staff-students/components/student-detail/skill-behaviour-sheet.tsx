import { useState, useMemo, useEffect } from "react";
import { Text, View } from "react-native";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";
import { Select, SelectOption } from "~/components/ui/select";
import { Skeleton } from "~/components/ui/skeleton";
import { ProfileInfoRow } from "~/components/profile-info-row";
import {
  useGetStudentSkillTypes,
  useGetStudentSkillRatings,
  useSubmitStudentSkillRatings,
} from "~/features/staff-students/hooks";

const RATING_OPTIONS: SelectOption[] = [1, 2, 3, 4, 5].map((rating) => ({
  label: String(rating),
  value: String(rating),
}));

export default function SkillsBehaviorSheet({
  visible,
  studentId,
  currentSessionId,
  currentTermId,
  onClose,
}: {
  visible: boolean;
  studentId: string;
  currentSessionId?: string;
  currentTermId?: string;
  onClose: () => void;
}) {
  const [sessionId, setSessionId] = useState("");
  const [termId, setTermId] = useState("");
  const [draftRatings, setDraftRatings] = useState<Record<string, string>>({});
  const [baselineRatings, setBaselineRatings] = useState<
    Record<string, string>
  >({});

  // Lock to the student's current session/term whenever the sheet opens —
  // same convention AttendanceSheet/TermCommentsSheet use.
  useEffect(() => {
    if (!visible) return;
    setSessionId(currentSessionId ?? "");
    setTermId(currentTermId ?? "");
  }, [visible, currentSessionId, currentTermId]);

  const { data: skillTypes, isLoading: isLoadingSkillTypes } =
    useGetStudentSkillTypes(studentId, visible && !!sessionId && !!termId);
  const { data: existingRatings, isLoading: isLoadingRatings } =
    useGetStudentSkillRatings(
      { studentId, sessionId, termId },
      visible && !!sessionId && !!termId,
    );
  const { mutate: submitRatings, isPending: isSavingRatings } =
    useSubmitStudentSkillRatings();

  const ratingsBySkill = useMemo(() => {
    const map = new Map(
      (existingRatings ?? []).map((rating) => [rating.skillTypeId, rating]),
    );
    return map;
  }, [existingRatings]);

  const groupedSkillTypes = useMemo(() => {
    const groups = new Map<string, NonNullable<typeof skillTypes>>();
    for (const skillType of skillTypes ?? []) {
      const group = groups.get(skillType.category) ?? [];
      group.push(skillType);
      groups.set(skillType.category, group);
    }
    return Array.from(groups.entries());
  }, [skillTypes]);

  const changedRatings = useMemo(
    () =>
      (skillTypes ?? [])
        .filter((skillType) => {
          const next = draftRatings[skillType.id] ?? "";
          const previous = baselineRatings[skillType.id] ?? "";
          return next !== "" && next !== previous;
        })
        .map((skillType) => ({
          skillTypeId: skillType.id,
          ratingValue: Number(draftRatings[skillType.id]),
          ratingId: ratingsBySkill.get(skillType.id)?.id,
        })),
    [baselineRatings, draftRatings, ratingsBySkill, skillTypes],
  );

  useEffect(() => {
    if (!skillTypes || !existingRatings) return;

    const next: Record<string, string> = {};
    for (const skillType of skillTypes) {
      const rating = ratingsBySkill.get(skillType.id);
      next[skillType.id] = rating ? String(rating.ratingValue) : "";
    }
    setDraftRatings(next);
    setBaselineRatings(next);
  }, [existingRatings, ratingsBySkill, skillTypes]);

  const canSubmitRatings = changedRatings.length > 0;

  const handleSubmitRatings = () => {
    if (!canSubmitRatings) return;
    submitRatings(
      {
        studentId,
        sessionId,
        termId,
        ratings: changedRatings,
      },
      {
        onSuccess: () => {
          const next = { ...baselineRatings };
          for (const rating of changedRatings) {
            next[rating.skillTypeId] = String(rating.ratingValue);
          }
          setBaselineRatings(next);
        },
      },
    );
  };

  return (
    <Modal
      visible={visible}
      title="Skills & behaviour"
      description="Session and term skill ratings for this student."
      onClose={onClose}
      footer={
        !sessionId || !termId ? undefined : (
          <Button
            disabled={!canSubmitRatings}
            loading={isSavingRatings}
            onPress={handleSubmitRatings}
          >
            Submit ratings
          </Button>
        )
      }
    >
      {!sessionId || !termId ? (
        <ProfileInfoRow
          label="Skill ratings"
          value=""
          icon="sparkles-outline"
          emptyLabel="This student has no current session/term set."
        />
      ) : isLoadingSkillTypes || isLoadingRatings ? (
        <View className="gap-3">
          <Skeleton className="h-14 rounded-3xl" />
          <Skeleton className="h-14 rounded-3xl" />
          <Skeleton className="h-14 rounded-3xl" />
        </View>
      ) : groupedSkillTypes.length === 0 ? (
        <ProfileInfoRow
          label="Skill ratings"
          value=""
          icon="sparkles-outline"
          emptyLabel="No skills configured"
        />
      ) : (
        <View className="gap-5">
          {groupedSkillTypes.map(([category, skills]) => (
            <View key={category} className="gap-3">
              {/* <Text className="text-lg font-bold text-foreground">
                {category}
              </Text> */}
              <View className="gap-2">
                {skills.map((skill) => (
                  <View
                    key={skill.id}
                    className="gap-3 rounded-3xl bg-muted px-4 py-3"
                  >
                    <View className="gap-0.5">
                      <Text className="text-xs text-muted-foreground">
                        Skill
                      </Text>
                      <Text className="text-base font-semibold text-foreground">
                        {skill.name}
                      </Text>
                    </View>
                    <Select
                      label="Rating"
                      value={draftRatings[skill.id] ?? ""}
                      onValueChange={(value) =>
                        setDraftRatings((current) => ({
                          ...current,
                          [skill.id]: value,
                        }))
                      }
                      options={RATING_OPTIONS}
                      placeholder="---"
                    />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      )}
    </Modal>
  );
}
