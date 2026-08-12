import type {
  AttendanceRosterStudent,
  AttendanceStatus,
  StudentAttendanceFilters,
  StudentAttendanceHistory,
} from "./types";
import { shiftMonth } from "./utils";

export const DEMO_ATTENDANCE_ROSTER: AttendanceRosterStudent[] = [
  {
    id: "demo-student-1",
    fullName: "Ada Chinelo Obi",
    admissionNumber: "CYF/2024/001",
    savedStatus: "present",
  },
  {
    id: "demo-student-2",
    fullName: "Emeka Daniel Okafor",
    admissionNumber: "CYF/2024/002",
    savedStatus: "absent",
  },
  {
    // Marked late elsewhere: the register shows the status but offers only
    // present/absent to change it — the case worth seeing in demo mode.
    id: "demo-student-3",
    fullName: "Zainab Amina Bello",
    admissionNumber: "CYF/2024/003",
    savedStatus: "late",
  },
  {
    id: "demo-student-4",
    fullName: "Tunde Ayodeji Balogun",
    admissionNumber: "CYF/2024/004",
  },
];

const DEMO_MONTH_PATTERN: Record<number, AttendanceStatus> = {
  2: "present",
  3: "present",
  4: "absent",
  5: "present",
  6: "late",
  9: "present",
  10: "present",
  11: "excused",
  12: "present",
  13: "present",
  16: "present",
  17: "absent",
  18: "present",
  19: "present",
  20: "present",
};

/** Builds a month of plausible records so the calendar has something to draw. */
export const DEMO_ATTENDANCE_HISTORY = (
  filters: StudentAttendanceFilters,
): StudentAttendanceHistory => {
  const days = Object.entries(DEMO_MONTH_PATTERN).map(([day, status]) => ({
    id: `demo-attendance-${filters.month}-${day}`,
    date: `${filters.month}-${day.padStart(2, "0")}`,
    status,
  }));

  const count = (status: AttendanceStatus) =>
    days.filter((day) => day.status === status).length;

  const present = count("present");
  const absent = count("absent");
  const late = count("late");
  const excused = count("excused");
  const recordedDays = present + absent + late + excused;

  return {
    session: { id: filters.sessionId, name: "2024/2025" },
    term: {
      id: filters.termId,
      name: "3rd",
      startDate: `${shiftMonth(filters.month, -1)}-01`,
      endDate: `${shiftMonth(filters.month, 1)}-28`,
    },
    month: filters.month,
    summary: {
      present,
      absent,
      late,
      excused,
      recordedDays,
      // Mirrors the server's formula, which counts late as attended.
      percentage:
        recordedDays > 0
          ? Math.round(((present + late) / recordedDays) * 10000) / 100
          : 0,
    },
    days,
  };
};
