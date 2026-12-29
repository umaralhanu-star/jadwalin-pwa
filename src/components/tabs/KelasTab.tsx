"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  KeyRound,
  LogOut,
  Megaphone,
  Plus,
  Search,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useBackHandler } from "@/lib/backNavigation";
import {
  formatClockTime,
  formatDeadlineRelative,
  toLocalDatetimeInput,
  WEEKDAYS,
} from "@/lib/dateUtils";
import { getDayLabel, getScheduleTypeLabel, tr } from "@/lib/i18n";
import { ClassRoom, DayName, ScheduleItem, StudyGroup } from "@/types/jadwalin";

const DEMO_CODES = ["BISDIG-26A", "UIUX-26B", "STAT-26C"];

export function KelasTab({ onOpenTask }: { onOpenTask: (id: string) => void }) {
  const {
    academicData,
    classRegistry,
    timeFormat,
    language,
    createClassRoom,
    joinClassByCode,
    leaveClassRoom,
    addClassTaskAsAdmin,
    addClassScheduleAsAdmin,
    addClassAnnouncementAsAdmin,
    addStudyGroup,
    updateStudyGroupProgress,
    deleteStudyGroup,
  } = useApp();

  const [subTab, setSubTab] = useState<"kelas" | "kelompok">("kelas");
  const [query, setQuery] = useState("");

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showAddGroupModal, setShowAddGroupModal] = useState(false);
  const [selectedClass, setSelectedClass] = useState<ClassRoom | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<StudyGroup | null>(null);

  // Create class form
  const [newClassName, setNewClassName] = useState("");
  const [newClassCode, setNewClassCode] = useState("");
  const [createErr, setCreateErr] = useState("");

  // Join class form
  const [joinCode, setJoinCode] = useState("");
  const [joinMsg, setJoinMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Admin dashboard inside selectedClass
  const [copiedCode, setCopiedCode] = useState(false);
  const [adminMode, setAdminMode] = useState<
    "overview" | "add_task" | "add_schedule" | "add_announcement"
  >("overview");
  useBackHandler(
    Boolean(selectedClass) && adminMode !== "overview",
    () => setAdminMode("overview"),
    120
  );
  const [admAnnTitle, setAdmAnnTitle] = useState("");
  const [admAnnMsg, setAdmAnnMsg] = useState("");
  const [admAnnPriority, setAdmAnnPriority] = useState<"info" | "penting">(
    "penting"
  );
  const [admTaskTitle, setAdmTaskTitle] = useState("");
  const [admTaskCourse, setAdmTaskCourse] = useState("");
  const [admDescription, setAdmDescription] = useState("");
  const [admTaskDeadline, setAdmTaskDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    d.setHours(23, 59, 0, 0);
    return toLocalDatetimeInput(d);
  });
  const [admSchCourse, setAdmSchCourse] = useState("");
  const [admSchDay, setAdmSchDay] = useState<DayName>("Senin");
  const [admSchStart, setAdmSchStart] = useState("09:00");
  const [admSchEnd, setAdmSchEnd] = useState("10:40");
  const [admSchRoom, setAdmSchRoom] = useState("Ruang B-101");
  const [admSchType, setAdmSchType] = useState<ScheduleItem["type"]>("Kuliah");
  const [admSchErr, setAdmSchErr] = useState<string | null>(null);

  // Add group form
  const [grpName, setGrpName] = useState("");
  const [grpCourse, setGrpCourse] = useState("");
  const [grpMembers, setGrpMembers] = useState("4");

  const filteredClasses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return academicData.classes.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [academicData.classes, query]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return academicData.groups.filter(
      (g) =>
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.course.toLowerCase().includes(q)
    );
  }, [academicData.groups, query]);

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr("");
    const res = createClassRoom({ name: newClassName, code: newClassCode });
    if (!res.ok) {
      setCreateErr(res.error || "Gagal membuat kelas.");
      return;
    }
    setNewClassName("");
    setNewClassCode("");
    setShowCreateModal(false);
  };

  const handleJoinClass = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinMsg(null);
    const res = joinClassByCode(joinCode);
    if (!res.ok) {
      setJoinMsg({ type: "err", text: res.error || "Kode tidak ditemukan." });
      return;
    }
    setJoinMsg({
      type: "ok",
      text: `Berhasil gabung ${res.className}! ${res.syncedSchedules} jadwal & ${res.syncedTasks} tugas tersinkron.`,
    });
    setJoinCode("");
  };

  const handleCopyCode = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleAdminAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !admTaskTitle.trim() || !admTaskCourse.trim()) return;
    addClassTaskAsAdmin(selectedClass.code, {
      title: admTaskTitle.trim(),
      course: admTaskCourse.trim(),
      description: admDescription.trim() || undefined,
      deadline: new Date(admTaskDeadline).toISOString(),
      elenaUrl: "https://elena.nurulfikri.ac.id",
    });
    setAdmTaskTitle("");
    setAdmTaskCourse("");
    setAdmDescription("");
    setAdminMode("overview");
  };

  const handleAdminAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    setAdmSchErr(null);
    if (!selectedClass || !admSchCourse.trim()) return;
    if (admSchEnd <= admSchStart) {
      setAdmSchErr(
        tr(
          language,
          "Jam selesai harus lebih akhir dari jam mulai.",
          "End time must be later than start time."
        )
      );
      return;
    }
    addClassScheduleAsAdmin(selectedClass.code, {
      day: admSchDay,
      course: admSchCourse.trim(),
      startTime: admSchStart,
      endTime: admSchEnd,
      room: admSchRoom.trim() || "Ruang Kuliah",
      type: admSchType,
    });
    setAdmSchCourse("");
    setAdminMode("overview");
  };

  const handleAdminAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !admAnnTitle.trim() || !admAnnMsg.trim()) return;
    addClassAnnouncementAsAdmin(selectedClass.code, {
      title: admAnnTitle,
      message: admAnnMsg,
      priority: admAnnPriority,
    });
    setAdmAnnTitle("");
    setAdmAnnMsg("");
    setAdminMode("overview");
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!grpName.trim() || !grpCourse.trim()) return;
    addStudyGroup({
      name: grpName,
      course: grpCourse,
      memberCount: Number(grpMembers) || 4,
    });
    setGrpName("");
    setGrpCourse("");
    setShowAddGroupModal(false);
  };

  const classTasks = useMemo(() => {
    if (!selectedClass) return [];
    return academicData.tasks.filter(
      (t) => t.sourceClassCode === selectedClass.code
    );
  }, [academicData.tasks, selectedClass]);

  const classSchedules = useMemo(() => {
    if (!selectedClass) return [];
    return academicData.schedules.filter(
      (s) => s.sourceClassCode === selectedClass.code
    );
  }, [academicData.schedules, selectedClass]);

  const classAnnouncements = useMemo(() => {
    if (!selectedClass) return [];
    return classRegistry[selectedClass.code]?.announcements || [];
  }, [classRegistry, selectedClass]);

  return (
    <div className="px-5 pt-[max(1.5rem,env(safe-area-inset-top))] space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="w-9" />
        <h1 className="text-base font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
          {tr(language, "Kelas", "Classes")}
        </h1>
        <button
          type="button"
          onClick={() =>
            subTab === "kelas"
              ? setShowCreateModal(true)
              : setShowAddGroupModal(true)
          }
          aria-label={subTab === "kelas" ? "Buat kelas" : "Tambah kelompok"}
          className="h-9 w-9 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white flex items-center justify-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Sub-tab Switcher: Kelas Kuliah vs Kelompok Tugas */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => setSubTab("kelas")}
          className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            subTab === "kelas"
              ? "bg-white dark:bg-zinc-800 text-[#0F766E] dark:text-[#14B8A6] shadow-xs"
              : "text-slate-500 dark:text-zinc-400"
          }`}
        >
          {tr(language, "Kelas Kuliah", "Classes")} ({academicData.classes.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab("kelompok")}
          className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            subTab === "kelompok"
              ? "bg-white dark:bg-zinc-800 text-[#0F766E] dark:text-[#14B8A6] shadow-xs"
              : "text-slate-500 dark:text-zinc-400"
          }`}
        >
          {tr(language, "Kelompok Tugas", "Study Groups")} ({academicData.groups.length})
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            subTab === "kelas"
              ? tr(language, "Cari nama kelas atau kode kelas", "Search class name or code")
              : tr(language, "Cari kelompok atau mata kuliah", "Search study group or course")
          }
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#0F766E] dark:focus:border-[#14B8A6]"
        />
      </div>

      {/* ---------- SUB-TAB 1: KELAS KULIAH & ADMIN DASHBOARD ---------- */}
      {subTab === "kelas" && (
        <div className="space-y-4">
          {/* Quick Action Row: Gabung Kode & Buat Kelas */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setJoinMsg(null);
                setShowJoinModal(true);
              }}
              className="py-3 px-3.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />{" "}
              {tr(language, "Gabung Kode Kelas", "Join Class Code")}
            </button>
            <button
              type="button"
              onClick={() => {
                setCreateErr("");
                setShowCreateModal(true);
              }}
              className="py-3 px-3.5 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-[#0F766E]/40 cursor-pointer"
            >
              <Shield className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />{" "}
              {tr(language, "Buat Kelas (Admin)", "Create Class (Admin)")}
            </button>
          </div>

          {filteredClasses.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-6 text-center space-y-3">
              <div className="mx-auto h-11 w-11 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6]">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                  Belum tergabung di kelas mana pun
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  Masukkan Kode Kelas untuk langsung menyinkronkan jadwal &amp;
                  tugas kelas, atau buat kelas baru sebagai Admin.
                </p>
              </div>
              <div className="pt-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2">
                  Kode Demo Pameran (ketuk untuk gabung)
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {DEMO_CODES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setJoinCode(c);
                        setJoinMsg(null);
                        setShowJoinModal(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 hover:bg-[#0F766E]/10 text-xs font-mono font-bold text-[#0F766E] dark:text-[#14B8A6] cursor-pointer"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredClasses.map((cls) => {
                const taskCount = academicData.tasks.filter(
                  (t) => t.sourceClassCode === cls.code
                ).length;
                const schCount = academicData.schedules.filter(
                  (s) => s.sourceClassCode === cls.code
                ).length;

                return (
                  <div
                    key={cls.id}
                    onClick={() => {
                      setSelectedClass(cls);
                      setAdminMode("overview");
                    }}
                    className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 p-4 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                            {cls.name}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                          {cls.memberCount} {tr(language, "anggota", "members")} · {schCount} {tr(language, "jadwal", "schedules")} ·{" "}
                          {taskCount} {tr(language, "tugas", "tasks")}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 font-mono text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] shrink-0">
                        {cls.code}
                      </span>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-zinc-300">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            cls.role === "admin"
                              ? "bg-[#14B8A6]"
                              : "bg-zinc-400 dark:bg-zinc-500"
                          }`}
                        />
                        {cls.role === "admin"
                          ? tr(language, "Admin Kelas · Kelola", "Class Admin · Manage")
                          : tr(language, "Anggota · Tersinkron", "Member · Synced")}
                      </span>
                      <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                        {tr(language, "Buka →", "Open →")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------- SUB-TAB 2: KELOMPOK TUGAS ---------- */}
      {subTab === "kelompok" && (
        <div className="space-y-3">
          {filteredGroups.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-6 text-center">
              <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                Belum ada kelompok tugas
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Buat kelompok tugas untuk memantau progres presentasi atau
                proyek bareng teman.
              </p>
              <button
                type="button"
                onClick={() => setShowAddGroupModal(true)}
                className="mt-4 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold cursor-pointer"
              >
                + Tambah Kelompok
              </button>
            </div>
          ) : (
            <>
              {filteredGroups.map((grp) => (
                <div
                  key={grp.id}
                  onClick={() => setSelectedGroup(grp)}
                  className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 p-4 cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                        {grp.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                        {grp.course} · {grp.memberCount} anggota
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex -space-x-1.5">
                      {grp.memberInitials.map((init, i) => (
                        <span
                          key={i}
                          className={`h-6 w-6 rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#18181B] ${
                            i === 0
                              ? "bg-[#F5A623] text-zinc-950"
                              : i === 1
                              ? "bg-[#14B8A6] text-zinc-950"
                              : "bg-slate-200 dark:bg-zinc-700 text-slate-800 dark:text-zinc-200"
                          }`}
                        >
                          {init}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 flex-1 max-w-[160px]">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0F766E] dark:bg-[#14B8A6] transition-all"
                          style={{ width: `${grp.progress}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold tabular-nums text-slate-700 dark:text-zinc-300">
                        {grp.progress}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setShowAddGroupModal(true)}
                className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Tambahkan Kelompok
              </button>
            </>
          )}
        </div>
      )}

      {/* ---------- MODAL: DASHBOARD ADMIN / DETAIL KELAS ---------- */}
      <BottomSheet
        open={Boolean(selectedClass)}
        onClose={() => {
          setSelectedClass(null);
          setAdminMode("overview");
        }}
        title={selectedClass?.name || "Detail Kelas"}
        badge={
          selectedClass?.role === "admin"
            ? `Dashboard Admin · ${selectedClass.code}`
            : `Anggota · ${selectedClass?.code}`
        }
      >
        {selectedClass && (
          <div className="space-y-4">
            {/* Code Copy Box */}
            <div className="rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.08] p-3 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Kode Kelas
                </p>
                <p className="text-base font-mono font-extrabold text-[#0F766E] dark:text-[#14B8A6]">
                  {selectedClass.code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(selectedClass.code)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-white/[0.08] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#14B8A6]" /> Tersalin
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Salin
                  </>
                )}
              </button>
            </div>

            {/* Admin Quick Actions */}
            {selectedClass.role === "admin" && (
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setAdminMode((m) =>
                      m === "add_announcement" ? "overview" : "add_announcement"
                    )
                  }
                  className={`py-2.5 px-2 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 border cursor-pointer ${
                    adminMode === "add_announcement"
                      ? "bg-[#0F766E] text-white border-[#0F766E]"
                      : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-white/[0.08]"
                  }`}
                >
                  <Megaphone className="w-3.5 h-3.5" /> + Info
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAdminMode((m) => (m === "add_task" ? "overview" : "add_task"))
                  }
                  className={`py-2.5 px-2 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 border cursor-pointer ${
                    adminMode === "add_task"
                      ? "bg-[#0F766E] text-white border-[#0F766E]"
                      : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-white/[0.08]"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" /> + Tugas
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAdminMode((m) =>
                      m === "add_schedule" ? "overview" : "add_schedule"
                    )
                  }
                  className={`py-2.5 px-2 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 border cursor-pointer ${
                    adminMode === "add_schedule"
                      ? "bg-[#0F766E] text-white border-[#0F766E]"
                      : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-white/[0.08]"
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" /> + Jadwal
                </button>
              </div>
            )}

            {/* Admin Form: Add Announcement */}
            {adminMode === "add_announcement" && (
              <form
                onSubmit={handleAdminAddAnnouncement}
                className="rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.08] p-3.5 space-y-2.5"
              >
                <p className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6]">
                  Kirim Pengumuman ke Seluruh Anggota Kelas
                </p>
                <input
                  type="text"
                  required
                  value={admAnnTitle}
                  onChange={(e) => setAdmAnnTitle(e.target.value)}
                  placeholder="Judul pengumuman (mis. Pindah Ruang Kuliah)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                />
                <textarea
                  rows={3}
                  required
                  value={admAnnMsg}
                  onChange={(e) => setAdmAnnMsg(e.target.value)}
                  placeholder="Tulis detail pengumuman untuk anggota kelas..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                />
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setAdmAnnPriority("penting")}
                    className={`flex-1 py-1.5 rounded-lg font-bold border cursor-pointer ${
                      admAnnPriority === "penting"
                        ? "bg-red-500/15 border-red-500/40 text-red-600 dark:text-red-400"
                        : "bg-white dark:bg-[#18181B] border-slate-200 dark:border-white/[0.08] text-slate-500"
                    }`}
                  >
                    Penting
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdmAnnPriority("info")}
                    className={`flex-1 py-1.5 rounded-lg font-bold border cursor-pointer ${
                      admAnnPriority === "info"
                        ? "bg-[#0F766E]/15 border-[#0F766E]/40 text-[#0F766E] dark:text-[#14B8A6]"
                        : "bg-white dark:bg-[#18181B] border-slate-200 dark:border-white/[0.08] text-slate-500"
                    }`}
                  >
                    Info Biasa
                  </button>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                >
                  Kirim Pengumuman Sekarang
                </button>
              </form>
            )}

            {/* Admin Form: Add Task */}
            {adminMode === "add_task" && (
              <form
                onSubmit={handleAdminAddTask}
                className="rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.08] p-3.5 space-y-2.5"
              >
                <p className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6]">
                  Publikasikan Tugas ke Semua Anggota
                </p>
                <input
                  type="text"
                  required
                  value={admTaskTitle}
                  onChange={(e) => setAdmTaskTitle(e.target.value)}
                  placeholder="Judul tugas (mis. Studi Kasus Bab 4)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                />
                <input
                  type="text"
                  required
                  value={admTaskCourse}
                  onChange={(e) => setAdmTaskCourse(e.target.value)}
                  placeholder="Mata kuliah"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                />
                <input
                  type="datetime-local"
                  required
                  value={admTaskDeadline}
                  onChange={(e) => setAdmTaskDeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                />
                <textarea
                  rows={4} value={admDescription}
                  onChange={event => setAdmDescription(event.target.value)}
                  aria-label={tr(language, "Deskripsi tugas", "Task description")}
                  placeholder={tr(language, "Instruksi untuk seluruh anggota kelas", "Instructions for all class members")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#18181B]"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                >
                  Simpan &amp; Sinkronkan Tugas
                </button>
              </form>
            )}

            {/* Admin Form: Add Schedule */}
            {adminMode === "add_schedule" && (
              <form
                onSubmit={handleAdminAddSchedule}
                className="rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.08] p-3.5 space-y-2.5"
              >
                <p className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6]">
                  Publikasikan Jadwal ke Semua Anggota
                </p>
                <input
                  type="text"
                  required
                  value={admSchCourse}
                  onChange={(e) => setAdmSchCourse(e.target.value)}
                  placeholder="Nama mata kuliah"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={admSchDay}
                    onChange={(e) => setAdmSchDay(e.target.value as DayName)}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                  >
                    {WEEKDAYS.map((d) => (
                      <option key={d} value={d}>
                        {getDayLabel(d, language)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={admSchType}
                    onChange={(e) =>
                      setAdmSchType(e.target.value as ScheduleItem["type"])
                    }
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                  >
                    <option value="Kuliah">{getScheduleTypeLabel("Kuliah", language)}</option>
                    <option value="Praktikum">{getScheduleTypeLabel("Praktikum", language)}</option>
                    <option value="Kegiatan">{getScheduleTypeLabel("Kegiatan", language)}</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    value={admSchStart}
                    onChange={(e) => {
                      setAdmSchStart(e.target.value);
                      setAdmSchErr(null);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                  />
                  <input
                    type="time"
                    value={admSchEnd}
                    onChange={(e) => {
                      setAdmSchEnd(e.target.value);
                      setAdmSchErr(null);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                  />
                </div>
                {admSchErr && (
                  <p className="text-[11px] font-semibold text-red-500">
                    {admSchErr}
                  </p>
                )}
                <input
                  type="text"
                  value={admSchRoom}
                  onChange={(e) => setAdmSchRoom(e.target.value)}
                  placeholder="Ruangan (mis. Ruang B-101)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-bold cursor-pointer"
                >
                  Simpan &amp; Sinkronkan Jadwal
                </button>
              </form>
            )}

            {/* Synced Summary */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-900 dark:text-zinc-100">
                Pengumuman Kelas ({classAnnouncements.length})
              </p>
              {classAnnouncements.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-zinc-500">
                  Belum ada pengumuman dari Admin kelas.
                </p>
              ) : (
                classAnnouncements.map((ann) => (
                  <div
                    key={ann.id}
                    className="rounded-lg bg-slate-50 dark:bg-zinc-900 px-3 py-2.5 border border-slate-200/60 dark:border-white/[0.06] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-zinc-100">
                        {ann.title}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                          ann.priority === "penting"
                            ? "bg-red-500/15 text-red-600 dark:text-red-400"
                            : "bg-[#0F766E]/10 text-[#0F766E] dark:text-[#14B8A6]"
                        }`}
                      >
                        {ann.priority}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                      {ann.message}
                    </p>
                  </div>
                ))
              )}

              <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 pt-2">
                Tugas Tersinkron ({classTasks.length})
              </p>
              {classTasks.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-zinc-500">
                  Belum ada tugas di kelas ini.
                </p>
              ) : (
                classTasks.map((t) => (
                  <button type="button" onClick={() => onOpenTask(t.id)}
                    key={t.id}
                    className="w-full cursor-pointer text-left rounded-lg bg-slate-50 dark:bg-zinc-900 px-3 py-2 border border-slate-200/60 dark:border-white/[0.06] text-xs flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold truncate">{t.title}</span>
                    <span className="text-[10px] text-slate-500 dark:text-zinc-400 shrink-0">
                      {formatDeadlineRelative(t.deadline, timeFormat, language).label}
                    </span>
                  </button>
                ))
              )}

              <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 pt-2">
                Jadwal Tersinkron ({classSchedules.length})
              </p>
              {classSchedules.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-zinc-500">
                  Belum ada jadwal di kelas ini.
                </p>
              ) : (
                classSchedules.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-lg bg-slate-50 dark:bg-zinc-900 px-3 py-2 border border-slate-200/60 dark:border-white/[0.06] text-xs flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold truncate">{s.course}</span>
                    <span className="text-[10px] text-slate-500 dark:text-zinc-400 shrink-0">
                      {getDayLabel(s.day, language)}, {formatClockTime(s.startTime, timeFormat)}
                    </span>
                  </div>
                ))
              )}
            </div>

            <p className="text-[11px] text-slate-400 dark:text-zinc-500">
              Status pengerjaan tugas (Belum mulai / Dikerjakan / Selesai) tetap
              personal di akun masing-masing anggota.
            </p>

            <button
              type="button"
              onClick={() => {
                leaveClassRoom(selectedClass.code);
                setSelectedClass(null);
              }}
              className="w-full py-2.5 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />{" "}
              {tr(language, "Keluar dari Kelas", "Leave Class")}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* ---------- MODAL: BUAT KELAS (ADMIN) ---------- */}
      <BottomSheet
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={tr(language, "Buat Kelas Baru", "Create New Class")}
        badge={tr(language, "Kamu Menjadi Admin Kelas", "You Become Class Admin")}
      >
        <form onSubmit={handleCreateClass} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Nama Kelas", "Class Name")}
            </label>
            <input
              type="text"
              required
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder={tr(
                language,
                "Mis. Sistem Informasi 2026 A",
                "e.g. Information Systems 2026 A"
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Kode Unik Kelas", "Unique Class Code")}
            </label>
            <input
              type="text"
              required
              value={newClassCode}
              onChange={(e) => setNewClassCode(e.target.value.toUpperCase())}
              placeholder="Mis. SI-26A"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm font-mono uppercase"
            />
          </div>
          {createErr && (
            <p className="text-xs font-semibold text-red-500">{createErr}</p>
          )}
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
          >
            {tr(language, "Buat Kelas & Jadi Admin", "Create Class as Admin")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: GABUNG KODE KELAS ---------- */}
      <BottomSheet
        open={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        title={tr(language, "Gabung Kelas via Kode", "Join Class by Code")}
        badge={tr(language, "Sinkron Jadwal & Tugas Otomatis", "Auto-Sync Schedules & Tasks")}
      >
        <form onSubmit={handleJoinClass} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Masukkan Kode Kelas", "Enter Class Code")}
            </label>
            <input
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder={tr(language, "Contoh: BISDIG-26A", "Example: BISDIG-26A")}
              className="w-full px-3.5 py-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm font-mono uppercase tracking-wider"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[11px] text-slate-400 dark:text-zinc-500">
              {tr(language, "Coba kode demo:", "Try demo code:")}
            </span>
            {DEMO_CODES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setJoinCode(c)}
                className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-zinc-800 text-[11px] font-mono font-bold text-[#0F766E] dark:text-[#14B8A6] cursor-pointer"
              >
                {c}
              </button>
            ))}
          </div>

          {joinMsg && (
            <div
              className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 ${
                joinMsg.type === "ok"
                  ? "bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
              }`}
            >
              {joinMsg.type === "ok" && (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{joinMsg.text}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
          >
            {tr(language, "Gabung Kelas", "Join Class")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: TAMBAH KELOMPOK TUGAS ---------- */}
      <BottomSheet
        open={showAddGroupModal}
        onClose={() => setShowAddGroupModal(false)}
        title={tr(language, "Tambah Kelompok Tugas", "Add Study Group")}
      >
        <form onSubmit={handleAddGroup} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Nama Kelompok", "Group Name")}
            </label>
            <input
              type="text"
              required
              value={grpName}
              onChange={(e) => setGrpName(e.target.value)}
              placeholder={tr(
                language,
                "Mis. Kelompok 3 · Presentasi Riset",
                "e.g. Group 3 · Research Presentation"
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Mata Kuliah", "Course")}
            </label>
            <input
              type="text"
              required
              value={grpCourse}
              onChange={(e) => setGrpCourse(e.target.value)}
              placeholder={tr(
                language,
                "Mis. Metodologi Penelitian",
                "e.g. Research Methodology"
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Jumlah Anggota", "Member Count")}
            </label>
            <input
              type="number"
              min={2}
              max={15}
              value={grpMembers}
              onChange={(e) => setGrpMembers(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
          >
            {tr(language, "Simpan Kelompok", "Save Group")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: DETAIL & PROGRES KELOMPOK ---------- */}
      <BottomSheet
        open={Boolean(selectedGroup)}
        onClose={() => setSelectedGroup(null)}
        title={selectedGroup?.name || tr(language, "Progres Kelompok", "Group Progress")}
        badge={selectedGroup?.course}
      >
        {selectedGroup && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs font-bold mb-2">
                <span>{tr(language, "Progres Pengerjaan", "Work Progress")}</span>
                <span className="text-[#0F766E] dark:text-[#14B8A6]">
                  {selectedGroup.progress}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={selectedGroup.progress}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  updateStudyGroupProgress(selectedGroup.id, val);
                  setSelectedGroup({ ...selectedGroup, progress: val });
                }}
                className="w-full accent-[#0F766E]"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                deleteStudyGroup(selectedGroup.id);
                setSelectedGroup(null);
              }}
              className="w-full py-2.5 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Hapus Kelompok
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
