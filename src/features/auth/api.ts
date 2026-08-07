import { isAxiosError } from "axios";
import { axiosInstance, axiosPrivate } from "~/lib/config/axios";
import {
  isDemoModeEnabled,
  demoDelay,
  demoRoute,
  demoError,
} from "~/lib/config/demo";
import {
  getSchoolApiEndpoints,
  saveSelectedApiBaseUrl,
  type SchoolApiEndpoint,
  type SchoolApiType,
} from "~/lib/config/api-base-url";
import type {
  FindAccountDTO,
  FindAccountResponse,
  Token,
  LoginDTO,
  StudentLoginDTO,
  User,
} from "./types";
import { DEMO_CREDENTIALS, DEMO_USERS, DEMO_TOKEN } from "./demo-data";

interface LoginResponse {
  token: string;
  user: User & {
    roles?: { name?: string | null }[];
    parents?: {
      first_name?: string | null;
      last_name?: string | null;
    }[];
  };
}

interface StudentLoginResponse {
  token: string;
  student: unknown;
}

interface StaffProfileResponse {
  data: {
    email?: string | null;
    full_name?: string | null;
    role?: string | null;
  };
}

interface AdminProfileResponse {
  user: LoginResponse["user"];
  linked_students_count?: number;
}

function isParentAccount(user: LoginResponse["user"]): boolean {
  const roles = [user.role, ...(user.roles ?? []).map((role) => role.name)]
    .filter(Boolean)
    .map((role) => String(role).trim().toLowerCase());

  return roles.includes("parent");
}

function systemRoleOf(user: LoginResponse["user"]): string | undefined {
  return user.role ?? user.roles?.[0]?.name ?? undefined;
}

export class AccountLookupConfigurationError extends Error {}
export class AccountLookupAmbiguousError extends Error {}
export class AccountLookupUnavailableError extends Error {
  constructor(
    message: string,
    public readonly failedEndpointTypes: SchoolApiType[],
    public readonly totalEndpointCount: number,
  ) {
    super(message);
  }
}

interface AccountLookupResult {
  endpoint: SchoolApiEndpoint;
  found: boolean;
}

async function findAccountAtEndpoint(
  endpoint: SchoolApiEndpoint,
  payload: { account_type: FindAccountDTO["accountType"]; identifier: string },
  lookupKey: string,
): Promise<AccountLookupResult> {
  const { data } = await axiosInstance.post<FindAccountResponse>(
    `${endpoint.baseUrl}/find-account`,
    payload,
    {
      headers: {
        "X-Account-Lookup-Key": lookupKey,
      },
    },
  );

  if (typeof data.found !== "boolean") {
    throw new Error("Account lookup returned an invalid response.");
  }

  return { endpoint, found: data.found };
}

