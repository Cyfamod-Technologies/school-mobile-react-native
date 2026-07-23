import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { getToken } from "~/lib/secure-storage";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { DEMO_CHILD_DASHBOARDS, DEMO_STUDENT_DASHBOARD } from "./demo-data";
import type {
  StudentBloodGroup,
  StudentCountry,
  StudentDashboard,
  StudentLga,
  StudentParent,
  StudentResultDownload,
  StudentSession,
  StudentState,
  UpdateStudentProfileParams,
} from "./types";

export interface ValidateResultParams {
  session: string;
  term: string;
  pin: string;
}

interface BackendParent {
  id: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
}

interface BackendStudent {
  admission_no?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  address?: string | null;
  photo_url?: string | null;
  parent?: BackendParent | null;
  current_session?: { name?: string | null } | null;
  current_term?: { name?: string | null } | null;
  school_class?: { name?: string | null } | null;
  class_arm?: { name?: string | null } | null;
  subjects?: { name?: string | null }[];
  date_of_birth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  state_of_origin?: string | null;
  lga_of_origin?: string | null;
  blood_group_id?: string | null;
  blood_group?: { id?: string | null; name?: string | null } | null;
  school?: { name?: string | null; logo_url?: string | null } | null;
}

interface UpdateParentPayload {
  firstName: string;
  middleName?: string;
  lastName: string;
  phone: string;
  email?: string;
}

interface BackendSubjectResult {
  subject?: string | null;
  components?: {
    id: string;
    label?: string | null;
    score?: number | string | null;
  }[];
  total?: number | string | null;
}

function mapStudentDashboard(student: BackendStudent): StudentDashboard {
  const parent = student.parent;

  return {
    profile: {
      admissionNumber: student.admission_no ?? "",
      fullName: [student.first_name, student.middle_name, student.last_name]
        .filter(Boolean)
        .join(" "),
      // Students do not have phone/email fields in the current API. These
      // contact values belong to their linked parent/guardian.
      email: parent?.email ?? "",
      phone: "",
      address: student.address ?? "",
      guardianName:
        parent?.name ??
        [parent?.first_name, parent?.middle_name, parent?.last_name]
          .filter(Boolean)
          .join(" "),
      guardianPhone: parent?.phone ?? "",
      profileImageUrl: student.photo_url ?? undefined,
      session: student.current_session?.name ?? "",
      term: student.current_term?.name ?? "",
      class: student.school_class?.name ?? "",
      classArm: student.class_arm?.name ?? "",
      dateOfBirth: student.date_of_birth ?? "",
      gender: student.gender ?? "",
      nationality: student.nationality ?? "",
      stateOfOrigin: student.state_of_origin ?? "",
      lgaOfOrigin: student.lga_of_origin ?? "",
      bloodGroupId: student.blood_group_id ?? student.blood_group?.id ?? "",
      schoolName: student.school?.name ?? "",
      schoolLogoUrl: student.school?.logo_url ?? undefined,
    },
    subjects: (student.subjects ?? [])
      .map((subject) => subject.name ?? "")
      .filter(Boolean),
  };
}

function splitName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? "";
  const lastName =
    parts.length > 1 ? (parts[parts.length - 1] ?? "") : firstName;
  const middleName = parts.length > 2 ? parts.slice(1, -1).join(" ") : "";

  return { firstName, middleName, lastName };
}

function isLocalImage(uri?: string): uri is string {
  return Boolean(uri && /^(file|content|ph):/i.test(uri));
}

function toStudentParent(parent: BackendParent): StudentParent {
  return {
    id: parent.id,
    firstName: parent.first_name ?? "",
    middleName: parent.middle_name ?? undefined,
    lastName: parent.last_name ?? "",
    phone: parent.phone ?? "",
    email: parent.email ?? undefined,
  };
}

