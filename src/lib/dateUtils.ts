import { DayName, TaskItem, TaskStatus } from "@/types/jadwalin";

export const WEEKDAYS: DayName[] = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat"];

export const DAY_SHORT: Record<DayName, string> = {
  Senin: "Sen",
  Selasa: "Sel",
  Rabu: "Rab",
  Kamis: "Kam",
  Jumat: "Jum",
};

export function getTodayDayName(): DayName {
  const jsDay = new Date().getDay(); // 0=Sun, 1=Mon...
  if (jsDay >= 1 && jsDay <= 5) {
    return WEEKDAYS[jsDay - 1];
  }
  return "Senin";
}

export function getCurrentWeekDates(): { day: DayName; short: string; dateNum: number }[] {
  const now = new Date();
  const jsDay = now.getDay();
  const diffToMonday = jsDay === 0 ? 1 : 1 - jsDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);

  return WEEKDAYS.map((day, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    return {
      day,
      short: DAY_SHORT[day],
      dateNum: d.getDate(),
    };
  });
}

export function formatDeadlineRelative(iso: string): {
  label: string;
  timeText: string;
  isUrgent: boolean;
} {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { label: "Segera", timeText: "-", isUrgent: false };
  }

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
  );

  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const timeText = `${hh}.${mm} WIB`;

  if (diffDays < 0) {
    return { label: "Terlewat", timeText, isUrgent: true };
  }
  if (diffDays === 0) {
    return { label: "Hari ini", timeText, isUrgent: true };
  }
  if (diffDays === 1) {
    return { label: "Besok", timeText, isUrgent: true };
  }
  if (diffDays <= 2) {
    return { label: `H-${diffDays}`, timeText, isUrgent: true };
  }

  const formatted = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
  }).format(d);
  return { label: formatted, timeText, isUrgent: false };
}

export function getStatusLabel(status: TaskStatus): string {
  switch (status) {
    case "belum_mulai":
      return "Belum mulai";
    case "dikerjakan":
      return "Dikerjakan";
    case "selesai":
      return "Selesai";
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
