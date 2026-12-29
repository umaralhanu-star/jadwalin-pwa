"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Bell,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  formatDeadlineRelative,
  getStatusBadgeStyle,
  getStatusLabel,
  toLocalDatetimeInput,
} from "@/lib/dateUtils";
import { getSampleDemoIcs, parseIcsContent } from "@/lib/icsParser";
import { getWaLeadTimeShort, tr } from "@/lib/i18n";
import { TaskItem, TaskStatus } from "@/types/jadwalin";

interface TugasTabProps {
  onOpenWaModal: () => void;
}

export function TugasTab({ onOpenWaModal }: TugasTabProps) {
  const {
    currentUser,
    academicData,
    timeFormat,
    language,
    addTask,
    updateTaskStatus,
    updateTask,
    deleteTask,
    importFromIcs,
  } = useApp();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [isEditingTask, setIsEditingTask] = useState(false);
  const [confirmDeleteTask, setConfirmDeleteTask] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editCourse, setEditCourse] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const [editElenaUrl, setEditElenaUrl] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showIcsModal, setShowIcsModal] = useState(false);
  const [icsFeedback, setIcsFeedback] = useState<string | null>(null);

  // Add task form
  const [title, setTitle] = useState("");
  const [course, setCourse] = useState("");
  const [deadline, setDeadline] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    d.setHours(23, 59, 0, 0);
    return toLocalDatetimeInput(d);
  });
  const [elenaUrl, setElenaUrl] = useState("https://elena.nurulfikri.ac.id");
  const [notes, setNotes] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    return {
      belum_mulai: academicData.tasks.filter((t) => t.status === "belum_mulai")
        .length,
      dikerjakan: academicData.tasks.filter((t) => t.status === "dikerjakan")
        .length,
      selesai: academicData.tasks.filter((t) => t.status === "selesai").length,
    };
  }, [academicData.tasks]);

  const coursesSummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of academicData.tasks) {
      map.set(t.course, (map.get(t.course) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [academicData.tasks]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return academicData.tasks
      .filter((t) => (statusFilter === "all" ? true : t.status === statusFilter))
      .filter((t) => (courseFilter === "all" ? true : t.course === courseFilter))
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
  }, [academicData.tasks, statusFilter, courseFilter, query]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !course.trim()) return;
    addTask({
      title: title.trim(),
      course: course.trim(),
      deadline: new Date(deadline).toISOString(),
      status: "belum_mulai",
      elenaUrl: elenaUrl.trim() || "https://elena.nurulfikri.ac.id",
      notes: notes.trim() || undefined,
    });
    setTitle("");
    setCourse("");
    setNotes("");
    setShowAddModal(false);
  };

  const handleIcsText = (text: string) => {
    const parsed = parseIcsContent(text);
    if (parsed.tasks.length === 0 && parsed.schedules.length === 0) {
      setIcsFeedback(
        tr(
          language,
          "Tidak ditemukan acara VEVENT yang valid di file .ics.",
          "No valid VEVENT entries found in the .ics file."
        )
      );
      return;
    }
    const res = importFromIcs(parsed);
    setIcsFeedback(
      tr(
        language,
        `Berhasil mengimpor ${res.addedTasks} tugas dan ${res.addedSchedules} jadwal.`,
        `Imported ${res.addedTasks} task(s) and ${res.addedSchedules} schedule(s).`
      )
    );
  };

  const handleIcsFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        handleIcsText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const openTaskDetail = (task: TaskItem) => {
    setSelectedTask(task);
    setIsEditingTask(false);
    setConfirmDeleteTask(false);
  };

  const startEditTask = () => {
    if (!selectedTask) return;
    setEditTitle(selectedTask.title);
    setEditCourse(selectedTask.course);
    setEditDeadline(toLocalDatetimeInput(selectedTask.deadline));
    setEditElenaUrl(selectedTask.elenaUrl || "https://elena.nurulfikri.ac.id");
    setEditNotes(selectedTask.notes || "");
    setConfirmDeleteTask(false);
    setIsEditingTask(true);
  };

  const handleSaveTaskEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTask || !editTitle.trim() || !editCourse.trim()) return;
    const patch = {
      title: editTitle.trim(),
      course: editCourse.trim(),
      deadline: new Date(editDeadline).toISOString(),
      elenaUrl: editElenaUrl.trim() || "https://elena.nurulfikri.ac.id",
      notes: editNotes.trim() || undefined,
    };
    updateTask(selectedTask.id, patch);
    setSelectedTask({ ...selectedTask, ...patch });
    setIsEditingTask(false);
  };

  return (
    <div className="px-5 pt-[max(1.5rem,env(safe-area-inset-top))] space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowIcsModal(true)}
          title="Impor Kalender .ics"
          className="h-9 px-3 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" /> .ics
        </button>
        <h1 className="text-base font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
          {tr(language, "Tugas", "Tasks")}
        </h1>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          aria-label="Tambah tugas manual"
          className="h-9 w-9 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white flex items-center justify-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(
              language,
              "Cari tugas atau mata kuliah",
              "Search tasks or courses"
            )}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#0F766E] dark:focus:border-[#14B8A6]"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowIcsModal(true)}
          aria-label="Impor .ics"
          className="h-10 w-10 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" />
        </button>
      </div>

      {/* 3 Uniform Status Filter Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        {(
          [
            {
              id: "belum_mulai",
              label: getStatusLabel("belum_mulai", language),
              count: counts.belum_mulai,
              lightBg: "bg-[#FFEBEB]",
              dot: "bg-red-500",
              numColor: "text-red-600 dark:text-red-400",
              activeBorder: "border-red-500 dark:border-red-400",
            },
            {
              id: "dikerjakan",
              label: getStatusLabel("dikerjakan", language),
              count: counts.dikerjakan,
              lightBg: "bg-[#FEF4D1]",
              dot: "bg-amber-500",
              numColor: "text-amber-700 dark:text-amber-400",
              activeBorder: "border-amber-500 dark:border-amber-400",
            },
            {
              id: "selesai",
              label: getStatusLabel("selesai", language),
              count: counts.selesai,
              lightBg: "bg-[#E3F6F3]",
              dot: "bg-[#14B8A6]",
              numColor: "text-[#0F766E] dark:text-[#14B8A6]",
              activeBorder: "border-[#0F766E] dark:border-[#14B8A6]",
            },
          ] as const
        ).map((card) => {
          const active = statusFilter === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() =>
                setStatusFilter((prev) => (prev === card.id ? "all" : card.id))
              }
              className={`rounded-xl p-3 text-left transition-all cursor-pointer border ${
                card.lightBg
              } dark:bg-[#18181B] ${
                active
                  ? card.activeBorder
                  : "border-transparent dark:border-white/[0.08]"
              }`}
            >
              <div className="flex items-center justify-between">
                <p className={`text-xl font-extrabold leading-none ${card.numColor}`}>
                  {card.count}
                </p>
                <span className={`h-2 w-2 rounded-full ${card.dot}`} />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-slate-700 dark:text-zinc-400">
                {card.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* WhatsApp Reminder Strip (Neutral in Dark Mode) */}
      <div className="rounded-xl bg-[#0F766E] dark:bg-[#18181B] dark:border dark:border-white/[0.08] text-white dark:text-zinc-100 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold leading-snug">
          {currentUser?.waReminderEnabled
            ? tr(
                language,
                `Pengingat WA (${getWaLeadTimeShort(currentUser.waReminderLeadTime, "id")}) aktif · ${currentUser.waNumber || "Terhubung"}`,
                `WA reminder (${getWaLeadTimeShort(currentUser.waReminderLeadTime, "en")}) active · ${currentUser.waNumber || "Connected"}`
              )
            : tr(
                language,
                "Hubungkan WhatsApp untuk pengingat deadline",
                "Connect WhatsApp for deadline reminders"
              )}
        </p>
        <button
          type="button"
          onClick={onOpenWaModal}
          className="px-3.5 py-1.5 rounded-lg bg-[#F5A623] dark:bg-[#0F766E] text-zinc-950 dark:text-white text-[11px] font-bold shrink-0 cursor-pointer"
        >
          {currentUser?.waReminderEnabled
            ? tr(language, "Atur", "Manage")
            : tr(language, "Hubungkan", "Connect")}
        </button>
      </div>

      {/* Per Mata Kuliah */}
      {coursesSummary.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
              {tr(language, "Per mata kuliah", "By course")}
            </h2>
            {courseFilter !== "all" && (
              <button
                type="button"
                onClick={() => setCourseFilter("all")}
                className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] cursor-pointer"
              >
                {tr(language, "Lihat semua", "See all")}
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {coursesSummary.map((c) => {
              const active = courseFilter === c.name;
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() =>
                    setCourseFilter((prev) => (prev === c.name ? "all" : c.name))
                  }
                  className={`px-3.5 py-2.5 rounded-xl border shrink-0 text-left transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0F766E] text-white border-[#0F766E]"
                      : "bg-white dark:bg-[#18181B] border-slate-200/70 dark:border-white/[0.08] text-slate-800 dark:text-zinc-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileText
                      className={`w-3.5 h-3.5 ${
                        active ? "text-white" : "text-[#0F766E] dark:text-[#14B8A6]"
                      }`}
                    />
                    <span className="text-xs font-bold">{c.name}</span>
                  </div>
                  <p
                    className={`text-[10px] mt-0.5 ${
                      active ? "text-white/80" : "text-slate-500 dark:text-zinc-400"
                    }`}
                  >
                    {c.count} {tr(language, "tugas", "task(s)")}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Deadline Terdekat / Daftar Tugas */}
      <section>
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
              {statusFilter === "all"
                ? tr(language, "Deadline terdekat", "Upcoming deadlines")
                : `${tr(language, "Status", "Status")}: ${getStatusLabel(statusFilter, language)}`}
            </h2>
            {(statusFilter !== "all" || courseFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("all");
                  setCourseFilter("all");
                }}
                className="text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] underline cursor-pointer"
              >
                {tr(language, "Reset", "Reset")}
              </button>
            )}
          </div>
          <span className="text-xs font-medium text-slate-400 dark:text-zinc-500">
            {filteredTasks.length} {tr(language, "tugas", "task(s)")}
          </span>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-6 text-center">
            <div className="mx-auto h-10 w-10 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] mb-2.5">
              <Bell className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
              {tr(language, "Belum ada tugas di sini", "No tasks here yet")}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              {tr(
                language,
                "Tambah tugas manual, impor file .ics, atau gabung Kode Kelas.",
                "Add a task manually, import an .ics file, or join a Class Code."
              )}
            </p>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="mt-3.5 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold cursor-pointer"
            >
              {tr(language, "+ Tambah Tugas Pertama", "+ Add First Task")}
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredTasks.map((task) => {
              const dl = formatDeadlineRelative(task.deadline, timeFormat, language);
              return (
                <div
                  key={task.id}
                  onClick={() => openTaskDetail(task)}
                  className="rounded-xl bg-white dark:bg-[#18181B] p-3.5 border border-slate-200/70 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                        {task.title}
                      </p>
                      {task.sourceClassCode && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-[9px] font-bold text-[#0F766E] dark:text-[#14B8A6] shrink-0">
                          {task.sourceClassCode}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                      {task.course} · {dl.label}, {dl.timeText}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-md text-[10px] font-semibold shrink-0 ${getStatusBadgeStyle(
                      task.status
                    )}`}
                  >
                    {getStatusLabel(task.status, language)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Task Detail / Edit Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedTask)}
        onClose={() => {
          setSelectedTask(null);
          setIsEditingTask(false);
          setConfirmDeleteTask(false);
        }}
        title={
          isEditingTask
            ? tr(language, "Edit Tugas", "Edit Task")
            : selectedTask?.title || tr(language, "Detail Tugas", "Task Detail")
        }
        badge={
          selectedTask?.sourceClassCode
            ? `${tr(language, "Kelas", "Class")} ${selectedTask.sourceClassCode}`
            : tr(language, "Tugas Pribadi", "Personal Task")
        }
      >
        {selectedTask &&
          (isEditingTask ? (
            <form onSubmit={handleSaveTaskEdit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Judul Tugas</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Mata Kuliah</label>
                <input
                  type="text"
                  required
                  value={editCourse}
                  onChange={(e) => setEditCourse(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Deadline</label>
                <input
                  type="datetime-local"
                  required
                  value={editDeadline}
                  onChange={(e) => setEditDeadline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  Tautan Elena / LMS (opsional)
                </label>
                <input
                  type="url"
                  value={editElenaUrl}
                  onChange={(e) => setEditElenaUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingTask(false)}
                  className="px-4 py-3 rounded-xl border border-slate-200 dark:border-white/[0.08] text-xs font-bold cursor-pointer"
                >
                  {tr(language, "Batal", "Cancel")}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
                >
                  {tr(language, "Simpan Perubahan", "Save Changes")}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-50 dark:bg-zinc-900 p-3.5 border border-slate-200/70 dark:border-white/[0.08] space-y-1 text-xs">
                <p>
                  <span className="text-slate-400 dark:text-zinc-500">
                    {tr(language, "Mata Kuliah:", "Course:")}
                  </span>{" "}
                  <strong className="text-slate-900 dark:text-zinc-100">
                    {selectedTask.course}
                  </strong>
                </p>
                <p>
                  <span className="text-slate-400 dark:text-zinc-500">
                    {tr(language, "Deadline:", "Due:")}
                  </span>{" "}
                  <strong className="text-slate-900 dark:text-zinc-100">
                    {formatDeadlineRelative(selectedTask.deadline, timeFormat, language).label},{" "}
                    {formatDeadlineRelative(selectedTask.deadline, timeFormat, language).timeText}
                  </strong>
                </p>
                {selectedTask.notes && (
                  <p className="pt-1 text-slate-600 dark:text-zinc-300">
                    {selectedTask.notes}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-bold mb-2">
                  {tr(language, "Status Pengerjaan Personal", "Personal Progress Status")}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "belum_mulai", label: getStatusLabel("belum_mulai", language) },
                      { id: "dikerjakan", label: getStatusLabel("dikerjakan", language) },
                      { id: "selesai", label: getStatusLabel("selesai", language) },
                    ] as { id: TaskStatus; label: string }[]
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        updateTaskStatus(selectedTask.id, st.id);
                        setSelectedTask({ ...selectedTask, status: st.id });
                      }}
                      className={`py-2.5 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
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

              {confirmDeleteTask ? (
                <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 space-y-2.5">
                  <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                    {tr(
                      language,
                      `Yakin ingin menghapus tugas "${selectedTask.title}"?`,
                      `Are you sure you want to delete "${selectedTask.title}"?`
                    )}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTask(false)}
                      className="flex-1 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.08] text-xs font-bold cursor-pointer"
                    >
                      {tr(language, "Batal", "Cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteTask(selectedTask.id);
                        setSelectedTask(null);
                        setConfirmDeleteTask(false);
                      }}
                      className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                    >
                      {tr(language, "Ya, Hapus", "Yes, Delete")}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <a
                    href={selectedTask.elenaUrl || "https://elena.nurulfikri.ac.id"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />{" "}
                    {tr(language, "Buka di Elena", "Open in Elena")}
                  </a>
                  <button
                    type="button"
                    onClick={startEditTask}
                    aria-label="Edit tugas"
                    className="h-12 w-12 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTask(true)}
                    aria-label="Hapus tugas"
                    className="h-12 w-12 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
      </BottomSheet>

      {/* Add Manual Task Modal */}
      <BottomSheet
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={tr(language, "Tambah Tugas Baru", "Add New Task")}
        badge={tr(language, "Input Manual", "Manual Input")}
      >
        <form onSubmit={handleAddTask} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Judul Tugas", "Task Title")}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tr(
                language,
                "Mis. Makalah Analisis Regresi",
                "e.g. Regression Analysis Paper"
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
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder={tr(language, "Mis. Statistika", "e.g. Statistics")}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Deadline", "Due Date")}
            </label>
            <input
              type="datetime-local"
              required
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Tautan Elena / LMS (opsional)", "Elena / LMS Link (optional)")}
            </label>
            <input
              type="url"
              value={elenaUrl}
              onChange={(e) => setElenaUrl(e.target.value)}
              placeholder="https://elena.nurulfikri.ac.id"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Catatan (opsional)", "Notes (optional)")}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr(
                language,
                "Format PDF, maksimal 5 halaman",
                "PDF format, max 5 pages"
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
          >
            {tr(language, "Simpan Tugas", "Save Task")}
          </button>
        </form>
      </BottomSheet>

      {/* Import .ics Modal */}
      <BottomSheet
        open={showIcsModal}
        onClose={() => {
          setShowIcsModal(false);
          setIcsFeedback(null);
        }}
        title={tr(language, "Impor Kalender (.ics)", "Import Calendar (.ics)")}
        badge={tr(language, "Aman Tanpa Login LMS", "Safe Without LMS Login")}
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-500 dark:text-zinc-400 leading-relaxed">
            {tr(
              language,
              "Ekspor file kalender .ics dari Elena / Google Calendar, lalu unggah di sini untuk dibaca secara lokal di browser.",
              "Export an .ics calendar file from Elena / Google Calendar, then upload it here to parse locally."
            )}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".ics,text/calendar"
            onChange={handleIcsFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3.5 rounded-xl border border-dashed border-[#0F766E]/50 dark:border-[#14B8A6]/40 bg-slate-50 dark:bg-zinc-900 text-[#0F766E] dark:text-[#14B8A6] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />{" "}
            {tr(language, "Pilih File .ics dari Perangkat", "Choose .ics File from Device")}
          </button>

          <button
            type="button"
            onClick={() => handleIcsText(getSampleDemoIcs())}
            className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold cursor-pointer"
          >
            {tr(language, "Coba Impor File .ics Contoh", "Try Sample .ics Import")}
          </button>

          {icsFeedback && (
            <div className="rounded-xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 p-3 text-[#0F766E] dark:text-[#14B8A6] font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{icsFeedback}</span>
            </div>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
