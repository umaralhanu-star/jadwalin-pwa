import { demoExams, sttnfEvents } from "./schedule";
import { getDefaultGroupRegistry } from "./classCatalog";
import { UserAcademicData, UserAccount } from "@/types/jadwalin";

export const STORAGE_KEYS = {
  USERS: "jadwalin_users",
  SESSION: "jadwalin_session",
  INTRO_SEEN: "jadwalin_intro_seen",
  SNOW: "jadwalin_snow",
  THEME: "jadwalin_theme",
  TIME_FORMAT: "jadwalin_time_format",
  LANGUAGE: "jadwalin_language",
  FEEDBACKS: "jadwalin_feedbacks",
  NOTIFS_READ_PREFIX: "jadwalin_notifs_read_",
  ALIN_CHAT_PREFIX: "jadwalin_alin_chat_",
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
  major: "Bisnis Digital",
  semester: 1,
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

  const inFourDays = new Date(now);
  inFourDays.setDate(now.getDate() + 4);
  inFourDays.setHours(23, 59, 0, 0);

  const inFiveDays = new Date(now);
  inFiveDays.setDate(now.getDate() + 5);
  inFiveDays.setHours(20, 0, 0, 0);

  return {
    tasks: [
      {
        id: "tsk_demo_1",
        title: "Checkpoint MVP Prototype",
        description: "Buat prototipe aplikasi mobile di Figma dengan minimal 5 layar yang saling terhubung.\n\nSertakan link Figma dan hasil usability testing di Elena.",
        course: "Perancangan Desain UI/UX",
        deadline: todayEvening.toISOString(),
        status: "belum_mulai",
        elenaUrl: "https://elena.nurulfikri.ac.id",
        sourceClassCode: "UIUX-26B",
        sharedSyncId: "sync_tsk_uiux_1",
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
        description: "Unggah file PDF & dataset CSV ke Elena.",
        course: "Statistika",
        deadline: inThreeDays.toISOString(),
        status: "dikerjakan",
        elenaUrl: "https://elena.nurulfikri.ac.id",
        sourceClassCode: "BISDIG-26A",
        sharedSyncId: "sync_tsk_bisdig_1",
      },
      {
        id: "tsk_demo_5",
        title: "Design System Audit",
        course: "Perancangan Desain UI/UX",
        deadline: inFourDays.toISOString(),
        status: "belum_mulai",
        elenaUrl: "https://elena.nurulfikri.ac.id",
        sourceClassCode: "UIUX-26B",
        sharedSyncId: "sync_tsk_uiux_2",
      },
      {
        id: "tsk_demo_6",
        title: "Business Model Canvas UMKM",
        description: "Presentasi kelompok 10 menit.",
        course: "Pengantar Bisnis & Manajemen",
        deadline: inFiveDays.toISOString(),
        status: "belum_mulai",
        elenaUrl: "https://elena.nurulfikri.ac.id",
        sourceClassCode: "BISDIG-26A",
        sharedSyncId: "sync_tsk_bisdig_2",
      },
      {
        id: "tsk_demo_4",
        title: "Ringkasan Jurnal Ekonomi Digital",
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
        classCode: "1BD01",
        type: "Kuliah",
        sourceClassCode: "BISDIG-26A",
        sharedSyncId: "sync_sch_bisdig_1",
      },
      {
        id: "sch_demo_2",
        day: "Senin",
        course: "Pembentukan Karakter",
        startTime: "13:00",
        endTime: "14:40",
        room: "Ruang B-101",
        classCode: "1BD01",
        type: "Kuliah",
      },
      {
        id: "sch_demo_3",
        day: "Senin",
        course: "Bahasa Indonesia",
        startTime: "15:20",
        endTime: "17:00",
        room: "Ruang B-101",
        classCode: "1BD01",
        type: "Kuliah",
      },
      {
        id: "sch_demo_4",
        day: "Selasa",
        course: "Perancangan Desain UI/UX",
        startTime: "08:00",
        endTime: "10:30",
        room: "Lab Desain 2",
        classCode: "1BD01",
        type: "Praktikum",
        sourceClassCode: "UIUX-26B",
        sharedSyncId: "sync_sch_uiux_1",
      },
      {
        id: "sch_demo_7",
        day: "Rabu",
        course: "Pendidikan Agama",
        startTime: "08:00",
        endTime: "09:40",
        room: "Ruang A-304",
        classCode: "1BD01",
        type: "Kuliah",
      },
      {
        id: "sch_demo_5",
        day: "Rabu",
        course: "Statistika",
        startTime: "10:00",
        endTime: "12:00",
        room: "Ruang B2.04",
        classCode: "1BD01",
        type: "Kuliah",
        sourceClassCode: "BISDIG-26A",
        sharedSyncId: "sync_sch_bisdig_2",
      },
      {
        id: "sch_demo_8",
        day: "Kamis",
        course: "Studio Interaksi Manusia-Komputer",
        startTime: "09:30",
        endTime: "11:10",
        room: "Lab Desain 1",
        type: "Praktikum",
        sourceClassCode: "UIUX-26B",
        sharedSyncId: "sync_sch_uiux_2",
      },
      {
        id: "sch_demo_6",
        day: "Kamis",
        course: "Pengantar Bisnis & Manajemen",
        startTime: "13:00",
        endTime: "15:00",
        room: "Ruang A1.12",
        classCode: "1BD01",
        type: "Kuliah",
        sourceClassCode: "BISDIG-26A",
        sharedSyncId: "sync_sch_bisdig_3",
      },
      {
        id: "sch_demo_9",
        day: "Jumat",
        course: "Ekonomi Digital",
        startTime: "08:30",
        endTime: "11:00",
        room: "Ruang A-304",
        classCode: "1BD01",
        type: "Kuliah",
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
    groups: Object.values(getDefaultGroupRegistry()),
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
