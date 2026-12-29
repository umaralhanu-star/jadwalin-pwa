import { demoExams, sttnfEvents } from "./schedule";
import { UserAcademicData, UserAccount } from "@/types/jadwalin";

export const STORAGE_KEYS = {
  USERS: "jadwalin_users",
  SESSION: "jadwalin_session",
  INTRO_SEEN: "jadwalin_intro_seen",
  SNOW: "jadwalin_snow",
  THEME: "jadwalin_theme",
  TIME_FORMAT: "jadwalin_time_format",
  LANGUAGE: "jadwalin_language",
  NOTIFS_READ_PREFIX: "jadwalin_notifs_read_",
  USER_DATA_PREFIX: "jadwalin_data_",
} as const;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashPasswordLocal(password: string): string {
  // Lightweight deterministic obfuscation for client-only exhibition MVP
  let hash = 0;
  const salted = `jadwalin_mvp::${password}`;
  for (let i = 0; i < salted.length; i++) {
    const char = salted.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `h_${Math.abs(hash).toString(36)}_${salted.length}`;
}

export const DEMO_USER_ID = "usr_demo_zidan";

export const DEMO_USER_ACCOUNT: UserAccount = {
  id: DEMO_USER_ID,
  name: "Zidan",
  email: "zidan29940038@student.nurulfikri.ac.id",
  major: "Ilmu Komunikasi",
  semester: 3,
  passwordHash: hashPasswordLocal("demo123"),
  authProvider: "email",
  waNumber: "081234567890",
  waReminderEnabled: true,
  privacyAccepted: true,
  createdAt: "2026-11-01T08:00:00.000Z",
};

export function createEmptyAcademicData(): UserAcademicData {
  return {
    tasks: [],
    events: [],
    schedules: [],
    classes: [],
    groups: [],
  };
}

export function createDemoAcademicData(): UserAcademicData {
  const now = new Date();
  const todayEvening = new Date(now);
  todayEvening.setHours(20, 0, 0, 0);

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  tomorrow.setHours(17, 0, 0, 0);

  const inThreeDays = new Date(now);
  inThreeDays.setDate(now.getDate() + 3);
  inThreeDays.setHours(23, 59, 0, 0);

  return {
    tasks: [
      {
        id: "tsk_demo_1",
        title: "Checkpoint MVP",
        description: "Buat prototipe aplikasi mobile di Figma dengan minimal 5 layar yang saling terhubung.\n\nKumpulkan tautan prototipe dan dokumentasi PDF di Elena.",
        course: "Perancangan Desain UI/UX",
        deadline: todayEvening.toISOString(),
        status: "belum_mulai",
        elenaUrl: "https://elena.nurulfikri.ac.id",
        sourceClassCode: "UIUX-26B",
      },
      {
        id: "tsk_demo_2",
        title: "Tilawah surat pilihan",
        course: "Pendidikan Agama",
        deadline: tomorrow.toISOString(),
        status: "belum_mulai",
        elenaUrl: "https://elena.nurulfikri.ac.id",
      },
      {
        id: "tsk_demo_3",
        title: "Analisis Regresi Linear",
        course: "Statistika",
        deadline: inThreeDays.toISOString(),
        status: "dikerjakan",
        elenaUrl: "https://elena.nurulfikri.ac.id",
        sourceClassCode: "BISDIG-26A",
      },
      {
        id: "tsk_demo_4",
        title: "Ringkasan Jurnal Komunikasi",
        course: "Literasi Teknologi Digital",
        deadline: inThreeDays.toISOString(),
        status: "selesai",
        elenaUrl: "https://elena.nurulfikri.ac.id",
      },
    ],
    events: sttnfEvents,
    schedules: [
      ...demoExams,
      {
        id: "sch_demo_1",
        day: "Senin",
        course: "Literasi Teknologi Digital",
        startTime: "09:00",
        endTime: "11:30",
        room: "Ruang B-101",
        type: "Kuliah",
        sourceClassCode: "BISDIG-26A",
      },
      {
        id: "sch_demo_2",
        day: "Senin",
        course: "Pembentukan Karakter",
        startTime: "13:00",
        endTime: "14:40",
        room: "Ruang B-101",
        type: "Kuliah",
      },
      {
        id: "sch_demo_3",
        day: "Senin",
        course: "Bahasa Indonesia",
        startTime: "15:20",
        endTime: "17:00",
        room: "Ruang B-101",
        type: "Kuliah",
      },
      {
        id: "sch_demo_4",
        day: "Selasa",
        course: "Perancangan Desain UI/UX",
        startTime: "08:00",
        endTime: "10:30",
        room: "Lab Desain 2",
        type: "Praktikum",
        sourceClassCode: "UIUX-26B",
      },
      {
        id: "sch_demo_5",
        day: "Rabu",
        course: "Statistika",
        startTime: "10:00",
        endTime: "12:00",
        room: "Ruang B2.04",
        type: "Kuliah",
        sourceClassCode: "BISDIG-26A",
      },
      {
        id: "sch_demo_6",
        day: "Kamis",
        course: "Pengantar Bisnis & Manajemen",
        startTime: "13:00",
        endTime: "15:00",
        room: "Ruang A1.12",
        type: "Kuliah",
        sourceClassCode: "BISDIG-26A",
      },
    ],
    classes: [
      {
        id: "cls_demo_1",
        code: "BISDIG-26A",
        name: "Bisnis Digital 2026 A",
        role: "admin",
        memberCount: 28,
        createdAt: "2026-11-01T08:00:00.000Z",
      },
      {
        id: "cls_demo_2",
        code: "UIUX-26B",
        name: "Perancangan UI/UX B",
        role: "member",
        memberCount: 24,
        createdAt: "2026-11-03T08:00:00.000Z",
      },
    ],
    groups: [
      {
        id: "grp_demo_1",
        name: "Kelompok 4 · Business Model Canvas",
        course: "Pengantar Bisnis & Manajemen",
        memberCount: 5,
        memberInitials: ["Z", "N", "A"],
        progress: 60,
      },
      {
        id: "grp_demo_2",
        name: "Kelompok 1 · Checkpoint MVP",
        course: "Perancangan Desain UI/UX",
        memberCount: 4,
        memberInitials: ["Z", "N", "A"],
        progress: 30,
      },
      {
        id: "grp_demo_3",
        name: "Kelompok 2 · Studi Kasus Regresi",
        course: "Statistika",
        memberCount: 5,
        memberInitials: ["Z", "N", "A"],
        progress: 80,
      },
    ],
  };
}

export function safeReadJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWriteJSON<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
