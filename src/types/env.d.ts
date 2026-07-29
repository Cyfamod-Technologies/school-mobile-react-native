declare namespace NodeJS {
  interface ProcessEnv {
    readonly EXPO_PUBLIC_API_BASE_URL: string;
    readonly EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY?: string;
    readonly EXPO_PUBLIC_PUBLIC_SCHOOL_API_BASE_URL?: string;
    readonly EXPO_PUBLIC_PRIVATE_SCHOOL_API_BASE_URL?: string;
    readonly EXPO_PUBLIC_SENTRY_DSN?: string;
    readonly EXPO_PUBLIC_ENABLE_THEME_SWITCH?: string;
    readonly EXPO_PUBLIC_ENABLE_ASSIGNMENTS?: string;
    readonly EXPO_PUBLIC_DEMO_MODE?: string;
  }
}
