import {
  ClassAnnouncement,
  ScheduleItem,
  StudyGroup,
  TaskItem,
} from "@/types/jadwalin";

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
          sharedSyncId: "sync_tsk_bisdig_1",
        },
        {
          title: "Business Model Canvas UMKM",
          course: "Pengantar Bisnis & Manajemen",
          deadline: makeFutureIso(5, 20, 0),
          elenaUrl: "https://elena.nurulfikri.ac.id",
          description: "Presentasi kelompok 10 menit.",
          sourceClassCode: "BISDIG-26A",
          sharedSyncId: "sync_tsk_bisdig_2",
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
          sharedSyncId: "sync_sch_bisdig_1",
        },
        {
          day: "Rabu",
          course: "Statistika",
          startTime: "10:00",
          endTime: "12:00",
          room: "Ruang B2.04",
          type: "Kuliah",
          sourceClassCode: "BISDIG-26A",
          sharedSyncId: "sync_sch_bisdig_2",
        },
        {
          day: "Kamis",
          course: "Pengantar Bisnis & Manajemen",
          startTime: "13:00",
          endTime: "15:00",
          room: "Ruang A1.12",
          type: "Kuliah",
          sourceClassCode: "BISDIG-26A",
          sharedSyncId: "sync_sch_bisdig_3",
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
          sharedSyncId: "sync_tsk_uiux_1",
        },
        {
          title: "Design System Audit",
          course: "Perancangan Desain UI/UX",
          deadline: makeFutureIso(4, 23, 59),
          elenaUrl: "https://elena.nurulfikri.ac.id",
          sourceClassCode: "UIUX-26B",
          sharedSyncId: "sync_tsk_uiux_2",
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
          sharedSyncId: "sync_sch_uiux_1",
        },
        {
          day: "Kamis",
          course: "Studio Interaksi Manusia-Komputer",
          startTime: "09:30",
          endTime: "11:10",
          room: "Lab Desain 1",
          type: "Praktikum",
          sourceClassCode: "UIUX-26B",
          sharedSyncId: "sync_sch_uiux_2",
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
          sharedSyncId: "sync_tsk_stat_1",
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
          sharedSyncId: "sync_sch_stat_1",
        },
      ],
    },
  };
}

export const GROUP_REGISTRY_KEY = "jadwalin_group_registry";

export function getDefaultGroupRegistry(): Record<string, StudyGroup> {
  return {
    "GRP-BMC4": {
      id: "grp_demo_1",
      code: "GRP-BMC4",
      name: "Kelompok 4 · Business Model Canvas",
      course: "Pengantar Bisnis & Manajemen",
      memberCount: 5,
      memberInitials: ["Z", "N", "A"],
      progress: 60,
      workspaceUrl: "https://www.canva.com",
      notes: "Presentasi Kamis depan maksimal 10 menit + sesi tanya jawab.",
      subtasks: [
        { id: "sub_bmc_1", title: "Riset profil UMKM & masalah pelanggan", assignee: "Zidan", done: true },
        { id: "sub_bmc_2", title: "Susun 9 blok Business Model Canvas", assignee: "Nabila", done: true },
        { id: "sub_bmc_3", title: "Analisis struktur biaya & arus pendapatan", assignee: "Arif", done: true },
        { id: "sub_bmc_4", title: "Desain slide pitch deck di Canva", assignee: "Dina", done: false },
        { id: "sub_bmc_5", title: "Latihan presentasi 10 menit", assignee: "Semua", done: false },
      ],
    },
    "GRP-MVP1": {
      id: "grp_demo_2",
      code: "GRP-MVP1",
      name: "Kelompok 1 · Checkpoint MVP",
      course: "Perancangan Desain UI/UX",
      memberCount: 4,
      memberInitials: ["Z", "N", "A"],
      progress: 50,
      workspaceUrl: "https://www.figma.com",
      notes: "Pastikan minimal 5 layar utama saling terhubung di prototype Figma.",
      subtasks: [
        { id: "sub_mvp_1", title: "User flow & wireframe low-fidelity", assignee: "Zidan", done: true },
        { id: "sub_mvp_2", title: "Design system warna & komponen", assignee: "Nabila", done: true },
        { id: "sub_mvp_3", title: "Interaksi prototype 5 layar utama", assignee: "Raka", done: false },
        { id: "sub_mvp_4", title: "Usability testing ke 3 responden", assignee: "Salsa", done: false },
      ],
    },
    "GRP-STAT2": {
      id: "grp_demo_3",
      code: "GRP-STAT2",
      name: "Kelompok 2 · Studi Kasus Regresi",
      course: "Statistika",
      memberCount: 5,
      memberInitials: ["Z", "N", "A"],
      progress: 75,
      workspaceUrl: "https://docs.google.com",
      notes: "Lampiran output regresi dan interpretasi R-squared wajib masuk PDF.",
      subtasks: [
        { id: "sub_st_1", title: "Pembersihan dataset CSV (50 sampel)", assignee: "Zidan", done: true },
        { id: "sub_st_2", title: "Perhitungan regresi linear & uji-t", assignee: "Farhan", done: true },
        { id: "sub_st_3", title: "Visualisasi scatter plot & garis tren", assignee: "Nabila", done: true },
        { id: "sub_st_4", title: "Penulisan kesimpulan laporan akhir PDF", assignee: "Alya", done: false },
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
