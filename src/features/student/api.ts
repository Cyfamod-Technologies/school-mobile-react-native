import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { isDemoModeEnabled, demoDelay } from "~/lib/config/demo";
import { axiosPrivate } from "~/lib/config/axios";
import { getToken } from "~/lib/secure-storage";
import { getApiBaseUrl } from "~/lib/config/api-base-url";
import { isLocalImageUri, toDateInputValue } from "~/lib/utils/helpers";
import { extractApiErrorMessage } from "~/lib/utils/error-handler";
import { ensureResultCacheDirectory } from "~/lib/utils/result-files";
import { Asset } from "expo-asset";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { DEMO_CHILD_DASHBOARDS, DEMO_STUDENT_DASHBOARD } from "./demo-data";
import type {
  StudentBloodGroup,
  StudentCountry,
  StudentDashboard,
  StudentLga,
  StudentParent,
  StudentResultDownload,
  StudentSessionsResult,
  StudentState,
  UpdateStudentProfileParams,
} from "./types";

export interface ValidateResultParams {
  session: string;
  term: string;
  pin: string;
  // Human-readable labels for the downloaded file's name — `session`/`term`
  // above are ids, not something a student would recognize in their Files
  // app. Optional so callers that don't have them yet still get a working
  // (if less readable) filename.
  studentName?: string;
  sessionName?: string;
  termName?: string;
}

/** Filesystem-safe: strips characters that are invalid or awkward in a
 * downloaded filename, without needing to know the target OS's exact rules. */
function sanitizeForFilename(value: string): string {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const RESULT_DOWNLOAD_FALLBACK_MESSAGE =
  "Could not download your result. Please try again.";

/** Copy for a failed `download.pdf` whose body carried no usable message. */
function fallbackDownloadMessage(status: number): string {
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 404) {
    return "No result was found for the selected session and term.";
  }
  return RESULT_DOWNLOAD_FALLBACK_MESSAGE;
}

/**
 * `downloadAsync` writes the response body to disk whatever the status, so a
 * rejected download leaves the backend's JSON error (e.g. "This PIN has
 * expired.") in the file it was asked to create. Reads that message, then
 * deletes the file so an error body is never mistaken for a result later.
 */
async function readDownloadErrorMessage(
  uri: string,
  status: number,
): Promise<string> {
  let message: string | undefined;
  try {
    const body = await FileSystem.readAsStringAsync(uri);
    try {
      message = extractApiErrorMessage(JSON.parse(body));
    } catch {
      message = extractApiErrorMessage(body);
    }
  } catch {
    // Nothing readable was written; fall through to the status-based copy.
  } finally {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  }
  return message ?? fallbackDownloadMessage(status);
}

/**
 * Demo mode has no backend to fetch from, so it copies a bundled sample
 * result into the cache instead — that way viewing, saving and sharing all
 * work end to end in a demo build, the same as with a real result.
 */
async function copyDemoResultTo(localUri: string): Promise<string> {
  const [asset] = await Asset.loadAsync(
    require("../../../assets/demo/sample-result.pdf"),
  );
  if (!asset?.localUri) {
    throw new Error("The sample result could not be loaded.");
  }
  await FileSystem.deleteAsync(localUri, { idempotent: true });
  await FileSystem.copyAsync({ from: asset.localUri, to: localUri });
  return localUri;
}

/** Header names arrive in whatever case the platform's HTTP stack used. */
function isPdfResponse(headers: Record<string, string>): boolean {
  const contentType = Object.entries(headers).find(
    ([name]) => name.toLowerCase() === "content-type",
  )?.[1];
  return contentType?.toLowerCase().includes("application/pdf") ?? false;
}

interface BackendParent {
  id: string;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
}

interface BackendStudent {
  admission_no?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  address?: string | null;
  photo_url?: string | null;
  parent?: BackendParent | null;
  current_session?: { id?: string | null; name?: string | null } | null;
  current_term?: { id?: string | null; name?: string | null } | null;
  school_class?: { name?: string | null } | null;
  class_arm?: { name?: string | null } | null;
  subjects?: { name?: string | null }[];
  date_of_birth?: string | null;
  gender?: string | null;
  nationality?: string | null;
  state_of_origin?: string | null;
  lga_of_origin?: string | null;
  blood_group_id?: string | null;
  blood_group?: { id?: string | null; name?: string | null } | null;
  school?: { name?: string | null; logo_url?: string | null } | null;
}

