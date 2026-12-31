"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellRing, Calendar, CheckCheck, ChevronLeft, Clock, Loader2, Megaphone } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useBackHandler } from "@/lib/backNavigation";
import {
  formatClockTime,
  formatDeadlineRelative,
  getTaskUnreadTriggerIso,
} from "@/lib/dateUtils";
import {
  type ScheduleView,
  reminderDate,
  byDate,
  byStart,
  daily,
  displayDate,
  localDate,
  shift,
} from "@/lib/schedule";
import { tr } from "@/lib/i18n";
import {
  getDevicePushState,
  subscribeDevicePush,
  type PushSupportState,
} from "@/lib/push/client";
import {
  EASE_OUT,
  SPRING_SNAPPY,
  staggerDelay,
  TAP_CARD,
  TAP_ICON,
} from "@/lib/motion";
import { playSound } from "@/lib/sound";
import { Language } from "@/types/jadwalin";

interface NotificationsScreenProps {
  onSchedule: (view: ScheduleView, date: string) => void;
  onOpenTask: (id: string) => void;
  onOpenClass?: (classCode: string) => void;
  open: boolean;
  onClose: () => void;
}

type NotifCategory = "all" | "deadline" | "jadwal" | "kelas";

interface NotifItem {
  id: string;
  taskId?: string;
  classCode?: string;
  schedule?: { view: ScheduleView; date: string };
  category: "deadline" | "jadwal" | "kelas";
  title: string;
  subtitle: string;
  meta: string;
  badge?: string;
  urgent?: boolean;
  createdAt?: string;
}

function formatTimeAgo(iso: string, lang: Language): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return lang === "en" ? `${mins}m ago` : `${mins} mnt lalu`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === "en" ? `${hrs}h ago` : `${hrs} jam lalu`;
  const days = Math.floor(hrs / 24);
  return lang === "en" ? `${days}d ago` : `${days} hari lalu`;
}

