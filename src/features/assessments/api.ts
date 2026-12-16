import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { DEMO_STAFF_STUDENTS } from "~/features/staff-students/demo-data";
import { DEMO_ASSESSMENT_COMPONENTS } from "./demo-data";
import type {
  AssessmentComponent,
  AssessmentComponentFilters,
  ResultEntryFilters,
  ResultEntryStudent,
  SubmitResultsPayload,
} from "./types";

const rosterKey = (filters: ResultEntryFilters, admissionNumber: string) =>
  [
    filters.sessionId,
    filters.termId,
    filters.classId,
    filters.classArmId,
    filters.subjectId,
    admissionNumber,
  ].join("|");

// In-memory: componentId -> score, keyed by roster row.
const demoScores = new Map<string, Record<string, number>>();
const CONTEXT_CLASS_NAMES: Record<string, string> = {
  "demo-class-p3": "Primary 3",
  "demo-class-ss1": "SS 1",
  "demo-class-ss2": "SS 2",
  "demo-class-ss3": "SS 3",
};
const CONTEXT_ARM_NAMES: Record<string, string> = {
  "demo-arm-main": "Main",
  "demo-arm-a": "A",
  "demo-arm-b": "B",
};

const AssessmentService = {
  getAssignedSubjectIds: async (
    sessionId: string,
    classId: string,
    classArmId: string,
  ): Promise<string[]> => {
    if (isDemoModeEnabled) {
      const { default: ReferenceDataService } =
        await import("~/features/reference-data/api");
      return (await ReferenceDataService.getSubjects()).map(
        (subject) => subject.id,
      );
    }
    const { data } = await axiosPrivate.get<{ data: string[] }>(
      "/results/assigned-subjects",
      {
        params: {
          session_id: sessionId,
          school_class_id: classId,
          class_arm_id: classArmId || undefined,
        },
      },
    );
    return data.data.map(String);
  },
  getComponents: async (
    filters: AssessmentComponentFilters,
  ): Promise<AssessmentComponent[]> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return DEMO_ASSESSMENT_COMPONENTS;
    }

    const { data } = await axiosPrivate.get<{
      data: {
        id: string;
        name: string;
        label?: string | null;
        weight: number | string;
      }[];
    }>("/settings/assessment-components", {
      params: {
        subject_id: filters.subjectId,
        session_id: filters.sessionId,
        term_id: filters.termId,
        per_page: 100,
      },
    });
    return data.data.map((component) => ({
      id: component.id,
      label: component.label ?? component.name,
      maxScore: Number(component.weight),
    }));
  },

  getRoster: async (
    filters: ResultEntryFilters,
  ): Promise<ResultEntryStudent[]> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const demoClass = CONTEXT_CLASS_NAMES[filters.classId];
      const demoArm = CONTEXT_ARM_NAMES[filters.classArmId];
      return DEMO_STAFF_STUDENTS.filter(
        (student) =>
          (!demoClass || student.class === demoClass) &&
          (!demoArm || student.classArm === demoArm),
      ).map((student) => ({
        id: student.id,
        admissionNumber: student.admissionNumber,
        fullName: student.fullName,
        class: student.class,
        classArm: student.classArm,
        classArmId: Object.entries(CONTEXT_ARM_NAMES).find(
          ([, name]) => name === student.classArm,
        )?.[0],
        status: student.status,
        scores:
          demoScores.get(rosterKey(filters, student.admissionNumber)) ?? {},
      }));
    }

    const [studentsResponse, resultsResponse] = await Promise.all([
      axiosPrivate.get<{
        data: Record<string, unknown>[];
      }>("/students", {
        params: {
          // Roster call — `current_session_id`/`current_term_id` keep this to
          // the class as it is enrolled now. `session_id` would widen it to
          // anyone holding a result row in the session and would stop
          // `school_class_id`/`class_arm_id` filtering (see
          // `StudentController@index`), so scores could be typed against
          // students who have since left the class.
          current_session_id: filters.sessionId,
          current_term_id: filters.termId,
          school_class_id: filters.classId,
          class_arm_id: filters.classArmId || undefined,
          per_page: 100,
        },
      }),
      axiosPrivate.get<{
        data: {
          student_id: string;
          assessment_component_id?: string | null;
          total_score?: number | string | null;
        }[];
      }>("/results", {
        // Results genuinely are session/term rows, so this one stays on
        // `session_id`/`term_id` — `ResultController@index` reads those.
        params: {
          session_id: filters.sessionId,
          term_id: filters.termId,
          school_class_id: filters.classId,
          class_arm_id: filters.classArmId || undefined,
          subject_id: filters.subjectId,
          per_page: 500,
        },
      }),
    ]);

    const scoresByStudent = new Map<string, Record<string, number>>();
    for (const result of resultsResponse.data.data) {
      if (!result.assessment_component_id || result.total_score == null)
        continue;
      const current = scoresByStudent.get(result.student_id) ?? {};
      current[result.assessment_component_id] = Number(result.total_score);
      scoresByStudent.set(result.student_id, current);
    }

    return studentsResponse.data.data.map((raw) => {
      const firstName = String(raw.first_name ?? "");
      const middleName = String(raw.middle_name ?? "");
      const lastName = String(raw.last_name ?? "");
      const schoolClass = raw.school_class as { name?: string } | null;
      const classArm = raw.class_arm as { id?: string; name?: string } | null;
      const id = String(raw.id);
      return {
        id,
        admissionNumber: String(raw.admission_no ?? ""),
        fullName: [firstName, middleName, lastName].filter(Boolean).join(" "),
        class: schoolClass?.name ?? "—",
        classArm: classArm?.name ?? "—",
        classArmId: String(raw.class_arm_id ?? classArm?.id ?? ""),
        status:
          String(raw.status).toLowerCase() === "inactive"
            ? "Inactive"
            : "Active",
        scores: scoresByStudent.get(id) ?? {},
      };
    });
  },

  submitResults: async (
    payload: SubmitResultsPayload,
  ): Promise<{ saved: number }> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      for (const row of payload.results) {
        const student = DEMO_STAFF_STUDENTS.find(
          (item) => item.id === row.studentId,
        );
        if (student)
          demoScores.set(
            rosterKey(payload, student.admissionNumber),
            Object.fromEntries(
              Object.entries(row.scores).filter(
                (entry): entry is [string, number] => entry[1] !== null,
              ),
            ),
          );
      }
      return { saved: payload.results.length };
    }

    const entries = payload.results.flatMap((row) =>
      Object.entries(row.scores).map(([assessmentComponentId, score]) => ({
        student_id: row.studentId,
        subject_id: payload.subjectId,
        assessment_component_id: assessmentComponentId,
        score,
      })),
    );
    if (entries.length === 0) return { saved: 0 };

    const { data } = await axiosPrivate.post<{
      meta?: { created?: number; updated?: number; total?: number };
      data?: unknown[];
    }>("/results/batch", {
      session_id: payload.sessionId,
      term_id: payload.termId,
      entries,
    });
    return {
      saved: data.meta?.total ?? data.data?.length ?? entries.length,
    };
  },
};

export default AssessmentService;
