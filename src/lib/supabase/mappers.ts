import { WEEKDAYS } from "@/lib/dateUtils";
import type { SharedClassRecord } from "@/lib/classCatalog";
import type {
  AcademicEvent,
  AgendaCategory,
  ClassAnnouncement,
  ClassRoom,
  DayName,
  ExamType,
  Language,
  ScheduleItem,
  SnowMode,
  StudyGroup,
  StudyGroupSubtask,
  TaskItem,
  TaskStatus,
  ThemeMode,
  TimeFormat,
  UserAccount,
  WaReminderLeadTime,
} from "@/types/jadwalin";
import type { Tables } from "./database.types";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value?: string | null): boolean {
  return Boolean(value && UUID_REGEX.test(value));
}

export function generateUuid(): string {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function ensureEntityUuid(rawId?: string): {
  id: string;
  externalUid?: string;
} {
  if (rawId && isUuid(rawId)) {
    return { id: rawId };
  }
  return {
    id: generateUuid(),
    externalUid: rawId && rawId.trim() ? rawId.trim() : undefined,
  };
}

/* ---------- Enum & Scalar Mappers ---------- */

export function uiToDbTaskStatus(
  status: TaskStatus
): "todo" | "in_progress" | "done" {
  if (status === "dikerjakan") return "in_progress";
  if (status === "selesai") return "done";
  return "todo";
}

export function dbToUiTaskStatus(status?: string | null): TaskStatus {
  if (status === "in_progress") return "dikerjakan";
  if (status === "done") return "selesai";
  return "belum_mulai";
}

export function uiToDbDayOfWeek(day: DayName): number {
  const idx = WEEKDAYS.indexOf(day);
  return idx >= 0 ? idx + 1 : 1;
}

export function dbToUiDayOfWeek(dayOfWeek: number): DayName {
  const clamped = Math.max(1, Math.min(7, Number(dayOfWeek) || 1));
  return WEEKDAYS[clamped - 1] || "Senin";
}

export function uiToDbAnnouncementPriority(
  priority: "info" | "penting"
): "info" | "important" {
  return priority === "penting" ? "important" : "info";
}

export function dbToUiAnnouncementPriority(
  priority?: string | null
): "info" | "penting" {
  return priority === "important" ? "penting" : "info";
}

export function uiToDbWaHours(lead?: WaReminderLeadTime): 12 | 24 | 48 {
  if (lead === "12h") return 12;
  if (lead === "24h") return 24;
  return 48;
}

export function dbToUiWaLeadTime(hours?: number | null): WaReminderLeadTime {
  if (hours === 12) return "12h";
  if (hours === 24) return "24h";
  return "48h";
}

export function trimDbTime(timeStr: string): string {
  return (timeStr || "08:00").slice(0, 5);
}

/* ---------- Entity Mappers ---------- */

export interface CloudUserPrefs {
  theme: ThemeMode;
  snowMode: SnowMode;
  timeFormat: TimeFormat;
  language: Language;
  notifsLastReadAt: string | null;
  onboardingCompleted: boolean;
}

export function mapProfileToUserAndPrefs(
  profile: Tables<"profiles">,
  providerRaw?: string
): { account: UserAccount; prefs: CloudUserPrefs } {
  const authProvider: UserAccount["authProvider"] =
    providerRaw === "google" ? "google" : "email";

  const account: UserAccount = {
    id: profile.id,
    name:
      profile.full_name?.trim() ||
      profile.email.split("@")[0] ||
      "Mahasiswa",
    email: profile.email,
    major: profile.major?.trim() || "Bisnis Digital",
    semester: profile.semester ?? 1,
    passwordHash: "",
    authProvider,
    avatarUrl: profile.avatar_url || undefined,
    waNumber: profile.whatsapp_number || undefined,
    waReminderEnabled: Boolean(profile.wa_reminder_enabled),
    waReminderLeadTime: dbToUiWaLeadTime(profile.wa_reminder_hours_before),
    privacyAccepted: Boolean(profile.privacy_accepted),
    createdAt: profile.created_at,
  };

  const prefs: CloudUserPrefs = {
    theme: profile.theme === "dark" ? "dark" : "light",
    snowMode:
      profile.snow_mode === "always" || profile.snow_mode === "off"
        ? profile.snow_mode
        : "auto",
    timeFormat: profile.time_format === "12h" ? "12h" : "24h",
    language: profile.language === "en" ? "en" : "id",
    notifsLastReadAt: profile.notifs_last_read_at,
    onboardingCompleted: Boolean(profile.onboarding_completed),
  };

  return { account, prefs };
}

export function mapDbTaskToTaskItem(
  row: Tables<"tasks">,
  userStatusMap: Map<string, Tables<"task_user_status">>,
  classIdToCode: Map<string, string>
): TaskItem {
  const classCode = row.class_id ? classIdToCode.get(row.class_id) : undefined;
  const personalStatus = row.class_id ? userStatusMap.get(row.id) : undefined;

  return {
    id: row.id,
    title: row.title,
    course: row.course_name || "Mata Kuliah Umum",
    deadline: row.due_at,
    status: row.class_id
      ? dbToUiTaskStatus(personalStatus?.status)
      : dbToUiTaskStatus(row.status),
    elenaUrl: row.elena_url || undefined,
    description: row.description || undefined,
    notes: row.class_id
      ? personalStatus?.private_notes || undefined
      : row.private_notes || undefined,
    sourceClassCode: classCode,
    sharedSyncId: row.class_id ? row.id : undefined,
    createdAt: row.created_at,
  };
}

export function mapDbScheduleToScheduleItem(
  row: Tables<"schedules">,
  classIdToCode: Map<string, string>
): ScheduleItem {
  const classCode = row.class_id ? classIdToCode.get(row.class_id) : undefined;
  const validType: ScheduleItem["type"] =
    row.schedule_type === "Praktikum" || row.schedule_type === "Kegiatan"
      ? row.schedule_type
      : "Kuliah";
  const validExam: ExamType | undefined =
    row.exam_type === "UTS" ||
    row.exam_type === "UAS" ||
    row.exam_type === "Susulan"
      ? row.exam_type
      : undefined;

  return {
    id: row.id,
    day: dbToUiDayOfWeek(row.day_of_week),
    course: row.course_name,
    startTime: trimDbTime(row.start_time),
    endTime: trimDbTime(row.end_time),
    room: row.room || "",
    lecturer: row.lecturer || undefined,
    type: validType,
    date: row.event_date || undefined,
    exam: validExam,
    classCode: row.class_code || undefined,
    from: row.effective_from || undefined,
    until: row.effective_until || undefined,
    exceptions:
      Array.isArray(row.exceptions) && row.exceptions.length > 0
        ? row.exceptions
        : undefined,
    notes: row.notes || undefined,
    link: row.link || undefined,
    sourceClassCode: classCode,
    sharedSyncId: row.class_id ? row.id : undefined,
  };
}

export function mapDbEventToAcademicEvent(
  row: Tables<"academic_events">
): AcademicEvent {
  const validCat: AgendaCategory =
    row.category === "exam" ||
    row.category === "holiday" ||
    row.category === "admin"
      ? row.category
      : "academic";

  return {
    id: row.id,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date,
    category: validCat,
    suspendClasses: row.suspend_classes || undefined,
    notes: row.notes || undefined,
    originalRange: row.original_range || undefined,
    reviewNote: row.review_note || undefined,
    externalUid: row.external_uid || undefined,
  };
}

export function mapDbAnnouncementToUi(
  row: Tables<"class_announcements">,
  classCode: string,
  className: string
): ClassAnnouncement {
  const rawAuthor = row.author_name?.trim() || "Admin Kelas";
  const authorName = rawAuthor.includes("(Admin)")
    ? rawAuthor
    : `${rawAuthor} (Admin)`;

  return {
    id: row.id,
    classCode,
    className,
    title: row.title,
    message: row.body,
    priority: dbToUiAnnouncementPriority(row.priority),
    authorName,
    createdAt: row.created_at,
  };
}

export function parseSubtasksJson(raw: unknown): StudyGroupSubtask[] {
  if (!Array.isArray(raw)) return [];
  const list: StudyGroupSubtask[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.title !== "string" || !obj.title.trim()) continue;
    list.push({
      id:
        typeof obj.id === "string" && obj.id
          ? obj.id
          : `sub_${Math.random().toString(36).slice(2, 8)}`,
      title: obj.title.trim(),
      assignee:
        typeof obj.assignee === "string" && obj.assignee.trim()
          ? obj.assignee.trim()
          : undefined,
      done: Boolean(obj.done),
    });
  }
  return list;
}

