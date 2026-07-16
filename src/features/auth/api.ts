import { isAxiosError } from "axios";
import { axiosInstance, axiosPrivate } from "~/lib/config/axios";
import {
  isDemoModeEnabled,
  demoDelay,
  demoRoute,
  demoError,
} from "~/lib/config/demo";
import type { Token, LoginDTO, StudentLoginDTO, User } from "./types";
import { DEMO_CREDENTIALS, DEMO_USERS, DEMO_TOKEN } from "./demo-data";

interface LoginResponse {
  token: string;
  user: User;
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
  user: User;
}

const AuthService = {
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

    if (role === "parent") {
      throw new Error(
        "Parent authentication is not available on the server yet.",
      );
    }

    const { data: response } = await axiosInstance.post<LoginResponse>(
      "/api/v1/login",
      data,
    );
    return { access: response.token };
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
      "/api/v1/student/login",
      { admission_no: data.admissionNumber, password: data.password },
    );
    return { access: response.token };
  },

  logout: async (role?: "student" | "parent"): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return;
    }

    if (role === "parent") return;
    await axiosPrivate.post(
      role === "student" ? "/api/v1/student/logout" : "/api/v1/logout",
    );
  },

  forgotPassword: async (data: { email: string }) => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { message: "Password reset email sent" };
    }

    const { data: response } = await axiosInstance.post(
      "/api/v1/password/forgot",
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

    const { data: response } = await axiosInstance.post(
      "/api/v1/password/reset",
      {
        email: data.email,
        token: data.token,
        password: data.password,
        password_confirmation: data.rePassword,
      },
    );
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

    const { data: response } = await axiosPrivate.put("/api/v1/staff/me", {
      old_password: data.currentPassword,
      password: data.newPassword,
      password_confirmation: data.newPassword,
    });
    return response;
  },

  getProfile: async (role?: "student" | "parent"): Promise<User> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      if (role === "student" || role === "parent") return DEMO_USERS[role];
      return DEMO_USERS[demoRoute()];
    }

    if (role === "parent") {
      throw new Error(
        "Parent profile APIs are not available on the server yet.",
      );
    }

    if (role === "student") {
      const { data } = await axiosPrivate.get<{
        student: Record<string, unknown>;
      }>("/api/v1/student/profile");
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

    try {
      const { data } =
        await axiosPrivate.get<StaffProfileResponse>("/api/v1/staff/me");
      return {
        email: data.data.email ?? "",
        full_name: data.data.full_name ?? undefined,
        role: data.data.role ?? "staff",
      };
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
      const { data } =
        await axiosPrivate.get<AdminProfileResponse>("/api/v1/user");
      return data.user;
    }
  },
};

export default AuthService;
