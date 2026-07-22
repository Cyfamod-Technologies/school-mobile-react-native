import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format, isValid, parseISO } from "date-fns";
import { Select, type SelectOption } from "~/components/ui/select";
import { Button } from "~/components/ui/button";
import { FormField } from "~/components/forms/form-field";
import { SelectField } from "~/components/forms/select-field";
import { DateField } from "~/components/forms/date-field";
import { ProfileInfoRow } from "~/components/profile-info-row";
import { BottomSheetModal } from "~/components/ui/bottom-sheet-modal";
import {
  useUpdateParent,
  useUpdateStaffStudent,
} from "~/features/staff-students/hooks";
import {
  guardianInfoSchema,
  studentInfoSchema,
  type GuardianInfoFormValues,
  type StudentInfoFormValues,
} from "~/features/staff-students/schemas";
import { COUNTRIES, NIGERIA_STATES, lgasForState } from "~/lib/data/locations";
import type { StaffStudentDetail } from "~/features/staff-students/types";

interface StudentInfoSheetProps {
  student: StaffStudentDetail;
  visible: boolean;
  onClose: () => void;
}

// Matches the backend gender accessor (M/F/O → Male/Female/Others).
const GENDER_OPTIONS: SelectOption[] = [
  { label: "Female", value: "Female" },
  { label: "Male", value: "Male" },
  { label: "Others", value: "Others" },
];

// Canonical ABO/Rh groups — a fixed universal set, so no backend lookup needed.
const BLOOD_GROUP_OPTIONS: SelectOption[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
].map((value) => ({ label: value, value }));

function formatDisplayDate(value?: string) {
  if (!value) return undefined;

  const parsedDate = parseISO(value);
  return isValid(parsedDate) ? format(parsedDate, "d MMM yyyy") : value;
}

function studentToForm(student: StaffStudentDetail): StudentInfoFormValues {
  return {
    gender: student.gender ?? "",
    dateOfBirth: student.dateOfBirth ?? "",
    nationality: student.nationality ?? "",
    stateOfOrigin: student.stateOfOrigin ?? "",
    lgaOfOrigin: student.lgaOfOrigin ?? "",
    bloodGroup: student.bloodGroup ?? "",
    admissionDate: student.admissionDate ?? "",
    session: student.session,
    term: student.term ?? "",
    section: student.section ?? "",
    house: student.house ?? "",
    club: student.club ?? "",
    address: student.address,
    medicalInformation: student.medicalInformation ?? "",
  };
}

function guardianToForm(student: StaffStudentDetail): GuardianInfoFormValues {
  return {
    firstName: student.parentFirstName ?? "",
    lastName: student.parentLastName ?? "",
    phone: student.parentPhone ?? student.guardianPhone ?? "",
    email: student.parentEmail ?? "",
  };
}

/**
 * Build name-valued select options from a list of names. The current stored
 * value is always kept as an option (even if it isn't in the list), so a value
 * the static data doesn't know about still displays instead of blanking out.
 */
function toNameOptions(names: string[], current: string): SelectOption[] {
  const options = names.map((name) => ({ label: name, value: name }));
  if (current && !options.some((option) => option.value === current)) {
    return [{ label: current, value: current }, ...options];
  }
  return options;
}

function InformationSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text className="text-lg font-bold text-foreground">{title}</Text>
        <Text className="text-sm text-muted-foreground">{description}</Text>
      </View>
      {children}
    </View>
  );
}

/**
 * Guardian contact info — a separate entity (the `parents` table) with its own
 * endpoint (`PUT /parents/{parent}`), so it gets its own edit/save independent
 * of the student form above.
 */
