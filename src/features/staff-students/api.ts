import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { getApiErrorMessage } from "~/lib/utils/error-handler";
import { toDateInputValue } from "~/lib/utils/helpers";
import { axiosPrivate } from "~/lib/config/axios";
import { DEMO_STAFF_STUDENTS } from "./demo-data";
import type {
  StaffStudentDetail,
  StaffStudentFilters,
  StudentSkillRating,
  StudentSkillRatingFilters,
  StudentSkillType,
  SubmitStudentSkillRatingsPayload,
  TermSummary,
  TermSummaryFilters,
  UpdateParentPayload,
  UpdateStaffStudentPayload,
  UpdateTermSummaryPayload,
} from "./types";

interface BackendStudent {
  id: string;
  admission_no?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  admission_date?: string | null;
  nationality?: string | null;
  state_of_origin?: string | null;
  lga_of_origin?: string | null;
  medical_information?: string | null;
  house?: string | null;
  club?: string | null;
  photo_url?: string | null;
  status?: string | null;
  current_session_id?: string | null;
  current_term_id?: string | null;
  school_class_id?: string | null;
  class_arm_id?: string | null;
  parent_id?: string | null;
  school_class?: {
    id?: string | null;
    name?: string | null;
    subjects?: { name?: string }[];
  } | null;
  class_arm?: { id?: string | null; name?: string | null } | null;
  class_section?: { name?: string | null } | null;
  blood_group?: { name?: string | null } | null;
  session?: { name?: string | null } | null;
  term?: { name?: string | null } | null;
  current_session?: { name?: string | null } | null;
  current_term?: { name?: string | null } | null;
  parent?: {
    name?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    phone?: string | null;
    email?: string | null;
    user?: { email?: string | null } | null;
  } | null;
}

interface LaravelPage<T> {
  data: T[];
}

interface BackendSkillType {
  id: string;
  name?: string | null;
  skill_category_id?: string | null;
  category?: string | null;
}

interface BackendSkillRating {
  id: string;
  skill_type_id: string;
  rating_value: number | string;
  session_id: string;
  term_id: string;
}

interface BackendTermSummary {
  class_teacher_comment?: string | null;
  principal_comment?: string | null;
  class_teacher_comment_options?: string[] | null;
  principal_comment_options?: string[] | null;
  days_present?: number | null;
  days_absent?: number | null;
}

const fullName = (student: BackendStudent) =>
  [student.first_name, student.middle_name, student.last_name]
    .filter(Boolean)
    .join(" ");

const mapStudent = (student: BackendStudent): StaffStudentDetail => {
  const parentName =
    student.parent?.name ??
    [student.parent?.first_name, student.parent?.last_name]
      .filter(Boolean)
      .join(" ");
  return {
    id: student.id,
    admissionNumber: student.admission_no ?? "",
    fullName: fullName(student),
    class: student.school_class?.name ?? "",
    classArm: student.class_arm?.name ?? "",
    parentName: parentName || null,
    session:
      student.current_session?.name ?? student.session?.name ?? "Not set",
    term: student.current_term?.name ?? student.term?.name ?? undefined,
    status:
      student.status?.toLowerCase() === "inactive" ? "Inactive" : "Active",
    email:
      student.email ??
      student.parent?.user?.email ??
      student.parent?.email ??
      "",
    phone: student.phone ?? "",
    address: student.address ?? "",
    guardianName: parentName ?? "",
    guardianPhone: student.parent?.phone ?? "",
    parentPhone: student.parent?.phone ?? undefined,
    parentFirstName: student.parent?.first_name ?? undefined,
    parentLastName: student.parent?.last_name ?? undefined,
    parentEmail:
      student.parent?.user?.email ?? student.parent?.email ?? undefined,
    gender: student.gender ?? undefined,
    // Date-only: the API sends a full timestamp, but these seed a `DateField`
    // and are posted straight back from it.
    dateOfBirth: toDateInputValue(student.date_of_birth),
    admissionDate: toDateInputValue(student.admission_date),
    nationality: student.nationality ?? undefined,
    stateOfOrigin: student.state_of_origin ?? undefined,
    lgaOfOrigin: student.lga_of_origin ?? undefined,
    bloodGroup: student.blood_group?.name ?? undefined,
    medicalInformation: student.medical_information ?? undefined,
    section: student.class_section?.name ?? undefined,
    house: student.house ?? undefined,
    club: student.club ?? undefined,
    profileImageUrl: student.photo_url ?? undefined,
    subjects: student.school_class?.subjects
      ?.map((subject) => subject.name ?? "")
      .filter(Boolean),
    firstName: student.first_name ?? undefined,
    middleName: student.middle_name ?? undefined,
    lastName: student.last_name ?? undefined,
    currentSessionId: student.current_session_id ?? undefined,
    currentTermId: student.current_term_id ?? undefined,
    schoolClassId:
      student.school_class_id ?? student.school_class?.id ?? undefined,
    // The arm gates access to this student (see `useCanAccessStudentDetails`),
    // so read it from the FK or the embedded relation — whichever the endpoint
    // returned — rather than silently treating a present arm as absent.
    classArmId: student.class_arm_id ?? student.class_arm?.id ?? undefined,
    parentId: student.parent_id ?? undefined,
    statusRaw: student.status ?? undefined,
  };
};

