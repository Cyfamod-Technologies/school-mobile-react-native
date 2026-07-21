import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { DEMO_STAFF_STUDENTS } from "./demo-data";
import type {
  StaffStudentDetail,
  StaffStudentFilters,
  StudentSkillRating,
  StudentSkillRatingFilters,
  StudentSkillType,
  SubmitStudentSkillRatingsPayload,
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
  school_class?: {
    name?: string | null;
    subjects?: { name?: string }[];
  } | null;
  class_arm?: { name?: string | null } | null;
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
    email: student.email ?? student.parent?.email ?? "",
    phone: student.phone ?? "",
    address: student.address ?? "",
    guardianName: parentName ?? "",
    guardianPhone: student.parent?.phone ?? "",
    parentPhone: student.parent?.phone ?? undefined,
    gender: student.gender ?? undefined,
    dateOfBirth: student.date_of_birth ?? undefined,
    admissionDate: student.admission_date ?? undefined,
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
  [
    filters.studentId,
    filters.sessionId,
    filters.termId,
    skillTypeId,
  ].join("|");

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
          session_id: filters.sessionId,
          school_class_id: filters.classId,
          class_arm_id: filters.classArmId,
          per_page: 100,
        },
      },
    );
    return data.data.map(mapStudent);
  },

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

    await Promise.all(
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

    return { saved: payload.ratings.length };
  },
};

export default StaffStudentService;
