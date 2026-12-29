export type ThemeMode = "light" | "dark";

export type TimeFormat = "24h" | "12h";

export type Language = "id" | "en";

export type WaReminderLeadTime = "48h" | "24h" | "12h";

export type AppScreen = "splash" | "intro" | "login" | "register" | "app";

export type BottomTab = "home" | "tugas" | "jadwal" | "kelas" | "profil";

export type TaskStatus = "belum_mulai" | "dikerjakan" | "selesai";

export type DayName = "Senin" | "Selasa" | "Rabu" | "Kamis" | "Jumat";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  major: string;
  semester: number;
  passwordHash: string;
  authProvider: "email" | "google_sim" | "whatsapp_sim";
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
  notes?: string;
  sourceClassCode?: string;
}

export interface ScheduleItem {
  id: string;
  day: DayName;
  course: string;
  startTime: string; // "09:00"
  endTime: string; // "11:30"
  room: string;
  lecturer?: string;
  type: "Kuliah" | "Praktikum" | "Kegiatan";
  sourceClassCode?: string;
}

export interface ClassRoom {
  id: string;
  code: string;
  name: string;
  role: "admin" | "member";
  memberCount: number;
  createdAt: string;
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

export interface StudyGroup {
  id: string;
  name: string;
  course: string;
  memberCount: number;
  memberInitials: string[];
  progress: number; // 0 - 100
}

export interface UserAcademicData {
  tasks: TaskItem[];
  schedules: ScheduleItem[];
  classes: ClassRoom[];
  groups: StudyGroup[];
}
