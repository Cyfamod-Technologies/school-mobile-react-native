import { axiosInstance, axiosPrivate } from "~/lib/config/axios";
import {
  isDemoModeEnabled,
  demoDelay,
  demoRoute,
  demoError,
} from "~/lib/config/demo";
import type { Token, LoginDTO, StudentLoginDTO, User } from "./types";
import { DEMO_CREDENTIALS, DEMO_USERS, DEMO_TOKEN } from "./demo-data";

// TODO: Align these endpoints with your backend's auth API.
const AuthService = {
  // `role` overrides the build-time route for demo creds — the student app
  // hosts the parent flow too, so its build route ("student") can't be used
  // to pick demo credentials the way the dedicated staff/parent apps do.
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

    const { data: response } = await axiosInstance.post<{ data: Token }>(
      "/auth/signin",
      data,
    );
    return response.data;
  },

  // TODO: point at your real student-auth endpoint.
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

    const { data: response } = await axiosInstance.post<{ data: Token }>(
      "/auth/student/signin",
      data,
    );
    return response.data;
  },

  logout: async (data: { token: string }): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return;
    }

    await axiosPrivate.post("/auth/logout", data);
  },

  forgotPassword: async (data: { email: string }) => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { message: "Password reset email sent" };
    }

    const { data: response } = await axiosInstance.post(
      "/auth/forgot-password",
      data,
    );
    return response;
  },

  resetPassword: async (data: {
    otp: string;
    password: string;
    rePassword: string;
  }) => {
    if (isDemoModeEnabled) {
      await demoDelay();
      return { message: "Password reset successfully" };
    }

    const { data: response } = await axiosInstance.post(
      "/auth/confirm-password",
      data,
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

    const { data: response } = await axiosPrivate.post(
      "/auth/change-password",
      data,
    );
    return response;
  },

  // `role` is set for the student app's parent flow; the staff/parent apps
  // fall back to the build-time route since they never set a role.
  getProfile: async (role?: "student" | "parent"): Promise<User> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      if (role === "student" || role === "parent") return DEMO_USERS[role];
      return DEMO_USERS[demoRoute()];
    }

    const { data: response } = await axiosPrivate.get<User>("/auth/me");
    return response;
  },
};

export default AuthService;
