import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { DEMO_STAFF_STUDENTS } from "~/features/staff-students/demo-data";
import { DEMO_ASSESSMENT_COMPONENTS } from "./demo-data";
import type {
  AssessmentComponent,
  ResultEntryFilters,
  ResultEntryStudent,
  SubmitResultsPayload,
} from "./types";

// No real backend for this yet — demo mode only. Once an endpoint exists,
// add the real axios call here (see src/features/auth/api.ts for the
// demo-branch pattern to follow).
const rosterKey = (filters: ResultEntryFilters, admissionNumber: string) =>
  [
    filters.session,
    filters.term,
    filters.class,
    filters.classArm,
    filters.subject,
    admissionNumber,
  ].join("|");

// In-memory: componentId -> score, keyed by roster row.
const demoScores = new Map<string, Record<string, number>>();

const AssessmentService = {
  getComponents: async (): Promise<AssessmentComponent[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return DEMO_ASSESSMENT_COMPONENTS;
    }

    throw new Error(
      "AssessmentService.getComponents: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },

  getRoster: async (
    filters: ResultEntryFilters,
  ): Promise<ResultEntryStudent[]> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return DEMO_STAFF_STUDENTS.filter(
        (student) =>
          student.class === filters.class &&
          student.classArm === filters.classArm,
      ).map((student) => ({
        admissionNumber: student.admissionNumber,
        fullName: student.fullName,
        class: student.class,
        classArm: student.classArm,
        status: student.status,
        scores:
          demoScores.get(rosterKey(filters, student.admissionNumber)) ?? {},
      }));
    }

    throw new Error(
      "AssessmentService.getRoster: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo data.",
    );
  },

  submitResults: async (
    payload: SubmitResultsPayload,
  ): Promise<{ saved: number }> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      for (const row of payload.results) {
        demoScores.set(rosterKey(payload, row.admissionNumber), row.scores);
      }
      return { saved: payload.results.length };
    }

    throw new Error(
      "AssessmentService.submitResults: no backend wired up yet. Enable EXPO_PUBLIC_DEMO_MODE to see demo behavior.",
    );
  },
};

export default AssessmentService;
