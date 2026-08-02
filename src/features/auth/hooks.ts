import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError, type AxiosError } from "axios";
import { router } from "expo-router";
import { axiosPrivate } from "~/lib/config/axios";
import { saveToken, deleteToken } from "~/lib/secure-storage";
import { handleApiError } from "~/lib/utils/error-handler";
import { notifyError, notifySuccess } from "~/lib/utils/toast";
import { useAuthStore, type UserRole } from "~/hooks/use-auth-store";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import type { ApiErrorResponse } from "~/types/api";
import AuthService, {
  AccountLookupAmbiguousError,
  AccountLookupConfigurationError,
  AccountLookupUnavailableError,
} from "./api";

export function useGetProfile(enabled = true) {
  const role = useAuthStore((s) => s.role);

  return useQuery({
    queryKey: QUERY_KEYS.users.me(role ?? "unknown"),
    queryFn: () => AuthService.getProfile(role ?? undefined),
    retry: false,
    enabled,
  });
}

export function useFindAccount() {
  return useMutation({
    mutationFn: AuthService.findAccount,
    meta: { suppressGlobalError: true },
    onError: (error) => {
      if (error instanceof AccountLookupConfigurationError) {
        notifyError({
          message:
            "Account verification is not configured. Please try again later.",
        });
        return;
      }

      if (error instanceof AccountLookupAmbiguousError) {
        notifyError({
          message:
            "This account exists on more than one school service. Please contact support.",
        });
        return;
      }

      if (error instanceof AccountLookupUnavailableError) {
        notifyError({
          message:
            "Not all school services could be reached. Please try again.",
        });
        return;
      }

      if (!isAxiosError(error)) {
        notifyError({
          message: "Unable to verify your account. Please try again.",
        });
        return;
      }

      handleApiError(error, {
        401: () =>
          notifyError({
            message:
              "Account verification is unavailable. Please try again later.",
          }),
        422: () =>
          notifyError({
            message: "Check your account details and try again.",
          }),
      });
    },
  });
}

/**
 * `role` is only meaningful for the student app, which hosts both the
 * student and parent flows behind one login screen — pass it to record
 * which one just signed in. The staff app can omit it.
 */
export function useLogin(role?: UserRole) {
  const { setAuthToken, setRole, setStaffRole } = useAuthStore();

  return useMutation({
    mutationFn: (data: Parameters<typeof AuthService.login>[0]) =>
      AuthService.login(data, role === "parent" ? "parent" : undefined),
    onSuccess: async (data) => {
      setAuthToken(data);
      if (role) setRole(role);
      else if (data.role) setStaffRole(data.role);
      axiosPrivate.defaults.headers.common["Authorization"] =
        `Bearer ${data.access}`;
      await saveToken(data.access);
      router.replace("/(tabs)");
    },
    onError: (error) => {
      const response = (error as AxiosError).response;
      const errorData = response?.data as ApiErrorResponse;
      if (response?.status === 403) {
        notifyError({
          message: errorData?.message || "This is not a parent account.",
        });
        return;
      }
      handleApiError(error, {
        404: () =>
          notifyError({
            message:
              "Invalid credentials, please check your inputs and try again",
          }),
        401: () =>
          notifyError({
            message: errorData?.message || "Authentication failed",
          }),
        403: () =>
          notifyError({
            message: "Account not activated. Please check your email.",
          }),
      });
    },
  });
}

export function useStudentLogin() {
  const { setAuthToken, setRole } = useAuthStore();

  return useMutation({
    mutationFn: AuthService.studentLogin,
    onSuccess: async (data) => {
      setAuthToken(data);
      setRole("student");
      axiosPrivate.defaults.headers.common["Authorization"] =
        `Bearer ${data.access}`;
      await saveToken(data.access);
      router.replace("/(tabs)");
    },
    onError: (error) => {
      const errorData = (error as AxiosError).response
        ?.data as ApiErrorResponse;
      handleApiError(error, {
        404: () =>
          notifyError({
            message:
              "Invalid credentials, please check your inputs and try again",
          }),
        401: () =>
          notifyError({
            message: errorData?.message || "Authentication failed",
          }),
      });
    },
  });
}

export function useLogout() {
  const { clearAuthToken, token, role } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      token ? AuthService.logout(role ?? undefined) : Promise.resolve(),
    onSuccess: async () => {
      clearAuthToken();
      queryClient.clear();
      await deleteToken();
      notifySuccess({ message: "Logged out successfully" });
      router.replace("/(auth)/login");
    },
    onError: async () => {
      // Force logout even on error
      clearAuthToken();
      queryClient.clear();
      await deleteToken();
      router.replace("/(auth)/login");
    },
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: AuthService.forgotPassword,
    onSuccess: () => {
      notifySuccess({
        message: "Password reset email sent. Please check your inbox.",
      });
      router.push(
        "/(auth)/reset-password" as Parameters<typeof router.push>[0],
      );
    },
    onError: (error) => {
      handleApiError(error, {
        404: () =>
          notifyError({
            message: "No account found with that email address.",
          }),
      });
    },
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: AuthService.resetPassword,
    onSuccess: () => {
      notifySuccess({
        message: "Password reset successfully! Please sign in.",
      });
      router.replace("/(auth)/login");
    },
    onError: (error) => {
      handleApiError(error, {
        400: () =>
          notifyError({
            message: "Reset token is invalid or has expired. Please try again.",
          }),
        401: () =>
          notifyError({
            message: "Reset token is invalid or has expired. Please try again.",
          }),
      });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: AuthService.changePassword,
    onSuccess: () => {
      notifySuccess({ message: "Password updated successfully." });
    },
    onError: (error) => {
      handleApiError(error, {
        401: () => notifyError({ message: "Current password is incorrect." }),
      });
    },
  });
}

export function useChangePasswordStudent() {
  return useMutation({
    mutationFn: AuthService.changePasswordStudent,
    onSuccess: () => {
      notifySuccess({ message: "Password updated successfully." });
    },
    onError: (error) => {
      handleApiError(error, {
        401: () => notifyError({ message: "Current password is incorrect." }),
      });
    },
  });
}