const DEMO_SKILL_TYPES: StudentSkillType[] = [
  {
    id: "demo-skill-attentiveness",
    name: "Attentiveness",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-communication",
    name: "Communication Skills",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-handwriting",
    name: "Handwriting",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-honesty",
    name: "Honesty",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-neatness",
    name: "Neatness",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-perseverance",
    name: "Perseverance",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-politeness",
    name: "Politeness",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-promptness",
    name: "Promptness in completing work",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-punctuality",
    name: "Punctuality",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
  {
    id: "demo-skill-self-control",
    name: "Self Control",
    skillCategoryId: "demo-skill-category-behaviour",
    category: "Skills and Behaviour",
  },
];

const demoSkillRatings = new Map<string, StudentSkillRating>();

const skillRatingKey = (
  filters: StudentSkillRatingFilters,
  skillTypeId: string,
) =>
  [filters.studentId, filters.sessionId, filters.termId, skillTypeId].join("|");

const mapSkillType = (skillType: BackendSkillType): StudentSkillType => ({
  id: skillType.id,
  name: skillType.name ?? "Unnamed skill",
  skillCategoryId: skillType.skill_category_id ?? "",
  category: skillType.category ?? "Skills and Behaviour",
});

const mapSkillRating = (
  skillRating: BackendSkillRating,
): StudentSkillRating => ({
  id: skillRating.id,
  skillTypeId: skillRating.skill_type_id,
  ratingValue: Number(skillRating.rating_value),
  sessionId: skillRating.session_id,
  termId: skillRating.term_id,
});

const mapTermSummary = (summary: BackendTermSummary): TermSummary => ({
  classTeacherComment: summary.class_teacher_comment ?? "",
  principalComment: summary.principal_comment ?? "",
  classTeacherCommentOptions: summary.class_teacher_comment_options ?? [],
  principalCommentOptions: summary.principal_comment_options ?? [],
  daysPresent: summary.days_present ?? undefined,
  daysAbsent: summary.days_absent ?? undefined,
});

const demoTermSummaries = new Map<string, TermSummary>();

const termSummaryKey = (filters: TermSummaryFilters) =>
  [filters.studentId, filters.sessionId, filters.termId].join("|");

const StaffStudentService = {
  getStudents: async (
    filters: StaffStudentFilters,
  ): Promise<StaffStudentDetail[]> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const search = filters.search?.trim().toLowerCase();

      return DEMO_STAFF_STUDENTS.filter((student) => {
        if (search && !student.fullName.toLowerCase().includes(search)) {
          return false;
        }
        return true;
      });
    }

    const { data } = await axiosPrivate.get<LaravelPage<BackendStudent>>(
      "/students",
      {
        params: {
          search: filters.search,
          // `current_session_id`, not `session_id`. The backend treats them as
          // two different questions: `current_session_id` is a plain
          // `where current_session_id = ?` (who is enrolled now), while
          // `session_id` also pulls in anyone with a *result* row in that
          // session, and diverts `school_class_id`/`class_arm_id` into that
          // same OR branch so they stop filtering the roster. This is a
          // roster, so it wants the former — same as the web client's
          // Students page (`app/(app)/v14/all-students`).
          current_session_id: filters.sessionId,
          school_class_id: filters.classId,
          class_arm_id: filters.classArmId,
          per_page: 100,
        },
      },
    );
    return data.data.map(mapStudent);
  },

  /**
   * Deliberately unscoped: `StudentController@show` ignores query params
   * entirely, and the session/term it returns are `belongsTo` relations on
   * the student's own `current_session_id`/`current_term_id` columns — so
   * the record is already the current session's by construction.
   */
  getStudentDetail: async (
    studentId: string,
  ): Promise<StaffStudentDetail | null> => {
    if (isDemoModeEnabled) {
      await demoDelay(300);
      return (
        DEMO_STAFF_STUDENTS.find((student) => student.id === studentId) ?? null
      );
    }

    const { data } = await axiosPrivate.get<{ data: BackendStudent }>(
      `/students/${studentId}`,
    );
    return mapStudent(data.data);
  },

  getSkillTypes: async (studentId: string): Promise<StudentSkillType[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return DEMO_SKILL_TYPES;
    }

    const { data } = await axiosPrivate.get<{ data: BackendSkillType[] }>(
      `/students/${studentId}/skill-types`,
    );
    return data.data.map(mapSkillType);
  },

  getSkillRatings: async (
    filters: StudentSkillRatingFilters,
  ): Promise<StudentSkillRating[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return DEMO_SKILL_TYPES.map((skillType) =>
        demoSkillRatings.get(skillRatingKey(filters, skillType.id)),
      ).filter((rating): rating is StudentSkillRating => Boolean(rating));
    }

    const { data } = await axiosPrivate.get<{ data: BackendSkillRating[] }>(
      `/students/${filters.studentId}/skill-ratings`,
      {
        params: {
          session_id: filters.sessionId,
          term_id: filters.termId,
        },
      },
    );
    return data.data.map(mapSkillRating);
  },

  submitSkillRatings: async (
    payload: SubmitStudentSkillRatingsPayload,
  ): Promise<{ saved: number }> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      for (const rating of payload.ratings) {
        const key = skillRatingKey(payload, rating.skillTypeId);
        demoSkillRatings.set(key, {
          id: rating.ratingId ?? `demo-rating-${key}`,
          skillTypeId: rating.skillTypeId,
          ratingValue: rating.ratingValue,
          sessionId: payload.sessionId,
          termId: payload.termId,
        });
      }
      return { saved: payload.ratings.length };
    }

    const results = await Promise.allSettled(
      payload.ratings.map((rating) => {
        const body = {
          session_id: payload.sessionId,
          term_id: payload.termId,
          skill_type_id: rating.skillTypeId,
          rating_value: rating.ratingValue,
        };

        if (rating.ratingId) {
          return axiosPrivate.put(
            `/students/${payload.studentId}/skill-ratings/${rating.ratingId}`,
            body,
          );
        }

        return axiosPrivate.post(
          `/students/${payload.studentId}/skill-ratings`,
          body,
        );
      }),
    );

    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    const saved = results.length - failures.length;

    if (failures.length > 0) {
      const firstMessage = getApiErrorMessage(
        failures[0].reason,
        "One or more skill ratings could not be saved.",
      );

      throw new Error(
        saved > 0
          ? `Saved ${saved} of ${results.length} skill ratings. ${firstMessage}`
          : firstMessage,
      );
    }

    return { saved };
  },

  getTermSummary: async (filters: TermSummaryFilters): Promise<TermSummary> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return (
        demoTermSummaries.get(termSummaryKey(filters)) ?? {
          classTeacherComment: "",
          principalComment: "",
          classTeacherCommentOptions: [
            "Excellent term",
            "Showing steady improvement.",
            "Needs to improve",
          ],
          principalCommentOptions: [
            "A fine result",
            "Keep up the good work.",
            "Can do better",
          ],
        }
      );
    }

    const { data } = await axiosPrivate.get<{ data: BackendTermSummary }>(
      `/students/${filters.studentId}/term-summary`,
      {
        params: {
          session_id: filters.sessionId,
          term_id: filters.termId,
        },
      },
    );
    return mapTermSummary(data.data);
  },

  updateTermSummary: async (
    payload: UpdateTermSummaryPayload,
  ): Promise<TermSummary> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const key = termSummaryKey(payload);
      const existing = demoTermSummaries.get(key);
      const summary: TermSummary = {
        classTeacherComment:
          payload.classTeacherComment ?? existing?.classTeacherComment ?? "",
        principalComment:
          payload.principalComment ?? existing?.principalComment ?? "",
        classTeacherCommentOptions: existing?.classTeacherCommentOptions ?? [],
        principalCommentOptions: existing?.principalCommentOptions ?? [],
        daysPresent: payload.daysPresent ?? existing?.daysPresent,
        daysAbsent: payload.daysAbsent ?? existing?.daysAbsent,
      };
      demoTermSummaries.set(key, summary);
      return summary;
    }

    const { data } = await axiosPrivate.put<{ data: BackendTermSummary }>(
      `/students/${payload.studentId}/term-summary`,
      {
        session_id: payload.sessionId,
        term_id: payload.termId,
        ...(payload.classTeacherComment !== undefined
          ? { class_teacher_comment: payload.classTeacherComment }
          : {}),
        ...(payload.principalComment !== undefined
          ? { principal_comment: payload.principalComment }
          : {}),
        ...(payload.daysPresent !== undefined &&
        payload.daysAbsent !== undefined
          ? {
              days_present: payload.daysPresent,
              days_absent: payload.daysAbsent,
            }
          : {}),
      },
    );
    return mapTermSummary(data.data);
  },

  updateStudent: async (
    studentId: string,
    payload: UpdateStaffStudentPayload,
  ): Promise<StaffStudentDetail | null> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const student = DEMO_STAFF_STUDENTS.find((item) => item.id === studentId);
      if (!student) return null;
      Object.assign(student, {
        gender: payload.gender || undefined,
        dateOfBirth: payload.dateOfBirth || undefined,
        admissionDate: payload.admissionDate || undefined,
        nationality: payload.nationality || undefined,
        stateOfOrigin: payload.stateOfOrigin || undefined,
        lgaOfOrigin: payload.lgaOfOrigin || undefined,
        bloodGroup: payload.bloodGroup || undefined,
        house: payload.house || undefined,
        club: payload.club || undefined,
        address: payload.address,
        medicalInformation: payload.medicalInformation || undefined,
      } satisfies Partial<StaffStudentDetail>);
      return student;
    }

    // `PUT /students/{id}` is a full replace: send the edited biodata plus the
    // required fields preserved from the record (name, session/term/class,
    // status). `blood_group` is sent as a name (backend resolves the id).
    const { data } = await axiosPrivate.put<{ data: BackendStudent }>(
      `/students/${studentId}`,
      {
        first_name: payload.firstName,
        // Sent even when blank: this is a full replace, and the backend types
        // `middle_name` as `nullable` (not `sometimes`), so omitting it can
        // wipe a middle name the sheet never showed the user in the first
        // place. `null` is the explicit "no middle name" the column expects.
        middle_name: payload.middleName || null,
        last_name: payload.lastName,
        gender: payload.gender,
        date_of_birth: payload.dateOfBirth,
        admission_date: payload.admissionDate,
        current_session_id: payload.currentSessionId,
        current_term_id: payload.currentTermId,
        school_class_id: payload.schoolClassId,
        class_arm_id: payload.classArmId ?? null,
        status: payload.status,
        nationality: payload.nationality,
        state_of_origin: payload.stateOfOrigin,
        lga_of_origin: payload.lgaOfOrigin,
        blood_group: payload.bloodGroup,
        house: payload.house,
        club: payload.club,
        address: payload.address,
        medical_information: payload.medicalInformation,
        parent_id: payload.parentId ?? null,
      },
    );
    return mapStudent(data.data);
  },

  updateParent: async (
    parentId: string,
    payload: UpdateParentPayload,
  ): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const fullGuardianName =
        `${payload.firstName} ${payload.lastName}`.trim();
      for (const student of DEMO_STAFF_STUDENTS) {
        if (student.parentId !== parentId) continue;
        Object.assign(student, {
          parentFirstName: payload.firstName,
          parentLastName: payload.lastName,
          parentName: fullGuardianName,
          guardianName: fullGuardianName,
          parentPhone: payload.phone,
          guardianPhone: payload.phone,
          parentEmail: payload.email || undefined,
        } satisfies Partial<StaffStudentDetail>);
      }
      return;
    }

    // PUT /parents/{parent} — updates the SchoolParent record and its linked
    // user (name/email/phone). See ParentController@update on the backend.
    await axiosPrivate.put(`/parents/${parentId}`, {
      first_name: payload.firstName,
      last_name: payload.lastName,
      phone: payload.phone,
      email: payload.email || null,
    });
  },
};

export default StaffStudentService;
