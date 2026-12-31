"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Bell, Check, MessageCircle, Plus, Search, Users } from "lucide-react";
import { useApp } from "@/context/AppContext";
import type { TaskItem } from "@/types/jadwalin";
import { JadwalinLogo, JadwalinStar } from "@/components/brand/JadwalinLogo";
import { HeaderSnow } from "@/components/ui/HeaderSnow";
import { ScheduleDialog, Timeline } from "../schedule/Agenda";
import {
  byDate,
  byStart,
  daily,
  daysBetween,
  displayDate,
  localDate,
  type Occurrence,
  type ScheduleView,
} from "@/lib/schedule";
import { formatDeadlineRelative, getStatusLabel, isTaskUrgent } from "@/lib/dateUtils";
import { tr } from "@/lib/i18n";
import {
  EASE_OUT,
  SPRING_POP,
  staggerContainer,
  staggerItem,
  TAP_BUTTON,
  TAP_CARD,
  TAP_ICON,
} from "@/lib/motion";
import { playSound } from "@/lib/sound";

interface HomeTabProps {
  onSchedule: (v: ScheduleView, date?: string) => void;
  onOpenTask: (id: string) => void;
  onQuickToggleTask: (task: TaskItem) => void;
  onOpenAlin: () => void;
  onOpenNotifs: () => void;
  onOpenSearch: () => void;
}

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";

function SectionTitle({
  title,
  actionLabel,
  onClick,
}: {
  title: string;
  actionLabel: string;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-2">
      <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
      <button
        type="button"
        onClick={() => {
          playSound("tap");
          onClick();
        }}
        className={`press-btn py-2 text-[13px] font-semibold hover:underline cursor-pointer ${accent}`}
      >
        {actionLabel}
      </button>
    </div>
  );
}

