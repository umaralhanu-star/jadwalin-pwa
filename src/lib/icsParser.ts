import { asDate, dayName, localDate, nextDate, shift } from "./schedule";
import {
  AcademicEvent,
  ScheduleItem,
  TaskItem,
  UserAcademicData,
} from "@/types/jadwalin";

export interface ParsedIcsResult {
  events: Omit<AcademicEvent, "id">[];
  schedules: Omit<ScheduleItem, "id">[];
  tasks: Omit<TaskItem, "id">[];
}

function parseIcsDate(raw: string): Date | null {
  const cleaned = raw.trim().replace(/^.*:/, "");
  // Format: YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS or YYYYMMDD
  const match = cleaned.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = match[4] ? Number(match[4]) : 9;
  const minute = match[5] ? Number(match[5]) : 0;
  const isUtc = Boolean(match[7]);

  return isUtc
    ? new Date(Date.UTC(year, month, day, hour, minute))
    : new Date(year, month, day, hour, minute);
}

function formatTimeHHMM(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

/**
 * Pure client-side RFC 5545 .ics parser for Jadwalin MVP.
 * Events containing "tugas", "deadline", "quiz", or "assignment" are classified as Tasks;
 * all-day entries become academic events. Only weekly rules repeat.
 */
export function parseIcsContent(icsText: string): ParsedIcsResult {
  const events: ParsedIcsResult["events"] = [];
  const schedules: Omit<ScheduleItem, "id">[] = [];
  const tasks: Omit<TaskItem, "id">[] = [];

  // Unfold wrapped lines per RFC 5545
  const unfolded = icsText.replace(/\r?\n[ \t]/g, "");
  const eventBlocks = unfolded.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || [];

  for (const block of eventBlocks) {
    const getField = (name: string): string => {
      const rx = new RegExp(`^${name}(?:;[^:]*)?:(.*)$`, "im");
      const m = block.match(rx);
      return m
        ? m[1]
            .replace(/\\n/gi, name === "DESCRIPTION" ? "\n" : " ")
            .replace(/\\,/g, ",")
            .trim()
        : "";
    };

    const summary = getField("SUMMARY");
    const dtStartRaw = getField("DTSTART");
    const dtEndRaw = getField("DTEND");
    const location = getField("LOCATION");
    const description = getField("DESCRIPTION");

    if (!summary || !dtStartRaw) continue;
    const startDate = parseIcsDate(dtStartRaw);
    if (!startDate) continue;
    const endDate =
      (dtEndRaw ? parseIcsDate(dtEndRaw) : null) || new Date(startDate.getTime() + 90 * 60 * 1000);

    const lower = `${summary} ${description}`.toLowerCase();
    const date = localDate(startDate);
    const exam = /\bsusulan\b/i.test(summary)
      ? "Susulan"
      : /\bUAS\b/i.test(summary)
        ? "UAS"
        : /\bUTS\b/i.test(summary)
          ? "UTS"
          : undefined;
    if (/^\d{8}$/.test(dtStartRaw)) {
      const end = localDate(endDate);
      events.push({
        title: summary,
        startDate: date,
        endDate: end > date ? shift(end, -1) : date,
        category: exam ? "exam" : /libur/i.test(summary) ? "holiday" : "academic",
        notes: description,
      });
      continue;
    }
    const isTask =
      lower.includes("tugas") ||
      lower.includes("deadline") ||
      lower.includes("assignment") ||
      lower.includes("kuis") ||
      lower.includes("quiz") ||
      lower.includes("makalah") ||
      lower.includes("laporan");

    if (!exam && isTask && !/tugas akhir/i.test(summary)) {
      tasks.push({
        title: summary,
        course: location || "Mata Kuliah Umum",
        deadline: startDate.toISOString(),
        status: "belum_mulai",
        elenaUrl: "https://elena.nurulfikri.ac.id",
        description: description || undefined,
      });
    } else {
      if (localDate(endDate) !== date || endDate <= startDate) continue;
      const rule = getField("RRULE");
      const weekly = !exam && /FREQ=WEEKLY\b/i.test(rule) && !/INTERVAL=(?!1\b)/i.test(rule);
      const until = parseIcsDate(rule.match(/UNTIL=([^;]+)/i)?.[1] || "");
      const count = Number(rule.match(/COUNT=(\d+)/i)?.[1]);
      schedules.push({
        day: dayName(date),
        exam,
        notes: description,
        classCode: summary.match(/\b\d[A-Z]{2}\d{2}\b/i)?.[0],
        ...(weekly
          ? {
              from: date,
              until: until ? localDate(until) : count ? shift(date, 7 * (count - 1)) : undefined,
            }
          : { date }),
        course: summary,
        startTime: formatTimeHHMM(startDate),
        endTime: formatTimeHHMM(endDate),
        room: location || "Ruang Kuliah",
        type: exam
          ? "Kegiatan"
          : lower.includes("praktikum") || lower.includes("lab")
            ? "Praktikum"
            : "Kuliah",
      });
    }
  }

  return { schedules, tasks, events };
}

function toIcsDateStamp(d: Date, hh: number, mm: number): string {
  const yyyy = d.getFullYear();
  const mon = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(hh).padStart(2, "0");
  const m = String(mm).padStart(2, "0");
  return `${yyyy}${mon}${day}T${h}${m}00`;
}

/**
 * Generates a fresh demo .ics sample with dates relative to today so it never expires.
 */
export function getSampleDemoIcs(now: Date = new Date()): string {
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);

  const scheduleDay = new Date(now);
  scheduleDay.setDate(now.getDate() + 2);
  // Shift weekend schedule sample to Monday so it lands on a valid weekday
  if (scheduleDay.getDay() === 6) scheduleDay.setDate(scheduleDay.getDate() + 2);
  if (scheduleDay.getDay() === 0) scheduleDay.setDate(scheduleDay.getDate() + 1);

  return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Jadwalin//Elena Export Demo//ID
BEGIN:VEVENT
SUMMARY:Tugas Studi Kasus E-Commerce
DTSTART:${toIcsDateStamp(tomorrow, 23, 59)}
LOCATION:Bisnis Digital
DESCRIPTION:Kumpulkan PDF studi kasus di Elena sebelum 23.59 WIB
END:VEVENT
BEGIN:VEVENT
SUMMARY:Manajemen Proyek TI
DTSTART:${toIcsDateStamp(scheduleDay, 10, 0)}
DTEND:${toIcsDateStamp(scheduleDay, 11, 40)}
LOCATION:Ruang B-202
DESCRIPTION:Kuliah tatap muka
END:VEVENT
END:VCALENDAR`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function toUtcIcsStamp(d: Date): string {
  const yyyy = d.getUTCFullYear();
  const mon = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const h = String(d.getUTCHours()).padStart(2, "0");
  const m = String(d.getUTCMinutes()).padStart(2, "0");
  const s = String(d.getUTCSeconds()).padStart(2, "0");
  return `${yyyy}${mon}${day}T${h}${m}${s}Z`;
}

function parseHHMM(hhmm: string, fallbackH = 9, fallbackM = 0): [number, number] {
  const parts = hhmm.split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  return [
    Number.isFinite(h) ? h : fallbackH,
    Number.isFinite(m) ? m : fallbackM,
  ];
}

/**
 * Exports a user's schedules, exams, tasks, and academic calendar events to an RFC 5545 .ics string.
 */
export function exportToIcsContent(
  data: UserAcademicData,
  userName = "Mahasiswa"
): { icsText: string; exportedCount: number } {
  const now = new Date();
  const today = localDate(now);
  const dtStamp = toUtcIcsStamp(now);
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Jadwalin//Personal Academic Management System//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:Jadwalin - ${escapeIcsText(userName)}`,
  ];

  let exportedCount = 0;

  // 1. Schedules & Exams
  for (const s of data.schedules) {
    const startKey = s.date || nextDate(s, today) || today;
    const baseDate = asDate(startKey);
    const [sh, sm] = parseHHMM(s.startTime, 8, 0);
    const [eh, em] = parseHHMM(s.endTime, 9, 40);
    const summaryPrefix = s.exam ? `[${s.exam}] ` : "";
    const descParts = [
      s.type,
      s.classCode ? `Kelas: ${s.classCode}` : "",
      s.lecturer ? `Dosen: ${s.lecturer}` : "",
      s.notes || "",
    ].filter(Boolean);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${s.id}@jadwalin.app`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`SUMMARY:${escapeIcsText(summaryPrefix + s.course)}`);
    lines.push(`DTSTART:${toIcsDateStamp(baseDate, sh, sm)}`);
    lines.push(`DTEND:${toIcsDateStamp(baseDate, eh, em)}`);
    if (!s.date && !s.exam) {
      const untilPart = s.until
        ? `;UNTIL=${s.until.replace(/-/g, "")}T235959`
        : "";
      lines.push(`RRULE:FREQ=WEEKLY${untilPart}`);
    }
    if (s.room) lines.push(`LOCATION:${escapeIcsText(s.room)}`);
    if (descParts.length) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n"))}`);
    }
    lines.push("END:VEVENT");
    exportedCount++;
  }

  // 2. Tasks (active & completed)
  for (const t of data.tasks) {
    const due = new Date(t.deadline);
    if (Number.isNaN(due.getTime())) continue;
    const start = new Date(due.getTime());
    const end = new Date(due.getTime() + 30 * 60 * 1000);
    const descParts = [
      t.description || "",
      t.elenaUrl ? `LMS: ${t.elenaUrl}` : "",
    ].filter(Boolean);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${t.id}@jadwalin.app`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`SUMMARY:${escapeIcsText(`Tugas: ${t.title}`)}`);
    lines.push(
      `DTSTART:${toIcsDateStamp(start, start.getHours(), start.getMinutes())}`
    );
    lines.push(
      `DTEND:${toIcsDateStamp(end, end.getHours(), end.getMinutes())}`
    );
    if (t.course) lines.push(`LOCATION:${escapeIcsText(t.course)}`);
    if (descParts.length) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n\n"))}`);
    }
    lines.push("END:VEVENT");
    exportedCount++;
  }

  // 3. All-day Academic Calendar Events
  for (const e of data.events) {
    if (!e.startDate || !e.endDate) continue;
    const exclusiveEnd = shift(e.endDate, 1).replace(/-/g, "");
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${e.id}@jadwalin.app`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`SUMMARY:${escapeIcsText(e.title)}`);
    lines.push(`DTSTART;VALUE=DATE:${e.startDate.replace(/-/g, "")}`);
    lines.push(`DTEND;VALUE=DATE:${exclusiveEnd}`);
    if (e.notes) lines.push(`DESCRIPTION:${escapeIcsText(e.notes)}`);
    lines.push("END:VEVENT");
    exportedCount++;
  }

  lines.push("END:VCALENDAR");
  return { icsText: lines.join("\r\n"), exportedCount };
}

export function downloadIcsFile(
  data: UserAcademicData,
  userName = "Mahasiswa"
): number {
  if (typeof window === "undefined") return 0;
  const { icsText, exportedCount } = exportToIcsContent(data, userName);
  if (exportedCount === 0) return 0;

  const slug =
    userName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "akademik";
  const filename = `jadwalin-${slug}-${localDate()}.ics`;
  const blob = new Blob([icsText], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return exportedCount;
}