const StudentService = {
  /**
   * `admissionNumber` is only passed when a parent is viewing a specific
   * child; a logged-in student always fetches their own dashboard.
   */
  getDashboard: async (admissionNumber?: string): Promise<StudentDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      if (admissionNumber) {
        return DEMO_CHILD_DASHBOARDS[admissionNumber] ?? DEMO_STUDENT_DASHBOARD;
      }
      return DEMO_STUDENT_DASHBOARD;
    }

    if (admissionNumber) {
      throw new Error(
        "Parent child access is not available on the server yet.",
      );
    }

    const { data } = await axiosPrivate.get<{ student: BackendStudent }>(
      "/student/profile",
    );
    return mapStudentDashboard(data.student);
  },

  getParent: async (): Promise<StudentParent | null> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      const profile = DEMO_STUDENT_DASHBOARD.profile;
      const name = splitName(profile.guardianName);
      return {
        id: "demo-parent",
        firstName: name.firstName,
        middleName: name.middleName || undefined,
        lastName: name.lastName,
        phone: profile.guardianPhone,
        email: profile.email,
      };
    }

    const { data } = await axiosPrivate.get<{
      parent: BackendParent | null;
    }>("/student/parent");
    return data.parent ? toStudentParent(data.parent) : null;
  },

  updateParent: async (
    payload: UpdateParentPayload,
  ): Promise<StudentParent> => {
    if (isDemoModeEnabled) {
      await demoDelay(250);
      return {
        id: "demo-parent",
        firstName: payload.firstName,
        middleName: payload.middleName,
        lastName: payload.lastName,
        phone: payload.phone,
        email: payload.email,
      };
    }

    const { data } = await axiosPrivate.post<{ parent: BackendParent }>(
      "/student/parent",
      {
        first_name: payload.firstName,
        middle_name: payload.middleName || null,
        last_name: payload.lastName,
        phone: payload.phone,
        email: payload.email || null,
      },
    );
    return toStudentParent(data.parent);
  },

  updateProfile: async ({
    current,
    changes,
  }: UpdateStudentProfileParams): Promise<StudentDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay(300);
      return {
        ...DEMO_STUDENT_DASHBOARD,
        profile: { ...current, ...changes },
      };
    }

    const next = { ...current, ...changes };
    const studentChanged = [
      "fullName",
      "address",
      "profileImageUrl",
      "dateOfBirth",
      "gender",
      "nationality",
      "stateOfOrigin",
      "lgaOfOrigin",
      "bloodGroupId",
    ].some((key) => key in changes);
    const parentChanged = ["guardianName", "guardianPhone", "email"].some(
      (key) => key in changes,
    );
    const requests: Promise<unknown>[] = [];

    if (studentChanged) {
      const name = splitName(next.fullName);
      const payload = {
        first_name: name.firstName,
        middle_name: name.middleName || null,
        last_name: name.lastName,
        address: next.address || null,
        date_of_birth: next.dateOfBirth || null,
        gender: next.gender || null,
        nationality: next.nationality || null,
        state_of_origin: next.stateOfOrigin || null,
        lga_of_origin: next.lgaOfOrigin || null,
        blood_group_id: next.bloodGroupId || null,
      };

      if (isLocalImage(changes.profileImageUrl)) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          formData.append(key, value ?? "");
        });
        const path = changes.profileImageUrl.split("?")[0];
        const extension = path.split(".").pop()?.toLowerCase() || "jpg";
        const mimeType = extension === "png" ? "image/png" : "image/jpeg";
        formData.append("photo_url", {
          uri: changes.profileImageUrl,
          name: `student-profile.${extension}`,
          type: mimeType,
        } as unknown as Blob);
        requests.push(
          axiosPrivate.post("/student/profile/update", formData, {
            headers: { "Content-Type": "multipart/form-data" },
          }),
        );
      } else {
        requests.push(axiosPrivate.post("/student/profile/update", payload));
      }
    }

    if (parentChanged) {
      if (!next.guardianName.trim() || !next.guardianPhone.trim()) {
        throw new Error(
          "Guardian name and phone are required to update guardian details.",
        );
      }
      const name = splitName(next.guardianName);
      requests.push(
        StudentService.updateParent({
          firstName: name.firstName,
          middleName: name.middleName || undefined,
          lastName: name.lastName,
          phone: next.guardianPhone,
          email: next.email || undefined,
        }),
      );
    }

    await Promise.all(requests);
    return StudentService.getDashboard();
  },

  getSessions: async (): Promise<StudentSession[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return [
        {
          id: "demo-session-2024",
          name: "2024/2025",
          terms: [
            { id: "demo-term-1", name: "1st" },
            { id: "demo-term-2", name: "2nd" },
            { id: "demo-term-3", name: "3rd" },
          ],
        },
      ];
    }
    const { data } = await axiosPrivate.get<{ data: StudentSession[] }>(
      "/student/sessions",
    );
    return data.data;
  },

  getCountries: async (): Promise<StudentCountry[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{ data: StudentCountry[] }>(
      "/student/locations/countries",
    );
    return data.data;
  },

  getStates: async (countryId?: string): Promise<StudentState[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{
      data: {
        id: string;
        country_id: string;
        name: string;
        code: string;
      }[];
    }>("/student/locations/states", {
      params: countryId ? { country_id: countryId } : undefined,
    });
    return data.data.map((state) => ({
      id: state.id,
      countryId: state.country_id,
      name: state.name,
      code: state.code,
    }));
  },

  getLgas: async (stateId: string): Promise<StudentLga[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{
      data: { id: string; state_id: string; name: string }[];
    }>(`/student/locations/states/${stateId}/lgas`);
    return data.data.map((lga) => ({
      id: lga.id,
      stateId: lga.state_id,
      name: lga.name,
    }));
  },

  getBloodGroups: async (): Promise<StudentBloodGroup[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{ data: StudentBloodGroup[] }>(
      "/student/locations/blood-groups",
    );
    return data.data;
  },

  validateResult: async ({
    session,
    term,
    pin,
  }: ValidateResultParams): Promise<StudentResultDownload> => {
    if (isDemoModeEnabled) {
      await demoDelay(450);

      if (!session || !term || pin.trim().length < 4) {
        throw new Error("Enter a valid session, term, and result PIN.");
      }

      return {
        fileName: `aisha-abdullahi-${session}-${term}-result.pdf`,
        sessionId: session,
        termId: term,
        results: [
          {
            subject: "Mathematics",
            components: [
              { id: "demo-ca", label: "CA", score: 28 },
              { id: "demo-exam", label: "Exam", score: 62 },
            ],
            total: 90,
          },
          {
            subject: "English Language",
            components: [
              { id: "demo-ca-english", label: "CA", score: 25 },
              { id: "demo-exam-english", label: "Exam", score: 58 },
            ],
            total: 83,
          },
        ],
      };
    }

    const { data } = await axiosPrivate.post<{
      results: BackendSubjectResult[];
    }>("/student/results/preview", {
      session_id: session,
      term_id: term,
      pin_code: pin,
    });
    return {
      fileName: `student-result-${session}-${term}.html`,
      sessionId: session,
      termId: term,
      results: (data.results ?? []).map((result) => ({
        subject: result.subject ?? "Subject",
        components: (result.components ?? []).map((component) => ({
          id: component.id,
          label: component.label ?? "Score",
          score: component.score ?? null,
        })),
        total: result.total ?? null,
      })),
    };
  },

  downloadResult: async (
    result: StudentResultDownload,
  ): Promise<StudentResultDownload> => {
    if (isDemoModeEnabled) {
      await demoDelay(450);
      return result;
    }

    const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
    if (!baseUrl || !FileSystem.cacheDirectory) {
      throw new Error("The API URL or device cache is unavailable.");
    }
    const token = await getToken();
    if (!token) throw new Error("You must sign in before downloading results.");

    const query = new URLSearchParams({
      session_id: result.sessionId,
      term_id: result.termId,
    });
    const remoteUrl = `${baseUrl.replace(/\/$/, "")}/student/results/download?${query}`;
    const localUri = `${FileSystem.cacheDirectory}${result.fileName}`;
    const downloaded = await FileSystem.downloadAsync(remoteUrl, localUri, {
      headers: { Authorization: `Bearer ${token}`, Accept: "text/html" },
    });
    if (downloaded.status < 200 || downloaded.status >= 300) {
      throw new Error(`Result download failed (${downloaded.status}).`);
    }
    if (!(await Sharing.isAvailableAsync())) {
      throw new Error(
        "Sharing downloaded files is not available on this device.",
      );
    }
    await Sharing.shareAsync(downloaded.uri, {
      mimeType: "text/html",
      dialogTitle: "Save or share result slip",
    });
    return { ...result, localUri: downloaded.uri };
  },
};

export default StudentService;
