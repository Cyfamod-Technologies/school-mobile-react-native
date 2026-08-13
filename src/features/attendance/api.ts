import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { DEMO_ATTENDANCE_HISTORY, DEMO_ATTENDANCE_ROSTER } from "./demo-data";
import type {
  AttendanceContext,
  AttendanceEntryMode,
  AttendanceModeInfo,
  AttendanceRosterStudent,
  AttendanceStatus,
  SaveAttendanceParams,
  StudentAttendanceFilters,
  StudentAttendanceHistory,
} from "./types";

interface LaravelPage<T> {
  data: T[];
}

interface BackendRosterStudent {
  id: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  admission_no?: string | null;
}

interface BackendAttendanceRecord {
  id: string;
  date?: string | null;
  status?: AttendanceStatus | null;
  student?: { id: string; admission_no?: string | null } | null;
}

interface BackendStudentAttendanceHistory {
  session?: { id?: string | null; name?: string | null } | null;
  term?: {
    id?: string | null;
    name?: string | null;
    start_date?: string | null;
    end_date?: string | null;
  } | null;
  month?: string | null;
  attendance_entry_mode?: AttendanceEntryMode | null;
  summary_scope?: "term" | "month" | null;
  summary?: {
    present?: number;
    absent?: number;
    late?: number;
    excused?: number;
    recorded_days?: number;
    percentage?: number;
  } | null;
  days?: {
    id: string;
    date?: string | null;
    status?: AttendanceStatus | null;
  }[];
}

interface BackendAttendanceMode {
  session_id: string;
  term_id: string;
  attendance_entry_mode?: AttendanceEntryMode | null;
}

const fullName = (student: BackendRosterStudent) =>
  [student.first_name, student.middle_name, student.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

/**
 * Drops empty ids so an assignment covering a whole class doesn't send
 * `class_arm_id=` — the backend's `filled()` checks would treat an empty
 * string as a filter and match nothing.
 */
const contextParams = (context: AttendanceContext) => ({
  session_id: context.sessionId,
  term_id: context.termId,
  school_class_id: context.classId,
  class_arm_id: context.classArmId || undefined,
  class_section_id: context.classSectionId || undefined,
});

const AttendanceService = {
  /**
   * The class register for one day: the active roster, with any attendance
   * already recorded for that date merged in.
   *
   * Two requests rather than one because the backend has no combined
   * endpoint — `/students` is the source of truth for *who* is in the class
   * (a student with no record yet must still appear), and
   * `/attendance/students` only knows about days already marked.
   *
   * The roster is filtered on `current_session_id`, never `session_id`:
   * the latter also matches anyone holding a *result* row in the session and
   * diverts the class/arm filters into that same OR branch, so a class
   * filter silently stops narrowing. Same rule as the Students screen.
   */
  getRegister: async (
    context: AttendanceContext,
  ): Promise<AttendanceRosterStudent[]> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return DEMO_ATTENDANCE_ROSTER;
    }

    const [students, attendance] = await Promise.all([
      axiosPrivate.get<LaravelPage<BackendRosterStudent>>("/students", {
        params: {
          per_page: 500,
          current_session_id: context.sessionId,
          current_term_id: context.termId,
          school_class_id: context.classId,
          class_arm_id: context.classArmId || undefined,
          class_section_id: context.classSectionId || undefined,
          status: "active",
          sortBy: "first_name",
        },
      }),
      axiosPrivate.get<LaravelPage<BackendAttendanceRecord>>(
        "/attendance/students",
        {
          params: {
            date: context.date,
            per_page: 200,
            ...contextParams(context),
          },
        },
      ),
    ]);

    const recorded = new Map<string, AttendanceStatus>();
    for (const record of attendance.data.data) {
      const studentId = record.student?.id;
      if (studentId && record.status) {
        recorded.set(String(studentId), record.status);
      }
    }

    return students.data.data.map((student) => ({
      id: String(student.id),
      fullName: fullName(student) || "Unnamed student",
      admissionNumber: student.admission_no ?? "",
      savedStatus: recorded.get(String(student.id)),
    }));
  },

  /**
   * Records one student's status. The endpoint takes a batch, but the
   * register saves per row as it's tapped, so each call carries a single
   * entry.
   *
   * Safe to call repeatedly for the same student and date: the backend
   * `updateOrCreate`s on (student_id, date), so a correction updates the
   * existing row instead of adding a second one.
   */
  saveAttendance: async ({
    studentId,
    status,
    ...context
  }: SaveAttendanceParams): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(300);
      return;
    }

    await axiosPrivate.post("/attendance/students", {
      date: context.date,
      ...contextParams(context),
      // Explicitly null rather than omitted, matching the web client's payload.
      class_arm_id: context.classArmId || null,
      class_section_id: context.classSectionId || null,
      entries: [{ student_id: studentId, status }],
    });
  },

  /**
   * The signed-in student's own attendance. `summary` covers the whole term,
   * `days` only the requested month — see `StudentAttendanceHistory`.
   */
  getMyAttendance: async (
    filters: StudentAttendanceFilters,
  ): Promise<StudentAttendanceHistory> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return DEMO_ATTENDANCE_HISTORY(filters);
    }

    const { data } = await axiosPrivate.get<BackendStudentAttendanceHistory>(
      "/student/attendance",
      {
        params: {
          session_id: filters.sessionId,
          term_id: filters.termId,
          month: filters.month,
        },
      },
    );

    return {
      session: {
        id: data.session?.id ?? filters.sessionId,
        name: data.session?.name ?? "",
      },
      term: {
        id: data.term?.id ?? filters.termId,
        name: data.term?.name ?? "",
        startDate: data.term?.start_date ?? undefined,
        endDate: data.term?.end_date ?? undefined,
      },
      month: data.month ?? filters.month,
      // Absent on an older API build, in which case there is no manual mode
      // to speak of yet — default to the register this feature always had.
      attendanceEntryMode: data.attendance_entry_mode ?? "daily",
      summaryScope: data.summary_scope ?? "month",
      summary: {
        present: data.summary?.present ?? 0,
        absent: data.summary?.absent ?? 0,
        late: data.summary?.late ?? 0,
        excused: data.summary?.excused ?? 0,
        recordedDays: data.summary?.recorded_days ?? 0,
        percentage: data.summary?.percentage ?? 0,
      },
      days: (data.days ?? [])
        .filter((day) => !!day.date && !!day.status)
        .map((day) => ({
          id: day.id,
          date: day.date as string,
          status: day.status as AttendanceStatus,
        })),
    };
  },

  /**
   * A fresher read of a term's attendance mode than whatever `GET /school`
   * cached — a page open when an admin flips the setting would otherwise
   * never notice.
   */
  getMode: async (params: {
    sessionId: string;
    termId: string;
  }): Promise<AttendanceModeInfo> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return {
        sessionId: params.sessionId,
        termId: params.termId,
        attendanceEntryMode: "daily",
      };
    }

    const { data } = await axiosPrivate.get<{ data: BackendAttendanceMode }>(
      "/attendance/mode",
      { params: { session_id: params.sessionId, term_id: params.termId } },
    );

    return {
      sessionId: data.data.session_id,
      termId: data.data.term_id,
      attendanceEntryMode: data.data.attendance_entry_mode ?? "daily",
    };
  },
};

export default AttendanceService;
