import { useState, useMemo, useEffect } from "react";
import { Text, View } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "~/components/ui/button";
import { Modal } from "~/components/ui/modal";
import { Select, SelectOption } from "~/components/ui/select";
import { Skeleton } from "~/components/ui/skeleton";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { useSessions } from "~/features/reference-data/hooks";
import { useTerms } from "~/features/reference-data/hooks";
import { useGetStudentSkillTypes } from "~/features/staff-students/hooks";
import { useGetStudentSkillRatings } from "~/features/staff-students/hooks";
import { useSubmitStudentSkillRatings } from "~/features/staff-students/hooks";
import {
  skillRatingRequestSchema,
  type SkillRatingRequestFormValues,
} from "~/features/staff-students/schemas";

const RATING_OPTIONS: SelectOption[] = [1, 2, 3, 4, 5].map((rating) => ({
  label: String(rating),
  value: String(rating),
}));

const toOptions = (items?: { id: string; name: string }[]): SelectOption[] =>
  (items ?? []).map((item) => ({ label: item.name, value: item.id }));

export default function SkillsBehaviorSheet({
  visible,
  studentId,
  onClose,
}: {
  visible: boolean;
  studentId: string;
  onClose: () => void;
}) {
  const { watch, setValue } = useForm<SkillRatingRequestFormValues>({
    resolver: zodResolver(skillRatingRequestSchema),
    mode: "onChange",
    defaultValues: { sessionId: "", termId: "" },
  });
  const { sessionId, termId } = watch();
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const [draftRatings, setDraftRatings] = useState<Record<string, string>>({});
  const [baselineRatings, setBaselineRatings] = useState<
    Record<string, string>
  >({});

  const { data: sessions } = useSessions();
  const { data: terms } = useTerms(sessionId);
  const { data: skillTypes, isLoading: isLoadingSkillTypes } =
    useGetStudentSkillTypes(studentId, visible && ratingsOpen);
  const { data: existingRatings, isLoading: isLoadingRatings } =
    useGetStudentSkillRatings(
      { studentId, sessionId, termId },
      visible && ratingsOpen && !!sessionId && !!termId,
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
    if (!visible) {
      setRatingsOpen(false);
    }
  }, [visible]);

  useEffect(() => {
    if (!ratingsOpen || !skillTypes || !existingRatings) return;

    const next: Record<string, string> = {};
    for (const skillType of skillTypes) {
      const rating = ratingsBySkill.get(skillType.id);
      next[skillType.id] = rating ? String(rating.ratingValue) : "";
    }
    setDraftRatings(next);
    setBaselineRatings(next);
  }, [existingRatings, ratingsBySkill, ratingsOpen, skillTypes]);

  const canOpenRatings = !!sessionId && !!termId;
  const canSubmitRatings = changedRatings.length > 0;

  const handleClose = () => {
    setRatingsOpen(false);
    onClose();
  };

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
      onClose={handleClose}
      footer={
        ratingsOpen ? (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={() => setRatingsOpen(false)}
            >
              Back
            </Button>
            <Button
              className="flex-1"
              disabled={!canSubmitRatings}
              loading={isSavingRatings}
              onPress={handleSubmitRatings}
            >
              Submit ratings
            </Button>
          </View>
        ) : (
          <Button
            disabled={!canOpenRatings}
            onPress={() => setRatingsOpen(true)}
          >
            Open Skill Ratings
          </Button>
        )
      }
    >
      {!ratingsOpen ? (
        <View className="gap-4">
          <View className="gap-3">
            <Select
              label="Session"
              value={sessionId}
              onValueChange={(value) => {
                setValue("sessionId", value, { shouldValidate: true });
                setValue("termId", "", { shouldValidate: true });
              }}
              options={toOptions(sessions)}
              placeholder="Select session"
            />
            <Select
              label="Term"
              value={termId}
              onValueChange={(value) =>
                setValue("termId", value, { shouldValidate: true })
              }
              options={toOptions(terms)}
              placeholder="Select term"
              disabled={!sessionId}
            />
          </View>
        </View>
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
