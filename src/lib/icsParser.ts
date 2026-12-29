import { DayName, ScheduleItem, TaskItem } from "@/types/jadwalin";

export interface ParsedIcsResult {
  schedules: Omit<ScheduleItem, "id">[];
  tasks: Omit<TaskItem, "id">[];
}

const JS_DAY_TO_ID: Record<number, DayName> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
};

function parseIcsDate(raw: string): Date | null {
  const cleaned = raw.trim().replace(/^.*:/, "");
  // Format: YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS or YYYYMMDD
  const match = cleaned.match(
    /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/
  );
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
 * other weekday events are classified as Schedules.
 */
export function parseIcsContent(icsText: string): ParsedIcsResult {
  const schedules: Omit<ScheduleItem, "id">[] = [];
  const tasks: Omit<TaskItem, "id">[] = [];

  // Unfold wrapped lines per RFC 5545
  const unfolded = icsText.replace(/\r?\n[ \t]/g, "");
  const eventBlocks = unfolded.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || [];

  for (const block of eventBlocks) {
    const getField = (name: string): string => {
      const rx = new RegExp(`^${name}(?:;[^:]*)?:(.*)$`, "im");
      const m = block.match(rx);
      return m ? m[1].replace(/\\n/g, " ").replace(/\\,/g, ",").trim() : "";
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
      (dtEndRaw ? parseIcsDate(dtEndRaw) : null) ||
      new Date(startDate.getTime() + 90 * 60 * 1000);

    const lower = `${summary} ${description}`.toLowerCase();
    const isTask =
      lower.includes("tugas") ||
      lower.includes("deadline") ||
      lower.includes("assignment") ||
      lower.includes("kuis") ||
      lower.includes("quiz") ||
      lower.includes("makalah") ||
      lower.includes("laporan");

    if (isTask) {
      tasks.push({
        title: summary,
        course: location || "Mata Kuliah Umum",
        deadline: startDate.toISOString(),
        status: "belum_mulai",
        elenaUrl: "https://elena.nurulfikri.ac.id",
        notes: description || "Diimpor dari kalender .ics",
      });
    } else {
      const dayName: DayName = JS_DAY_TO_ID[startDate.getDay()] || "Senin";
      schedules.push({
        day: dayName,
        course: summary,
        startTime: formatTimeHHMM(startDate),
        endTime: formatTimeHHMM(endDate),
        room: location || "Ruang Kuliah",
        type: lower.includes("praktikum") || lower.includes("lab")
          ? "Praktikum"
          : "Kuliah",
      });
    }
  }

  return { schedules, tasks };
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
