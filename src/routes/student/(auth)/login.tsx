import { View, Text } from "react-native";
// import { useState } from "react";
// import { Link } from "expo-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AuthShell } from "~/components/auth-shell";
import { Logo } from "~/components/logo";
import { FormField } from "~/components/forms/form-field";
import { Button } from "~/components/ui/button";
// import { SegmentedControl } from "~/components/ui/segmented-control";
import {
  useFindAccount,
  // useLogin,
  useStudentLogin,
} from "~/features/auth/hooks";
import {
  studentLoginSchema,
  // parentLoginSchema,
  type StudentLoginFormValues,
  // type ParentLoginFormValues,
} from "~/features/auth/schemas";
import { DEMO_CREDENTIALS } from "~/features/auth/demo-data";
import { isDemoModeEnabled } from "~/lib/config/demo";
import { isAccountLookupEnabled } from "~/lib/config/features";
import { notifyError } from "~/lib/utils/toast";

// type LoginType = "student" | "parent";

// const LOGIN_TYPE_OPTIONS = [
//   { label: "Student", value: "student" },
//   { label: "Parent", value: "parent" },
// ];

function StudentLoginForm() {
  const { mutate: login, isPending } = useStudentLogin();
  const { mutate: findAccount, isPending: isLookupPending } = useFindAccount();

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

  const onSubmit = (values: StudentLoginFormValues) => {
    if (!isAccountLookupEnabled) {
      login(values);
      return;
    }

    findAccount(
      { accountType: "student", identifier: values.admissionNumber },
      {
        onSuccess: ({ found }) => {
          if (!found) {
            notifyError({
              message:
                "No student account was found with this admission number.",
            });
            return;
          }

          login(values);
        },
      },
    );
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

      <LoginOptionsRow />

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
  );
}

// function ParentLoginForm() {
//   const { mutate: login, isPending } = useLogin("parent");

//   const {
//     control,
//     handleSubmit,
//     setValue,
//     formState: { isSubmitting },
//   } = useForm<ParentLoginFormValues>({
//     resolver: zodResolver(parentLoginSchema),
//     defaultValues: { email: "", password: "" },
//   });

//   const fillDemoCredentials = () => {
//     setValue("email", DEMO_CREDENTIALS.parent.email);
//     setValue("password", DEMO_CREDENTIALS.parent.password);
//   };

//   return (
//     <View className="gap-4">
//       <FormField
//         control={control}
//         name="email"
//         type="email"
//         variant="auth"
//         label="Email"
//         placeholder="you@example.com"
//       />

//       <FormField
//         control={control}
//         name="password"
//         type="password"
//         variant="auth"
//         label="Password"
//         placeholder="••••••••"
//       />

//       <LoginOptionsRow />

//       <Button
//         onPress={handleSubmit((values) => login(values))}
//         loading={isPending || isSubmitting}
//         size="lg"
//       >
//         Login
//       </Button>

//       {isDemoModeEnabled && (
//         <Button
//           variant="outline"
//           className="!w-fit"
//           size="sm"
//           onPress={fillDemoCredentials}
//         >
//           Use demo login
//         </Button>
//       )}
//     </View>
//   );
// }

function LoginOptionsRow() {
  return (
    <View className="flex-row items-center justify-end">
      {/* <Link href="/(auth)/forgot-password">
        <Text className="text-sm text-primary">Forgot password?</Text>
      </Link> */}
    </View>
  );
}

export default function StudentLoginScreen() {
  // const [loginType, setLoginType] = useState<LoginType>("student");

  return (
    <AuthShell>
      <View className="flex-col items-center gap-2">
        <Logo variant="icon" size="lg" />
        <View className="items-center gap-1">
          <Text className="text-2xl font-bold text-foreground">
            Welcome back
          </Text>
          <Text className="text-center text-sm text-muted-foreground">
            {/* {loginType === "student" */}
            Sign in with your admission number
            {/* : "Sign in with your email to view your child's details"} */}
          </Text>
        </View>
      </View>

      {/* <SegmentedControl
        options={LOGIN_TYPE_OPTIONS}
        value={loginType}
        onChange={(value) => setLoginType(value as LoginType)}
      /> */}

      {/* {loginType === "student" ? <StudentLoginForm /> : <ParentLoginForm />} */}
      <StudentLoginForm />
    </AuthShell>
  );
}