export function mapDbStudyGroupToUi(
  row: Tables<"study_groups">,
  memberNames: string[]
): StudyGroup {
  const initials =
    memberNames.length > 0
      ? memberNames
          .slice(0, 5)
          .map((n) => (n.trim().charAt(0) || "M").toUpperCase())
      : ["M"];
  const realCount = Math.max(1, memberNames.length);
  const targetCount = row.member_count_target ?? realCount;

  return {
    id: row.id,
    code: row.invite_code || undefined,
    name: row.name,
    course: row.course_name || "Mata Kuliah",
    memberCount: Math.max(realCount, targetCount),
    memberInitials: initials,
    progress: Math.max(0, Math.min(100, row.progress || 0)),
    workspaceUrl: row.workspace_url || undefined,
    notes: row.description || undefined,
    subtasks: parseSubtasksJson(row.subtasks),
  };
}

export function buildCloudClassStructures(params: {
  userId: string;
  classes: Tables<"classes">[];
  members: Tables<"class_members">[];
  announcements: Tables<"class_announcements">[];
  tasks: TaskItem[];
  schedules: ScheduleItem[];
}): {
  classRooms: ClassRoom[];
  registry: Record<string, SharedClassRecord>;
  classCodeToId: Record<string, string>;
} {
  const { userId, classes, members, announcements, tasks, schedules } = params;
  const countByClassId = new Map<string, number>();
  const myRoleByClassId = new Map<string, "admin" | "member">();

  for (const m of members) {
    countByClassId.set(m.class_id, (countByClassId.get(m.class_id) || 0) + 1);
    if (m.user_id === userId) {
      myRoleByClassId.set(
        m.class_id,
        m.role === "admin" ? "admin" : "member"
      );
    }
  }

  const classRooms: ClassRoom[] = [];
  const registry: Record<string, SharedClassRecord> = {};
  const classCodeToId: Record<string, string> = {};

  for (const cls of classes) {
    const role: "admin" | "member" =
      myRoleByClassId.get(cls.id) ||
      (cls.created_by === userId ? "admin" : "member");
    const memberCount = Math.max(1, countByClassId.get(cls.id) || 1);

    classCodeToId[cls.code] = cls.id;
    classRooms.push({
      id: cls.id,
      code: cls.code,
      name: cls.name,
      role,
      memberCount,
      createdAt: cls.created_at,
    });

    const clsAnns = announcements
      .filter((a) => a.class_id === cls.id)
      .map((a) => mapDbAnnouncementToUi(a, cls.code, cls.name));

    const clsTasks = tasks
      .filter((t) => t.sourceClassCode === cls.code)
      .map(({ id: _id, status: _st, notes: _nt, ...rest }) => rest);

    const clsSchedules = schedules
      .filter((s) => s.sourceClassCode === cls.code)
      .map(({ id: _id, ...rest }) => rest);

    registry[cls.code] = {
      code: cls.code,
      name: cls.name,
      adminUserId: cls.created_by,
      memberCount,
      createdAt: cls.created_at,
      tasks: clsTasks,
      schedules: clsSchedules,
      announcements: clsAnns,
    };
  }

  return { classRooms, registry, classCodeToId };
}
