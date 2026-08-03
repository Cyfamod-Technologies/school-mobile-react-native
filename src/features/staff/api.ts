import { isAxiosError } from "axios";
import { axiosPrivate } from "~/lib/config/axios";
import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { DEMO_STAFF_DASHBOARD } from "./demo-data";
import {
  type StaffDashboard,
  type StaffProfile,
  type UpdateSchoolMediaParams,
} from "./types";

let demoProfile: StaffProfile = DEMO_STAFF_DASHBOARD.profile;

function appendImageFile(
  formData: FormData,
  field: string,
  uri: string,
  filenamePrefix: string,
) {
  const path = uri.split("?")[0];
  const extension = path.split(".").pop()?.toLowerCase() || "jpg";
  const mimeType = extension === "png" ? "image/png" : "image/jpeg";
  formData.append(field, {
    uri,
    name: `${filenamePrefix}.${extension}`,
    type: mimeType,
  } as unknown as Blob);
}

interface BackendStaff {
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  address?: string | null;
  gender?: string | null;
  qualifications?: string | null;
  employment_start_date?: string | null;
}

interface BackendAssignment {
  class?: { id: string; name?: string | null } | null;
  class_arm?: { id: string; name?: string | null } | null;
  class_section?: { id: string; name?: string | null } | null;
  session?: { id: string; name?: string | null } | null;
  term?: { id: string; name?: string | null } | null;
  subjects?: { id: string; name?: string | null }[];
  is_class_teacher?: boolean | null;
}

interface DashboardStats {
  classes?: number;
  subjects?: number;
  students?: number;
  total_students?: number;
  staff?: number;
  total_staff?: number;
  parents?: number;
  total_parents?: number;
}

interface DashboardResponse {
  teacher: BackendStaff;
  current_session?: { id: string; name?: string | null } | null;
  current_term?: { id: string; name?: string | null } | null;
  assignments: BackendAssignment[];
  stats: DashboardStats;
}

interface AdminUserResponse {
  student_count?: number;
  parent_count?: number;
  teacher_count?: number;
  user: {
    name?: string;
    email?: string;
    role?: string;
    school?: {
      name?: string;
      email?: string;
      phone?: string;
      address?: string;
      student_portal_link?: string;
      logo_url?: string;
      signature_url?: string;
      school_days_in_term?: number | string;
      separate_skill_categories_by_class?: boolean;
      separate_skills_by_class?: boolean;
      current_session?: { id?: string; name?: string };
      current_term?: { id?: string; name?: string };
    };
    stats?: DashboardStats;
  };
}

const buildAdminDashboard = (admin: AdminUserResponse): StaffDashboard => ({
  currentSessionId: admin.user.school?.current_session?.id ?? "",
  currentSession: admin.user.school?.current_session?.name ?? "Not set",
  currentTermId: admin.user.school?.current_term?.id ?? "",
  currentTerm: admin.user.school?.current_term?.name ?? "Not set",
  assignedClassesCount: 0,
  subjectsCount: 0,
  adminStats: {
    totalStudents:
      admin.student_count ??
      admin.user.stats?.total_students ??
      admin.user.stats?.students,
    totalStaff:
      admin.teacher_count ??
      admin.user.stats?.total_staff ??
      admin.user.stats?.staff,
    totalParents:
      admin.parent_count ??
      admin.user.stats?.total_parents ??
      admin.user.stats?.parents,
  },
  profile: {
    name: admin.user.name ?? "",
    email: admin.user.email ?? "",
    phone: admin.user.school?.phone ?? "",
    role: admin.user.role ?? "admin",
    address: admin.user.school?.address ?? "",
    schoolName: admin.user.school?.name ?? "",
    studentPortalLink: admin.user.school?.student_portal_link ?? "",
    schoolLogoUrl: admin.user.school?.logo_url,
    schoolSignatureUrl: admin.user.school?.signature_url,
    schoolDaysInTerm:
      admin.user.school?.school_days_in_term === undefined
        ? ""
        : String(admin.user.school.school_days_in_term),
    separateSkillCategoriesByClass:
      admin.user.school?.separate_skill_categories_by_class,
    separateSkillsByClass: admin.user.school?.separate_skills_by_class,
  },
  classes: [],
});

