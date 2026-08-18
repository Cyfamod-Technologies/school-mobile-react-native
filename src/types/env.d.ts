declare namespace NodeJS {
  interface ProcessEnv {
    readonly EXPO_PUBLIC_API_BASE_URL: string;
    readonly EXPO_PUBLIC_ACCOUNT_LOOKUP_KEY?: string;
    readonly EXPO_PUBLIC_PUBLIC_SCHOOL_API_BASE_URL?: string;
    readonly EXPO_PUBLIC_PRIVATE_SCHOOL_API_BASE_URL?: string;
    /** Per-app Sentry DSNs. Read in `app.config.ts` (not in app code) and
     * passed through to the bundle as `expoConfig.extra.sentryDsn`. */
    readonly EXPO_PUBLIC_SENTRY_DSN_STAFF?: string;
    readonly EXPO_PUBLIC_SENTRY_DSN_STUDENT?: string;
    /** Build-time only — source map upload. Never inlined into the bundle. */
    readonly SENTRY_ORG?: string;
    readonly SENTRY_PROJECT_STAFF?: string;
    readonly SENTRY_PROJECT_STUDENT?: string;
    readonly SENTRY_AUTH_TOKEN?: string;
    readonly SENTRY_URL?: string;
    readonly EXPO_PUBLIC_ENABLE_THEME_SWITCH?: string;
    readonly EXPO_PUBLIC_ENABLE_ASSIGNMENTS?: string;
    readonly EXPO_PUBLIC_ENABLE_NOTIFICATIONS?: string;
    readonly EXPO_PUBLIC_DEMO_MODE?: string;
  }
}
