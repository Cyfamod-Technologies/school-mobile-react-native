import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { getToken } from "~/lib/secure-storage";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { DEMO_CHILD_DASHBOARDS, DEMO_STUDENT_DASHBOARD } from "./demo-data";
import type {
  StudentDashboard,
  StudentResultDownload,
  StudentSession,
} from "./types";

export interface ValidateResultParams {
  session: string;
  term: string;
  pin: string;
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

    const { data } = await axiosPrivate.get<{
      student: Record<string, unknown>;
    }>("/api/v1/student/profile");
    const student = data.student;
    const parent = student.parent as {
      name?: string;
      phone?: string;
      email?: string;
    } | null;
    const schoolClass = student.school_class as { name?: string } | null;
    const classArm = student.class_arm as { name?: string } | null;
    const session = student.current_session as { name?: string } | null;
    const term = student.current_term as { name?: string } | null;
    const subjects = (student.subjects as { name?: string }[]) ?? [];

    return {
      profile: {
        admissionNumber: String(student.admission_no ?? ""),
        fullName: [student.first_name, student.middle_name, student.last_name]
          .filter(Boolean)
          .join(" "),
        email: parent?.email ?? "",
        phone: "",
        address: String(student.address ?? ""),
        guardianName: parent?.name ?? "",
        guardianPhone: parent?.phone ?? "",
        profileImageUrl: student.photo_url
          ? String(student.photo_url)
          : undefined,
        session: session?.name ?? "",
        term: term?.name ?? "",
        class: schoolClass?.name ?? "",
        classArm: classArm?.name ?? "",
      },
      subjects: subjects.map((subject) => subject.name ?? "").filter(Boolean),
    };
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
      "/api/v1/student/sessions",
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
      };
    }

    await axiosPrivate.post("/api/v1/student/results/preview", {
      session_id: session,
      term_id: term,
      pin_code: pin,
    });
    return {
      fileName: `student-result-${session}-${term}.html`,
      sessionId: session,
      termId: term,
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
    const remoteUrl = `${baseUrl.replace(/\/$/, "")}/api/v1/student/results/download?${query}`;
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
