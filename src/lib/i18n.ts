import { DayName, Language, ScheduleItem, WaReminderLeadTime } from "@/types/jadwalin";

/**
 * Helper to pick Indonesian or English string cleanly without boilerplate.
 */
export function tr(lang: Language, id: string, en: string): string {
  return lang === "en" ? en : id;
}

export function getDayLabel(day: DayName, lang: Language): string {
  if (lang === "id") return day;
  switch (day) {
    case "Senin":
      return "Monday";
    case "Selasa":
      return "Tuesday";
    case "Rabu":
      return "Wednesday";
    case "Kamis":
      return "Thursday";
    case "Sabtu": return "Saturday";
    case "Minggu": return "Sunday";
    case "Jumat":
      return "Friday";
  }
}

export function getDayShortLabel(day: DayName, lang: Language): string {
  if (lang === "id") {
    switch (day) {
      case "Senin":
        return "Sen";
      case "Selasa":
        return "Sel";
      case "Rabu":
        return "Rab";
      case "Kamis":
        return "Kam";
      case "Sabtu": return "Sab";
      case "Minggu": return "Min";
      case "Jumat":
        return "Jum";
    }
  }
  switch (day) {
    case "Senin":
      return "Mon";
    case "Selasa":
      return "Tue";
    case "Rabu":
      return "Wed";
    case "Kamis":
      return "Thu";
    case "Sabtu": return "Sat";
    case "Minggu": return "Sun";
    case "Jumat":
      return "Fri";
  }
}

export function getScheduleTypeLabel(
  type: ScheduleItem["type"],
  lang: Language
): string {
  if (lang === "id") return type;
  switch (type) {
    case "Kuliah":
      return "Lecture";
    case "Praktikum":
      return "Lab / Practicum";
    case "Kegiatan":
      return "Activity";
  }
}

export const WA_LEAD_TIME_OPTIONS: {
  id: WaReminderLeadTime;
  shortId: string;
  shortEn: string;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
}[] = [
  {
    id: "48h",
    shortId: "H-2",
    shortEn: "2 days",
    labelId: "2 Hari",
    labelEn: "2 Days",
    descId: "2 hari sebelum deadline",
    descEn: "2 days before deadline",
  },
  {
    id: "24h",
    shortId: "H-1",
    shortEn: "1 day",
    labelId: "1 Hari",
    labelEn: "1 Day",
    descId: "1 hari sebelum deadline",
    descEn: "1 day before deadline",
  },
  {
    id: "12h",
    shortId: "12 Jam",
    shortEn: "12 Hours",
    labelId: "12 Jam",
    labelEn: "12 Hours",
    descId: "12 jam sebelum deadline",
    descEn: "12 hours before deadline",
  },
];

export function getWaLeadTimeShort(
  leadTime: WaReminderLeadTime = "48h",
  lang: Language = "id"
): string {
  const opt =
    WA_LEAD_TIME_OPTIONS.find((o) => o.id === leadTime) ||
    WA_LEAD_TIME_OPTIONS[0];
  return lang === "en" ? opt.shortEn : opt.shortId;
}

export function getWaLeadTimeDesc(
  leadTime: WaReminderLeadTime = "48h",
  lang: Language = "id"
): string {
  const opt =
    WA_LEAD_TIME_OPTIONS.find((o) => o.id === leadTime) ||
    WA_LEAD_TIME_OPTIONS[0];
  return lang === "en" ? opt.descEn : opt.descId;
}