interface BackendStudentSession {
  id: string;
  name?: string | null;
  terms?: {
    id: string;
    name?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    attendance_entry_mode?: "daily" | "manual" | null;
  }[];
}

interface UpdateParentPayload {
  firstName: string;
  middleName?: string;
  lastName: string;
  phone: string;
  email?: string;
}

function mapStudentDashboard(student: BackendStudent): StudentDashboard {
  const parent = student.parent;

  return {
    profile: {
      admissionNumber: student.admission_no ?? "",
      firstName: student.first_name ?? "",
      middleName: student.middle_name ?? "",
      lastName: student.last_name ?? "",
      // Students do not have phone/email fields in the current API. These
      // contact values belong to their linked parent/guardian.
      email: parent?.email ?? "",
      phone: "",
      address: student.address ?? "",
      guardianFirstName: parent?.first_name ?? "",
      guardianMiddleName: parent?.middle_name ?? "",
      guardianLastName: parent?.last_name ?? "",
      guardianPhone: parent?.phone ?? "",
      profileImageUrl: student.photo_url ?? undefined,
      session: student.current_session?.name ?? "",
      term: student.current_term?.name ?? "",
      class: student.school_class?.name ?? "",
      classArm: student.class_arm?.name ?? "",
      // Same treatment as the Staff app's student mapper: this seeds the Bio
      // data `DateField`, which would otherwise show the raw timestamp.
      dateOfBirth: toDateInputValue(student.date_of_birth) ?? "",
      // The backend accessor returns "Male"/"Female"/"Others", but the edit
      // form's select options (and the write payload the API validates) are
      // lowercase — without normalising here the select finds no matching
      // option and renders its placeholder instead of the saved value.
      gender: (student.gender ?? "").toLowerCase(),
      nationality: student.nationality ?? "",
      stateOfOrigin: student.state_of_origin ?? "",
      lgaOfOrigin: student.lga_of_origin ?? "",
      bloodGroupId: student.blood_group_id ?? student.blood_group?.id ?? "",
      schoolName: student.school?.name ?? "",
      schoolLogoUrl: student.school?.logo_url ?? undefined,
    },
    subjects: (student.subjects ?? [])
      .map((subject) => subject.name ?? "")
      .filter(Boolean),
    // The attendance screen defaults its session/term selectors to the
    // student's current period, and can only match the `/student/sessions`
    // options on id — the names above won't do.
    currentSessionId: student.current_session?.id ?? "",
    currentTermId: student.current_term?.id ?? "",
  };
}

function toStudentParent(parent: BackendParent): StudentParent {
  return {
    id: parent.id,
    firstName: parent.first_name ?? "",
    middleName: parent.middle_name ?? undefined,
    lastName: parent.last_name ?? "",
    phone: parent.phone ?? "",
    email: parent.email ?? undefined,
  };
}

// Android has no public "Downloads" folder a third-party app can just write
// into — the Storage Access Framework directory picker is the closest thing,
// and only needs to run once per device. The granted directory URI is
// persisted so every later save is silent.
const ANDROID_DOWNLOADS_DIRECTORY_KEY = "student_result_downloads_directory";

async function getAndroidDownloadsDirectoryUri(): Promise<string> {
  const stored = await AsyncStorage.getItem(ANDROID_DOWNLOADS_DIRECTORY_KEY);
  if (stored) return stored;

  const initialUrl =
    FileSystem.StorageAccessFramework.getUriForDirectoryInRoot("Download");
  const permission =
    await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(
      initialUrl,
    );
  if (!permission.granted) {
    throw new Error(
      "Storage access is required to save your result to Downloads.",
    );
  }

  await AsyncStorage.setItem(
    ANDROID_DOWNLOADS_DIRECTORY_KEY,
    permission.directoryUri,
  );
  return permission.directoryUri;
}

/**
 * Silently persists an already-downloaded PDF (currently sitting in the
 * cache, which the OS can purge) into a location the student can actually
 * find again later — no share sheet, no "where do you want this" prompt.
 *
 * iOS has no shared "Downloads" folder any third-party app can write into —
 * that's an Apple sandboxing rule, not something this app can route around —
 * so the closest equivalent is the app's own Documents folder, made visible
 * under Files → On My iPhone via `UIFileSharingEnabled` /
 * `LSSupportsOpeningDocumentsInPlace` in `app.config.ts`.
 */
