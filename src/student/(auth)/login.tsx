import { View, Text } from "react-native";
import { useState } from "react";
import { Link } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AuthShell } from "~/components/auth-shell";
import { Logo } from "~/components/logo";
import { FormField } from "~/components/forms/form-field";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { useStudentLogin } from "~/features/auth/hooks";
import {
  studentLoginSchema,
  type StudentLoginFormValues,
} from "~/features/auth/schemas";
import { DEMO_CREDENTIALS } from "~/features/auth/demo-data";
import { isDemoModeEnabled } from "~/lib/config/demo";

export default function StudentLoginScreen() {
  const { mutate: login, isPending } = useStudentLogin();
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<StudentLoginFormValues>({
    resolver: zodResolver(studentLoginSchema),
    defaultValues: { admissionNumber: "", password: "" },
  });

  const onSubmit = (values: StudentLoginFormValues) => {
    login(values);
  };

  const fillDemoCredentials = () => {
    setValue("admissionNumber", DEMO_CREDENTIALS.student.admissionNumber);
    setValue("password", DEMO_CREDENTIALS.student.password);
  };

  return (
    <AuthShell>
      <View className="flex-col items-center gap-2">
        <Logo size="lg" />
        <Text className="text-sm text-muted-foreground">
          Sign in with your admission number
        </Text>
      </View>

      <View className="gap-4">
        <FormField
          control={control}
          name="admissionNumber"
          type="text"
          variant="auth"
          label="Admission Number"
          placeholder="e.g. DIS002-2024/2025/01"
          autoCapitalize="characters"
        />

        <FormField
          control={control}
          name="password"
          type="password"
          variant="auth"
          label="Password"
          placeholder="••••••••"
        />

        <View className="mb-2 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Checkbox
              checked={keepLoggedIn}
              onCheckedChange={setKeepLoggedIn}
            />
            <Text className="text-sm text-muted-foreground">
              Keep me logged in
            </Text>
          </View>
          <Link href="/(auth)/forgot-password">
            <Text className="text-sm text-primary">Forgot password?</Text>
          </Link>
        </View>

        <Button
          onPress={handleSubmit(onSubmit)}
          loading={isPending || isSubmitting}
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
