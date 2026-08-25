import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError, type AxiosError } from "axios";
import { router } from "expo-router";
import { axiosPrivate, performLogout, setLoggingOut } from "~/lib/config/axios";
import { saveToken } from "~/lib/secure-storage";
import { getApiErrorMessage, handleApiError } from "~/lib/utils/error-handler";
import { notifyError, notifySuccess } from "~/lib/utils/toast";
import { useAuthStore, type UserRole } from "~/hooks/use-auth-store";
import { QUERY_KEYS } from "~/lib/utils/query-keys";
import { unregisterCurrentDevice } from "~/features/notifications/push";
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
        const allUnreachable =
          error.failedEndpointTypes.length === error.totalEndpointCount;
        notifyError({
          message: allUnreachable
            ? "Check your internet connection and try again."
            : "One of our school services is temporarily unavailable. Please try again in a moment.",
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
        // A 401 here is the lookup credential failing, not the user's input —
        // the backend's own "Unauthenticated." would mean nothing to them.
        401: () =>
          notifyError({
            message:
              "Account verification is unavailable. Please try again later.",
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
      setLoggingOut(false);
      setAuthToken(data);
      if (role) setRole(role);
      else if (data.role) setStaffRole(data.role);
      axiosPrivate.defaults.headers.common["Authorization"] =
        `Bearer ${data.access}`;
      await saveToken(data.access);
      router.replace("/(tabs)");
    },
    onError: (error) => {
      if ((error as AxiosError).response?.status === 403) {
        notifyError({
          message: getApiErrorMessage(error, "This is not a parent account."),
        });
        return;
      }
      handleApiError(error, {
        // The backend answers an unknown email/password pair with a bare
        // "Not found.", which reads like the app is broken rather than like
        // a wrong password.
        404: () =>
          notifyError({
            message:
              "Invalid credentials, please check your inputs and try again",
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
      setLoggingOut(false);
      setAuthToken(data);
      setRole("student");
      axiosPrivate.defaults.headers.common["Authorization"] =
        `Bearer ${data.access}`;
      await saveToken(data.access);
      router.replace("/(tabs)");
    },
    onError: (error) => {
      handleApiError(error, {
        404: () =>
          notifyError({
            message:
              "Invalid credentials, please check your inputs and try again",
          }),
      });
    },
  });
}

export function useLogout() {
  const { token, role } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      // Set before the network call, not in onSuccess — the server
      // invalidates the token as soon as this request lands, so any other
      // in-flight authenticated request can 401 with "Unauthenticated."
      // right around now purely because the user chose to log out.
      setLoggingOut(true);
      queryClient.cancelQueries();

      // Student only — staff/parent sessions never register a device in the
      // first place (push notifications are student-app-only). Awaited but
      // never blocking: `unregisterCurrentDevice` already swallows every
      // failure internally, so a slow or failed unregister still lets
      // logout itself proceed on schedule.
      if (role === "student") {
        await unregisterCurrentDevice();
      }

      return token ? AuthService.logout(role ?? undefined) : Promise.resolve();
    },
    // Both outcomes go through the same teardown as the forced logout in
    // the axios interceptor (see `performLogout`), which is what clears the
    // `Authorization` default header and defers the cache clear until the
    // authenticated screens have unmounted.
    onSuccess: async () => {
      await performLogout();
      notifySuccess({ message: "Logged out successfully" });
    },
    // The user is signed out locally even when the server never confirmed:
    // a logout that leaves them signed in is worse than one the backend
    // did not hear about.
    onError: async () => {
      await performLogout();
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
      notifyError({
        message: getApiErrorMessage(
          error,
          "Reset token is invalid or has expired. Please try again.",
        ),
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
        // A 401 here is business logic ("Current password is incorrect"),
        // not the session guard — keep it local so the axios interceptor's
        // "Unauthenticated." handling doesn't claim it.
        401: () =>
          notifyError({
            message: getApiErrorMessage(
              error,
              "Current password is incorrect.",
            ),
          }),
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
        // A 401 here is business logic ("Current password is incorrect"),
        // not the session guard — keep it local so the axios interceptor's
        // "Unauthenticated." handling doesn't claim it.
        401: () =>
          notifyError({
            message: getApiErrorMessage(
              error,
              "Current password is incorrect.",
            ),
          }),
      });
    },
  });
}
