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
  login: async (data: LoginDTO): Promise<Token> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      const route = demoRoute() as "staff" | "parent";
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

  getProfile: async (): Promise<User> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      const route = demoRoute() as "staff" | "parent";
      return DEMO_USERS[route];
    }

    const { data: response } = await axiosPrivate.get<User>("/auth/me");
    return response;
  },
};

export default AuthService;
