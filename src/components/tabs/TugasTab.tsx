"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpDown, Check, ChevronDown, ChevronRight,
  MessageCircle, Plus, Search, Upload,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { JadwalinStar } from "@/components/brand/JadwalinLogo";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useBackHandler } from "@/lib/backNavigation";
import { formatDeadlineRelative, getStatusLabel } from "@/lib/dateUtils";
import { getSampleDemoIcs, parseIcsContent } from "@/lib/icsParser";
import { tr } from "@/lib/i18n";
import {
  EASE_OUT,
  SPRING_POP,
  SPRING_SNAPPY,
  staggerDelay,
  TAP_BUTTON,
  TAP_CARD,
  TAP_ICON,
} from "@/lib/motion";
import { playSound } from "@/lib/sound";
import type { TaskItem, TaskStatus } from "@/types/jadwalin";
import { TaskForm } from "./TaskForm";

interface TugasTabProps {
  onOpenTask: (id: string) => void;
  onQuickToggleTask: (task: TaskItem) => void;
  onOpenWaModal: () => void;
  onOpenAlin: () => void;
}

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";
const statuses = ["all", "belum_mulai", "dikerjakan", "selesai"] as const;
const groupKeys = ["overdue", "today", "tomorrow", "later", "done"] as const;
type Group = (typeof groupKeys)[number];

function groupTasks(tasks: TaskItem[], now: Date) {
  const groups: Record<Group, TaskItem[]> = {
    overdue: [], today: [], tomorrow: [], later: [], done: [],
  };
  const tomorrow = new Date(now);
  tomorrow.setHours(24, 0, 0, 0);
  const dayAfter = new Date(tomorrow);
  dayAfter.setDate(dayAfter.getDate() + 1);

  for (const task of tasks) {
    const due = Date.parse(task.deadline);
    if (task.status === "selesai") groups.done.push(task);
    else if (due < now.getTime()) groups.overdue.push(task);
    else if (due < tomorrow.getTime()) groups.today.push(task);
    else if (due < dayAfter.getTime()) groups.tomorrow.push(task);
    else groups.later.push(task);
  }
  return groups;
}

function ProgressMark({ status }: { status: TaskStatus }) {
  if (status === "selesai") {
    return <Check aria-hidden size={18} strokeWidth={3} className="shrink-0 rounded-full bg-teal-brand p-0.5 text-white" />;
  }
  return (
    <span aria-hidden className={`block size-[18px] shrink-0 rounded-full border-2 overflow-hidden ${status === "dikerjakan" ? accent : "text-slate-400"}`}>
      {status === "dikerjakan" && <span className="block h-full w-1/2 bg-current" />}
    </span>
  );
}