export function HomeTab({
  onSchedule,
  onOpenTask,
  onQuickToggleTask,
  onOpenAlin,
  onOpenNotifs,
  onOpenSearch,
}: HomeTabProps) {
  const { currentUser, academicData, hasUnreadNotifs, timeFormat, language, setActiveTab, snowMode } =
    useApp();
  const [schedule, setSchedule] = useState<Occurrence | null>(null);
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

  const today = localDate(now);
  const day = daily(academicData, today);
  const todaysClasses = day.classes;
  const upcomingExams = academicData.schedules
    .filter(
      (s) =>
        s.exam &&
        s.date &&
        (s.date > today || (s.date === today && s.endTime > now.toTimeString().slice(0, 5))),
    )
    .sort(byDate);
  const nearest = upcomingExams[0];
  const nearestExamDate = nearest?.date;
  const nearestDayExams = nearestExamDate
    ? nearestExamDate === today
      ? day.exams
      : upcomingExams.filter((s) => s.date === nearestExamDate)
    : [];
  const countdown = nearestExamDate ? daysBetween(today, nearestExamDate) : Infinity;
  const upcoming = academicData.events
    .filter((e) => e.endDate >= today && daysBetween(today, e.startDate) <= 7)
    .sort(byStart)[0];
  const urgent = academicData.tasks.filter(isTaskUrgent);
  const tasks = [...urgent].sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  const isEmpty =
    !academicData.tasks.length && !academicData.schedules.length && !academicData.events.length;

  return (
    <div>
      <header className="relative isolate overflow-hidden rounded-b-[28px] bg-teal-brand dark:bg-[#115E59] px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6 text-white">
        <HeaderSnow mode={snowMode} now={now} />
        <div className="flex items-center justify-between mb-5">
          <JadwalinLogo variant="light" size="md" />
          <motion.button
            whileTap={TAP_ICON}
            type="button"
            aria-label={tr(language, "Notifikasi", "Notifications")}
            onClick={() => {
              playSound("tap");
              onOpenNotifs();
            }}
            className="press-icon relative grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
          >
            <Bell size={19} />
            {hasUnreadNotifs && (
              <span className="absolute top-2 right-2 size-2 rounded-full bg-red-400 ring-2 ring-teal-brand dark:ring-[#115E59]" />
            )}
          </motion.button>
        </div>
        <p className="text-[13px] font-medium text-white/85">
          {now.toLocaleDateString(language === "en" ? "en-US" : "id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </p>
        <h1 className="mt-1 text-[28px] leading-tight font-bold tracking-tight break-words">
          {tr(language, "Halo", "Hello")}, {currentUser?.name || tr(language, "Mahasiswa", "Student")}
        </h1>
        <p className="mt-1 text-[13px] text-white/85">
          {isEmpty
            ? tr(language, "Yuk, susun agenda kuliahmu.", "Let's organize your academic schedule.")
            : tr(
                language,
                `${day.exams.length ? day.exams.length + " ujian" : todaysClasses.length + " kelas"} hari ini · ${urgent.length} tugas mendesak`,
                `${day.exams.length ? day.exams.length + " exams" : todaysClasses.length + " classes"} today · ${urgent.length} urgent tasks`,
              )}
        </p>

        {/* Dedicated Search Page Trigger (opens full-screen HomeSearchScreen) */}
        <motion.button
          whileTap={TAP_BUTTON}
          type="button"
          onClick={() => {
            playSound("tap");
            onOpenSearch();
          }}
          aria-label={tr(language, "Cari tugas, jadwal, atau kelas", "Search tasks, schedules, or classes")}
          className="press-btn mt-5 flex h-12 w-full items-center gap-3 rounded-2xl bg-white dark:bg-black/25 px-4 text-left text-slate-500 dark:text-white/80 hover:bg-white/95 dark:hover:bg-black/30 cursor-pointer"
        >
          <Search size={18} className="shrink-0 text-slate-500 dark:text-white/80" />
          <span className="min-w-0 flex-1 truncate text-sm">
            {tr(language, "Cari tugas, jadwal, atau kelas...", "Search tasks, schedules, or classes...")}
          </span>
        </motion.button>

        <motion.button
          whileTap={TAP_BUTTON}
          type="button"
          onClick={() => {
            playSound("tap");
            onOpenAlin();
          }}
          className="relative overflow-hidden mt-3 flex w-full items-center gap-3 rounded-2xl border border-[#F5A623]/45 bg-gradient-to-r from-[#F5A623]/20 via-white/[0.12] to-[#F5A623]/15 hover:from-[#F5A623]/25 hover:to-[#F5A623]/20 transition-colors duration-200 px-4 py-3 text-left cursor-pointer shadow-[0_0_24px_rgba(245,166,35,0.22)]"
        >
          {/* Intense warm golden left-to-right AI shimmer sweep */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-y-2 left-0 w-3/5 bg-gradient-to-r from-transparent via-[#F5A623]/60 to-transparent blur-md animate-alin-shimmer"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-[#FDE68A]/70 to-transparent blur-[2px] animate-alin-shimmer"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/5 bg-gradient-to-r from-transparent via-[#FFFBEB]/55 to-transparent animate-alin-shimmer"
          />

          <JadwalinStar
            size={22}
            className="relative z-10 shrink-0 drop-shadow-[0_0_12px_rgba(245,166,35,0.95)]"
          />
          <span className="relative z-10 flex-1 min-w-0">
            <span className="block font-bold text-[15px]">
              {tr(language, "Tanya Alin AI", "Ask Alin AI")}
            </span>
            <span className="block text-[13px] text-white/95">
              {tr(language, "Catat tugas atau pindai KRS", "Add tasks or scan your schedule")}
            </span>
          </span>
          <span className="relative z-10 grid size-9 shrink-0 place-items-center rounded-full bg-[#F5A623]/25 ring-1 ring-[#FDE68A]/45 text-white">
            <MessageCircle size={18} />
          </span>
        </motion.button>
      </header>

      <motion.div
        variants={staggerContainer(0.045, 0.02)}
        initial="hidden"
        animate="show"
        className="px-6 pt-6 space-y-6"
      >
        {isEmpty ? (
          <motion.section variants={staggerItem} className="text-center pt-3">
            <h2 className="font-bold text-lg">
              {tr(language, "Mulai dari agenda pertamamu", "Start with your first agenda")}
            </h2>
            <p className={`mt-2 text-sm ${muted}`}>
              {tr(
                language,
                "Tambah tugas, impor kalender, atau gabung kelas untuk menerima jadwal.",
                "Add a task, import a calendar, or join a class to sync schedules.",
              )}
            </p>
            <motion.button
              whileTap={TAP_BUTTON}
              type="button"
              onClick={() => {
                playSound("tap");
                setActiveTab("kelas");
              }}
              className="mt-5 flex items-center gap-2 justify-center w-full py-3 bg-teal-brand text-white rounded-xl font-semibold text-sm cursor-pointer"
            >
              <Users size={18} /> {tr(language, "Gabung dengan kode kelas", "Join with class code")}
            </motion.button>
            <motion.button
              whileTap={TAP_BUTTON}
              type="button"
              onClick={() => {
                playSound("tap");
                setActiveTab("tugas");
              }}
              className={`mt-1 flex items-center gap-2 justify-center w-full py-3 font-semibold text-sm cursor-pointer ${accent}`}
            >
              <Plus size={18} /> {tr(language, "Tambah tugas atau impor .ics", "Add task or import .ics")}
            </motion.button>
          </motion.section>
        ) : (
          <>
            {nearestExamDate && nearestDayExams.length > 0 && countdown <= 7 && (
              <motion.section variants={staggerItem}>
                <SectionTitle
                  title={
                    countdown === 0
                      ? tr(language, "Ujian Hari Ini", "Today's Exams")
                      : tr(language, "Ujian Terdekat", "Next Exam")
                  }
                  actionLabel={tr(language, "Lihat semua", "See all")}
                  onClick={() => onSchedule("exams", nearestExamDate)}
                />
                <p className={"text-[13px] font-semibold " + accent}>
                  {displayDate(nearestExamDate, language, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}{" "}
                  ·{" "}
                  {countdown
                    ? tr(language, "H-" + countdown, countdown + "d left")
                    : tr(language, "Hari ini", "Today")}
                </p>
                <Timeline
                  items={nearestDayExams}
                  date={nearestExamDate}
                  now={now}
                  onOpen={(occ) => {
                    playSound("tap");
                    setSchedule(occ);
                  }}
                />
              </motion.section>
            )}
            <motion.section variants={staggerItem}>
              <SectionTitle
                title={tr(language, "Jadwal Hari Ini", "Today's Schedule")}
                actionLabel={tr(language, "Lihat semua", "See all")}
                onClick={() => onSchedule("classes")}
              />
              {!todaysClasses.length && (
                <p className={"text-sm " + muted}>
                  {day.hidden.length
                    ? tr(
                        language,
                        "Kelas reguler disembunyikan sesuai kalender akademik.",
                        "Regular classes hidden by the academic calendar.",
                      )
                    : tr(language, "Tidak ada kelas hari ini.", "No classes today.")}
                </p>
              )}
              <Timeline
                items={todaysClasses}
                date={today}
                now={now}
                onOpen={(occ) => {
                  playSound("tap");
                  setSchedule(occ);
                }}
              />
            </motion.section>
            <motion.section variants={staggerItem}>
              <SectionTitle
                title={`${tr(language, "Tugas Terdekat", "Upcoming Tasks")} (${tasks.length})`}
                actionLabel={tr(language, "Lihat semua", "See all")}
                onClick={() => setActiveTab("tugas")}
              />
              {!tasks.length && (
                <p className={`text-sm ${muted}`}>
                  {tr(
                    language,
                    "Tidak ada tugas mendesak hingga lusa.",
                    "No urgent tasks in the next 2 days.",
                  )}
                </p>
              )}
              <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                {tasks.map((task, idx) => {
                  const dl = formatDeadlineRelative(task.deadline, timeFormat, language);
                  const isOverdue = Date.parse(task.deadline) < now.getTime();
                  const date = isOverdue ? tr(language, "Terlewat", "Overdue") : dl.label;
                  const isTodayOrOverdue = isOverdue || date === "Hari ini" || date === "Today";
                  const isTomorrow = date === "Besok" || date === "Tomorrow";
                  const color = isTodayOrOverdue
                    ? "text-red-700 dark:text-red-400"
                    : isTomorrow
                      ? "text-orange-700 dark:text-orange-400"
                      : muted;
                  return (
                    <motion.div
                      key={task.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.22,
                        ease: EASE_OUT,
                        delay: Math.min(idx, 6) * 0.03,
                      }}
                      className="flex items-start gap-2.5 py-4 first:pt-2"
                    >
                      <motion.button
                        whileTap={TAP_ICON}
                        type="button"
                        onClick={() => onQuickToggleTask(task)}
                        aria-label={
                          task.status === "selesai"
                            ? tr(language, `Batal selesai: ${task.title}`, `Mark incomplete: ${task.title}`)
                            : tr(language, `Tandai selesai: ${task.title}`, `Mark complete: ${task.title}`)
                        }
                        className="mt-0.5 -m-1.5 p-1.5 shrink-0 rounded-full cursor-pointer hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        {task.status === "selesai" ? (
                          <motion.span
                            initial={{ scale: 0.7 }}
                            animate={{ scale: 1 }}
                            transition={SPRING_POP}
                            className="block"
                          >
                            <Check
                              aria-hidden="true"
                              size={18}
                              strokeWidth={3}
                              className="rounded-full bg-teal-brand p-0.5 text-white"
                            />
                          </motion.span>
                        ) : (
                          <span
                            aria-hidden="true"
                            className={`block size-[18px] rounded-full border-2 overflow-hidden ${
                              task.status === "dikerjakan" ? accent : "text-slate-400"
                            }`}
                          >
                            {task.status === "dikerjakan" && (
                              <span className="block w-1/2 h-full bg-current" />
                            )}
                          </span>
                        )}
                      </motion.button>
                      <motion.button
                        whileTap={TAP_CARD}
                        type="button"
                        onClick={() => {
                          playSound("tap");
                          onOpenTask(task.id);
                        }}
                        className="group flex flex-1 items-start gap-3 text-left cursor-pointer min-w-0"
                      >
                        <span className="sr-only">{getStatusLabel(task.status, language)}</span>
                        <span className="min-w-0 flex-1 break-words">
                          <span className="block text-[15px] font-semibold group-hover:underline">
                            {task.title}
                          </span>
                          <span className={`block mt-1 text-[13px] ${muted}`}>{task.course}</span>
                        </span>
                        <span className="text-right text-[13px] leading-[22px] shrink-0">
                          <span className={`block font-semibold ${color}`}>{date}</span>
                          <span className={`block mt-1 tabular-nums ${muted}`}>
                            {dl.timeText.replace(" WIB", "")}
                          </span>
                        </span>
                      </motion.button>
                    </motion.div>
                  );
                })}
              </div>
            </motion.section>
            {upcoming && (
              <motion.section variants={staggerItem}>
                <SectionTitle
                  title={tr(language, "Kalender Akademik", "Academic Calendar")}
                  actionLabel={tr(language, "Lihat semua", "See all")}
                  onClick={() => onSchedule("academic", upcoming.startDate)}
                />
                <motion.button
                  whileTap={TAP_CARD}
                  type="button"
                  className="w-full text-left text-sm font-semibold cursor-pointer group"
                  onClick={() => {
                    playSound("tap");
                    onSchedule(
                      "academic",
                      upcoming.startDate < today ? today : upcoming.startDate
                    );
                  }}
                >
                  <span className={accent}>
                    {upcoming.startDate !== upcoming.endDate
                      ? `${displayDate(upcoming.startDate, language)} – ${displayDate(upcoming.endDate, language)}`
                      : displayDate(upcoming.startDate, language)}
                    {upcoming.startDate <= today &&
                      ` (${tr(language, "Berlangsung", "Ongoing")})`}
                  </span>{" "}
                  · <span className="group-hover:underline">{upcoming.title}</span>
                  {upcoming.reviewNote && (
                    <span className="mt-1 block text-xs text-amber-800 dark:text-amber-300">
                      {tr(language, "Tanggal perlu konfirmasi", "Date needs confirmation")}
                    </span>
                  )}
                </motion.button>
              </motion.section>
            )}
          </>
        )}
      </motion.div>
      {schedule && <ScheduleDialog current={schedule} onClose={() => setSchedule(null)} />}
    </div>
  );
}
