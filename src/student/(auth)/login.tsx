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
import { SegmentedControl } from "~/components/ui/segmented-control";
import { useLogin, useStudentLogin } from "~/features/auth/hooks";
import {
  studentLoginSchema,
  parentLoginSchema,
  type StudentLoginFormValues,
  type ParentLoginFormValues,
} from "~/features/auth/schemas";
import { DEMO_CREDENTIALS } from "~/features/auth/demo-data";
import { isDemoModeEnabled } from "~/lib/config/demo";

type LoginType = "student" | "parent";

const LOGIN_TYPE_OPTIONS = [
  { label: "Student", value: "student" },
  { label: "Parent", value: "parent" },
];

function StudentLoginForm() {
  const { mutate: login, isPending } = useStudentLogin();

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<StudentLoginFormValues>({
    resolver: zodResolver(studentLoginSchema),
    defaultValues: { admissionNumber: "", password: "" },
  });

  const fillDemoCredentials = () => {
    setValue("admissionNumber", DEMO_CREDENTIALS.student.admissionNumber);
    setValue("password", DEMO_CREDENTIALS.student.password);
  };

  return (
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

      <Button
        onPress={handleSubmit((values) => login(values))}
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
  );
}

function ParentLoginForm() {
  const { mutate: login, isPending } = useLogin("parent");

  const {
    control,
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = useForm<ParentLoginFormValues>({
    resolver: zodResolver(parentLoginSchema),
    defaultValues: { email: "", password: "" },
  });

  const fillDemoCredentials = () => {
    setValue("email", DEMO_CREDENTIALS.parent.email);
    setValue("password", DEMO_CREDENTIALS.parent.password);
  };

  return (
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

      <Button
        onPress={handleSubmit((values) => login(values))}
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
  );
}

export default function StudentLoginScreen() {
  const [loginType, setLoginType] = useState<LoginType>("student");
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);

  return (
    <AuthShell>
      <View className="flex-col items-center gap-2">
        <Logo size="lg" />
        <Text className="text-sm text-muted-foreground">
          {loginType === "student"
            ? "Sign in with your admission number"
            : "Sign in with your email to view your child's details"}
        </Text>
      </View>

      <SegmentedControl
        options={LOGIN_TYPE_OPTIONS}
        value={loginType}
        onChange={(value) => setLoginType(value as LoginType)}
      />

      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Checkbox checked={keepLoggedIn} onCheckedChange={setKeepLoggedIn} />
          <Text className="text-sm text-muted-foreground">
            Keep me logged in
          </Text>
        </View>
        <Link href="/(auth)/forgot-password">
          <Text className="text-sm text-primary">Forgot password?</Text>
        </Link>
      </View>

      {loginType === "student" ? <StudentLoginForm /> : <ParentLoginForm />}
    </AuthShell>
  );
}
