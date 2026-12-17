import * as FileSystem from "expo-file-system/legacy";

/**
 * Where fetched result PDFs wait between download and view/save/share.
 *
 * A folder of its own inside the cache, rather than the cache root, so
 * logout can remove every result on the device in one call without having to
 * know their file names. Lives in `lib` (not `features/student`) because
 * logout's teardown in `lib/config/axios.ts` needs it too.
 */
export function getResultCacheDirectory(): string | null {
  return FileSystem.cacheDirectory
    ? `${FileSystem.cacheDirectory}results/`
    : null;
}

/**
 * File names `downloadResult` produces: letters, digits and dashes, then
 * `.pdf` (see `sanitizeForFilename`). Strict on purpose — no `/`, `..` or
 * `%`, so a name can't climb out of the results folder.
 */
const RESULT_FILE_NAME = /^[A-Za-z0-9-]+\.pdf$/;

/**
 * Whether `uri` is a result PDF this app fetched into its results folder.
 *
 * The viewer route takes the file as a URL parameter, and routes can be
 * opened by deep link (`cyfamod-student://result-viewer?uri=…`). Without
 * this check a crafted link could open any file the app can read and offer
 * it for Share/Download, so the viewer refuses anything else.
 */
export function isCachedResultUri(uri: string): boolean {
  const directory = getResultCacheDirectory();
  if (!directory || !uri.startsWith(directory)) return false;
  return RESULT_FILE_NAME.test(uri.slice(directory.length));
}

/** Creates the result cache folder if needed and returns its URI. */
export async function ensureResultCacheDirectory(): Promise<string | null> {
  const directory = getResultCacheDirectory();
  if (!directory) return null;
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  return directory;
}

/**
 * Deletes every cached result PDF. Called on logout so a result viewed on a
 * shared family phone isn't left behind for the next person who signs in.
 * Copies the student chose to save to Downloads/Files are theirs and stay.
 * Never throws: a failed cleanup must not block logout.
 */
export async function clearCachedResults(): Promise<void> {
  const directory = getResultCacheDirectory();
  if (!directory) return;
  await FileSystem.deleteAsync(directory, { idempotent: true }).catch(() => {});
}