const AuthService = {
  findAccount: async (
    payload: FindAccountDTO,
  ): Promise<FindAccountResponse> => {
    const identifier =
      payload.accountType === "staff"
        ? payload.identifier.trim().toLowerCase()
        : payload.identifier.trim();

    if (isDemoModeEnabled) {
      await demoDelay();
      const found =
        payload.accountType === "staff"
          ? identifier === DEMO_CREDENTIALS.staff.email.toLowerCase()
          : identifier === DEMO_CREDENTIALS.student.admissionNumber;
      return { found };
    }

    const lookupKey = process.env.EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY;
    if (!lookupKey) {
      throw new AccountLookupConfigurationError(
        "Account lookup is not configured.",
      );
    }

    let endpoints: SchoolApiEndpoint[];
    try {
      endpoints = getSchoolApiEndpoints();
    } catch {
      throw new AccountLookupConfigurationError(
        "School API endpoints are not configured.",
      );
    }

    const results = await Promise.allSettled(
      endpoints.map((endpoint) =>
        findAccountAtEndpoint(
          endpoint,
          {
            account_type: payload.accountType,
            identifier,
          },
          lookupKey,
        ),
      ),
    );

    const matches = results
      .filter(
        (result): result is PromiseFulfilledResult<AccountLookupResult> =>
          result.status === "fulfilled" && result.value.found,
      )
      .map((result) => result.value);

    if (matches.length > 1) {
      throw new AccountLookupAmbiguousError(
        "Account exists on more than one school API.",
      );
    }

    if (matches.length === 1) {
      await saveSelectedApiBaseUrl(matches[0].endpoint.baseUrl);
      return { found: true };
    }

    if (results.some((result) => result.status === "rejected")) {
      const failedEndpointTypes = results
        .map((result, index) =>
          result.status === "rejected" ? endpoints[index].type : null,
        )
        .filter((type): type is SchoolApiType => type !== null);
      throw new AccountLookupUnavailableError(
        "One or more school APIs could not be reached.",
        failedEndpointTypes,
        endpoints.length,
      );
    }

    return { found: false };
  },

  // `role` overrides the build-time route for demo creds — the student app
  // hosts the parent flow too, so its build route ("student") can't be used
  // to pick demo credentials the way a dedicated audience build would.
  login: async (data: LoginDTO, role?: "staff" | "parent"): Promise<Token> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const route = role ?? (demoRoute() as "staff" | "parent");
      const creds = DEMO_CREDENTIALS[route];
      if (data.email !== creds.email || data.password !== creds.password) {
        demoError(
          401,
          "Invalid credentials, please check your inputs and try again",
        );
      }
      return DEMO_TOKEN;
    }

    const { data: response } = await axiosInstance.post<LoginResponse>(
      "/login",
      data,
    );

    if (role === "parent" && !isParentAccount(response.user)) {
      // The shared login endpoint accepts staff/admin accounts too. Reject
      // those accounts in the household app before persisting their token.
      try {
        await axiosInstance.post(
          "/logout",
          {},
          { headers: { Authorization: `Bearer ${response.token}` } },
        );
      } catch {
        // Best effort only; the rejected token is never stored on the device.
      }
      demoError(403, "This account is not registered as a parent.");
    }

    return { access: response.token, role: systemRoleOf(response.user) };
  },

  studentLogin: async (data: StudentLoginDTO): Promise<Token> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const creds = DEMO_CREDENTIALS.student;
      if (
        data.admissionNumber !== creds.admissionNumber ||
        data.password !== creds.password
      ) {
        demoError(
          401,
          "Invalid credentials, please check your inputs and try again",
        );
      }
      return DEMO_TOKEN;
    }

    const { data: response } = await axiosInstance.post<StudentLoginResponse>(
      "/student/login",
      { admission_no: data.admissionNumber, password: data.password },
    );
    return { access: response.token };
  },

  logout: async (role?: "student" | "parent"): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return;
    }

    await axiosPrivate.post(role === "student" ? "/student/logout" : "/logout");
  },

  forgotPassword: async (data: { email: string }) => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { message: "Password reset email sent" };
    }

    const { data: response } = await axiosInstance.post(
      "/password/forgot",
      data,
    );
    return response;
  },

  resetPassword: async (data: {
    email: string;
    token: string;
    password: string;
    rePassword: string;
  }) => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { message: "Password reset successfully" };
    }

    const { data: response } = await axiosInstance.post("/password/reset", {
      email: data.email,
      token: data.token,
      password: data.password,
      password_confirmation: data.rePassword,
    });
    return response;
  },

  // In-app password change for a signed-in user (as opposed to the OTP-based
  // forgot-password flow above).
  changePassword: async (data: {
    currentPassword: string;
    newPassword: string;
  }) => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { message: "Password updated successfully" };
    }

    const { data: response } = await axiosPrivate.put("/staff/me", {
      old_password: data.currentPassword,
      password: data.newPassword,
      password_confirmation: data.newPassword,
    });
    return response;
  },

  // In-app password change for a signed-in student.
  changePasswordStudent: async (data: {
    currentPassword: string;
    newPassword: string;
  }) => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { message: "Password updated successfully" };
    }

    const { data: response } = await axiosPrivate.post(
      "/student/password/change",
      {
        current_password: data.currentPassword,
        password: data.newPassword,
        password_confirmation: data.newPassword,
      },
    );
    return response;
  },

  getProfile: async (role?: "student" | "parent"): Promise<User> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      if (role === "student" || role === "parent") return DEMO_USERS[role];
      return DEMO_USERS[demoRoute()];
    }

    if (role === "student") {
      const { data } = await axiosPrivate.get<{
        student: Record<string, unknown>;
      }>("/student/profile");
      const student = data.student;
      return {
        email: String(
          (student.parent as { email?: string } | null)?.email ?? "",
        ),
        full_name: [student.first_name, student.middle_name, student.last_name]
          .filter(Boolean)
          .join(" "),
        role: "student",
      };
    }

    if (role === "parent") {
      const { data } = await axiosPrivate.get<AdminProfileResponse>("/user");
      const parent = data.user.parents?.[0];
      const parentName = [parent?.first_name, parent?.last_name]
        .filter(Boolean)
        .join(" ");

      return {
        id: data.user.id,
        name: data.user.name,
        email: data.user.email,
        full_name: data.user.full_name ?? (parentName || data.user.name),
        role: "parent",
        linkedStudentsCount: data.linked_students_count ?? 0,
        // GET /user currently returns only linked_students_count, not child
        // records. Keep this empty until a parent-scoped children API exists.
        children: [],
      };
    }

    try {
      const { data } =
        await axiosPrivate.get<StaffProfileResponse>("/staff/me");
      return {
        email: data.data.email ?? "",
        full_name: data.data.full_name ?? undefined,
        role: data.data.role ?? "staff",
      };
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
      const { data } = await axiosPrivate.get<AdminProfileResponse>("/user");
      return data.user;
    }
  },
};

export default AuthService;
