import { isAxiosError } from "axios";
import { axiosPrivate } from "~/lib/config/axios";
import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { isLocalImageUri } from "~/lib/utils/helpers";
import { DEMO_STAFF_DASHBOARD } from "./demo-data";
import {
  type StaffDashboard,
  type StaffProfile,
  type UpdateSchoolMediaParams,
} from "./types";

let demoProfile: StaffProfile = DEMO_STAFF_DASHBOARD.profile;

/**
 * Storage paths for uploaded photos are per-user and deterministic
 * (`appendImageFile` always uploads to the same filename), so a fresh
 * upload's `photo_url` string is often byte-identical to the previous one —
 * `Image`'s `{ uri }` prop wouldn't change and the new photo would never
 * re-fetch. Append a cache-busting param so it always looks like a new URI
 * right after an upload, without affecting the value written back to the
 * backend on a later save.
 */
function cacheBustedPhotoUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  return `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;
}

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
  photo_url?: string | null;
}

interface BackendAssignment {
  context_key?: string | null;
  class?: { id: string; name?: string | null } | null;
  class_arm?: { id: string; name?: string | null } | null;
  class_section?: { id: string; name?: string | null } | null;
  session?: { id: string; name?: string | null } | null;
  term?: { id: string; name?: string | null } | null;
  // `is_subject_teacher` distinguishes a subject this staff member actually
  // teaches from one merely folded in because they're the class teacher —
  // `TeacherAssignmentScope::summarizeAssignments` adds the class's entire
  // subject list to a class-teacher context with the flag `false`.
  subjects?: {
    id: string;
    name?: string | null;
    is_subject_teacher?: boolean | null;
  }[];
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
    photo_url?: string | null;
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

// Session/term fall back to "" rather than a display string like "Not set":
// callers need to tell "absent" from "present" — both to pick their own copy
// and because an empty term id gates result entry. Teachers get neither field
// from `/staff/dashboard`, so `useCurrentAcademicPeriod` backfills from
// `GET /school`.
const buildAdminDashboard = (admin: AdminUserResponse): StaffDashboard => ({
  currentSessionId: admin.user.school?.current_session?.id ?? "",
  currentSession: admin.user.school?.current_session?.name ?? "",
  currentTermId: admin.user.school?.current_term?.id ?? "",
  currentTerm: admin.user.school?.current_term?.name ?? "",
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
    photoUrl: admin.user.photo_url ?? undefined,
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
      data.current_session?.name ?? firstAssignment?.session?.name ?? "",
    currentTermId: data.current_term?.id ?? firstAssignment?.term?.id ?? "",
    currentTerm: data.current_term?.name ?? firstAssignment?.term?.name ?? "",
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
      // Falls back to the parts the backend builds the key from, so a payload
      // without `context_key` still yields something unique per assignment
      // rather than every row sharing "".
      contextKey:
        assignment.context_key ??
        [
          assignment.class?.id,
          assignment.class_arm?.id,
          assignment.class_section?.id,
          assignment.session?.id,
        ].join(":"),
      className: assignment.class?.name ?? "Unassigned class",
      arm: assignment.class_arm?.name ?? "",
      session: assignment.session?.name ?? "",
      sessionId: assignment.session?.id ?? "",
      subjects: (assignment.subjects ?? [])
        .map((subject) => subject.name ?? "")
        .filter(Boolean),
      // Only an explicit `false` demotes a subject to "listed but not taught".
      // A backend that omits the flag entirely is treated as "teaches it", so
      // an older API can't silently strip edit rights from every teacher.
      taughtSubjectIds: (assignment.subjects ?? [])
        .filter((subject) => subject.is_subject_teacher !== false)
        .map((subject) => subject.id)
        .filter(Boolean),
      classId: assignment.class?.id ?? "",
      classArmId: assignment.class_arm?.id ?? "",
      classSection: assignment.class_section?.name ?? undefined,
      classSectionId: assignment.class_section?.id ?? undefined,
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
  photoUrl: staff.photo_url ?? undefined,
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
      const { data: admin } =
        await axiosPrivate.get<AdminUserResponse>("/user");
      return buildAdminDashboard(admin);
    }
    return buildTeacherDashboard(data);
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
      let response: { data: BackendStaff };
      const isPhotoUpload = isLocalImageUri(data.photoUrl);
      if (isPhotoUpload) {
        const formData = new FormData();
        // Laravel often ignores multipart bodies on PUT; method-spoof via POST.
        formData.append("_method", "PUT");
        for (const [key, value] of Object.entries(profilePayload(data))) {
          if (value != null) formData.append(key, String(value));
        }
        appendImageFile(
          formData,
          "photo_url",
          data.photoUrl as string,
          "staff-photo",
        );
        ({ data: response } = await axiosPrivate.post("/staff/me", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        }));
      } else {
        ({ data: response } = await axiosPrivate.put(
          "/staff/me",
          profilePayload(data),
        ));
      }
      const profile = mapProfile(response.data);
      return isPhotoUpload
        ? { ...profile, photoUrl: cacheBustedPhotoUrl(profile.photoUrl) }
        : profile;
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;

      const adminFields = {
        name: data.name,
        school_name: data.schoolName,
        email: data.email,
        phone: data.phone,
        address: data.address,
        student_portal_link: data.studentPortalLink,
        school_days_in_term: data.schoolDaysInTerm,
        separate_skill_categories_by_class: data.separateSkillCategoriesByClass,
        separate_skills_by_class: data.separateSkillsByClass,
      };

      let response: {
        user: { name?: string; email?: string; photo_url?: string | null };
      };
      const isPhotoUpload = isLocalImageUri(data.photoUrl);
      if (isPhotoUpload) {
        const formData = new FormData();
        formData.append("_method", "PUT");
        for (const [key, value] of Object.entries(adminFields)) {
          if (value != null) formData.append(key, String(value));
        }
        appendImageFile(
          formData,
          "photo_url",
          data.photoUrl as string,
          "staff-photo",
        );
        ({ data: response } = await axiosPrivate.post("/user", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        }));
      } else {
        ({ data: response } = await axiosPrivate.put("/user", adminFields));
      }

      const photoUrl = response.user.photo_url ?? data.photoUrl;
      return {
        ...data,
        name: response.user.name ?? data.name,
        email: response.user.email ?? data.email,
        photoUrl: isPhotoUpload ? cacheBustedPhotoUrl(photoUrl) : photoUrl,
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