export function NotificationsScreen({
  open,
  onOpenTask,
  onOpenClass,
  onSchedule,
  onClose,
}: NotificationsScreenProps) {
  useBackHandler(open, onClose, 100);
  const {
    academicData,
    myClassAnnouncements,
    notifsLastReadAt,
    markAllNotifsRead,
    setActiveTab,
    timeFormat,
    language,
  } = useApp();

  const [filter, setFilter] = useState<NotifCategory>("all");
  const [pushState, setPushState] = useState<PushSupportState>("unsupported");
  const [pushLoading, setPushLoading] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);
  const todayName = localDate();

  useEffect(() => {
    if (!open) return;
    setPushFeedback(null);
    void getDevicePushState().then(setPushState);
  }, [open]);

  const handleEnablePushFromFeed = async () => {
    if (pushLoading) return;
    playSound("tap");
    setPushLoading(true);
    setPushFeedback(null);
    try {
      const res = await subscribeDevicePush();
      setPushState(res.state);
      if (res.ok) {
        playSound("check");
        setPushFeedback(
          tr(
            language,
            "Notifikasi HP aktif! Pengumuman kelas & deadline akan muncul di layar HP-mu.",
            "Mobile push enabled! Class updates & deadlines will appear on your phone."
          )
        );
      } else {
        playSound("soft");
        setPushFeedback(
          (language === "en" ? res.errorEn || res.error : res.error) || null
        );
      }
    } finally {
      setPushLoading(false);
    }
  };

  const items = useMemo<NotifItem[]>(() => {
    const list: NotifItem[] = [];

    // 1. Class Announcements from Admin
    for (const ann of myClassAnnouncements) {
      list.push({
        id: ann.id,
        classCode: ann.classCode,
        category: "kelas",
        title: ann.title,
        subtitle: ann.message,
        meta: `${ann.authorName} · ${formatTimeAgo(ann.createdAt, language)}`,
        badge: ann.classCode,
        urgent: ann.priority === "penting",
        createdAt: ann.createdAt,
      });
    }

    // 2. Upcoming / Urgent Deadlines
    const now = new Date();
    const activeTasks = academicData.tasks
      .filter((t) => t.status !== "selesai")
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
    for (const t of activeTasks) {
      const dl = formatDeadlineRelative(t.deadline, timeFormat, language);
      const triggerIso = getTaskUnreadTriggerIso(t, now);
      list.push({
        id: `dl_${t.id}`,
        taskId: t.id,
        category: "deadline",
        title: t.title,
        subtitle: `${t.course} · ${tr(language, "Deadline", "Due")} ${dl.label}, ${dl.timeText}`,
        meta: dl.isUrgent
          ? tr(language, "Mendesak", "Urgent")
          : tr(language, "Pengingat Tugas", "Task Reminder"),
        badge: dl.label,
        urgent: dl.isUrgent,
        createdAt: triggerIso || undefined,
      });
    }

    const horizon = shift(todayName, 7);
    const todaySchedules = [
      ...daily(academicData, todayName).visible,
      ...academicData.schedules
        .filter((s) => s.exam && s.date && s.date > todayName && s.date <= horizon)
        .sort(byDate),
    ];
    for (const s of todaySchedules) {
      const startLabel = formatClockTime(s.startTime, timeFormat);
      const endLabel = formatClockTime(s.endTime, timeFormat);
      list.push({
        id: `sch_${s.id}`,
        category: "jadwal",
        createdAt: s.exam && s.date ? reminderDate(s.date, todayName) : undefined,
        schedule: { view: s.exam ? "exams" : "classes", date: s.date || todayName },
        title: s.exam ? s.exam + " · " + s.course : s.course,
        subtitle: `${s.room} · ${startLabel} – ${endLabel}${timeFormat === "24h" ? " WIB" : ""}`,
        meta: `${tr(language, "Jadwal", "Schedule")} ${displayDate(s.date || todayName, language)}`,
        badge: startLabel,
      });
    }

    for (const e of academicData.events
      .filter((e) => e.endDate >= todayName && e.startDate <= horizon)
      .sort(byStart)) {
      list.push({
        id: e.id,
        category: "jadwal",
        createdAt: reminderDate(e.startDate, todayName),
        schedule: { view: "academic", date: e.startDate },
        title: e.title + (e.reviewNote ? tr(language, " · Perlu konfirmasi", " · Unconfirmed") : ""),
        subtitle: displayDate(e.startDate, language) + " – " + displayDate(e.endDate, language),
        meta: tr(language, "Akademik", "Academic"),
        badge: displayDate(e.startDate, language),
      });
    }
    return list;
  }, [academicData, myClassAnnouncements, todayName, timeFormat, language]);

  const filtered = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((i) => i.category === filter);
  }, [items, filter]);

  const handleTapItem = (cat: NotifItem["category"]) => {
    onClose();
    if (cat === "deadline") setActiveTab("tugas");
    else if (cat === "jadwal") setActiveTab("jadwal");
    else setActiveTab("kelas");
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className="fixed inset-0 z-50 mx-auto w-full max-w-[430px] h-dvh flex flex-col bg-[#F8FAFC] dark:bg-[#09090B] text-slate-900 dark:text-zinc-100"
        >
          {/* Full-screen Header */}
          <header className="shrink-0 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3 bg-white/95 dark:bg-[#0F1115]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 space-y-3.5">
            <div className="flex items-center justify-between">
              <motion.button
                whileTap={TAP_ICON}
                type="button"
                onClick={() => {
                  playSound("soft");
                  onClose();
                }}
                aria-label="Kembali"
                className="press-icon h-9 w-9 rounded-xl bg-slate-100 dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-zinc-200 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </motion.button>
              <h1 className="text-base font-bold tracking-tight">
                {tr(language, "Notifikasi", "Notifications")}
              </h1>
              <motion.button
                whileTap={TAP_ICON}
                type="button"
                onClick={() => {
                  playSound("check");
                  markAllNotifsRead();
                }}
                title={tr(language, "Tandai semua dibaca", "Mark all as read")}
                className="press-btn h-9 px-2.5 rounded-xl bg-slate-100 dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> {tr(language, "Dibaca", "Read")}
              </motion.button>
            </div>

            {/* Category Filter Pills (Semua | Deadline | Jadwal | Kelas) */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: "all", label: tr(language, "Semua", "All") },
                  { id: "kelas", label: tr(language, "Kelas", "Classes") },
                  { id: "deadline", label: tr(language, "Deadline", "Deadlines") },
                  { id: "jadwal", label: tr(language, "Jadwal", "Schedule") },
                ] as { id: NotifCategory; label: string }[]
              ).map((tab) => {
                const active = filter === tab.id;
                const count =
                  tab.id === "all" ? items.length : items.filter((i) => i.category === tab.id).length;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (!active) playSound("tap");
                      setFilter(tab.id);
                    }}
                    className={`relative press-btn px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition-colors cursor-pointer ${
                      active
                        ? "text-white"
                        : "bg-slate-100 dark:bg-[#18181B] text-slate-600 dark:text-zinc-400 border border-transparent dark:border-white/[0.08]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="notifs-category-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-full bg-[#0F766E]"
                      />
                    )}
                    <span className="relative z-10">
                      {tab.label} ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </header>

          {/* Notification Feed */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 pb-safe">
            {/* 1-Click Mobile Push Activation Card (only shown if not yet subscribed) */}
            {(pushState === "prompt" || pushState === "ios_install_required") && (
              <div className="rounded-2xl bg-[#E6F7F4]/90 dark:bg-[#143536]/75 border border-[#0F766E]/20 dark:border-[#14B8A6]/25 p-3.5 flex items-center gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#0F766E] text-white">
                  <BellRing className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-zinc-50">
                    {tr(language, "Aktifkan Notifikasi HP", "Enable Mobile Push")}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-zinc-300">
                    {pushState === "ios_install_required"
                      ? tr(
                          language,
                          "Di iPhone, pasang ke Layar Utama (Add to Home Screen) dulu.",
                          "On iPhone, add Jadwalin to your Home Screen first."
                        )
                      : tr(
                          language,
                          "Muncul langsung di bar HP untuk deadline & pengumuman kelas.",
                          "Appear right on your phone for deadlines & class updates."
                        )}
                  </p>
                </div>
                {pushState === "prompt" && (
                  <button
                    type="button"
                    disabled={pushLoading}
                    onClick={() => void handleEnablePushFromFeed()}
                    className="press-btn shrink-0 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-60 px-3 py-2 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    {pushLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {tr(language, "Aktifkan", "Enable")}
                  </button>
                )}
              </div>
            )}

            {pushFeedback && (
              <div className="rounded-xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 px-3.5 py-2.5 text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                {pushFeedback}
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] flex items-center justify-center text-slate-400 dark:text-zinc-500 mb-3">
                  <Bell className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold">
                  {tr(language, "Belum ada notifikasi", "No notifications yet")}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  {tr(
                    language,
                    "Pengumuman dari Admin Kelas, pengingat jadwal, dan deadline tugas akan muncul di sini.",
                    "Class admin announcements, schedule reminders, and task deadlines will appear here.",
                  )}
                </p>
              </div>
            ) : (
              filtered.map((item, idx) => {
                const isUnread = Boolean(
                  item.createdAt &&
                    (!notifsLastReadAt ||
                      new Date(item.createdAt) > new Date(notifsLastReadAt))
                );

                return (
                  <motion.button
                    key={item.id}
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
                      if (item.taskId) {
                        onOpenTask(item.taskId);
                      } else if (item.schedule) {
                        onSchedule(item.schedule.view, item.schedule.date);
                      } else if (item.classCode && onOpenClass) {
                        onOpenClass(item.classCode);
                      } else {
                        handleTapItem(item.category);
                      }
                    }}
                    className="w-full text-left rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20 p-3.5 flex items-start gap-3 transition-colors cursor-pointer"
                  >
                    <div
                      className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                        item.category === "kelas"
                          ? "bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]"
                          : item.category === "deadline"
                            ? "bg-red-500/10 text-red-600 dark:text-red-400"
                            : "bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300"
                      }`}
                    >
                      {item.category === "kelas" ? (
                        <Megaphone className="w-4 h-4" />
                      ) : item.category === "deadline" ? (
                        <Clock className="w-4 h-4" />
                      ) : (
                        <Calendar className="w-4 h-4" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-zinc-100 leading-snug">
                          {item.title}
                        </p>
                        {item.badge && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                              item.urgent
                                ? "bg-red-500/15 text-red-600 dark:text-red-400"
                                : "bg-slate-100 dark:bg-zinc-800 text-[#0F766E] dark:text-[#14B8A6]"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
                        {item.subtitle}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-[10px] font-medium text-slate-400 dark:text-zinc-500">
                        {isUnread && <span className="h-1.5 w-1.5 rounded-full bg-[#14B8A6]" />}
                        <span>{item.meta}</span>
                      </div>
                    </div>
                  </motion.button>
                );
              })
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
