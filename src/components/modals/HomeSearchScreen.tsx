"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock,
  FileText,
  GraduationCap,
  Search,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useBackHandler } from "@/lib/backNavigation";
import { formatClockTime, formatDeadlineRelative } from "@/lib/dateUtils";
import { getDayLabel, tr } from "@/lib/i18n";
import {
  EASE_OUT,
  PAGE_TRANSITION,
  SPRING_SNAPPY,
  staggerDelay,
  TAP_CARD,
  TAP_ICON,
} from "@/lib/motion";
import {
  displayDate,
  localDate,
  nextDate,
  type ScheduleView,
} from "@/lib/schedule";
import { playSound } from "@/lib/sound";
import type { TaskItem } from "@/types/jadwalin";

type SearchScope = "all" | "tasks" | "schedules" | "classes" | "academic";

interface HomeSearchScreenProps {
  open: boolean;
  onClose: () => void;
  onOpenTask: (id: string) => void;
  onQuickToggleTask: (task: TaskItem) => void;
  onSchedule: (view: ScheduleView, date?: string) => void;
  onOpenClass: (classCode: string) => void;
  onOpenClassesTab: () => void;
}

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";

export function HomeSearchScreen({
  open,
  onClose,
  onOpenTask,
  onQuickToggleTask,
  onSchedule,
  onOpenClass,
  onOpenClassesTab,
}: HomeSearchScreenProps) {
  const { academicData, timeFormat, language } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchScope>("all");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    playSound("soft");
    onClose();
  };

  useBackHandler(open, handleClose, 100);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setScope("all");
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [open]);

  const q = query.trim().toLowerCase();
  const today = localDate();

  const results = useMemo(() => {
    if (!q) {
      return {
        tasks: [] as TaskItem[],
        schedules: [] as typeof academicData.schedules,
        classes: [] as typeof academicData.classes,
        groups: [] as typeof academicData.groups,
        events: [] as typeof academicData.events,
      };
    }

    const tasks = academicData.tasks
      .filter((item) =>
        [
          item.title,
          item.course,
          item.sourceClassCode,
          item.description,
          item.notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
      .sort((a, b) => {
        if (a.status === "selesai" && b.status !== "selesai") return 1;
        if (a.status !== "selesai" && b.status === "selesai") return -1;
        return Date.parse(a.deadline) - Date.parse(b.deadline);
      });

    const schedules = academicData.schedules
      .filter((item) =>
        [
          item.course,
          item.room,
          item.day,
          getDayLabel(item.day, "en"),
          item.classCode,
          item.exam,
          item.sourceClassCode,
          item.type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    const classes = academicData.classes.filter((cls) =>
      `${cls.name} ${cls.code}`.toLowerCase().includes(q)
    );

    const groups = academicData.groups.filter((grp) =>
      `${grp.name} ${grp.course} ${grp.code || ""}`.toLowerCase().includes(q)
    );

    const events = academicData.events
      .filter((evt) =>
        `${evt.title} ${evt.category}`.toLowerCase().includes(q)
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate));

    return { tasks, schedules, classes, groups, events };
  }, [q, academicData]);

  const classTotal = results.classes.length + results.groups.length;
  const totalMatches =
    results.tasks.length +
    results.schedules.length +
    classTotal +
    results.events.length;

  const scopes: { id: SearchScope; label: string; count?: number }[] = [
    { id: "all", label: t("Semua", "All"), count: q ? totalMatches : undefined },
    {
      id: "tasks",
      label: t("Tugas", "Tasks"),
      count: q ? results.tasks.length : undefined,
    },
    {
      id: "schedules",
      label: t("Jadwal", "Schedule"),
      count: q ? results.schedules.length : undefined,
    },
    {
      id: "classes",
      label: t("Kelas", "Classes"),
      count: q ? classTotal : undefined,
    },
    {
      id: "academic",
      label: t("Akademik", "Academic"),
      count: q ? results.events.length : undefined,
    },
  ];

  const showTasks =
    (scope === "all" || scope === "tasks") && results.tasks.length > 0;
  const showSchedules =
    (scope === "all" || scope === "schedules") && results.schedules.length > 0;
  const showClasses =
    (scope === "all" || scope === "classes") && classTotal > 0;
  const showEvents =
    (scope === "all" || scope === "academic") && results.events.length > 0;

  const hasVisibleResults =
    showTasks || showSchedules || showClasses || showEvents;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={PAGE_TRANSITION}
          className="fixed inset-0 z-40 mx-auto w-full max-w-[430px] bg-white dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 flex flex-col"
        >
          {/* Top Search Header */}
          <header className="shrink-0 px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#09090B]">
            <div className="flex items-center gap-2">
              <motion.button
                whileTap={TAP_ICON}
                type="button"
                onClick={handleClose}
                aria-label={t("Kembali", "Back")}
                className="press-icon grid size-10 shrink-0 place-items-center rounded-full text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <ChevronLeft size={22} />
              </motion.button>

              <div className="flex-1 flex items-center gap-2.5 h-11 rounded-2xl bg-slate-100 dark:bg-zinc-900 px-3.5 focus-within:ring-2 ring-teal-brand dark:ring-teal-400 transition-shadow">
                <Search
                  size={17}
                  className="shrink-0 text-slate-500 dark:text-zinc-400"
                />
                <input
                  ref={inputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t(
                    "Cari tugas, jadwal, ujian, kelas...",
                    "Search tasks, schedules, exams, classes..."
                  )}
                  aria-label={t("Cari di Jadwalin", "Search Jadwalin")}
                  className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-500 dark:placeholder:text-zinc-400 outline-none"
                />
                {query && (
                  <motion.button
                    whileTap={TAP_ICON}
                    type="button"
                    onClick={() => {
                      playSound("soft");
                      setQuery("");
                      inputRef.current?.focus();
                    }}
                    aria-label={t("Hapus pencarian", "Clear search")}
                    className="grid size-6 shrink-0 place-items-center rounded-full bg-slate-200/80 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 cursor-pointer"
                  >
                    <X size={13} />
                  </motion.button>
                )}
              </div>
            </div>

            {/* Category filter chips */}
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {scopes.map((item) => {
                const active = scope === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playSound("tap");
                      setScope(item.id);
                    }}
                    className={`relative press-btn shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? "text-white"
                        : "bg-slate-100 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-200/70 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="home-search-scope-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-full bg-teal-brand"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1">
                      {item.label}
                      {item.count !== undefined && (
                        <span
                          className={`text-[11px] tabular-nums ${
                            active ? "text-white/85" : "text-slate-400 dark:text-zinc-500"
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </header>

          {/* Search Body */}
          <main className="flex-1 overflow-y-auto px-5 py-5 space-y-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
            {!q ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="pt-10 text-center max-w-[290px] mx-auto"
              >
                <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#E6F7F4] dark:bg-teal-400/10 text-teal-brand dark:text-teal-400 mb-3.5">
                  <Search size={24} />
                </div>
                <h2 className="text-base font-bold tracking-tight">
                  {t("Cari cepat di Jadwalin", "Quick search in Jadwalin")}
                </h2>
                <p className={`mt-1.5 text-xs leading-relaxed ${muted}`}>
                  {t(
                    "Ketik nama tugas, mata kuliah, ruangan, jadwal ujian, kode kelas, atau agenda akademik.",
                    "Type a task name, course, room, exam schedule, class code, or academic event."
                  )}
                </p>
              </motion.div>
            ) : !hasVisibleResults ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="pt-10 text-center max-w-[280px] mx-auto"
              >
                <p className="text-sm font-bold">
                  {t(
                    `Tidak ditemukan hasil untuk "${query.trim()}"`,
                    `No results for "${query.trim()}"`
                  )}
                </p>
                <p className={`mt-1.5 text-xs leading-relaxed ${muted}`}>
                  {t(
                    "Coba kata kunci lain atau pilih kategori Semua.",
                    "Try a different keyword or switch back to All."
                  )}
                </p>
              </motion.div>
            ) : (
              <>
                {/* Tasks Results */}
                {showTasks && (
                  <section>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                      <FileText size={13} className={accent} />
                      {t("Tugas", "Tasks")} ({results.tasks.length})
                    </h3>
                    <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                      {results.tasks.map((task, idx) => {
                        const dl = formatDeadlineRelative(
                          task.deadline,
                          timeFormat,
                          language
                        );
                        const done = task.status === "selesai";
                        return (
                          <motion.div
                            key={task.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.22,
                              ease: EASE_OUT,
                              delay: staggerDelay(idx),
                            }}
                            className="flex items-start gap-2.5 py-3 first:pt-1"
                          >
                            <motion.button
                              whileTap={TAP_ICON}
                              type="button"
                              onClick={() => onQuickToggleTask(task)}
                              aria-label={
                                done
                                  ? t(`Batal selesai: ${task.title}`, `Mark incomplete: ${task.title}`)
                                  : t(`Tandai selesai: ${task.title}`, `Mark complete: ${task.title}`)
                              }
                              className="mt-0.5 -m-1.5 p-1.5 shrink-0 rounded-full cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-800"
                            >
                              {done ? (
                                <Check
                                  size={18}
                                  strokeWidth={3}
                                  className="rounded-full bg-teal-brand p-0.5 text-white"
                                />
                              ) : (
                                <span
                                  className={`block size-[18px] rounded-full border-2 overflow-hidden ${
                                    task.status === "dikerjakan"
                                      ? accent
                                      : "text-slate-400"
                                  }`}
                                >
                                  {task.status === "dikerjakan" && (
                                    <span className="block h-full w-1/2 bg-current" />
                                  )}
                                </span>
                              )}
                            </motion.button>
                            <motion.button
                              whileTap={TAP_CARD}
                              type="button"
                              onClick={() => {
                                playSound("tap");
                                onClose();
                                onOpenTask(task.id);
                              }}
                              className="flex flex-1 items-start gap-3 text-left min-w-0 cursor-pointer"
                            >
                              <span className="min-w-0 flex-1 break-words">
                                <span
                                  className={`block text-[15px] font-semibold ${
                                    done ? `line-through ${muted}` : ""
                                  }`}
                                >
                                  {task.title}
                                </span>
                                <span className={`block mt-0.5 text-xs ${muted}`}>
                                  {task.course}
                                  {task.sourceClassCode
                                    ? ` · ${task.sourceClassCode}`
                                    : ""}
                                </span>
                              </span>
                              <span className="shrink-0 text-right text-xs">
                                <span className={`block font-semibold ${muted}`}>
                                  {dl.label}
                                </span>
                                <span className={`block mt-0.5 tabular-nums ${muted}`}>
                                  {dl.timeText.replace(" WIB", "")}
                                </span>
                              </span>
                            </motion.button>
                          </motion.div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Schedules & Exams Results */}
                {showSchedules && (
                  <section>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                      <Calendar size={13} className={accent} />
                      {t("Jadwal & Ujian", "Schedule & Exams")} (
                      {results.schedules.length})
                    </h3>
                    <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                      {results.schedules.map((sch, idx) => {
                        const targetDate =
                          sch.date || nextDate(sch, today) || today;
                        return (
                          <motion.button
                            key={sch.id}
                            whileTap={TAP_CARD}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.22,
                              ease: EASE_OUT,
                              delay: staggerDelay(idx),
                            }}
                            type="button"
                            onClick={() => {
                              playSound("tap");
                              onClose();
                              onSchedule(
                                sch.exam ? "exams" : "classes",
                                targetDate
                              );
                            }}
                            className="w-full flex items-start justify-between gap-3 py-3 first:pt-1 text-left cursor-pointer"
                          >
                            <span className="min-w-0 flex-1 break-words">
                              <span className="inline-flex items-center gap-1.5 text-[15px] font-semibold">
                                {sch.exam ? (
                                  <GraduationCap
                                    size={15}
                                    className="shrink-0 text-amber-600 dark:text-amber-400"
                                  />
                                ) : (
                                  <BookOpen
                                    size={15}
                                    className={`shrink-0 ${accent}`}
                                  />
                                )}
                                <span className="truncate">{sch.course}</span>
                              </span>
                              <span className={`block mt-0.5 text-xs ${muted}`}>
                                {sch.exam ? `${sch.exam} · ` : ""}
                                {sch.date
                                  ? displayDate(sch.date, language)
                                  : getDayLabel(sch.day, language)}
                                {sch.room ? ` · ${sch.room}` : ""}
                              </span>
                            </span>
                            <span className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-600 dark:text-zinc-300">
                              <Clock size={12} className={muted} />
                              {formatClockTime(sch.startTime, timeFormat)}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Classes & Study Groups Results */}
                {showClasses && (
                  <section>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                      <Users size={13} className={accent} />
                      {t("Kelas & Kelompok", "Classes & Groups")} ({classTotal})
                    </h3>
                    <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                      {results.classes.map((cls, idx) => (
                        <motion.button
                          key={cls.id}
                          whileTap={TAP_CARD}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.22,
                            ease: EASE_OUT,
                            delay: staggerDelay(idx),
                          }}
                          type="button"
                          onClick={() => {
                            playSound("tap");
                            onClose();
                            onOpenClass(cls.code);
                          }}
                          className="w-full flex items-center justify-between gap-3 py-3 first:pt-1 text-left cursor-pointer"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-semibold truncate">
                              {cls.name}
                            </span>
                            <span className={`block mt-0.5 text-xs font-mono ${accent}`}>
                              {cls.code}
                            </span>
                          </span>
                          <span className={`shrink-0 text-xs font-semibold ${muted}`}>
                            {cls.role === "admin"
                              ? "Admin"
                              : t("Anggota", "Member")}
                          </span>
                        </motion.button>
                      ))}
                      {results.groups.map((grp, idx) => (
                        <motion.button
                          key={grp.id}
                          whileTap={TAP_CARD}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.22,
                            ease: EASE_OUT,
                            delay: staggerDelay(results.classes.length + idx),
                          }}
                          type="button"
                          onClick={() => {
                            playSound("tap");
                            onClose();
                            onOpenClassesTab();
                          }}
                          className="w-full flex items-center justify-between gap-3 py-3 first:pt-1 text-left cursor-pointer"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-semibold truncate">
                              {grp.name}
                            </span>
                            <span className={`block mt-0.5 text-xs ${muted}`}>
                              {grp.course}
                              {grp.code ? ` · ${grp.code}` : ""}
                            </span>
                          </span>
                          <span className={`shrink-0 text-xs font-semibold tabular-nums ${accent}`}>
                            {grp.progress}%
                          </span>
                        </motion.button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Academic Calendar Results */}
                {showEvents && (
                  <section>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2">
                      <CalendarDays size={13} className={accent} />
                      {t("Kalender Akademik", "Academic Calendar")} (
                      {results.events.length})
                    </h3>
                    <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                      {results.events.map((evt, idx) => (
                        <motion.button
                          key={evt.id}
                          whileTap={TAP_CARD}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.22,
                            ease: EASE_OUT,
                            delay: staggerDelay(idx),
                          }}
                          type="button"
                          onClick={() => {
                            playSound("tap");
                            onClose();
                            onSchedule("academic", evt.startDate);
                          }}
                          className="w-full py-3 first:pt-1 text-left cursor-pointer"
                        >
                          <span className="block text-[15px] font-semibold">
                            {evt.title}
                          </span>
                          <span className={`block mt-0.5 text-xs font-semibold ${accent}`}>
                            {evt.startDate !== evt.endDate
                              ? `${displayDate(evt.startDate, language)} – ${displayDate(evt.endDate, language)}`
                              : displayDate(evt.startDate, language)}
                          </span>
                        </motion.button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </main>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
