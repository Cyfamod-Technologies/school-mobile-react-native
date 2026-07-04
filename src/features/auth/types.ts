export interface Token {
  access: string;
}

export interface LoginDTO {
  email: string;
  password: string;
}

/** Students log in with their admission number instead of an email. */
export interface StudentLoginDTO {
  admissionNumber: string;
  password: string;
}

/** Shape returned by GET /auth/me — adjust to match your backend. */
export interface User {
  email: string;
  full_name?: string;
}