export function TugasTab({
  onOpenTask,
  onQuickToggleTask,
  onOpenWaModal,
  onOpenAlin,
}: TugasTabProps) {
  const {
    currentUser,
    academicData: { tasks }, timeFormat, language, addTask,
    importFromIcs,
  } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "all">("all");
  const [courseFilter, setCourseFilter] = useState("");
  const [descending, setDescending] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [panel, setPanel] = useState<"menu" | "manual" | "ics" | null>(null);
  const [icsFeedback, setIcsFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const courses = Array.from(new Set(tasks.map(task => task.course))).sort((a, b) => a.localeCompare(b));
  const course = courses.includes(courseFilter) ? courseFilter : "";
  const q = query.trim().toLowerCase();
  const completed = tasks.filter(task => task.status === "selesai").length;
  const active = tasks.length - completed;
  const filtered = tasks.filter(task =>
    (statusFilter === "all" || statusFilter === task.status) &&
    (!course || task.course === course) &&
    (!q || [task.title, task.course, task.sourceClassCode].some(value => value?.toLowerCase().includes(q)))
  ).sort((a, b) => (Date.parse(a.deadline) - Date.parse(b.deadline)) * (descending ? -1 : 1));

  const groups = groupTasks(filtered, now);
  const order: readonly Group[] = descending ? ["later", "tomorrow", "today", "overdue", "done"] : groupKeys;
  const labels = {
    overdue: t("Terlewat", "Overdue"),
    today: t("Hari ini", "Today"),
    tomorrow: t("Besok", "Tomorrow"),
    later: t("Mendatang", "Upcoming"),
    done: t("Selesai", "Done"),
  };
  const dates = new Intl.DateTimeFormat(language === "en" ? "en-US" : "id-ID", {
    day: "numeric", month: "short",
  });

  function resetFilters() {
    setQuery("");
    setStatusFilter("all");
    setCourseFilter("");
    setDoneOpen(false);
  }

  useBackHandler(panel === "manual" || panel === "ics", () => setPanel("menu"), 120);

  function deadlineDate(task: TaskItem) {
    const due = new Date(task.deadline);
    return Number.isNaN(due.getTime()) ? "–" : dates.format(due);
  }

  function renderTask(task: TaskItem, group: Group, idx: number) {
    const { timeText } = formatDeadlineRelative(task.deadline, timeFormat, language);
    const color = group === "overdue" || group === "today" ? "text-red-700 dark:text-red-400"
      : group === "tomorrow" ? "text-orange-700 dark:text-orange-400" : muted;
    return (
      <motion.div
        key={task.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE_OUT, delay: staggerDelay(idx) }}
        className="flex items-start gap-2.5 py-3 first:pt-2"
      >
        <motion.button
          whileTap={TAP_ICON}
          type="button"
          onClick={() => onQuickToggleTask(task)}
          aria-label={
            task.status === "selesai"
              ? t(`Batal selesai: ${task.title}`, `Mark incomplete: ${task.title}`)
              : t(`Tandai selesai: ${task.title}`, `Mark complete: ${task.title}`)
          }
          className="mt-0.5 -m-1.5 p-1.5 shrink-0 rounded-full cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
        >
          <motion.span
            key={task.status}
            initial={task.status === "selesai" ? { scale: 0.72 } : false}
            animate={{ scale: 1 }}
            transition={SPRING_POP}
            className="block"
          >
            <ProgressMark status={task.status} />
          </motion.span>
        </motion.button>
        <motion.button
          whileTap={TAP_CARD}
          type="button"
          onClick={() => {
            playSound("tap");
            onOpenTask(task.id);
          }}
          className="group flex flex-1 cursor-pointer items-start gap-3 text-left min-w-0"
        >
          <span className="sr-only">{getStatusLabel(task.status, language)}</span>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            <span className={`block text-[15px] font-semibold group-hover:underline ${group === "done" ? muted : ""}`}>{task.title}</span>
            <span className={`mt-1 block text-[13px] ${muted}`}>{task.course}</span>
            {task.sourceClassCode && (
              <span className={`mt-1 block text-xs font-medium ${accent}`}>{task.sourceClassCode}</span>
            )}
          </span>
          <time dateTime={task.deadline} className={`shrink-0 text-right text-[13px] font-semibold leading-[22px] tabular-nums ${color}`}>
            {group !== "today" && group !== "tomorrow" && (
              <span className="block">{deadlineDate(task)}</span>
            )}
            {timeText.replace(" WIB", "")}
          </time>
        </motion.button>
      </motion.div>
    );
  }

  const handleIcsText = (text: string) => {
    const parsed = parseIcsContent(text);
    if (parsed.tasks.length === 0 && parsed.schedules.length === 0 && !parsed.events.length) {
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
    if (res.addedTasks) resetFilters();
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
    reader.onerror = () => setIcsFeedback(t("File tidak dapat dibaca.", "Could not read the file."));
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div>
      <header className="px-5 min-[375px]:px-6 pb-2 pt-[max(1.25rem,env(safe-area-inset-top))] text-slate-900 dark:text-zinc-50">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-[28px] font-bold leading-tight tracking-tight">{t("Tugas", "Tasks")}</h1>
            <p className="mt-1 text-[13px] text-slate-600 dark:text-zinc-400">
              {t(`${active} tugas aktif · ${completed} selesai`, `${active} active · ${completed} done`)}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <motion.button
              whileTap={TAP_ICON}
              type="button"
              onClick={() => {
                playSound("tap");
                onOpenWaModal();
              }}
              aria-label={t("Pengingat WhatsApp", "WhatsApp reminders")}
              title={t("Pengingat WhatsApp", "WhatsApp reminders")}
              className="press-icon relative grid size-11 cursor-pointer place-items-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <MessageCircle size={19} />
              {currentUser?.waReminderEnabled && (
                <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-teal-brand dark:bg-teal-400 ring-2 ring-white dark:ring-[#09090B]" />
              )}
            </motion.button>
            <motion.button
              whileTap={TAP_ICON}
              type="button"
              onClick={() => {
                playSound("tap");
                setPanel("menu");
              }}
              aria-label={t("Tambah tugas", "Add task")}
              className="press-icon grid size-11 cursor-pointer place-items-center rounded-full bg-teal-50 text-teal-brand hover:bg-teal-100 dark:bg-teal-400/10 dark:text-teal-400 dark:hover:bg-teal-400/20"
            >
              <Plus size={23} />
            </motion.button>
          </div>
        </div>
        <label className="mt-4 flex h-11 items-center gap-3 rounded-xl bg-slate-100 px-4 ring-teal-brand focus-within:ring-2 dark:bg-zinc-900 dark:ring-teal-400">
          <Search size={18} className="shrink-0 text-slate-500 dark:text-zinc-400" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)}
            aria-label={t("Cari tugas atau mata kuliah", "Search tasks or courses")}
            placeholder={t("Cari tugas atau mata kuliah", "Search tasks or courses")}
            className="h-full w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-slate-500 dark:placeholder:text-zinc-400" />
        </label>
      </header>

      <div className="px-5 min-[375px]:px-6">
        <div role="group" aria-label={t("Status tugas", "Task status")}
          className="no-scrollbar flex justify-between gap-3 overflow-x-auto border-b border-slate-200 dark:border-zinc-800">
          {statuses.map(status => {
            const activeTab = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={activeTab}
                onClick={() => {
                  if (!activeTab) playSound("tap");
                  setStatusFilter(status);
                  setDoneOpen(status === "selesai");
                }}
                className={`relative min-h-11 shrink-0 cursor-pointer text-xs font-semibold transition-colors min-[390px]:text-[13px] ${
                  activeTab ? accent : muted
                }`}
              >
                {status === "all" ? t("Semua", "All") : getStatusLabel(status, language)}
                {activeTab && (
                  <motion.span
                    layoutId="tugas-status-underline"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-current"
                  />
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-3 text-[13px] font-semibold">
          <label className={`relative flex min-w-0 items-center gap-1 rounded-sm focus-within:ring-2 focus-within:ring-teal-500 ${course ? accent : muted}`}>
            <span className="truncate">{course || t("Semua mata kuliah", "All courses")}</span>
            <ChevronDown size={15} className="shrink-0" />
            <select aria-label={t("Mata kuliah", "Course")} value={course}
              onChange={e => setCourseFilter(e.target.value)}
              className="absolute inset-x-0 top-1/2 h-11 w-full -translate-y-1/2 cursor-pointer opacity-0">
              <option value="">{t("Semua mata kuliah", "All courses")}</option>
              {courses.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              playSound("tap");
              setDescending(!descending);
            }}
            aria-pressed={descending}
            aria-label={t("Urutkan deadline terjauh dahulu", "Sort latest deadline first")}
            className={`press-btn flex h-11 shrink-0 cursor-pointer items-center gap-1.5 ${descending ? accent : muted}`}
          >
            <ArrowUpDown size={15} />
            {descending ? t("Terjauh", "Latest") : t("Deadline", "Due date")}
          </button>
        </div>

        {!filtered.length && (
          <section className="py-10 text-center">
            <h2 className="text-lg font-bold">
              {tasks.length ? t("Tidak ada tugas yang cocok", "No matching tasks") : t("Belum ada tugas", "No tasks yet")}
            </h2>
            <p className={`mt-2 text-sm ${muted}`}>
              {tasks.length
                ? t("Coba kata kunci atau filter lain.", "Try another keyword or filter.")
                : t("Tulis sendiri, minta bantuan Alin, atau impor kalender.", "Add a task manually, ask Alin, or import a calendar.")}
            </p>
            <motion.button
              whileTap={TAP_BUTTON}
              type="button"
              className="mt-5 cursor-pointer rounded-xl bg-teal-brand px-5 py-3 text-sm font-bold text-white"
              onClick={() => {
                playSound("tap");
                if (tasks.length) resetFilters();
                else setPanel("menu");
              }}
            >
              {tasks.length ? t("Hapus pencarian dan filter", "Clear search and filters") : t("Tambah tugas pertama", "Add your first task")}
            </motion.button>
          </section>
        )}

        {order.map(group => {
          const items = groups[group];
          if (!items.length) return null;
          const collapsible = group === "done" && statusFilter === "all" && !q && !course && filtered.length > items.length;
          const heading = (
            <>
              {labels[group]}
              <span className="ml-2 text-[13px] font-medium text-slate-500 dark:text-zinc-400">({items.length})</span>
            </>
          );
          return (
            <section className="mt-4 first-of-type:mt-1.5" key={group}>
              <h2 className={`text-[17px] font-bold tracking-tight ${group === "overdue" ? "text-red-700 dark:text-red-400" : ""}`}>
                {collapsible ? (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("tap");
                      setDoneOpen(!doneOpen);
                    }}
                    aria-expanded={doneOpen}
                    className="press-card flex min-h-12 w-full cursor-pointer items-center border-t border-slate-200 dark:border-zinc-800"
                  >
                    {heading}
                    <ChevronDown size={18} className={`ml-auto transition-transform duration-200 ${doneOpen ? "rotate-180" : ""}`} />
                  </button>
                ) : heading}
              </h2>
              <AnimatePresence initial={false}>
                {(!collapsible || doneOpen) && (
                  <motion.div
                    initial={collapsible ? { opacity: 0, scaleY: 0.96, y: -4 } : false}
                    animate={{ opacity: 1, scaleY: 1, y: 0 }}
                    exit={collapsible ? { opacity: 0, scaleY: 0.96, y: -4 } : undefined}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="origin-top mt-1 divide-y divide-slate-200 dark:divide-zinc-800"
                  >
                    {items.map((task, idx) => renderTask(task, group, idx))}
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          );
        })}
      </div>

      <BottomSheet
        open={panel !== null}
        onClose={() => setPanel(null)}
        origin="top-right"
        title={panel === "manual" ? t("Tambah Tugas Baru", "Add New Task")
          : panel === "ics" ? t("Impor Kalender (.ics)", "Import Calendar (.ics)")
          : t("Tambah Tugas", "Add Task")}
        badge={panel === "ics" ? t("Tanpa login LMS", "No LMS login required") : undefined}
      >
        {panel === "menu" && (
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            {[
              {
                title: t("Tambah manual", "Add manually"),
                hint: t("Isi detail tugas sendiri", "Enter task details"),
                icon: <Plus size={21} />,
                action: () => setPanel("manual"),
              },
              {
                title: t("Gunakan Alin AI", "Use Alin AI"),
                hint: t("Ketik tugas atau unggah foto", "Describe a task or upload a photo"),
                icon: <JadwalinStar size={22} />,
                action: () => { setPanel(null); onOpenAlin(); },
              },
              {
                title: t("Impor kalender", "Import calendar"),
                hint: t("Pilih file .ics dari Elena atau kalender lain", "Choose an .ics file from Elena or another calendar"),
                icon: <Upload size={19} />,
                action: () => { setIcsFeedback(null); setPanel("ics"); },
              },
            ].map(item => (
              <motion.button
                key={item.title}
                whileTap={TAP_CARD}
                type="button"
                onClick={() => {
                  playSound("tap");
                  item.action();
                }}
                className="flex w-full cursor-pointer items-center gap-3 py-4 text-left"
              >
                <span className={`grid w-6 shrink-0 place-items-center ${accent}`}>{item.icon}</span>
                <span className="flex-1">
                  <span className="block text-[15px] font-semibold">{item.title}</span>
                  <span className={`mt-1 block text-[13px] ${muted}`}>{item.hint}</span>
                </span>
                <ChevronRight size={17} className={muted} />
              </motion.button>
            ))}
          </div>
        )}
        {panel === "manual" && (
          <TaskForm onSave={fields => {
            playSound("check");
            addTask({ ...fields, status: "belum_mulai" });
            resetFilters();
            setPanel(null);
          }} />
        )}
        {panel === "ics" && (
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
                <span role="status">{icsFeedback}</span>
              </div>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
