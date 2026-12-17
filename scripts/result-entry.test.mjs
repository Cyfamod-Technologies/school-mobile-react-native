import assert from "node:assert/strict";
import test from "node:test";
import { parseScoreEntry } from "../src/features/assessments/score-entry.ts";
import {
  resultEntryClasses,
  resultEntrySubjects,
} from "../src/features/assessments/subject-options.ts";

const components = [
  { id: "ca", label: "CA", maxScore: 40 },
  { id: "exam", label: "Exam", maxScore: 60 },
];
test("clears blank scores while retaining zero and other marks", () => {
  assert.deepEqual(parseScoreEntry({ ca: "", exam: "45" }, components), {
    ca: null,
    exam: 45,
  });
  assert.deepEqual(parseScoreEntry({ ca: "0", exam: " " }, components), {
    ca: 0,
    exam: null,
  });
  assert.deepEqual(parseScoreEntry({}, components), { ca: null, exam: null });
});
test("rejects invalid marks before a row can be saved", () => {
  for (const ca of ["-1", "41", "NaN", "Infinity", "abc"]) {
    assert.equal(parseScoreEntry({ ca }, components), null);
  }
});
const subjects = [
  { id: "math", name: "Math" },
  { id: "physics", name: "Physics" },
];
test("admins and class teachers only see class/arm assigned subjects", () => {
  assert.deepEqual(
    resultEntrySubjects(subjects, [], "class", "arm", true, ["math"]),
    [subjects[0]],
  );
  const assignments = [
    {
      classId: "class",
      classArmId: "arm",
      isClassTeacher: true,
      taughtSubjectIds: [],
    },
  ];
  assert.deepEqual(
    resultEntrySubjects(subjects, assignments, "class", "arm", false, [
      "physics",
    ]),
    [subjects[1]],
  );
  assert.deepEqual(
    resultEntrySubjects(subjects, assignments, "class", "arm", false, []),
    [],
  );
});
test("subject teachers are restricted to their teaching arm and subjects", () => {
  const assignments = [
    {
      classId: "class",
      classArmId: "arm",
      isClassTeacher: false,
      taughtSubjectIds: ["physics"],
    },
  ];
  assert.deepEqual(
    resultEntrySubjects(subjects, assignments, "class", "arm", false, [
      "math",
      "physics",
    ]),
    [subjects[1]],
  );
  assert.deepEqual(
    resultEntrySubjects(subjects, assignments, "class", "other-arm", false, [
      "physics",
    ]),
    [],
  );
});

test("result entry classes use only current session assignments for teachers", () => {
  const classes = [
    { id: "old", name: "Old class" },
    { id: "current", name: "Current class" },
  ];
  const assignments = [
    { classId: "old", className: "Old class", sessionId: "old-session" },
    { classId: "old", className: "Old class", sessionId: "" },
    {
      classId: "current",
      className: "Current class",
      sessionId: "current-session",
    },
  ];
  assert.deepEqual(
    resultEntryClasses(classes, assignments, "current-session", false),
    [classes[1]],
  );
  assert.deepEqual(
    resultEntryClasses(classes, assignments, "unassigned-session", false),
    [],
  );
  assert.deepEqual(resultEntryClasses(classes, assignments, "", false), []);
  assert.deepEqual(
    resultEntryClasses(classes, assignments, "current-session", true),
    classes,
  );
});
