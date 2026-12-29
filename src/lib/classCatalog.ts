import { ClassAnnouncement, ScheduleItem, TaskItem } from "@/types/jadwalin";

export interface SharedClassRecord {
  code: string;
  name: string;
  adminUserId: string;
  memberCount: number;
  createdAt: string;
  tasks: Omit<TaskItem, "id" | "status">[];
  schedules: Omit<ScheduleItem, "id">[];
  announcements?: ClassAnnouncement[];
}

export const CLASS_REGISTRY_KEY = "jadwalin_class_registry";

function makeFutureIso(daysAhead: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export function getDefaultClassRegistry(): Record<string, SharedClassRecord> {
  return {
    "BISDIG-26A": {
      code: "BISDIG-26A",
      name: "Bisnis Digital 2026 A",
      adminUserId: "usr_demo_zidan",
      memberCount: 28,
      createdAt: "2026-11-01T08:00:00.000Z",
      announcements: [
        {
          id: "ann_demo_bisdig_1",
          classCode: "BISDIG-26A",
          className: "Bisnis Digital 2026 A",
          title: "Perubahan Ruang Kuliah Statistika",
          message:
            "Info dari dosen pengampu: pertemuan minggu ini pindah ke Ruang B2.04 dan harap membawa laptop untuk praktik regresi.",
          priority: "penting",
          authorName: "Zidan (Admin)",
          createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        },
      ],
      tasks: [
        {
          title: "Analisis Regresi Linear",
          course: "Statistika",
          deadline: makeFutureIso(3, 23, 59),
          elenaUrl: "https://elena.nurulfikri.ac.id",
          description: "Unggah file PDF & dataset CSV ke Elena.",
          sourceClassCode: "BISDIG-26A",
        },
        {
          title: "Business Model Canvas UMKM",
          course: "Pengantar Bisnis & Manajemen",
          deadline: makeFutureIso(5, 20, 0),
          elenaUrl: "https://elena.nurulfikri.ac.id",
          description: "Presentasi kelompok 10 menit.",
          sourceClassCode: "BISDIG-26A",
        },
      ],
      schedules: [
        {
          day: "Senin",
          course: "Literasi Teknologi Digital",
          startTime: "09:00",
          endTime: "11:30",
          room: "Ruang B-101",
          type: "Kuliah",
          sourceClassCode: "BISDIG-26A",
        },
        {
          day: "Rabu",
          course: "Statistika",
          startTime: "10:00",
          endTime: "12:00",
          room: "Ruang B2.04",
          type: "Kuliah",
          sourceClassCode: "BISDIG-26A",
        },
        {
          day: "Kamis",
          course: "Pengantar Bisnis & Manajemen",
          startTime: "13:00",
          endTime: "15:00",
          room: "Ruang A1.12",
          type: "Kuliah",
          sourceClassCode: "BISDIG-26A",
        },
      ],
    },
    "UIUX-26B": {
      code: "UIUX-26B",
      name: "Perancangan UI/UX B",
      adminUserId: "usr_lecturer_uiux",
      memberCount: 24,
      createdAt: "2026-11-03T08:00:00.000Z",
      announcements: [
        {
          id: "ann_demo_uiux_1",
          classCode: "UIUX-26B",
          className: "Perancangan UI/UX B",
          title: "Persiapan Presentasi Checkpoint MVP",
          message:
            "Setiap kelompok menyiapkan link Figma prototype dan 3 temuan usability testing sebelum sesi kelas dimulai.",
          priority: "info",
          authorName: "PJ Kelas UI/UX",
          createdAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
        },
      ],
      tasks: [
        {
          title: "Checkpoint MVP Prototype",
          course: "Perancangan Desain UI/UX",
          deadline: makeFutureIso(1, 20, 0),
          elenaUrl: "https://elena.nurulfikri.ac.id",
          description: "Sertakan link Figma dan hasil usability testing.",
          sourceClassCode: "UIUX-26B",
        },
        {
          title: "Design System Audit",
          course: "Perancangan Desain UI/UX",
          deadline: makeFutureIso(4, 23, 59),
          elenaUrl: "https://elena.nurulfikri.ac.id",
          sourceClassCode: "UIUX-26B",
        },
      ],
      schedules: [
        {
          day: "Selasa",
          course: "Perancangan Desain UI/UX",
          startTime: "08:00",
          endTime: "10:30",
          room: "Lab Desain 2",
          type: "Praktikum",
          sourceClassCode: "UIUX-26B",
        },
        {
          day: "Kamis",
          course: "Studio Interaksi Manusia-Komputer",
          startTime: "09:30",
          endTime: "11:10",
          room: "Lab Desain 1",
          type: "Praktikum",
          sourceClassCode: "UIUX-26B",
        },
      ],
    },
    "STAT-26C": {
      code: "STAT-26C",
      name: "Statistika Terapan C",
      adminUserId: "usr_lecturer_stat",
      memberCount: 31,
      createdAt: "2026-11-05T08:00:00.000Z",
      tasks: [
        {
          title: "Kuis Uji Hipotesis",
          course: "Statistika Terapan",
          deadline: makeFutureIso(2, 17, 0),
          elenaUrl: "https://elena.nurulfikri.ac.id",
          sourceClassCode: "STAT-26C",
        },
      ],
      schedules: [
        {
          day: "Selasa",
          course: "Statistika Terapan",
          startTime: "13:00",
          endTime: "14:40",
          room: "Ruang B2.04",
          type: "Kuliah",
          sourceClassCode: "STAT-26C",
        },
      ],
    },
  };
}

export function normalizeClassCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
}