function GuardianSection({ student }: { student: StaffStudentDetail }) {
  const [isEditing, setIsEditing] = useState(false);
  const { control, handleSubmit, reset } = useForm<GuardianInfoFormValues>({
    resolver: zodResolver(guardianInfoSchema),
    defaultValues: guardianToForm(student),
  });
  const updateParent = useUpdateParent(student.id, student.parentId);
  const hasGuardian = Boolean(student.parentId);

  useEffect(() => {
    reset(guardianToForm(student));
  }, [student, reset]);

  useEffect(() => {
    setIsEditing(false);
  }, [student.id]);

  const handleCancel = () => {
    reset(guardianToForm(student));
    setIsEditing(false);
  };

  const onSave = handleSubmit((data) => {
    updateParent.mutate(data, { onSuccess: () => setIsEditing(false) });
  });

  return (
    <View className="gap-3">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-lg font-bold text-foreground">Guardian</Text>
          <Text className="text-sm text-muted-foreground">
            Parent or guardian contact information.
          </Text>
        </View>
        {hasGuardian && !isEditing && (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => setIsEditing(true)}
          >
            Edit
          </Button>
        )}
      </View>

      {!hasGuardian ? (
        <Text className="text-sm text-muted-foreground">
          No guardian is linked to this student.
        </Text>
      ) : isEditing ? (
        <View className="gap-3">
          <FormField control={control} name="firstName" label="First name" />
          <FormField control={control} name="lastName" label="Last name" />
          <FormField
            control={control}
            name="phone"
            label="Phone"
            type="phone"
          />
          <FormField
            control={control}
            name="email"
            label="Email"
            type="email"
          />
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={handleCancel}
              disabled={updateParent.isPending}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onPress={onSave}
              loading={updateParent.isPending}
            >
              Save
            </Button>
          </View>
        </View>
      ) : (
        <>
          <ProfileInfoRow
            label="Name"
            value={
              [student.parentFirstName, student.parentLastName]
                .filter(Boolean)
                .join(" ") || student.guardianName
            }
            icon="person-outline"
            emptyLabel="Not linked"
          />
          <ProfileInfoRow
            label="Phone"
            value={student.parentPhone ?? student.guardianPhone}
            icon="call-outline"
          />
          <ProfileInfoRow
            label="Email"
            value={student.parentEmail}
            icon="mail-outline"
          />
        </>
      )}
    </View>
  );
}

