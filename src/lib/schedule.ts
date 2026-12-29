import type { AcademicEvent, Language, ScheduleItem, UserAcademicData } from "@/types/jadwalin";
import { WEEKDAYS } from "./dateUtils";
import calendar from "@/data/academic.json";
import exams from "@/data/exams.json";

export type ScheduleView = "classes" | "exams" | "academic";
export type Scope = "one" | "future" | "all";
export type Occurrence = { item: ScheduleItem; date: string };
export const pad = (n: number) => String(n).padStart(2, "0");
export const localDate = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const asDate = (date: string) => new Date(date + "T12:00:00");
export const isDate = (date: string) => !!date && localDate(asDate(date)) === date;
export const dayName = (date: string) => WEEKDAYS[(asDate(date).getDay() + 6) % 7];
export function shift(date: string, days: number) {
  const value = asDate(date);
  value.setDate(value.getDate() + days);
  return localDate(value);
}
export function moveMonth(date: string, offset: number) {
  const d = asDate(date);
  const last = new Date(d.getFullYear(), d.getMonth() + offset + 1, 0);
  last.setDate(Math.min(d.getDate(), last.getDate()));
  return localDate(last);
}
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export const displayDate = (
  date: string,
  lang: Language,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) => asDate(date).toLocaleDateString(lang === "id" ? "id-ID" : "en-US", options);
export const spans = (e: AcademicEvent, date: string) => e.startDate <= date && date <= e.endDate;
export const byDate = (a: ScheduleItem, b: ScheduleItem) =>
  (a.date || "").localeCompare(b.date || "") || a.startTime.localeCompare(b.startTime);
export const byStart = (a: AcademicEvent, b: AcademicEvent) => a.startDate.localeCompare(b.startDate);
export const sttnfEvents: AcademicEvent[] = calendar.events.map((e) => ({
  ...e,
  category: /Pelaksanaan.*(UTS|UAS|Ujian|Sidang)/i.test(e.title)
    ? "exam"
    : /KRS|Pendaftaran|Penilaian|KHS|Pengajuan|Yudisium/.test(e.title)
      ? "admin"
      : "academic",
}));
export const demoExams: ScheduleItem[] = exams.exams.map((e) => ({
  ...e,
  day: dayName(e.date),
  type: "Kegiatan",
  exam: "UAS",
}));

export function occurs(s: ScheduleItem, date: string) {
  if (s.date) return s.date === date;
  return (
    !s.exam &&
    s.day === dayName(date) &&
    (!s.from || s.from <= date) &&
    (!s.until || s.until >= date) &&
    !s.exceptions?.includes(date)
  );
}

export function daily(data: UserAcademicData, date: string) {
  const events = data.events.filter((e) => spans(e, date));
  const suspended = events.some((e) => e.suspendClasses);
  const all = data.schedules
    .filter((s) => occurs(s, date))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const hidden = all.filter((s) => suspended && !s.date && s.type !== "Kegiatan");
  const visible = all.filter((s) => !hidden.includes(s));
  return {
    events,
    hidden,
    visible,
    classes: visible.filter((s) => !s.exam),
    exams: visible.filter((s) => s.exam),
  };
}

export function nextDate(s: ScheduleItem, today: string) {
  if (s.date) return s.date;
  const first = s.from && s.from > today ? s.from : today;
  let date = shift(first, (WEEKDAYS.indexOf(s.day) - WEEKDAYS.indexOf(dayName(first)) + 7) % 7);
  while (s.exceptions?.includes(date)) date = shift(date, 7);
  return s.until && date > s.until ? null : date;
}

export function clashes(a: ScheduleItem, b: ScheduleItem) {
  if (a.startTime >= b.endTime || b.startTime >= a.endTime) return false;
  if (a.date) return occurs(b, a.date);
  if (b.date) return occurs(a, b.date);
  if (a.day !== b.day) return false;
  const first = [a.from, b.from].sort().filter(Boolean).pop() || "1970-01-01";
  const last = [a.until, b.until].sort()[0];
  return !!nextDate(
    { ...a, until: last, exceptions: [...(a.exceptions || []), ...(b.exceptions || [])] },
    first,
  );
}

// An edited single meeting gets its own date; the original series skips that date.
export function revise(
  items: ScheduleItem[],
  current: Occurrence,
  scope: Scope,
  replacement?: ScheduleItem,
) {
  const { item, date } = current;
  const rest = items.filter((s) => s.id !== item.id);
  if (item.date || scope === "all") return replacement ? [...rest, { ...replacement, id: item.id }] : rest;
  if (scope === "one") {
    rest.push({ ...item, exceptions: [...(item.exceptions || []), date] });
    if (replacement)
      rest.push({
        ...replacement,
        date: replacement.date || date,
        from: undefined,
        until: undefined,
        exceptions: undefined,
      });
  } else {
    rest.push({ ...item, until: shift(date, -1) });
    if (replacement)
      rest.push({ ...replacement, from: date, exceptions: item.exceptions?.filter((d) => d >= date) });
  }
  return rest;
}

export function migrateCalendar(data: UserAcademicData, demo: boolean): UserAcademicData {
  if (Array.isArray(data.events)) return data;
  const missing = demo
    ? demoExams.filter(
        (e) =>
          !data.schedules.some(
            (s) =>
              s.id === e.id || (s.date === e.date && s.startTime === e.startTime && s.course === e.course),
          ),
      )
    : [];
  return { ...data, events: demo ? sttnfEvents : [], schedules: [...data.schedules, ...missing] };
}

// randomUUID may be unavailable on an HTTP preview over a local network; fallback still produces valid RFC-4122 UUIDv4.
export function agendaId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function reminderDate(key: string, today: string) {
  const remaining = daysBetween(today, key);
  return shift(key, remaining <= 0 ? 0 : remaining <= 1 ? -1 : -7) + "T00:00:00";
}
