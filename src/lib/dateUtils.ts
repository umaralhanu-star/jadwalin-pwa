import {
  DayName,
  Language,
  TaskItem,
  TaskStatus,
  TimeFormat,
} from "@/types/jadwalin";
import { getDayShortLabel } from "@/lib/i18n";

export const WEEKDAYS: DayName[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export const DAY_SHORT: Record<DayName, string> = {
  Senin: "Sen",
  Selasa: "Sel",
  Rabu: "Rab",
  Kamis: "Kam",
  Jumat: "Jum",
  Sabtu: "Sab",
  Minggu: "Min",
};

/**
 * Converts a Date or ISO string into local YYYY-MM-DDTHH:mm for <input type="datetime-local">.
 */
export function toLocalDatetimeInput(input?: Date | string): string {
  const d =
    input instanceof Date
      ? new Date(input.getTime())
      : input
      ? new Date(input)
      : new Date();
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 1);
    fallback.setHours(23, 59, 0, 0);
    return toLocalDatetimeInput(fallback);
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

export function getCurrentWeekDates(
  now: Date = new Date(),
  lang: Language = "id"
): {
  day: DayName;
  short: string;
  dateNum: number;
  monthLabel: string;
  date: Date;
}[] {
  const jsDay = now.getDay();
  const diffToMonday = -((jsDay + 6) % 7);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() + diffToMonday);

  const monthFmt = new Intl.DateTimeFormat(lang === "en" ? "en-US" : "id-ID", {
    month: "long",
  });

  return WEEKDAYS.map((day, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    return {
      day,
      short: getDayShortLabel(day, lang),
      dateNum: d.getDate(),
      monthLabel: monthFmt.format(d),
      date: d,
    };
  });
}

/**
 * Formats an "HH:MM" time string according to user's 24h or 12h preference.
 */
export function formatClockTime(
  hhmm: string,
  timeFormat: TimeFormat = "24h"
): string {
  const parts = hhmm.split(":");
  if (parts.length < 2) return hhmm.replace(":", ".");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm.replace(":", ".");
  const mm = String(m).padStart(2, "0");
  if (timeFormat === "12h") {
    const suffix = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${mm} ${suffix}`;
  }
  return `${String(h).padStart(2, "0")}.${mm}`;
}

export function formatDeadlineRelative(
  iso: string,
  timeFormat: TimeFormat = "24h",
  lang: Language = "id"
): {
  label: string;
  timeText: string;
  isUrgent: boolean;
} {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return {
      label: lang === "en" ? "Soon" : "Segera",
      timeText: "-",
      isUrgent: false,
    };
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
  );

  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const timeText =
    timeFormat === "12h"
      ? formatClockTime(`${hh}:${mm}`, "12h")
      : `${hh}.${mm} WIB`;

  if (d.getTime() < now.getTime()) {
    return {
      label: lang === "en" ? "Overdue" : "Terlewat",
      timeText,
      isUrgent: true,
    };
  }
  if (diffDays === 0) {
    return {
      label: lang === "en" ? "Today" : "Hari ini",
      timeText,
      isUrgent: true,
    };
  }
  if (diffDays === 1) {
    return {
      label: lang === "en" ? "Tomorrow" : "Besok",
      timeText,
      isUrgent: true,
    };
  }
  if (diffDays <= 2) {
    return {
      label: lang === "en" ? `In ${diffDays}d` : `H-${diffDays}`,
      timeText,
      isUrgent: true,
    };
  }

  const formatted = new Intl.DateTimeFormat(lang === "en" ? "en-US" : "id-ID", {
    day: "numeric",
    month: "short",
  }).format(d);
  return { label: formatted, timeText, isUrgent: false };
}

export function getStatusLabel(
  status: TaskStatus,
  lang: Language = "id"
): string {
  switch (status) {
    case "belum_mulai":
      return lang === "en" ? "Not started" : "Belum mulai";
    case "dikerjakan":
      return lang === "en" ? "In progress" : "Dikerjakan";
    case "selesai":
      return lang === "en" ? "Done" : "Selesai";
  }
}

export function getStatusBadgeStyle(status: TaskStatus): string {
  switch (status) {
    case "belum_mulai":
      return "bg-[#FFEBEB] dark:bg-red-500/15 text-[#DC2626] dark:text-red-400";
    case "dikerjakan":
      return "bg-[#FEF4D1] dark:bg-amber-500/15 text-[#B45309] dark:text-amber-400";
    case "selesai":
      return "bg-[#E3F6F3] dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]";
  }
}

export function isTaskUrgent(task: TaskItem): boolean {
  if (task.status === "selesai") return false;
  return formatDeadlineRelative(task.deadline).isUrgent;
}

/**
 * Returns the latest ISO timestamp at which an urgent task entered an urgent state
 * (creation time, H-2 midnight threshold, or deadline overdue crossover), or null if not urgent.
 * Used to keep unread notification badges accurate even after earlier "Mark as read" clicks.
 */
export function getTaskUnreadTriggerIso(
  task: TaskItem,
  now: Date = new Date()
): string | null {
  if (!isTaskUrgent(task)) return null;
  const due = new Date(task.deadline);
  if (Number.isNaN(due.getTime())) return null;

  const h2Start = new Date(
    due.getFullYear(),
    due.getMonth(),
    due.getDate() - 2,
    0,
    0,
    0,
    0
  ).getTime();
  const overdueStart = due.getTime();
  const phaseMs = now.getTime() >= overdueStart ? overdueStart : h2Start;
  const createdMs = task.createdAt ? Date.parse(task.createdAt) : 0;
  const triggerMs = Math.max(
    Number.isFinite(createdMs) ? createdMs : 0,
    phaseMs
  );
  return new Date(triggerMs).toISOString();
}