export function StudentInfoSheet({
  student,
  visible,
  onClose,
}: StudentInfoSheetProps) {
  const [isEditing, setIsEditing] = useState(false);
  const { control, handleSubmit, watch, setValue, reset } =
    useForm<StudentInfoFormValues>({
      resolver: zodResolver(studentInfoSchema),
      defaultValues: studentToForm(student),
    });
  const values = watch();
  const updateStudent = useUpdateStaffStudent(student.id);

  const className = [student.class, student.classArm]
    .filter(Boolean)
    .join(" - ");

  // Location options come from static data (see ~/lib/data/locations). Values
  // are names, matching how the backend stores nationality/state/lga. State and
  // LGA cascade off their parent; LGAs are Nigeria-only.
  const stateNames = values.nationality === "Nigeria" ? NIGERIA_STATES : [];

  // Keep the form in sync when the underlying record changes (e.g. after save).
  useEffect(() => {
    reset(studentToForm(student));
  }, [student, reset]);

  useEffect(() => {
    if (!visible) setIsEditing(false);
  }, [visible]);

  const handleCancel = () => {
    reset(studentToForm(student));
    setIsEditing(false);
  };

  const onSave = handleSubmit((data) => {
    // Full PUT: edited biodata + required fields preserved from the record.
    updateStudent.mutate(
      {
        firstName: student.firstName ?? "",
        lastName: student.lastName ?? "",
        gender: data.gender,
        dateOfBirth: data.dateOfBirth,
        admissionDate: data.admissionDate,
        currentSessionId: student.currentSessionId ?? "",
        currentTermId: student.currentTermId ?? "",
        schoolClassId: student.schoolClassId ?? "",
        classArmId: student.classArmId,
        status: student.statusRaw ?? "active",
        nationality: data.nationality,
        stateOfOrigin: data.stateOfOrigin,
        lgaOfOrigin: data.lgaOfOrigin,
        bloodGroup: data.bloodGroup,
        house: data.house,
        club: data.club,
        address: data.address,
        medicalInformation: data.medicalInformation,
        parentId: student.parentId,
      },
      { onSuccess: () => setIsEditing(false) },
    );
  });

  return (
    <BottomSheetModal
      visible={visible}
      title="Student information"
      description={`Profile and school information for ${student.fullName}`}
      onClose={onClose}
      footer={
        isEditing ? (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onPress={handleCancel}
              disabled={updateStudent.isPending}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onPress={onSave}
              loading={updateStudent.isPending}
            >
              Save changes
            </Button>
          </View>
        ) : (
          <Button onPress={() => setIsEditing(true)}>Edit</Button>
        )
      }
    >
      <InformationSection
        title="Biodata"
        description="Personal information and background."
      >
        {isEditing ? (
          <View className="gap-3">
            <SelectField
              control={control}
              name="gender"
              label="Gender"
              options={GENDER_OPTIONS}
              placeholder="Select gender"
            />
            <DateField
              control={control}
              name="dateOfBirth"
              label="Date of birth"
              dateOnly
            />
            <Select
              label="Nationality"
              placeholder="Select nationality"
              value={values.nationality}
              onValueChange={(value) => {
                setValue("nationality", value, { shouldDirty: true });
                setValue("stateOfOrigin", "", { shouldDirty: true });
                setValue("lgaOfOrigin", "", { shouldDirty: true });
              }}
              options={toNameOptions(COUNTRIES, values.nationality)}
            />
            <Select
              label="State of origin"
              placeholder="Select state"
              value={values.stateOfOrigin}
              onValueChange={(value) => {
                setValue("stateOfOrigin", value, { shouldDirty: true });
                setValue("lgaOfOrigin", "", { shouldDirty: true });
              }}
              options={toNameOptions(stateNames, values.stateOfOrigin)}
              disabled={values.nationality !== "Nigeria"}
            />
            <Select
              label="LGA of origin"
              placeholder="Select LGA"
              value={values.lgaOfOrigin}
              onValueChange={(value) =>
                setValue("lgaOfOrigin", value, { shouldDirty: true })
              }
              options={toNameOptions(
                lgasForState(values.stateOfOrigin),
                values.lgaOfOrigin,
              )}
              disabled={!values.stateOfOrigin}
            />
            <SelectField
              control={control}
              name="bloodGroup"
              label="Blood group"
              options={BLOOD_GROUP_OPTIONS}
              placeholder="Select blood group"
            />
          </View>
        ) : (
          <>
            <ProfileInfoRow
              label="Gender"
              value={values.gender}
              icon="male-female-outline"
            />
            <ProfileInfoRow
              label="Date of birth"
              value={formatDisplayDate(values.dateOfBirth)}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Nationality"
              value={values.nationality}
              icon="flag-outline"
            />
            <ProfileInfoRow
              label="State of origin"
              value={values.stateOfOrigin}
              icon="map-outline"
            />
            <ProfileInfoRow
              label="LGA of origin"
              value={values.lgaOfOrigin}
              icon="navigate-outline"
            />
            <ProfileInfoRow
              label="Blood group"
              value={values.bloodGroup}
              icon="water-outline"
            />
          </>
        )}
      </InformationSection>

      <View className="my-2 h-px bg-border" />

      <InformationSection
        title="Academic information"
        description="Current placement and admission details."
      >
        {isEditing ? (
          <View className="gap-3">
            <DateField
              control={control}
              name="admissionDate"
              label="Admission date"
              dateOnly
            />
            {/* Class, session, term and section are managed elsewhere and
                can't be changed from this sheet — shown read-only. */}
            <ProfileInfoRow
              label="Class"
              value={className}
              icon="school-outline"
            />
            <ProfileInfoRow
              label="Current session"
              value={values.session}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Current term"
              value={values.term}
              icon="book-outline"
            />
            <ProfileInfoRow
              label="Section"
              value={values.section}
              icon="grid-outline"
            />
            <FormField control={control} name="house" label="House" />
            <FormField control={control} name="club" label="Club" />
          </View>
        ) : (
          <>
            <ProfileInfoRow
              label="Admission date"
              value={formatDisplayDate(values.admissionDate)}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Class"
              value={className}
              icon="school-outline"
            />
            <ProfileInfoRow
              label="Current session"
              value={values.session}
              icon="calendar-outline"
            />
            <ProfileInfoRow
              label="Current term"
              value={values.term}
              icon="book-outline"
            />
            <ProfileInfoRow
              label="Section"
              value={values.section}
              icon="grid-outline"
            />
            <ProfileInfoRow
              label="House"
              value={values.house}
              icon="home-outline"
            />
            <ProfileInfoRow
              label="Club"
              value={values.club}
              icon="ribbon-outline"
            />
          </>
        )}
      </InformationSection>

      <View className="my-2 h-px bg-border" />

      <GuardianSection student={student} />

      <View className="my-2 h-px bg-border" />

      <InformationSection
        title="Address & care"
        description="Home address and medical information."
      >
        {isEditing ? (
          <View className="gap-3">
            <FormField
              control={control}
              name="address"
              label="Address"
              multiline
            />
            <FormField
              control={control}
              name="medicalInformation"
              label="Medical information"
              multiline
            />
          </View>
        ) : (
          <>
            <ProfileInfoRow
              label="Address"
              value={values.address}
              icon="location-outline"
            />
            <ProfileInfoRow
              label="Medical information"
              value={values.medicalInformation}
              icon="medkit-outline"
            />
          </>
        )}
      </InformationSection>
    </BottomSheetModal>
  );
}