const buildTeacherDashboard = (data: DashboardResponse): StaffDashboard => {
  const firstAssignment = data.assignments[0];
  return {
    currentSessionId:
      data.current_session?.id ?? firstAssignment?.session?.id ?? "",
    currentSession:
      data.current_session?.name ?? firstAssignment?.session?.name ?? "Not set",
    currentTermId: data.current_term?.id ?? firstAssignment?.term?.id ?? "",
    currentTerm:
      data.current_term?.name ?? firstAssignment?.term?.name ?? "Not set",
    assignedClassesCount: data.stats.classes ?? data.assignments.length,
    subjectsCount:
      data.stats.subjects ??
      new Set(
        data.assignments.flatMap((assignment) =>
          (assignment.subjects ?? []).map((subject) => subject.id),
        ),
      ).size,
    adminStats: {
      totalStudents: data.stats.total_students ?? data.stats.students,
      totalStaff: data.stats.total_staff ?? data.stats.staff,
      totalParents: data.stats.total_parents ?? data.stats.parents,
    },
    profile: mapProfile(data.teacher),
    classes: data.assignments.map((assignment) => ({
      className: assignment.class?.name ?? "Unassigned class",
      arm: assignment.class_arm?.name ?? "",
      session: assignment.session?.name ?? "",
      subjects: (assignment.subjects ?? [])
        .map((subject) => subject.name ?? "")
        .filter(Boolean),
      classId: assignment.class?.id ?? "",
      classArmId: assignment.class_arm?.id ?? "",
      classSection: assignment.class_section?.name ?? undefined,
      isClassTeacher: assignment.is_class_teacher ?? false,
    })),
  };
};

const mapProfile = (staff: BackendStaff): StaffProfile => ({
  name: staff.full_name ?? "",
  email: staff.email ?? "",
  phone: staff.phone ?? "",
  role: staff.role ?? "staff",
  address: staff.address ?? "",
  gender: staff.gender ?? undefined,
  qualifications: staff.qualifications ?? undefined,
  employmentStartDate: staff.employment_start_date ?? undefined,
});

const profilePayload = (profile: StaffProfile) => ({
  full_name: profile.name,
  email: profile.email,
  phone: profile.phone,
  address: profile.address,
  gender: profile.gender?.toLowerCase(),
  qualifications: profile.qualifications,
  employment_start_date: profile.employmentStartDate,
});

