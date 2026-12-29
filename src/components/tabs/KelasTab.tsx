"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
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
import { DayName, ScheduleItem } from "@/types/jadwalin";

const DEMO_CODES = ["BISDIG-26A", "UIUX-26B", "STAT-26C"];

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";
const iconBtn =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors";
const inputCls =
  "h-11 w-full rounded-xl bg-slate-100 px-4 text-sm text-slate-900 placeholder:text-slate-500 outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-400 dark:ring-teal-400";
const menuRow =
  "flex min-h-14 w-full items-center gap-3.5 text-left cursor-pointer py-2.5";

export function KelasTab({ onOpenTask }: { onOpenTask: (id: string) => void }) {
  const {
    currentUser,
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

  const t = (id: string, en: string) => tr(language, id, en);

  const [subTab, setSubTab] = useState<"kelas" | "kelompok">("kelas");
  const [query, setQuery] = useState("");

  // Modals & live-resolved selections (never stale snapshots)
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showAddGroupModal, setShowAddGroupModal] = useState(false);
  const [selectedClassCode, setSelectedClassCode] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [confirmLeaveClass, setConfirmLeaveClass] = useState(false);
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false);

  const selectedClass = useMemo(
    () =>
      selectedClassCode
        ? academicData.classes.find((c) => c.code === selectedClassCode) || null
        : null,
    [academicData.classes, selectedClassCode]
  );

  const selectedGroup = useMemo(
    () =>
      selectedGroupId
        ? academicData.groups.find((g) => g.id === selectedGroupId) || null
        : null,
    [academicData.groups, selectedGroupId]
  );

  // Create class form
  const [newClassName, setNewClassName] = useState("");
  const [newClassCode, setNewClassCode] = useState("");
  const [createErr, setCreateErr] = useState("");

  // Join class form
  const [joinCode, setJoinCode] = useState("");
  const [joinMsg, setJoinMsg] = useState<{
    type: "ok" | "err";
    text: string;
    joinedCode?: string;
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

  const userInitial = (currentUser?.name || "J").charAt(0).toUpperCase();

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

  const openClassDetail = (code: string) => {
    setSelectedClassCode(code);
    setAdminMode("overview");
    setConfirmLeaveClass(false);
    setAdmSchErr(null);
  };

  const openJoinSheet = (prefillCode = "") => {
    setJoinCode(prefillCode);
    setJoinMsg(null);
    setShowActionMenu(false);
    setShowJoinModal(true);
  };

  const openCreateSheet = () => {
    setCreateErr("");
    setShowActionMenu(false);
    setShowCreateModal(true);
  };

  const openAddGroupSheet = () => {
    setShowActionMenu(false);
    setShowAddGroupModal(true);
  };

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr("");
    const res = createClassRoom({ name: newClassName, code: newClassCode });
    if (!res.ok) {
      setCreateErr(res.error || t("Gagal membuat kelas.", "Failed to create class."));
      return;
    }
    setNewClassName("");
    setNewClassCode("");
    setShowCreateModal(false);
    setSubTab("kelas");
    if (res.code) {
      // Immediately open the new class so Admin can copy & share its code
      openClassDetail(res.code);
    }
  };

  const handleJoinClass = (e: React.FormEvent) => {
    e.preventDefault();
    setJoinMsg(null);
    const normalizedInput = joinCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "");
    const res = joinClassByCode(joinCode);
    if (!res.ok) {
      setJoinMsg({
        type: "err",
        text: res.error || t("Kode tidak ditemukan.", "Class code not found."),
      });
      return;
    }
    setJoinMsg({
      type: "ok",
      joinedCode: normalizedInput,
      text: t(
        `Berhasil gabung ${res.className}! ${res.syncedSchedules} jadwal & ${res.syncedTasks} tugas tersinkron.`,
        `Joined ${res.className}! ${res.syncedSchedules} schedule(s) & ${res.syncedTasks} task(s) synced.`
      ),
    });
    setJoinCode("");
    setSubTab("kelas");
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
    if (!selectedClass || !admTaskTitle.trim()) return;
    addClassTaskAsAdmin(selectedClass.code, {
      title: admTaskTitle.trim(),
      course: admTaskCourse.trim() || selectedClass.name,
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
        t(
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
      room: admSchRoom.trim() || t("Ruang Kuliah", "Classroom"),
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
    setSubTab("kelompok");
  };

  const classTasks = useMemo(() => {
    if (!selectedClass) return [];
    return academicData.tasks.filter(
      (item) => item.sourceClassCode === selectedClass.code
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

  const hasQuery = query.trim().length > 0;

  return (
    <div>
      {/* Editorial Left-Aligned Header matching Tugas, Jadwal & Profil */}
      <header className="px-5 min-[375px]:px-6 pb-2 pt-[max(1.25rem,env(safe-area-inset-top))] text-slate-900 dark:text-zinc-50">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[28px] font-bold leading-tight tracking-tight">
              {t("Kelas", "Classes")}
            </h1>
            <p className={`mt-1 text-[13px] ${muted}`}>
              {t(
                `${academicData.classes.length} kelas · ${academicData.groups.length} kelompok`,
                `${academicData.classes.length} classes · ${academicData.groups.length} groups`
              )}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => openJoinSheet()}
              aria-label={t("Gabung Kode Kelas", "Join Class Code")}
              title={t("Gabung Kode Kelas", "Join Class Code")}
              className={`${iconBtn} text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800`}
            >
              <KeyRound size={19} />
            </button>
            <button
              type="button"
              onClick={() => setShowActionMenu(true)}
              aria-label={t("Tambah kelas atau kelompok", "Add class or group")}
              className={`${iconBtn} bg-teal-50 text-teal-brand hover:bg-teal-100 dark:bg-teal-400/10 dark:text-teal-400 dark:hover:bg-teal-400/20`}
            >
              <Plus size={23} />
            </button>
          </div>
        </div>

        {/* Search Bar matching TugasTab */}
        <label className="mt-4 flex h-11 items-center gap-3 rounded-xl bg-slate-100 px-4 ring-teal-brand focus-within:ring-2 dark:bg-zinc-900 dark:ring-teal-400">
          <Search size={18} className="shrink-0 text-slate-500 dark:text-zinc-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={
              subTab === "kelas"
                ? t("Cari nama kelas atau kode kelas", "Search class name or code")
                : t("Cari kelompok atau mata kuliah", "Search study group or course")
            }
            placeholder={
              subTab === "kelas"
                ? t("Cari nama kelas atau kode kelas", "Search class name or code")
                : t("Cari kelompok atau mata kuliah", "Search study group or course")
            }
            className="h-full w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-slate-500 dark:placeholder:text-zinc-400"
          />
        </label>
      </header>

      <div className="px-5 min-[375px]:px-6">
        {/* Underline Sub-tab Switcher matching Tugas & Jadwal */}
        <div
          role="tablist"
          className="flex border-b border-slate-200 dark:border-zinc-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "kelas"}
            onClick={() => setSubTab("kelas")}
            className={`min-h-11 flex-1 cursor-pointer border-b-2 text-sm font-semibold transition-colors ${
              subTab === "kelas"
                ? `border-current ${accent}`
                : `border-transparent ${muted}`
            }`}
          >
            {t("Kelas Kuliah", "Classes")} ({academicData.classes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "kelompok"}
            onClick={() => setSubTab("kelompok")}
            className={`min-h-11 flex-1 cursor-pointer border-b-2 text-sm font-semibold transition-colors ${
              subTab === "kelompok"
                ? `border-current ${accent}`
                : `border-transparent ${muted}`
            }`}
          >
            {t("Kelompok Tugas", "Study Groups")} ({academicData.groups.length})
          </button>
        </div>

        {/* ---------- SUB-TAB 1: KELAS KULIAH ---------- */}
        {subTab === "kelas" && (
          <div className="pt-2">
            {filteredClasses.length === 0 ? (
              hasQuery ? (
                <section className="py-10 text-center">
                  <h2 className="text-base font-bold">
                    {t("Tidak ada kelas yang cocok", "No matching classes")}
                  </h2>
                  <p className={`mt-1.5 text-sm ${muted}`}>
                    {t(
                      "Coba kata kunci nama kelas atau kode lain.",
                      "Try another class name or code."
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className={`mt-4 text-sm font-semibold hover:underline cursor-pointer ${accent}`}
                  >
                    {t("Reset pencarian", "Clear search")}
                  </button>
                </section>
              ) : (
                <section className="py-9 text-center space-y-4">
                  <div>
                    <h2 className="text-lg font-bold">
                      {t("Belum tergabung di kelas", "Not in any class yet")}
                    </h2>
                    <p className={`mt-1.5 text-sm ${muted}`}>
                      {t(
                        "Masukkan Kode Kelas untuk menyinkronkan jadwal & tugas otomatis, atau buat kelas baru sebagai Admin.",
                        "Enter a Class Code to sync schedules & assignments automatically, or create a new class as Admin."
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openJoinSheet()}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                    >
                      <KeyRound size={17} />
                      {t("Gabung dengan Kode Kelas", "Join with Class Code")}
                    </button>
                    <button
                      type="button"
                      onClick={openCreateSheet}
                      className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold hover:underline cursor-pointer ${accent}`}
                    >
                      <Shield size={16} />
                      {t("Buat Kelas Baru (Admin)", "Create New Class (Admin)")}
                    </button>
                  </div>

                  <div className="pt-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2">
                      {t("Kode demo (ketuk untuk gabung)", "Demo codes (tap to join)")}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {DEMO_CODES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => openJoinSheet(c)}
                          className={`px-3 py-1.5 rounded-full bg-slate-100 hover:bg-teal-50 dark:bg-zinc-900 dark:hover:bg-teal-400/10 text-xs font-mono font-bold cursor-pointer ${accent}`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                {filteredClasses.map((cls) => {
                  const taskCount = academicData.tasks.filter(
                    (item) => item.sourceClassCode === cls.code
                  ).length;
                  const schCount = academicData.schedules.filter(
                    (s) => s.sourceClassCode === cls.code
                  ).length;
                  const annCount =
                    classRegistry[cls.code]?.announcements?.length || 0;

                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => openClassDetail(cls.code)}
                      className="group flex w-full items-center justify-between gap-3 py-4 text-left cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[15px] font-semibold text-slate-900 dark:text-zinc-50 group-hover:underline truncate">
                            {cls.name}
                          </span>
                          <span
                            className={`shrink-0 rounded-md bg-slate-100 dark:bg-zinc-900 px-2 py-0.5 font-mono text-[11px] font-bold ${accent}`}
                          >
                            {cls.code}
                          </span>
                        </div>
                        <p className={`mt-1 text-[13px] ${muted}`}>
                          {cls.memberCount} {t("anggota", "members")} · {schCount}{" "}
                          {t("jadwal", "classes")} · {taskCount}{" "}
                          {t("tugas", "tasks")}
                          {annCount > 0
                            ? ` · ${annCount} ${t("info", "notices")}`
                            : ""}
                        </p>
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400">
                          <span
                            className={`size-1.5 rounded-full ${
                              cls.role === "admin"
                                ? "bg-teal-brand dark:bg-teal-400"
                                : "bg-slate-400 dark:bg-zinc-500"
                            }`}
                          />
                          {cls.role === "admin"
                            ? t("Admin Kelas", "Class Admin")
                            : t("Anggota · Tersinkron", "Member · Synced")}
                        </p>
                      </div>
                      <ChevronRight size={18} className={`shrink-0 ${muted}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ---------- SUB-TAB 2: KELOMPOK TUGAS ---------- */}
        {subTab === "kelompok" && (
          <div className="pt-2">
            {filteredGroups.length === 0 ? (
              hasQuery ? (
                <section className="py-10 text-center">
                  <h2 className="text-base font-bold">
                    {t("Tidak ada kelompok yang cocok", "No matching study groups")}
                  </h2>
                  <p className={`mt-1.5 text-sm ${muted}`}>
                    {t(
                      "Coba kata kunci nama kelompok atau mata kuliah lain.",
                      "Try another group name or course."
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    className={`mt-4 text-sm font-semibold hover:underline cursor-pointer ${accent}`}
                  >
                    {t("Reset pencarian", "Clear search")}
                  </button>
                </section>
              ) : (
                <section className="py-9 text-center space-y-4">
                  <div>
                    <h2 className="text-lg font-bold">
                      {t("Belum ada kelompok tugas", "No study groups yet")}
                    </h2>
                    <p className={`mt-1.5 text-sm ${muted}`}>
                      {t(
                        "Buat kelompok tugas untuk memantau progres presentasi atau proyek bareng teman.",
                        "Create a study group to track presentation or project progress together."
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openAddGroupSheet}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                  >
                    <Plus size={18} />
                    {t("Buat Kelompok Tugas", "Create Study Group")}
                  </button>
                </section>
              )
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                {filteredGroups.map((grp) => {
                  const extraMembers = Math.max(0, grp.memberCount - 1);
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => {
                        setSelectedGroupId(grp.id);
                        setConfirmDeleteGroup(false);
                      }}
                      className="group block w-full py-4 text-left cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-semibold text-slate-900 dark:text-zinc-50 group-hover:underline truncate">
                            {grp.name}
                          </p>
                          <p className={`mt-0.5 text-[13px] truncate ${muted}`}>
                            {grp.course} · {grp.memberCount}{" "}
                            {t("anggota", "members")}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 text-sm font-bold tabular-nums ${accent}`}
                        >
                          {grp.progress}%
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <div className="flex items-center -space-x-1.5 shrink-0">
                          <span className="grid size-6 place-items-center rounded-full bg-amber-brand text-[10px] font-bold text-zinc-950 ring-2 ring-white dark:ring-[#09090B]">
                            {userInitial}
                          </span>
                          {extraMembers > 0 && (
                            <span className="grid h-6 min-w-6 px-1.5 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800 text-[10px] font-bold text-slate-600 dark:text-zinc-300 ring-2 ring-white dark:ring-[#09090B] tabular-nums">
                              +{extraMembers}
                            </span>
                          )}
                        </div>
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-teal-brand dark:bg-teal-400 transition-all"
                            style={{ width: `${grp.progress}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ---------- MODAL: MENU TAMBAH (+) ---------- */}
      <BottomSheet
        open={showActionMenu}
        onClose={() => setShowActionMenu(false)}
        title={t("Tambah di Kelas", "Add to Classes")}
      >
        <div className="divide-y divide-slate-200 dark:divide-zinc-800">
          <button
            type="button"
            onClick={() => openJoinSheet()}
            className={menuRow}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-50 dark:bg-teal-400/10">
              <KeyRound size={18} className={accent} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {t("Gabung dengan Kode Kelas", "Join with Class Code")}
              </span>
              <span className={`block text-xs ${muted}`}>
                {t(
                  "Sinkronkan jadwal, tugas & pengumuman kelas",
                  "Sync class schedules, tasks & announcements"
                )}
              </span>
            </span>
            <ChevronRight size={17} className={muted} />
          </button>

          <button
            type="button"
            onClick={openCreateSheet}
            className={menuRow}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800">
              <Shield size={18} className={accent} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {t("Buat Kelas Baru (Admin)", "Create New Class (Admin)")}
              </span>
              <span className={`block text-xs ${muted}`}>
                {t(
                  "Kelola jadwal, tugas & info untuk satu kelas",
                  "Manage schedules, tasks & notices for a class"
                )}
              </span>
            </span>
            <ChevronRight size={17} className={muted} />
          </button>

          <button
            type="button"
            onClick={openAddGroupSheet}
            className={menuRow}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800">
              <Users size={18} className={accent} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {t("Buat Kelompok Tugas", "Create Study Group")}
              </span>
              <span className={`block text-xs ${muted}`}>
                {t(
                  "Pantau progres kerja kelompok (0–100%)",
                  "Track group assignment progress (0–100%)"
                )}
              </span>
            </span>
            <ChevronRight size={17} className={muted} />
          </button>
        </div>
      </BottomSheet>

      {/* ---------- MODAL: DASHBOARD ADMIN / DETAIL KELAS ---------- */}
      <BottomSheet
        open={Boolean(selectedClass)}
        onClose={() => {
          setSelectedClassCode(null);
          setAdminMode("overview");
          setConfirmLeaveClass(false);
        }}
        title={selectedClass?.name || t("Detail Kelas", "Class Detail")}
        badge={
          selectedClass?.role === "admin"
            ? `${t("Admin Kelas", "Class Admin")} · ${selectedClass.code}`
            : `${t("Anggota", "Member")} · ${selectedClass?.code}`
        }
      >
        {selectedClass && (
          <div className="space-y-4">
            {/* Code Copy Box */}
            <div className="rounded-xl bg-slate-100 dark:bg-zinc-900 p-3.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  {t("Kode Kelas", "Class Code")}
                </p>
                <p className={`text-base font-mono font-extrabold ${accent}`}>
                  {selectedClass.code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(selectedClass.code)}
                className="h-9 px-3.5 rounded-full bg-white dark:bg-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check size={14} className={accent} />{" "}
                    {t("Tersalin", "Copied")}
                  </>
                ) : (
                  <>
                    <Copy size={14} /> {t("Salin Kode", "Copy Code")}
                  </>
                )}
              </button>
            </div>

            {/* Admin Quick Actions */}
            {selectedClass.role === "admin" && (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setAdminMode((m) =>
                      m === "add_announcement" ? "overview" : "add_announcement"
                    )
                  }
                  className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    adminMode === "add_announcement"
                      ? "bg-teal-brand text-white"
                      : "bg-slate-100 text-slate-800 dark:bg-zinc-900 dark:text-zinc-200"
                  }`}
                >
                  <Megaphone size={14} /> {t("+ Info", "+ Notice")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAdminMode((m) => {
                      if (m === "add_task") return "overview";
                      if (!admTaskCourse) setAdmTaskCourse(selectedClass.name);
                      return "add_task";
                    })
                  }
                  className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    adminMode === "add_task"
                      ? "bg-teal-brand text-white"
                      : "bg-slate-100 text-slate-800 dark:bg-zinc-900 dark:text-zinc-200"
                  }`}
                >
                  <FileText size={14} /> {t("+ Tugas", "+ Task")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAdminMode((m) =>
                      m === "add_schedule" ? "overview" : "add_schedule"
                    )
                  }
                  className={`h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    adminMode === "add_schedule"
                      ? "bg-teal-brand text-white"
                      : "bg-slate-100 text-slate-800 dark:bg-zinc-900 dark:text-zinc-200"
                  }`}
                >
                  <Calendar size={14} /> {t("+ Jadwal", "+ Class")}
                </button>
              </div>
            )}

            {/* Admin Form: Add Announcement */}
            {adminMode === "add_announcement" && (
              <form
                onSubmit={handleAdminAddAnnouncement}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <p className={`text-xs font-bold ${accent}`}>
                  {t(
                    "Kirim Pengumuman ke Anggota Kelas",
                    "Post Announcement to Class Members"
                  )}
                </p>
                <input
                  type="text"
                  required
                  value={admAnnTitle}
                  onChange={(e) => setAdmAnnTitle(e.target.value)}
                  placeholder={t(
                    "Judul pengumuman (mis. Pindah Ruang Kuliah)",
                    "Announcement title (e.g. Room Change)"
                  )}
                  className={inputCls}
                />
                <textarea
                  rows={3}
                  required
                  value={admAnnMsg}
                  onChange={(e) => setAdmAnnMsg(e.target.value)}
                  placeholder={t(
                    "Tulis detail pengumuman untuk anggota kelas...",
                    "Write announcement details for class members..."
                  )}
                  className="w-full rounded-xl bg-slate-100 p-3 text-sm outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:ring-teal-400"
                />
                <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-zinc-900">
                  <button
                    type="button"
                    onClick={() => setAdmAnnPriority("penting")}
                    className={`min-h-9 flex-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      admAnnPriority === "penting"
                        ? "bg-red-600 text-white"
                        : "text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    {t("Penting", "Important")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdmAnnPriority("info")}
                    className={`min-h-9 flex-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      admAnnPriority === "info"
                        ? "bg-teal-brand text-white"
                        : "text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    {t("Info Biasa", "General Info")}
                  </button>
                </div>
                <button
                  type="submit"
                  className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                >
                  {t("Kirim Pengumuman", "Send Announcement")}
                </button>
              </form>
            )}

            {/* Admin Form: Add Task */}
            {adminMode === "add_task" && (
              <form
                onSubmit={handleAdminAddTask}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <p className={`text-xs font-bold ${accent}`}>
                  {t(
                    "Publikasikan Tugas ke Semua Anggota",
                    "Publish Task to All Members"
                  )}
                </p>
                <input
                  type="text"
                  required
                  value={admTaskTitle}
                  onChange={(e) => setAdmTaskTitle(e.target.value)}
                  placeholder={t(
                    "Judul tugas (mis. Studi Kasus Bab 4)",
                    "Task title (e.g. Chapter 4 Case Study)"
                  )}
                  className={inputCls}
                />
                <input
                  type="text"
                  required
                  value={admTaskCourse}
                  onChange={(e) => setAdmTaskCourse(e.target.value)}
                  placeholder={t("Mata kuliah", "Course")}
                  className={inputCls}
                />
                <input
                  type="datetime-local"
                  required
                  value={admTaskDeadline}
                  onChange={(e) => setAdmTaskDeadline(e.target.value)}
                  className={inputCls}
                />
                <textarea
                  rows={3}
                  value={admDescription}
                  onChange={(event) => setAdmDescription(event.target.value)}
                  aria-label={t("Deskripsi tugas", "Task description")}
                  placeholder={t(
                    "Instruksi untuk seluruh anggota kelas (opsional)",
                    "Instructions for all class members (optional)"
                  )}
                  className="w-full rounded-xl bg-slate-100 p-3 text-sm outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:ring-teal-400"
                />
                <button
                  type="submit"
                  className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                >
                  {t("Simpan & Sinkronkan Tugas", "Save & Sync Task")}
                </button>
              </form>
            )}

            {/* Admin Form: Add Schedule */}
            {adminMode === "add_schedule" && (
              <form
                onSubmit={handleAdminAddSchedule}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 p-3.5 space-y-2.5"
              >
                <p className={`text-xs font-bold ${accent}`}>
                  {t(
                    "Publikasikan Jadwal ke Semua Anggota",
                    "Publish Schedule to All Members"
                  )}
                </p>
                <input
                  type="text"
                  required
                  value={admSchCourse}
                  onChange={(e) => setAdmSchCourse(e.target.value)}
                  placeholder={t("Nama mata kuliah", "Course name")}
                  className={inputCls}
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={admSchDay}
                    onChange={(e) => setAdmSchDay(e.target.value as DayName)}
                    className={inputCls}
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
                    className={inputCls}
                  >
                    <option value="Kuliah">
                      {getScheduleTypeLabel("Kuliah", language)}
                    </option>
                    <option value="Praktikum">
                      {getScheduleTypeLabel("Praktikum", language)}
                    </option>
                    <option value="Kegiatan">
                      {getScheduleTypeLabel("Kegiatan", language)}
                    </option>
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
                    className={inputCls}
                  />
                  <input
                    type="time"
                    value={admSchEnd}
                    onChange={(e) => {
                      setAdmSchEnd(e.target.value);
                      setAdmSchErr(null);
                    }}
                    className={inputCls}
                  />
                </div>
                {admSchErr && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {admSchErr}
                  </p>
                )}
                <input
                  type="text"
                  value={admSchRoom}
                  onChange={(e) => setAdmSchRoom(e.target.value)}
                  placeholder={t("Ruangan (mis. Ruang B-101)", "Room (e.g. Room B-101)")}
                  className={inputCls}
                />
                <button
                  type="submit"
                  className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                >
                  {t("Simpan & Sinkronkan Jadwal", "Save & Sync Schedule")}
                </button>
              </form>
            )}

            {/* Synced Summary */}
            <div className="space-y-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                  {t("Pengumuman Kelas", "Announcements")} ({classAnnouncements.length})
                </p>
                {classAnnouncements.length === 0 ? (
                  <p className={`text-xs ${muted}`}>
                    {t(
                      "Belum ada pengumuman dari Admin kelas.",
                      "No announcements from the class admin yet."
                    )}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {classAnnouncements.map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-xl bg-slate-100 dark:bg-zinc-900 px-3.5 py-2.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-zinc-100">
                            {ann.title}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                              ann.priority === "penting"
                                ? "bg-red-500/15 text-red-600 dark:text-red-400"
                                : "bg-teal-brand/10 text-teal-brand dark:text-teal-400"
                            }`}
                          >
                            {ann.priority === "penting"
                              ? t("Penting", "Important")
                              : t("Info", "Info")}
                          </span>
                        </div>
                        <p className={`text-xs leading-relaxed ${muted}`}>
                          {ann.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1.5">
                  {t("Tugas Tersinkron", "Synced Tasks")} ({classTasks.length})
                </p>
                {classTasks.length === 0 ? (
                  <p className={`text-xs ${muted}`}>
                    {t("Belum ada tugas di kelas ini.", "No tasks in this class yet.")}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                    {classTasks.map((task) => (
                      <button
                        type="button"
                        key={task.id}
                        onClick={() => {
                          setSelectedClassCode(null);
                          setAdminMode("overview");
                          onOpenTask(task.id);
                        }}
                        className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-left text-xs cursor-pointer group"
                      >
                        <span className="font-semibold text-sm group-hover:underline truncate">
                          {task.title}
                        </span>
                        <span className={`shrink-0 text-xs font-medium ${muted}`}>
                          {
                            formatDeadlineRelative(
                              task.deadline,
                              timeFormat,
                              language
                            ).label
                          }
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1.5">
                  {t("Jadwal Tersinkron", "Synced Schedules")} ({classSchedules.length})
                </p>
                {classSchedules.length === 0 ? (
                  <p className={`text-xs ${muted}`}>
                    {t("Belum ada jadwal di kelas ini.", "No schedules in this class yet.")}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                    {classSchedules.map((s) => (
                      <div
                        key={s.id}
                        className="flex min-h-11 items-center justify-between gap-2 py-2 text-xs"
                      >
                        <span className="font-semibold text-sm truncate">
                          {s.course}
                        </span>
                        <span className={`shrink-0 text-xs tabular-nums ${muted}`}>
                          {getDayLabel(s.day, language)},{" "}
                          {formatClockTime(s.startTime, timeFormat)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <p className={`text-xs leading-relaxed ${muted}`}>
              {t(
                "Status pengerjaan tugas tetap personal di akun masing-masing anggota.",
                "Task completion status remains private to each member's account."
              )}
            </p>

            {/* 2-Step Confirmation before Leaving Class */}
            {confirmLeaveClass ? (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold leading-relaxed text-red-700 dark:text-red-300">
                  {t(
                    `Yakin ingin keluar dari ${selectedClass.name}? Jadwal dan tugas yang tersinkron dari kelas ini juga akan dihapus dari akunmu.`,
                    `Leave ${selectedClass.name}? Schedules and tasks synced from this class will also be removed from your account.`
                  )}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmLeaveClass(false)}
                    className="h-10 flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                  >
                    {t("Batal", "Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      leaveClassRoom(selectedClass.code);
                      setSelectedClassCode(null);
                      setConfirmLeaveClass(false);
                    }}
                    className="h-10 flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t("Ya, Keluar", "Yes, Leave")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmLeaveClass(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 text-sm font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 cursor-pointer"
              >
                <LogOut size={16} />
                {t("Keluar dari Kelas", "Leave Class")}
              </button>
            )}
          </div>
        )}
      </BottomSheet>

      {/* ---------- MODAL: BUAT KELAS (ADMIN) ---------- */}
      <BottomSheet
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={t("Buat Kelas Baru", "Create New Class")}
        badge={t("Kamu Menjadi Admin Kelas", "You Become Class Admin")}
      >
        <form onSubmit={handleCreateClass} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Nama Kelas", "Class Name")}
            </label>
            <input
              type="text"
              required
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              placeholder={t(
                "Mis. Sistem Informasi 2026 A",
                "e.g. Information Systems 2026 A"
              )}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Kode Unik Kelas", "Unique Class Code")}
            </label>
            <input
              type="text"
              required
              value={newClassCode}
              onChange={(e) => setNewClassCode(e.target.value.toUpperCase())}
              placeholder={t("Mis. SI-26A", "e.g. SI-26A")}
              className={`${inputCls} font-mono uppercase`}
            />
          </div>
          {createErr && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400">
              {createErr}
            </p>
          )}
          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
          >
            {t("Buat Kelas & Jadi Admin", "Create Class as Admin")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: GABUNG KODE KELAS ---------- */}
      <BottomSheet
        open={showJoinModal}
        onClose={() => setShowJoinModal(false)}
        title={t("Gabung Kelas via Kode", "Join Class by Code")}
        badge={t(
          "Sinkron Jadwal & Tugas Otomatis",
          "Auto-Sync Schedules & Tasks"
        )}
      >
        <form onSubmit={handleJoinClass} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Masukkan Kode Kelas", "Enter Class Code")}
            </label>
            <input
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder={t("Contoh: BISDIG-26A", "Example: BISDIG-26A")}
              className={`${inputCls} font-mono uppercase tracking-wider`}
            />
          </div>

          <div className="flex flex-wrap gap-1.5 items-center">
            <span className={`text-xs ${muted}`}>
              {t("Coba kode demo:", "Try demo code:")}
            </span>
            {DEMO_CODES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setJoinCode(c)}
                className={`px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-900 text-[11px] font-mono font-bold cursor-pointer ${accent}`}
              >
                {c}
              </button>
            ))}
          </div>

          {joinMsg && (
            <div
              className={`rounded-xl p-3 text-xs font-semibold space-y-2.5 ${
                joinMsg.type === "ok"
                  ? "bg-teal-50 dark:bg-teal-400/10 text-teal-brand dark:text-teal-400"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
              }`}
            >
              <div className="flex items-center gap-2">
                {joinMsg.type === "ok" && (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{joinMsg.text}</span>
              </div>
              {joinMsg.type === "ok" && joinMsg.joinedCode && (
                <button
                  type="button"
                  onClick={() => {
                    const code = joinMsg.joinedCode!;
                    setShowJoinModal(false);
                    openClassDetail(code);
                  }}
                  className="h-9 w-full rounded-lg bg-teal-brand text-white text-xs font-semibold cursor-pointer"
                >
                  {t("Buka Kelas Sekarang →", "Open Class Now →")}
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
          >
            {t("Gabung Kelas", "Join Class")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: TAMBAH KELOMPOK TUGAS ---------- */}
      <BottomSheet
        open={showAddGroupModal}
        onClose={() => setShowAddGroupModal(false)}
        title={t("Tambah Kelompok Tugas", "Add Study Group")}
      >
        <form onSubmit={handleAddGroup} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Nama Kelompok", "Group Name")}
            </label>
            <input
              type="text"
              required
              value={grpName}
              onChange={(e) => setGrpName(e.target.value)}
              placeholder={t(
                "Mis. Kelompok 3 · Presentasi Riset",
                "e.g. Group 3 · Research Presentation"
              )}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Mata Kuliah", "Course")}
            </label>
            <input
              type="text"
              required
              value={grpCourse}
              onChange={(e) => setGrpCourse(e.target.value)}
              placeholder={t(
                "Mis. Metodologi Penelitian",
                "e.g. Research Methodology"
              )}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {t("Jumlah Anggota", "Member Count")}
            </label>
            <input
              type="number"
              min={2}
              max={15}
              value={grpMembers}
              onChange={(e) => setGrpMembers(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
          >
            {t("Simpan Kelompok", "Save Group")}
          </button>
        </form>
      </BottomSheet>

      {/* ---------- MODAL: DETAIL & PROGRES KELOMPOK ---------- */}
      <BottomSheet
        open={Boolean(selectedGroup)}
        onClose={() => {
          setSelectedGroupId(null);
          setConfirmDeleteGroup(false);
        }}
        title={selectedGroup?.name || t("Progres Kelompok", "Group Progress")}
        badge={selectedGroup?.course}
      >
        {selectedGroup && (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span>{t("Progres Pengerjaan", "Work Progress")}</span>
                <span className={`font-bold tabular-nums ${accent}`}>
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
                  updateStudyGroupProgress(
                    selectedGroup.id,
                    Number(e.target.value)
                  );
                }}
                className="w-full accent-[#0F766E]"
              />
            </div>

            {confirmDeleteGroup ? (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                  {t(
                    `Yakin ingin menghapus kelompok "${selectedGroup.name}"?`,
                    `Are you sure you want to delete "${selectedGroup.name}"?`
                  )}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteGroup(false)}
                    className="h-10 flex-1 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                  >
                    {t("Batal", "Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteStudyGroup(selectedGroup.id);
                      setSelectedGroupId(null);
                      setConfirmDeleteGroup(false);
                    }}
                    className="h-10 flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {t("Ya, Hapus", "Yes, Delete")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteGroup(true)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 text-sm font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 cursor-pointer"
              >
                <Trash2 size={16} />
                {t("Hapus Kelompok", "Delete Group")}
              </button>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
