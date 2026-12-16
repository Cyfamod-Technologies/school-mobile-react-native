export type SearchParams = {
  [key: string]: string | number | boolean | undefined;
};

/**
 * Factory for the common query-key shapes of a REST resource.
 * Add feature-specific keys alongside these as your app grows.
 *
 * Example:
 *   const KEYS = createQueryKeys("posts");
 *   KEYS.all              // ["posts"]
 *   KEYS.table({ page })  // ["posts", { page }]
 *   KEYS.byId("123")      // ["posts", "123"]
 */
const createQueryKeys = <T extends string>(entity: T) => ({
  all: [entity] as const,
  table: (searchParams?: SearchParams) => [entity, searchParams] as const,
  byId: (id: string) => [entity, id] as const,
});

export const QUERY_KEYS = {
  users: {
    me: (role: string) => ["me", role] as const,
    ...createQueryKeys("users"),
  },
  appVersion: {
    config: ["appVersion", "config"] as const,
  },
  staffDashboard: {
    root: ["staffDashboard"] as const,
  },
  studentDashboard: {
    root: ["studentDashboard"] as const,
    byChild: (admissionNumber?: string) =>
      ["studentDashboard", admissionNumber ?? "self"] as const,
  },
  studentSessions: {
    root: ["studentSessions"] as const,
  },
  studentParent: {
    root: ["studentParent"] as const,
  },
  studentReference: {
    countries: ["studentReference", "countries"] as const,
    states: (countryId?: string) =>
      ["studentReference", "states", countryId ?? "all"] as const,
    lgas: (stateId: string) => ["studentReference", "lgas", stateId] as const,
    bloodGroups: ["studentReference", "bloodGroups"] as const,
  },
  parentDashboard: {
    root: ["parentDashboard"] as const,
  },
  fees: {
    currentBill: (admissionNumber?: string) =>
      ["fees", "currentBill", admissionNumber ?? "self"] as const,
    billHistory: (admissionNumber?: string) =>
      ["fees", "billHistory", admissionNumber ?? "self"] as const,
    bill: (billId: string) => ["fees", "bill", billId] as const,
    payments: (admissionNumber?: string) =>
      ["fees", "payments", admissionNumber ?? "self"] as const,
  },
  editRequests: {
    byChild: (admissionNumber?: string) =>
      ["editRequests", admissionNumber ?? "self"] as const,
  },
  school: {
    branding: ["school", "branding"] as const,
    resultPageSettings: ["school", "resultPageSettings"] as const,
  },
  resultPins: {
    byStudent: (studentId: string) => ["resultPins", studentId] as const,
    /** The signed-in student's own PINs. Ids are uuids, so "self" can't clash. */
    mine: ["resultPins", "self"] as const,
  },
  notifications: {
    /** The signed-in student's own notification feed. `unreadOnly` splits the
     * full list from the unread-only list into separate cache entries, since
     * they're genuinely different result sets, not one filtered client-side. */
    mine: (unreadOnly: boolean) =>
      ["notifications", "self", unreadOnly] as const,
  },
  staffStudents: {
    ...createQueryKeys("staffStudents"),
    skillTypes: (studentId: string) =>
      ["staffStudents", "skillTypes", studentId] as const,
    skillRatings: (searchParams?: SearchParams) =>
      ["staffStudents", "skillRatings", searchParams] as const,
    termSummary: (searchParams?: SearchParams) =>
      ["staffStudents", "termSummary", searchParams] as const,
  },
  // Typed shapes rather than `SearchParams`: the whole context identifies the
  // register, and a key built from a loose bag is one typo away from two
  // screens reading different cache entries for the same class and date.
  attendance: {
    /** A class register for one date — see `useAttendanceRegister`. */
    register: (context: {
      date: string;
      sessionId: string;
      termId: string;
      classId: string;
      classArmId?: string;
      classSectionId?: string;
    }) => ["attendance", "register", context] as const,
    /** The signed-in student's own attendance for a session/term/month. */
    mine: (filters: { sessionId: string; termId: string; month: string }) =>
      ["attendance", "mine", filters] as const,
    /** A term's `daily`/`manual` entry mode — see `useAttendanceMode`. */
    mode: (context: { sessionId: string; termId: string }) =>
      ["attendance", "mode", context] as const,
  },
  resultEntry: {
    subjects: (sessionId: string, classId: string, classArmId: string) =>
      ["resultEntry", "subjects", sessionId, classId, classArmId] as const,
    components: (filters: {
      subjectId: string;
      sessionId: string;
      termId: string;
    }) => ["resultEntry", "components", filters] as const,
    roster: (searchParams?: SearchParams) =>
      ["resultEntry", "roster", searchParams] as const,
  },
  assignments: {
    all: ["assignments"] as const,
    teacherOptions: ["assignments", "teacherOptions"] as const,
    teacherList: (filter: string) =>
      ["assignments", "teacherList", filter] as const,
    studentList: (admissionNumber: string | undefined, filter: string) =>
      [
        "assignments",
        "studentList",
        admissionNumber ?? "self",
        filter,
      ] as const,
    studentDetail: (
      admissionNumber: string | undefined,
      assignmentId: string,
    ) =>
      [
        "assignments",
        "studentDetail",
        admissionNumber ?? "self",
        assignmentId,
      ] as const,
    detail: (assignmentId: string) =>
      ["assignments", "detail", assignmentId] as const,
    submissions: (assignmentId: string) =>
      ["assignments", "submissions", assignmentId] as const,
    submission: (assignmentId: string, submissionId: string) =>
      ["assignments", "submissions", assignmentId, submissionId] as const,
  },
  reference: {
    sessions: ["reference", "sessions"] as const,
    terms: (sessionId: string) => ["reference", "terms", sessionId] as const,
    classes: ["reference", "classes"] as const,
    arms: (classId: string) => ["reference", "arms", classId] as const,
    subjects: ["reference", "subjects"] as const,
    gradingScales: ["reference", "gradingScales"] as const,
  },
};
