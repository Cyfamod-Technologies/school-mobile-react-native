declare namespace NodeJS {
  interface ProcessEnv {
    readonly EXPO_PUBLIC_API_BASE_URL: string;
    readonly EXPO_PUBLIC_SENTRY_DSN?: string;
    readonly EXPO_PUBLIC_ENABLE_THEME_SWITCH?: string;
    readonly EXPO_PUBLIC_ENABLE_ASSIGNMENTS?: string;
    readonly EXPO_PUBLIC_DEMO_MODE?: string;
  }
}
