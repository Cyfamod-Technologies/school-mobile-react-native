export interface ParentChild {
  fullName: string;
  admissionNumber: string;
  class: string;
  classArm: string;
}

/**
 * Shape returned by GET /parent/dashboard — adjust to match your backend.
 * Modeled on the student dashboard shape since a parent's view is naturally
 * "my child's record" — revisit once real parent-specific requirements
 * exist (e.g. multiple children).
 */
export interface ParentDashboard {
  child: ParentChild;
  subjects: string[];
}