const StaffService = {
  getDashboard: async (): Promise<StaffDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { ...DEMO_STAFF_DASHBOARD, profile: demoProfile };
    }

    let data: DashboardResponse;
    try {
      ({ data } =
        await axiosPrivate.get<DashboardResponse>("/staff/dashboard"));
    } catch (error) {
      if (
        !isAxiosError(error) ||
        ![403, 404].includes(error.response?.status ?? 0)
      ) {
        throw error;
      }
      const { data: admin } = await axiosPrivate.get<{
        student_count?: number;
        parent_count?: number;
        teacher_count?: number;
        user: {
          name?: string;
          email?: string;
          role?: string;
          school?: {
            name?: string;
            email?: string;
            phone?: string;
            address?: string;
            student_portal_link?: string;
            logo_url?: string;
            signature_url?: string;
            school_days_in_term?: number | string;
            separate_skill_categories_by_class?: boolean;
            separate_skills_by_class?: boolean;
            current_session?: { id?: string; name?: string };
            current_term?: { id?: string; name?: string };
          };
          stats?: DashboardStats;
        };
      }>("/user");
      return {
        currentSessionId: admin.user.school?.current_session?.id ?? "",
        currentSession: admin.user.school?.current_session?.name ?? "Not set",
        currentTermId: admin.user.school?.current_term?.id ?? "",
        currentTerm: admin.user.school?.current_term?.name ?? "Not set",
        assignedClassesCount: 0,
        subjectsCount: 0,
        adminStats: {
          totalStudents:
            admin.student_count ??
            admin.user.stats?.total_students ??
            admin.user.stats?.students,
          totalStaff:
            admin.teacher_count ??
            admin.user.stats?.total_staff ??
            admin.user.stats?.staff,
          totalParents:
            admin.parent_count ??
            admin.user.stats?.total_parents ??
            admin.user.stats?.parents,
        },
        profile: {
          name: admin.user.name ?? "",
          email: admin.user.email ?? "",
          phone: admin.user.school?.phone ?? "",
          role: admin.user.role ?? "admin",
          address: admin.user.school?.address ?? "",
          schoolName: admin.user.school?.name ?? "",
          studentPortalLink: admin.user.school?.student_portal_link ?? "",
          schoolLogoUrl: admin.user.school?.logo_url,
          schoolSignatureUrl: admin.user.school?.signature_url,
          schoolDaysInTerm:
            admin.user.school?.school_days_in_term === undefined
              ? ""
              : String(admin.user.school.school_days_in_term),
          separateSkillCategoriesByClass:
            admin.user.school?.separate_skill_categories_by_class,
          separateSkillsByClass: admin.user.school?.separate_skills_by_class,
        },
        classes: [],
      };
    }
    const firstAssignment = data.assignments[0];
    return {
      currentSessionId:
        data.current_session?.id ?? firstAssignment?.session?.id ?? "",
      currentSession:
        data.current_session?.name ??
        firstAssignment?.session?.name ??
        "Not set",
      currentTermId: data.current_term?.id ?? firstAssignment?.term?.id ?? "",
      currentTerm:
        data.current_term?.name ?? firstAssignment?.term?.name ?? "Not set",
      assignedClassesCount: data.stats.classes ?? data.assignments.length,
      subjectsCount:
        data.stats.subjects ??
        new Set(
          data.assignments.flatMap((assignment) =>
            (assignment.subjects ?? []).map((subject) => subject.id),
          ),
        ).size,
      adminStats: {
        totalStudents: data.stats.total_students ?? data.stats.students,
        totalStaff: data.stats.total_staff ?? data.stats.staff,
        totalParents: data.stats.total_parents ?? data.stats.parents,
      },
      profile: mapProfile(data.teacher),
      classes: data.assignments.map((assignment) => ({
        className: assignment.class?.name ?? "Unassigned class",
        arm: assignment.class_arm?.name ?? "",
        session: assignment.session?.name ?? "",
        subjects: (assignment.subjects ?? [])
          .map((subject) => subject.name ?? "")
          .filter(Boolean),
        classId: assignment.class?.id ?? "",
        classArmId: assignment.class_arm?.id ?? "",
        classSection: assignment.class_section?.name ?? undefined,
        isClassTeacher: assignment.is_class_teacher ?? false,
      })),
    };
  },

  // Staff accounts are trusted — profile edits apply immediately, unlike
  // the student/parent edit-request approval flow.
  updateProfile: async (data: StaffProfile): Promise<StaffProfile> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      demoProfile = data;
      return demoProfile;
    }

    try {
      const { data: response } = await axiosPrivate.put<{
        data: BackendStaff;
      }>("/staff/me", profilePayload(data));
      return mapProfile(response.data);
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
      const { data: response } = await axiosPrivate.put<{
        user: { name?: string; email?: string };
      }>("/user", {
        name: data.name,
        school_name: data.schoolName,
        email: data.email,
        phone: data.phone,
        address: data.address,
        student_portal_link: data.studentPortalLink,
        school_days_in_term: data.schoolDaysInTerm,
        separate_skill_categories_by_class: data.separateSkillCategoriesByClass,
        separate_skills_by_class: data.separateSkillsByClass,
      });
      return {
        ...data,
        name: response.user.name ?? data.name,
        email: response.user.email ?? data.email,
        role: "admin",
      };
    }
  },

  updateSchoolMedia: async ({
    kind,
    uri,
  }: UpdateSchoolMediaParams): Promise<StaffProfile> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      demoProfile = {
        ...demoProfile,
        ...(kind === "logo"
          ? { schoolLogoUrl: uri }
          : { schoolSignatureUrl: uri }),
      };
      return demoProfile;
    }

    const formData = new FormData();
    // Laravel often ignores multipart bodies on PUT; method-spoof via POST.
    formData.append("_method", "PUT");
    appendImageFile(
      formData,
      kind === "logo" ? "logo_url" : "signature_url",
      uri,
      `school-${kind}`,
    );

    await axiosPrivate.post("/user", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    return (await StaffService.getDashboard()).profile;
  },
};

export default StaffService;
