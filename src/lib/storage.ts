import { UserAcademicData } from "@/types/jadwalin";

export const STORAGE_KEYS = {
  INTRO_SEEN: "jadwalin_intro_seen",
  SNOW: "jadwalin_snow",
  THEME: "jadwalin_theme",
  TIME_FORMAT: "jadwalin_time_format",
  LANGUAGE: "jadwalin_language",
  SOUND: "jadwalin_sound",
  FEEDBACKS: "jadwalin_feedbacks",
  NOTIFS_READ_PREFIX: "jadwalin_notifs_read_",
  ALIN_CHAT_PREFIX: "jadwalin_alin_chat_",
  // Legacy keys purged automatically on hydration
  LEGACY_USERS: "jadwalin_users",
  LEGACY_SESSION: "jadwalin_session",
  LEGACY_USER_DATA_PREFIX: "jadwalin_data_",
  LEGACY_CLASS_REGISTRY: "jadwalin_class_registry",
  LEGACY_GROUP_REGISTRY: "jadwalin_group_registry",
} as const;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function createEmptyAcademicData(): UserAcademicData {
  return {
    tasks: [],
    events: [],
    schedules: [],
    classes: [],
    groups: [],
  };
}

export function safeReadJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWriteJSON<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
