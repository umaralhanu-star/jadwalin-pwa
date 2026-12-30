import type { Language, TimeFormat, WaReminderLeadTime } from "@/types/jadwalin";

export type DbReminderType =
  | "h_minus_48h"
  | "h_minus_24h"
  | "h_minus_12h"
  | "test"
  | "manual";

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
  "https://jadwalin-pwa.vercel.app";

export function hoursToReminderType(hours?: number | null): DbReminderType {
  if (hours === 12) return "h_minus_12h";
  if (hours === 24) return "h_minus_24h";
  return "h_minus_48h";
}

export function leadTimeToHours(lead?: WaReminderLeadTime | null): 12 | 24 | 48 {
  if (lead === "12h") return 12;
  if (lead === "24h") return 24;
  return 48;
}

export function getLeadLabel(hours: number, lang: Language): string {
  if (lang === "en") {
    if (hours === 12) return "12 hours before deadline";
    if (hours === 24) return "1 day before deadline";
    return "2 days before deadline";
  }
  if (hours === 12) return "12 jam sebelum deadline";
  if (hours === 24) return "1 hari sebelum deadline";
  return "2 hari sebelum deadline";
}

/**
 * Formats an ISO deadline strictly in Asia/Jakarta (WIB) so Vercel UTC servers
 * always display accurate Indonesian local dates and times.
 */
export function formatDeadlineWib(
  iso: string,
  timeFormat: TimeFormat = "24h",
  lang: Language = "id"
): { dateLabel: string; timeLabel: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return {
      dateLabel: lang === "en" ? "Soon" : "Segera",
      timeLabel: "-",
    };
  }

  const locale = lang === "en" ? "en-US" : "id-ID";
  const dateLabel = new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Jakarta",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(date);

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const hh = Number(timeParts.find((p) => p.type === "hour")?.value ?? "0");
  const mm = timeParts.find((p) => p.type === "minute")?.value ?? "00";

  let timeLabel: string;
  if (timeFormat === "12h") {
    const suffix = hh >= 12 ? "PM" : "AM";
    const h12 = hh % 12 === 0 ? 12 : hh % 12;
    timeLabel = `${h12}:${mm} ${suffix} WIB`;
  } else {
    timeLabel = `${String(hh).padStart(2, "0")}.${mm} WIB`;
  }

  return { dateLabel, timeLabel };
}

export function formatRemainingTime(
  deadlineIso: string,
  lang: Language = "id",
  now: Date = new Date()
): string {
  const diffMs = new Date(deadlineIso).getTime() - now.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) {
    return lang === "en" ? "due now" : "sekarang";
  }

  const totalHours = Math.max(1, Math.round(diffMs / (1000 * 60 * 60)));
  if (totalHours < 24) {
    return lang === "en" ? `in ~${totalHours}h` : `~${totalHours} jam lagi`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  if (remHours === 0) {
    return lang === "en"
      ? `in ${days} day${days > 1 ? "s" : ""}`
      : `${days} hari lagi`;
  }
  return lang === "en"
    ? `in ${days}d ${remHours}h`
    : `${days} hari ${remHours} jam lagi`;
}

export interface TaskReminderMessageParams {
  userName: string;
  taskTitle: string;
  courseName: string;
  deadlineIso: string;
  hoursBefore: number;
  timeFormat: TimeFormat;
  language: Language;
  elenaUrl?: string | null;
  isTest?: boolean;
}

export function buildTaskReminderMessage(
  params: TaskReminderMessageParams
): string {
  const {
    userName,
    taskTitle,
    courseName,
    deadlineIso,
    hoursBefore,
    timeFormat,
    language,
    elenaUrl,
    isTest,
  } = params;

  const { dateLabel, timeLabel } = formatDeadlineWib(
    deadlineIso,
    timeFormat,
    language
  );
  const remaining = formatRemainingTime(deadlineIso, language);
  const leadDesc = getLeadLabel(hoursBefore, language);

  if (language === "en") {
    const header = isTest
      ? `*Jadwalin · Test Reminder*`
      : `*Jadwalin · Deadline Reminder*`;
    const lines = [
      header,
      "",
      `Hi ${userName}! Just a reminder (${leadDesc}):`,
      `• *Task:* ${taskTitle}`,
      `• *Course:* ${courseName}`,
      `• *Due:* ${dateLabel}, ${timeLabel} (${remaining})`,
    ];
    if (elenaUrl) {
      lines.push(`• *LMS:* ${elenaUrl}`);
    }
    lines.push("", `Open Jadwalin: ${APP_URL}`);
    return lines.join("\n");
  }

  const header = isTest
    ? `*Jadwalin · Uji Pengingat WA*`
    : `*Jadwalin · Pengingat Deadline*`;
  const lines = [
    header,
    "",
    `Halo ${userName}! Pengingat otomatis (${leadDesc}):`,
    `• *Tugas:* ${taskTitle}`,
    `• *Mata Kuliah:* ${courseName}`,
    `• *Deadline:* ${dateLabel}, pukul ${timeLabel} (${remaining})`,
  ];
  if (elenaUrl) {
    lines.push(`• *Elena:* ${elenaUrl}`);
  }
  lines.push(
    "",
    `Yuk dicicil sekarang! Buka Jadwalin: ${APP_URL}`
  );
  return lines.join("\n");
}

export function buildActivationTestMessage(params: {
  userName: string;
  hoursBefore: number;
  language: Language;
}): string {
  const leadDesc = getLeadLabel(params.hoursBefore, params.language);
  if (params.language === "en") {
    return [
      `*Jadwalin · Test Reminder*`,
      "",
      `Hi ${params.userName}! Your Jadwalin WhatsApp reminder (${leadDesc}) is active.`,
      `You will receive automatic reminders here before your assignment deadlines.`,
      "",
      `Tip: Reply with *alin my upcoming tasks* anytime to chat with Alin AI.`,
      `Open Jadwalin: ${APP_URL}`,
    ].join("\n");
  }

  return [
    `*Jadwalin · Uji Pengingat WA*`,
    "",
    `Halo ${params.userName}! Pengingat WhatsApp Jadwalin (${leadDesc}) sudah aktif.`,
    `Kamu akan menerima pengingat otomatis di sini sebelum deadline tugas.`,
    "",
    `Tips: Balas dengan *alin tugas terdekat aku apa?* kapan saja untuk tanya Alin AI.`,
    `Buka Jadwalin: ${APP_URL}`,
  ].join("\n");
}
