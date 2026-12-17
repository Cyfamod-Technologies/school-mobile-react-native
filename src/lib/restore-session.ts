export interface StoredSession {
  token: string | null;
  role: "student" | "parent" | null;
  staffRole: string | null;
  activeChildAdmissionNumber: string | null;
}

export const SESSION_RESTORE_TIMEOUT_MS = 8000;

// Reading device storage must never leave the welcome screen waiting forever.
// Reads have no side effects, so a late native response after timeout is safe.
export async function restoreSession(
  readToken: () => Promise<string | null>,
  readMetadata: () => Promise<readonly (string | null)[]>,
  timeoutMs = SESSION_RESTORE_TIMEOUT_MS,
): Promise<StoredSession> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.all([
        Promise.resolve().then(readToken),
        Promise.resolve().then(readMetadata),
      ]).then(
        ([token, [role, staffRole, activeChild]]) =>
          ({
            token,
            role: role === "student" || role === "parent" ? role : null,
            staffRole: staffRole ?? null,
            activeChildAdmissionNumber: activeChild ?? null,
          }) satisfies StoredSession,
      ),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Session restore timed out")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
