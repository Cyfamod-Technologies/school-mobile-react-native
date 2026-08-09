import { View, Text } from "react-native";
// import { Link } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AuthShell } from "~/components/auth-shell";
import { Logo } from "~/components/logo";
import { FormField } from "~/components/forms/form-field";
import { Button } from "~/components/ui/button";
import { useFindAccount, useLogin } from "~/features/auth/hooks";
import { loginSchema, type LoginFormValues } from "~/features/auth/schemas";
import { DEMO_CREDENTIALS } from "~/features/auth/demo-data";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { isAccountLookupEnabled } from "~/lib/config/features";
import { notifyError } from "~/lib/utils/toast";

export default function LoginScreen() {
  const { mutate: login, isPending } = useLogin();
  const { mutate: findAccount, isPending: isLookupPending } = useFindAccount();

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = (values: LoginFormValues) => {
    if (!isAccountLookupEnabled) {
      login(values);
      return;
    }

    findAccount(
      { accountType: "staff", identifier: values.email },
      {
        onSuccess: ({ found }) => {
          if (!found) {
            notifyError({
              message: "No staff account was found with this email address.",
            });
            return;
          }

          login(values);
        },
      },
    );
  };

  const fillDemoCredentials = () => {
    setValue("email", DEMO_CREDENTIALS.staff.email);
    setValue("password", DEMO_CREDENTIALS.staff.password);
  };

  return (
    <AuthShell>
      <View className="flex-col items-center gap-2">
        <Logo variant="icon" size="lg" />
        <View className="items-center gap-1">
          <Text className="text-center text-2xl font-bold text-foreground">
            Welcome back
          </Text>
          <Text className="text-center text-sm text-muted-foreground">
            Sign in with your staff account
          </Text>
        </View>
      </View>

      <View className="gap-4">
        <FormField
          control={control}
          name="email"
          type="email"
          variant="auth"
          label="Email"
          placeholder="you@example.com"
        />

        <FormField
          control={control}
          name="password"
          type="password"
          variant="auth"
          label="Password"
          placeholder="••••••••"
        />

        {/* <View className="flex-row items-center justify-end">
          <Link href="/(auth)/forgot-password">
            <Text className="text-sm text-primary">Forgot password?</Text>
          </Link>
        </View> */}

        <Button
          onPress={handleSubmit(onSubmit)}
          loading={isLookupPending || isPending || isSubmitting}
          size="lg"
        >
          Login
        </Button>

        {isDemoModeEnabled && (
          <Button
            variant="outline"
            className="!w-fit"
            size="sm"
            onPress={fillDemoCredentials}
          >
            Use demo login
          </Button>
        )}
      </View>
    </AuthShell>
  );
}
