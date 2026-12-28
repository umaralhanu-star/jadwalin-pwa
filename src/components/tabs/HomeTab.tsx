"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Bell,
  ExternalLink,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { JadwalinLogo } from "@/components/brand/JadwalinLogo";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  formatDeadlineRelative,
  getStatusBadgeStyle,
  getStatusLabel,
  getTodayDayName,
  isTaskUrgent,
} from "@/lib/dateUtils";
import { TaskItem, TaskStatus } from "@/types/jadwalin";

interface HomeTabProps {
  onOpenAlin: () => void;
  onOpenWaModal: () => void;
  onOpenNotifs: () => void;
}

export function HomeTab({
  onOpenAlin,
  onOpenWaModal,
  onOpenNotifs,
}: HomeTabProps) {
  const {
    currentUser,
    academicData,
    myClassAnnouncements,
    notifsLastReadAt,
    setActiveTab,
    theme,
    toggleTheme,
    updateTaskStatus,
  } = useApp();

  const [query, setQuery] = useState("");
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);

  const todayName = getTodayDayName();
  const initial = (currentUser?.name || "J").charAt(0).toUpperCase();

  const todaySchedules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return academicData.schedules
      .filter((s) => s.day === todayName)
      .filter(
        (s) =>
          !q ||
          s.course.toLowerCase().includes(q) ||
          s.room.toLowerCase().includes(q)
      );
  }, [academicData.schedules, todayName, query]);

  const urgentTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return academicData.tasks
      .filter((t) => t.status !== "selesai")
      .filter(
        (t) =>
          !q ||
          t.title.toLowerCase().includes(q) ||
          t.course.toLowerCase().includes(q)
      )
      .sort(
        (a, b) =>
          new Date(a.deadline).getTime() - new Date(b.deadline).getTime()
      );
  }, [academicData.tasks, query]);

  const urgentCount = useMemo(
    () => academicData.tasks.filter(isTaskUrgent).length,
    [academicData.tasks]
  );

  const hasUnreadNotifs =
    !notifsLastReadAt && (urgentCount > 0 || myClassAnnouncements.length > 0);

  const isEmpty =
    academicData.tasks.length === 0 && academicData.schedules.length === 0;

  return (
    <div>
      {/* Header: Mint in Light Mode, Pure Neutral Dark (#09090B) in Dark Mode */}
      <div className="bg-gradient-to-b from-[#E5F7F4] to-[#F8FAFC] dark:from-[#09090B] dark:to-[#09090B] px-5 pt-6 pb-4">
        {/* Top Row: Logo + Theme + Bell + Avatar */}
        <div className="flex items-center justify-between mb-5">
          <JadwalinLogo variant="brand" size="sm" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ubah tema"
              className="h-9 w-9 rounded-full bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-[#0F766E] dark:hover:text-[#14B8A6] transition-colors cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenNotifs}
              aria-label="Notifikasi"
              className="relative h-9 w-9 rounded-full bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] flex items-center justify-center text-slate-600 dark:text-zinc-300 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {hasUnreadNotifs && (
                <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-red-500" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("profil")}
              className="h-9 w-9 rounded-full bg-[#F5A623] text-zinc-950 font-extrabold text-sm flex items-center justify-center overflow-hidden cursor-pointer"
            >
              {currentUser?.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                initial
              )}
            </button>
          </div>
        </div>

        {/* Greeting */}
        <p className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
          {new Intl.DateTimeFormat("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
          }).format(new Date())}
        </p>
        <h1 className="text-[26px] leading-tight font-extrabold tracking-tight text-slate-900 dark:text-zinc-50 mt-0.5">
          Halo, {currentUser?.name || "Mahasiswa"}
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
          {isEmpty
            ? "Belum ada jadwal & tugas. Tambah manual atau gabung Kode Kelas."
            : `${todaySchedules.length} kelas kuliah hari ini · ${urgentCount} tugas mepet deadline`}
        </p>

        {/* Search Bar */}
        <div className="mt-4 relative">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari tugas, jadwal, atau kelas"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#0F766E] dark:focus:border-[#14B8A6] transition-colors"
          />
        </div>

        {/* Minimalist Alin AI Banner (Single Entry Point → Full-Screen Chat) */}
        <button
          type="button"
          onClick={onOpenAlin}
          className="mt-3 w-full text-left rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] hover:border-[#0F766E]/45 dark:hover:border-[#14B8A6]/45 p-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-zinc-50">
                Tanya Alin AI
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                Catat tugas, ekstrak jadwal/KRS, atau diskusi apa saja
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6] shrink-0" />
        </button>

        {/* 3 Uniform Neutral Stat Cards (differentiated only by dot & number accent) */}
        <div className="mt-3.5 grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab("jadwal")}
            className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-3 text-left hover:border-[#0F766E]/40 dark:hover:border-white/20 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                Kelas
              </span>
              <span className="h-2 w-2 rounded-full bg-[#0F766E] dark:bg-[#14B8A6]" />
            </div>
            <p className="text-lg font-extrabold leading-none text-slate-900 dark:text-zinc-50">
              {todaySchedules.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 truncate">
              Hari {todayName}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("tugas")}
            className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-3 text-left hover:border-red-400/40 dark:hover:border-white/20 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                Mepet
              </span>
              <span className="h-2 w-2 rounded-full bg-red-500" />
            </div>
            <p className="text-lg font-extrabold leading-none text-red-600 dark:text-red-400">
              {urgentCount}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 truncate">
              Deadline
            </p>
          </button>

          <button
            type="button"
            onClick={onOpenWaModal}
            className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-3 text-left hover:border-[#0F766E]/40 dark:hover:border-white/20 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
                WA H-2
              </span>
              <span
                className={`h-2 w-2 rounded-full ${
                  currentUser?.waReminderEnabled
                    ? "bg-emerald-500"
                    : "bg-zinc-400 dark:bg-zinc-600"
                }`}
              />
            </div>
            <p className="text-sm font-bold leading-tight text-slate-900 dark:text-zinc-100 mt-0.5">
              {currentUser?.waReminderEnabled ? "Aktif" : "Mati"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 truncate">
              Pengingat
            </p>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-5 pt-4 space-y-6">
        {isEmpty ? (
          /* Guided Empty State for Clean New Accounts */
          <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-6 text-center">
            <div className="mx-auto h-11 w-11 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] mb-3">
              <Sparkles className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
              Ruang Akademikmu Masih Bersih
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              Tambah tugas pertamamu atau gabung Kode Kelas agar jadwal dan
              deadline otomatis tersusun rapi.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("tugas")}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Tambah Tugas / Impor .ics
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("kelas")}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Users className="w-4 h-4" /> Gabung Kode Kelas (mis. BISDIG-26A)
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Section: Jadwal Hari Ini */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                    Jadwal Hari Ini
                  </h2>
                  <span className="text-xs font-medium text-slate-400 dark:text-zinc-500">
                    · {todayName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("jadwal")}
                  className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
                >
                  Lihat semua
                </button>
              </div>

              {todaySchedules.length === 0 ? (
                <div className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-4 text-center text-xs text-slate-500 dark:text-zinc-400">
                  Tidak ada kelas kuliah pada hari {todayName}.{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("jadwal")}
                    className="font-semibold text-[#0F766E] dark:text-[#14B8A6] underline cursor-pointer"
                  >
                    Tambah jadwal
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {todaySchedules.map((sch, idx) => (
                    <div
                      key={sch.id}
                      className={`rounded-xl bg-white dark:bg-[#18181B] p-3.5 border flex items-center justify-between gap-3 ${
                        idx === 0
                          ? "border-[#0F766E]/35 dark:border-[#14B8A6]/35"
                          : "border-slate-200/70 dark:border-white/[0.08]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`h-11 w-14 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                            idx === 0
                              ? "bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]"
                              : "bg-slate-100 dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-300"
                          }`}
                        >
                          {sch.startTime.replace(":", ".")}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                            {sch.course}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                            {sch.room} · {sch.startTime.replace(":", ".")} –{" "}
                            {sch.endTime.replace(":", ".")}
                          </p>
                        </div>
                      </div>
                      {idx === 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] text-[10px] font-bold shrink-0">
                          Berikutnya
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Section: Tugas Mepet Deadline */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-zinc-50">
                    Tugas Mepet Deadline
                  </h2>
                  <span className="text-xs font-semibold text-red-500 dark:text-red-400">
                    ({urgentTasks.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("tugas")}
                  className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
                >
                  Lihat semua
                </button>
              </div>

              {urgentTasks.length === 0 ? (
                <div className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-4 text-center text-xs text-slate-500 dark:text-zinc-400">
                  Semua tugas selesai. Tidak ada deadline mendesak saat ini.
                </div>
              ) : (
                <div className="space-y-2">
                  {urgentTasks.slice(0, 3).map((task) => {
                    const dl = formatDeadlineRelative(task.deadline);
                    return (
                      <div
                        key={task.id}
                        onClick={() => setSelectedTask(task)}
                        className="rounded-xl bg-white dark:bg-[#18181B] p-3.5 border border-slate-200/70 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 flex gap-3 cursor-pointer transition-colors"
                      >
                        <div
                          className={`w-1 rounded-full shrink-0 ${
                            dl.isUrgent ? "bg-red-500" : "bg-amber-500"
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                              {task.title}
                            </p>
                            <span
                              className={`text-[11px] font-bold shrink-0 ${
                                dl.isUrgent
                                  ? "text-red-600 dark:text-red-400"
                                  : "text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              {dl.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                            {task.course} · {dl.timeText}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getStatusBadgeStyle(
                                task.status
                              )}`}
                            >
                              {getStatusLabel(task.status)}
                            </span>
                            <span className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                              Kerjakan →
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Quick Task Action Sheet from Home */}
      <BottomSheet
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title={selectedTask?.title || "Detail Tugas"}
        badge={selectedTask?.course}
      >
        {selectedTask && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Deadline:{" "}
              <strong className="text-slate-900 dark:text-zinc-100">
                {formatDeadlineRelative(selectedTask.deadline).label},{" "}
                {formatDeadlineRelative(selectedTask.deadline).timeText}
              </strong>
            </p>

            <div>
              <p className="text-xs font-bold mb-2">Ubah Status Pengerjaan</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "belum_mulai", label: "Belum mulai" },
                    { id: "dikerjakan", label: "Dikerjakan" },
                    { id: "selesai", label: "Selesai" },
                  ] as { id: TaskStatus; label: string }[]
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      updateTaskStatus(selectedTask.id, st.id);
                      setSelectedTask({ ...selectedTask, status: st.id });
                    }}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      selectedTask.status === st.id
                        ? "bg-[#0F766E] text-white border-[#0F766E]"
                        : "bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-zinc-300"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <a
              href={selectedTask.elenaUrl || "https://elena.nurulfikri.ac.id"}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" /> Buka di Elena
            </a>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