async function saveToDeviceSilently(
  cacheUri: string,
  fileName: string,
): Promise<void> {
  if (Platform.OS === "ios") {
    if (!FileSystem.documentDirectory) return;
    const destination = `${FileSystem.documentDirectory}${fileName}`;
    await FileSystem.deleteAsync(destination, { idempotent: true });
    await FileSystem.copyAsync({ from: cacheUri, to: destination });
    return;
  }

  const directoryUri = await getAndroidDownloadsDirectoryUri();
  const base64 = await FileSystem.readAsStringAsync(cacheUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const fileBaseName = fileName.replace(/\.pdf$/, "");
  const destinationUri =
    await FileSystem.StorageAccessFramework.createFileAsync(
      directoryUri,
      fileBaseName,
      "application/pdf",
    );
  await FileSystem.StorageAccessFramework.writeAsStringAsync(
    destinationUri,
    base64,
    { encoding: FileSystem.EncodingType.Base64 },
  );
}

const StudentService = {
  /**
   * `admissionNumber` is only passed when a parent is viewing a specific
   * child; a logged-in student always fetches their own dashboard.
   */
  getDashboard: async (admissionNumber?: string): Promise<StudentDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay();
      if (admissionNumber) {
        return DEMO_CHILD_DASHBOARDS[admissionNumber] ?? DEMO_STUDENT_DASHBOARD;
      }
      return DEMO_STUDENT_DASHBOARD;
    }

    if (admissionNumber) {
      throw new Error(
        "Parent child access is not available on the server yet.",
      );
    }

    const { data } = await axiosPrivate.get<{ student: BackendStudent }>(
      "/student/profile",
    );
    return mapStudentDashboard(data.student);
  },

  getParent: async (): Promise<StudentParent | null> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      const profile = DEMO_STUDENT_DASHBOARD.profile;
      return {
        id: "demo-parent",
        firstName: profile.guardianFirstName,
        middleName: profile.guardianMiddleName || undefined,
        lastName: profile.guardianLastName,
        phone: profile.guardianPhone,
        email: profile.email,
      };
    }

    const { data } = await axiosPrivate.get<{
      parent: BackendParent | null;
    }>("/student/parent");
    return data.parent ? toStudentParent(data.parent) : null;
  },

  updateParent: async (
    payload: UpdateParentPayload,
  ): Promise<StudentParent> => {
    if (isDemoModeEnabled) {
      await demoDelay(250);
      return {
        id: "demo-parent",
        firstName: payload.firstName,
        middleName: payload.middleName,
        lastName: payload.lastName,
        phone: payload.phone,
        email: payload.email,
      };
    }

    const { data } = await axiosPrivate.post<{ parent: BackendParent }>(
      "/student/parent",
      {
        first_name: payload.firstName,
        middle_name: payload.middleName || null,
        last_name: payload.lastName,
        phone: payload.phone,
        email: payload.email || null,
      },
    );
    return toStudentParent(data.parent);
  },

  updateProfile: async ({
    current,
    changes,
  }: UpdateStudentProfileParams): Promise<StudentDashboard> => {
    if (isDemoModeEnabled) {
      await demoDelay(300);
      return {
        ...DEMO_STUDENT_DASHBOARD,
        profile: { ...current, ...changes },
      };
    }

    const next = { ...current, ...changes };
    const isPhotoUpload = isLocalImageUri(changes.profileImageUrl);
    const studentChanged = [
      "firstName",
      "middleName",
      "lastName",
      "address",
      "profileImageUrl",
      "dateOfBirth",
      "gender",
      "nationality",
      "stateOfOrigin",
      "lgaOfOrigin",
      "bloodGroupId",
    ].some((key) => key in changes);
    // Guardian name/phone/email are read-only for students — the school
    // manages them, so this path never syncs a "parent" update from here.
    const requests: Promise<unknown>[] = [];

    if (studentChanged) {
      const payload = {
        first_name: next.firstName.trim(),
        middle_name: next.middleName.trim() || null,
        last_name: next.lastName.trim(),
        address: next.address || null,
        date_of_birth: next.dateOfBirth || null,
        gender: next.gender || null,
        nationality: next.nationality || null,
        state_of_origin: next.stateOfOrigin || null,
        lga_of_origin: next.lgaOfOrigin || null,
        blood_group_id: next.bloodGroupId || null,
      };

      if (isLocalImageUri(changes.profileImageUrl)) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          formData.append(key, value ?? "");
        });
        const path = changes.profileImageUrl.split("?")[0];
        const extension = path.split(".").pop()?.toLowerCase() || "jpg";
        const mimeType = extension === "png" ? "image/png" : "image/jpeg";
        formData.append("photo_url", {
          uri: changes.profileImageUrl,
          name: `student-profile.${extension}`,
          type: mimeType,
        } as unknown as Blob);
        requests.push(
          axiosPrivate.post("/student/profile/update", formData, {
            headers: { "Content-Type": "multipart/form-data" },
          }),
        );
      } else {
        requests.push(axiosPrivate.post("/student/profile/update", payload));
      }
    }

    await Promise.all(requests);
    const dashboard = await StudentService.getDashboard();
    // Upload storage paths are per-user and deterministic, so a fresh
    // photo's `profileImageUrl` is often byte-identical to the previous
    // one — `Image`'s `{ uri }` prop wouldn't change and the new photo
    // would never re-fetch. Append a cache-busting param so it always
    // looks like a new URI right after an upload.
    return isPhotoUpload && dashboard.profile.profileImageUrl
      ? {
          ...dashboard,
          profile: {
            ...dashboard.profile,
            profileImageUrl: `${dashboard.profile.profileImageUrl}${
              dashboard.profile.profileImageUrl.includes("?") ? "&" : "?"
            }v=${Date.now()}`,
          },
        }
      : dashboard;
  },

  getSessions: async (): Promise<StudentSessionsResult> => {
    if (isDemoModeEnabled) {
      await demoDelay(150);
      return {
        sessions: [
          {
            id: "demo-session-2024",
            name: "2024/2025",
            terms: [
              {
                id: "demo-term-1",
                name: "1st",
                startDate: "2024-09-16",
                endDate: "2024-12-13",
                attendanceEntryMode: "daily",
              },
              {
                // Deliberately manual mode — see `DEMO_MANUAL_MODE_TERM_ID`
                // in `~/features/attendance/demo-data`. The only way to see
                // that branch of the attendance screen without a backend
                // flipping the real setting.
                id: "demo-term-2",
                name: "2nd",
                startDate: "2025-01-06",
                endDate: "2025-04-04",
                attendanceEntryMode: "manual",
              },
              {
                id: "demo-term-3",
                name: "3rd",
                startDate: "2025-04-22",
                endDate: "2025-07-25",
                attendanceEntryMode: "daily",
              },
            ],
          },
        ],
        requirePinForPdfDownload: true,
      };
    }
    const { data } = await axiosPrivate.get<{
      data: BackendStudentSession[];
      meta?: { require_pin_for_pdf_download?: boolean };
    }>("/student/sessions");
    return {
      // Mapped rather than passed through: the terms carry `start_date` /
      // `end_date`, which the attendance calendar needs in camelCase to bound
      // itself to the term. Dates are optional on older API builds.
      sessions: data.data.map((session) => ({
        id: session.id,
        name: session.name ?? "",
        terms: (session.terms ?? []).map((term) => ({
          id: term.id,
          name: term.name ?? "",
          startDate: term.start_date ?? undefined,
          endDate: term.end_date ?? undefined,
          attendanceEntryMode: term.attendance_entry_mode ?? undefined,
        })),
      })),
      requirePinForPdfDownload: data.meta?.require_pin_for_pdf_download ?? true,
    };
  },

  getCountries: async (): Promise<StudentCountry[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{ data: StudentCountry[] }>(
      "/student/locations/countries",
    );
    return data.data;
  },

  getStates: async (countryId?: string): Promise<StudentState[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{
      data: {
        id: string;
        country_id: string;
        name: string;
        code: string;
      }[];
    }>("/student/locations/states", {
      params: countryId ? { country_id: countryId } : undefined,
    });
    return data.data.map((state) => ({
      id: state.id,
      countryId: state.country_id,
      name: state.name,
      code: state.code,
    }));
  },

  getLgas: async (stateId: string): Promise<StudentLga[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{
      data: { id: string; state_id: string; name: string }[];
    }>(`/student/locations/states/${stateId}/lgas`);
    return data.data.map((lga) => ({
      id: lga.id,
      stateId: lga.state_id,
      name: lga.name,
    }));
  },

  getBloodGroups: async (): Promise<StudentBloodGroup[]> => {
    if (isDemoModeEnabled) return [];
    const { data } = await axiosPrivate.get<{ data: StudentBloodGroup[] }>(
      "/student/locations/blood-groups",
    );
    return data.data;
  },

  /**
   * `GET /student/results/download.pdf` validates `pin_code` itself
   * (ownership, session/term match, active, expired, usage limit) whenever
   * the school requires one — see `require_pin_for_pdf_download` in
   * `GET /student/sessions`'s `meta` and `GET /settings/result-page`. When a
   * school has turned that requirement off, `pin_code` is accepted but
   * optional.
   *
   * There is deliberately no separate `POST /student/results/preview` call
   * first. The backend counts a PIN use on *every* successful validation,
   * preview included, so checking the PIN there and then downloading spent
   * two uses per download. The download endpoint's own error body is read
   * instead (see `readDownloadErrorMessage`).
   */
  downloadResult: async ({
    session,
    term,
    pin,
    studentName,
    sessionName,
    termName,
  }: ValidateResultParams): Promise<StudentResultDownload> => {
    const fileName =
      studentName && sessionName && termName
        ? `${sanitizeForFilename(studentName)}-${sanitizeForFilename(sessionName)}-${sanitizeForFilename(termName)}-term.pdf`
        : `student-result-${session}-${term}-term.pdf`;

    const cacheDirectory = await ensureResultCacheDirectory();
    if (!cacheDirectory) {
      throw new Error("The device cache is unavailable.");
    }
    const localUri = `${cacheDirectory}${fileName}`;

    if (isDemoModeEnabled) {
      await demoDelay(450);
      return { fileName, localUri: await copyDemoResultTo(localUri) };
    }

    const baseUrl = await getApiBaseUrl();
    if (!baseUrl) {
      throw new Error("The API URL is unavailable.");
    }
    const token = await getToken();
    if (!token) throw new Error("You must sign in before downloading results.");

    const query = new URLSearchParams({ session_id: session, term_id: term });
    if (pin.trim()) query.set("pin_code", pin.trim());

    const remoteUrl = `${baseUrl.replace(/\/$/, "")}/student/results/download.pdf?${query}`;
    const downloaded = await FileSystem.downloadAsync(remoteUrl, localUri, {
      headers: {
        Authorization: `Bearer ${token}`,
        // JSON must come first. Laravel only renders errors as JSON when the
        // *first* accepted type is JSON (`Request::wantsJson`); with
        // `application/pdf` alone a rejected PIN becomes a redirect, which
        // `downloadAsync` follows to an HTML page and reports as a 200. A
        // successful download is still sent as `application/pdf`.
        Accept: "application/json, application/pdf",
      },
    });
    if (downloaded.status < 200 || downloaded.status >= 300) {
      const message = await readDownloadErrorMessage(
        downloaded.uri,
        downloaded.status,
      );
      throw new Error(message);
    }
    if (!isPdfResponse(downloaded.headers)) {
      await FileSystem.deleteAsync(downloaded.uri, { idempotent: true });
      throw new Error(RESULT_DOWNLOAD_FALLBACK_MESSAGE);
    }

    // Fetches into the cache only — the cache dir is temporary and the OS can
    // purge it. Persisting it is a separate, explicit step (`saveToDevice`
    // below), chosen after the fact rather than assumed, so one fetch can
    // back "View", "Save to Phone" and "Share" without hitting the backend
    // again — the backend counts each `download.pdf` call as one use of the
    // PIN, so re-fetching just to switch actions would burn another use for
    // what the student experiences as one result.
    return { fileName, localUri: downloaded.uri };
  },

  /**
   * Persists a PDF already fetched by `downloadResult` (still sitting in the
   * cache) to a location the student can find again later. Only called once
   * the student explicitly picks "Save to Phone" — never automatically.
   */
  saveToDevice: async (result: StudentResultDownload): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return;
    }
    if (!result.localUri) {
      throw new Error("Nothing to save. Download the result again.");
    }
    await saveToDeviceSilently(result.localUri, result.fileName);
  },

  /**
   * Opens the OS share sheet for a PDF already fetched by `downloadResult`.
   * Deliberately separate from — and never called by — `downloadResult`,
   * so saving a result never implies sharing it, and vice versa.
   */
  shareResult: async (localUri: string): Promise<void> => {
    if (isDemoModeEnabled) {
      await demoDelay(200);
      return;
    }

    if (!(await Sharing.isAvailableAsync())) {
      throw new Error("Sharing is not available on this device.");
    }

    await Sharing.shareAsync(localUri, {
      mimeType: "application/pdf",
      dialogTitle: "Share result slip",
    });
  },
};

export default StudentService;
