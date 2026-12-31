export type ThemeMode = "light" | "dark";

export type SnowMode = "auto" | "always" | "off";

export type TimeFormat = "24h" | "12h";

export type Language = "id" | "en";

export type WaReminderLeadTime = "48h" | "24h" | "12h";

export type AppScreen = "splash" | "intro" | "login" | "register" | "app";

export type BottomTab = "home" | "tugas" | "jadwal" | "kelas" | "profil";

export type TaskStatus = "belum_mulai" | "dikerjakan" | "selesai";

export type DayName = "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat" | "Sabtu" | "Minggu";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  major: string;
  semester: number;
  passwordHash: string;
  authProvider: "email" | "google";
  avatarUrl?: string;
  waNumber?: string;
  waReminderEnabled: boolean;
  waReminderLeadTime?: WaReminderLeadTime;
  privacyAccepted: boolean;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  course: string;
  deadline: string; // ISO datetime
  status: TaskStatus;
  elenaUrl?: string;
  description?: string;
  notes?: string; // Private to this account.
  sourceClassCode?: string;
  sharedSyncId?: string;
  createdAt?: string;
}

export type FeedbackCategory = "feature" | "bug" | "ui" | "other";

export interface FeedbackEntry {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  message: string;
  rating?: number;
  category?: FeedbackCategory;
  attachmentName?: string;
  createdAt: string;
}

export type ExamType = "UTS" | "UAS" | "Susulan";
export type AgendaCategory = "academic" | "exam" | "holiday" | "admin";
export interface AcademicEvent {
  id: string;
  title: string;
  startDate: string;
  endDate: string; // inclusive local date
  category: AgendaCategory;
  suspendClasses?: boolean;
  notes?: string;
  originalRange?: string;
  reviewNote?: string;
  externalUid?: string;
}

export interface ScheduleItem {
  date?: string; // absent for weekly classes
  exam?: ExamType;
  classCode?: string;
  from?: string;
  until?: string;
  exceptions?: string[];
  notes?: string;
  link?: string;
  id: string;
  day: DayName;
  course: string;
  startTime: string; // "09:00"
  endTime: string; // "11:30"
  room: string;
  lecturer?: string;
  type: "Kuliah" | "Praktikum" | "Kegiatan";
  sourceClassCode?: string;
  sharedSyncId?: string;
}

export interface ClassRoom {
  id: string;
  code: string;
  name: string;
  role: "admin" | "member";
  memberCount: number;
  createdAt: string;
}

export interface MemberProfile {
  userId: string;
  fullName: string;
  avatarUrl?: string;
  role: "admin" | "leader" | "member";
  joinedAt: string;
}

export interface ClassAnnouncement {
  id: string;
  classCode: string;
  className: string;
  title: string;
  message: string;
  priority: "info" | "penting";
  authorName: string;
  createdAt: string;
}

export interface StudyGroupSubtask {
  id: string;
  title: string;
  assignee?: string;
  done: boolean;
}

export interface StudyGroup {
  id: string;
  code?: string;
  name: string;
  course: string;
  memberCount: number;
  memberInitials: string[];
  progress: number; // 0 - 100
  workspaceUrl?: string;
  notes?: string;
  subtasks?: StudyGroupSubtask[];
}

export interface UserAcademicData {
  events: AcademicEvent[];
  tasks: TaskItem[];
  schedules: ScheduleItem[];
  classes: ClassRoom[];
  groups: StudyGroup[];
}
