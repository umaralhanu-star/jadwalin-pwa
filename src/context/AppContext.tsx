"use client";
import { migrateCalendar, localDate, reminderDate, shift } from "@/lib/schedule";
import type { AcademicEvent } from "@/types/jadwalin";

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { useBackHandler } from "@/lib/backNavigation";
import {
  AppScreen,
  BottomTab,
  ClassAnnouncement,
  ClassRoom,
  DayName,
  FeedbackCategory,
  FeedbackEntry,
  Language,
  ScheduleItem,
  SnowMode,
  StudyGroup,
  StudyGroupSubtask,
  TaskItem,
  TaskStatus,
  ThemeMode,
  TimeFormat,
  UserAcademicData,
  UserAccount,
  WaReminderLeadTime,
} from "@/types/jadwalin";
import { getTaskUnreadTriggerIso } from "@/lib/dateUtils";
import { tr } from "@/lib/i18n";
import {
  CLASS_REGISTRY_KEY,
  getDefaultClassRegistry,
  getDefaultGroupRegistry,
  GROUP_REGISTRY_KEY,
  normalizeClassCode,
  SharedClassRecord,
} from "@/lib/classCatalog";
import {
  createDemoAcademicData,
  createEmptyAcademicData,
  DEMO_USER_ACCOUNT,
  DEMO_USER_ID,
  hashPasswordLocal,
  normalizeEmail,
  safeReadJSON,
  safeWriteJSON,
  STORAGE_KEYS,
} from "@/lib/storage";

interface AuthResult {
  ok: boolean;
  error?: string;
  code?: "EMAIL_NOT_FOUND" | "EMAIL_EXISTS" | "WRONG_PASSWORD" | "INVALID_INPUT";
}

interface AppContextValue {
  hydrated: boolean;
  snowMode: SnowMode;
  setSnowMode: (mode: SnowMode) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  timeFormat: TimeFormat;
  setTimeFormat: (fmt: TimeFormat) => void;
  language: Language;
  setLanguage: (lang: Language) => void;

  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  prefilledEmail: string;
  setPrefilledEmail: (email: string) => void;

  activeTab: BottomTab;
  setActiveTab: (tab: BottomTab) => void;

  users: UserAccount[];
  currentUser: UserAccount | null;
  academicData: UserAcademicData;
  updateAcademicData: (updater: (prev: UserAcademicData) => UserAcademicData) => void;

  // Tahap 2 CRUD & Profile helpers
  addTask: (task: Omit<TaskItem, "id">) => void;
  updateTaskStatus: (taskId: string, status: TaskStatus) => void;
  updateTask: (taskId: string, patch: Partial<Omit<TaskItem, "id">>) => void;
  deleteTask: (taskId: string) => void;
  addSchedule: (schedule: Omit<ScheduleItem, "id">) => void;
  deleteSchedule: (scheduleId: string) => void;
  importFromIcs: (data: {
    tasks: Omit<TaskItem, "id">[];
    schedules: Omit<ScheduleItem, "id">[];
    events: Omit<AcademicEvent, "id">[];
  }) => { addedTasks: number; addedSchedules: number };
  updateCurrentUserProfile: (patch: {
    name?: string;
    major?: string;
    semester?: number;
    avatarUrl?: string | null;
    waNumber?: string;
    waReminderEnabled?: boolean;
    waReminderLeadTime?: WaReminderLeadTime;
  }) => void;
  changePassword: (
    oldPassword: string,
    newPassword: string
  ) => { ok: boolean; error?: string };
  changeEmail: (
    newEmail: string,
    currentPassword?: string
  ) => { ok: boolean; error?: string };
  resetCurrentUserData: () => void;
  deleteCurrentAccount: () => { ok: boolean; error?: string };
  feedbacks: FeedbackEntry[];
  submitFeedback: (
    input:
      | string
      | {
          message: string;
          rating?: number;
          category?: FeedbackCategory;
          attachmentName?: string;
        }
  ) => void;

  // Tahap 3 Kelas & Kelompok helpers
  classRegistry: Record<string, SharedClassRecord>;
  groupRegistry: Record<string, StudyGroup>;
  myClassAnnouncements: ClassAnnouncement[];
  notifsLastReadAt: string | null;
  hasUnreadNotifs: boolean;
  markAllNotifsRead: () => void;
  createClassRoom: (input: { name: string; code: string }) => {
    ok: boolean;
    error?: string;
    code?: string;
  };
  updateClassNameAsAdmin: (
    classCode: string,
    newName: string
  ) => { ok: boolean; error?: string };
  joinClassByCode: (rawCode: string) => {
    ok: boolean;
    error?: string;
    syncedTasks?: number;
    syncedSchedules?: number;
    className?: string;
  };
  leaveClassRoom: (classCode: string) => void;
  addClassTaskAsAdmin: (
    classCode: string,
    task: Omit<TaskItem, "id" | "status" | "sourceClassCode" | "notes">
  ) => void;
  updateClassTaskAsAdmin: (
    classCode: string,
    taskId: string,
    patch: {
      title: string;
      course: string;
      deadline: string;
      description?: string;
      elenaUrl?: string;
    }
  ) => void;
  deleteClassTaskAsAdmin: (classCode: string, taskId: string) => void;
  addClassScheduleAsAdmin: (
    classCode: string,
    schedule: Omit<ScheduleItem, "id" | "sourceClassCode">
  ) => void;
  updateClassScheduleAsAdmin: (
    classCode: string,
    scheduleId: string,
    patch: {
      day: DayName;
      course: string;
      startTime: string;
      endTime: string;
      room: string;
      type: ScheduleItem["type"];
    }
  ) => void;
  deleteClassScheduleAsAdmin: (classCode: string, scheduleId: string) => void;
  addClassAnnouncementAsAdmin: (
    classCode: string,
    input: { title: string; message: string; priority: "info" | "penting" }
  ) => void;
  updateClassAnnouncementAsAdmin: (
    classCode: string,
    announcementId: string,
    patch: { title: string; message: string; priority: "info" | "penting" }
  ) => void;
  deleteClassAnnouncementAsAdmin: (
    classCode: string,
    announcementId: string
  ) => void;
  addStudyGroup: (input: {
    name: string;
    course: string;
    memberCount: number;
    code?: string;
    workspaceUrl?: string;
    notes?: string;
  }) => { ok: boolean; error?: string; code?: string; groupId?: string };
  joinStudyGroupByCode: (rawCode: string) => {
    ok: boolean;
    error?: string;
    groupName?: string;
    groupId?: string;
    code?: string;
  };
  updateStudyGroup: (
    groupId: string,
    patch: {
      name?: string;
      course?: string;
      memberCount?: number;
      workspaceUrl?: string;
      notes?: string;
    }
  ) => void;
  addStudyGroupSubtask: (
    groupId: string,
    input: { title: string; assignee?: string }
  ) => void;
  toggleStudyGroupSubtask: (groupId: string, subtaskId: string) => void;
  deleteStudyGroupSubtask: (groupId: string, subtaskId: string) => void;
  updateStudyGroupProgress: (groupId: string, progress: number) => void;
  deleteStudyGroup: (groupId: string) => void;

  introSeen: boolean;
  markIntroSeen: () => void;
  completeSplash: () => void;
  replaySplash: () => void;

  checkEmailExists: (email: string) => boolean;
  loginWithEmail: (email: string, password: string) => AuthResult;
  registerWithEmail: (input: {
    name: string;
    email: string;
    password: string;
    major?: string;
    semester?: number;
  }) => AuthResult;
  resetLocalPassword: (email: string, newPassword: string) => AuthResult;
  loginWithGoogleSim: (input: { mode: "demo" } | { mode: "custom"; name: string; email: string }) => AuthResult;
  loginWithWhatsAppSim: (input: { name: string; waNumber: string }) => AuthResult;
  logout: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [snowMode, setSnowModeState] = useState<SnowMode>("auto");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [timeFormat, setTimeFormatState] = useState<TimeFormat>("24h");
  const [language, setLanguageState] = useState<Language>("id");
  const [screen, setScreen] = useState<AppScreen>("splash");
  const [isReplayingSplash, setIsReplayingSplash] = useState(false);
  const [prefilledEmail, setPrefilledEmail] = useState("");
  const [activeTab, setActiveTabState] = useState<BottomTab>("home");
  const tabHistoryRef = useRef<BottomTab[]>(["home"]);

  const setActiveTab = useCallback((tab: BottomTab) => {
    setActiveTabState((prev) => {
      if (prev === tab) return prev;
      if (tab === "home") {
        tabHistoryRef.current = ["home"];
      } else {
        const hist = tabHistoryRef.current;
        if (hist[hist.length - 1] !== tab) {
          tabHistoryRef.current = [...hist.slice(-9), tab];
        }
      }
      return tab;
    });
  }, []);

  const goBackTab = useCallback(() => {
    const hist = tabHistoryRef.current;
    if (hist.length > 1) {
      const nextHist = hist.slice(0, -1);
      tabHistoryRef.current = nextHist;
      setActiveTabState(nextHist[nextHist.length - 1]);
    } else {
      tabHistoryRef.current = ["home"];
      setActiveTabState("home");
    }
  }, []);

  useBackHandler(screen === "app" && activeTab !== "home", goBackTab, 10);

  // Sync html/body background & browser theme-color to avoid white bottom/top strips on mobile PWA
  useEffect(() => {
    if (typeof document === "undefined") return;
    const isSplash = !hydrated || screen === "splash";
    const isWhiteTab =
      screen === "app" &&
      (activeTab === "tugas" ||
        activeTab === "jadwal" ||
        activeTab === "kelas" ||
        activeTab === "profil");

    const pageBg = isSplash
      ? "#0F766E"
      : theme === "dark"
      ? "#09090B"
      : isWhiteTab
      ? "#FFFFFF"
      : activeTab === "home" && screen === "app"
      ? "#FAFAFA"
      : "#F8FAFC";

    const statusBarColor = isSplash
      ? "#0F766E"
      : theme === "dark"
      ? screen === "app" && activeTab === "home"
        ? "#115E59"
        : "#09090B"
      : screen === "app" && activeTab === "home"
      ? "#0F766E"
      : isWhiteTab
      ? "#FFFFFF"
      : screen === "intro" || screen === "login" || screen === "register"
      ? "#E5F7F4"
      : "#F8FAFC";

    document.documentElement.style.backgroundColor = pageBg;
    document.body.style.backgroundColor = pageBg;

    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = statusBarColor;
  }, [hydrated, screen, theme, activeTab]);

  const [users, setUsers] = useState<UserAccount[]>([DEMO_USER_ACCOUNT]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [introSeen, setIntroSeen] = useState(false);
  const [academicData, setAcademicData] = useState<UserAcademicData>(createEmptyAcademicData());
  const [classRegistry, setClassRegistry] = useState<Record<string, SharedClassRecord>>({});
  const [groupRegistry, setGroupRegistry] = useState<Record<string, StudyGroup>>({});
  const [notifsLastReadAt, setNotifsLastReadAt] = useState<string | null>(null);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);

  // Hydrate from localStorage on mount
  useEffect(() => {
    const snow = safeReadJSON<SnowMode>(STORAGE_KEYS.SNOW, "auto");
    setSnowModeState(snow === "always" || snow === "off" ? snow : "auto");
    const storedTheme = safeReadJSON<ThemeMode>(STORAGE_KEYS.THEME, "light");
    setTheme(storedTheme);
    document.documentElement.classList.toggle("dark", storedTheme === "dark");

    const storedTimeFormat = safeReadJSON<TimeFormat>(
      STORAGE_KEYS.TIME_FORMAT,
      "24h"
    );
    setTimeFormatState(storedTimeFormat === "12h" ? "12h" : "24h");

    const storedLang = safeReadJSON<Language>(STORAGE_KEYS.LANGUAGE, "id");
    const validLang: Language = storedLang === "en" ? "en" : "id";
    setLanguageState(validLang);
    document.documentElement.lang = validLang;

    let storedUsers = safeReadJSON<UserAccount[]>(STORAGE_KEYS.USERS, []);
    if (!storedUsers.some((u) => u.id === DEMO_USER_ID)) {
      storedUsers = [DEMO_USER_ACCOUNT, ...storedUsers];
      safeWriteJSON(STORAGE_KEYS.USERS, storedUsers);
    } else {
      let migratedDemoUser = false;
      storedUsers = storedUsers.map((u) => {
        if (u.id === DEMO_USER_ID && u.major === "Ilmu Komunikasi") {
          migratedDemoUser = true;
          return { ...u, major: "Bisnis Digital", semester: 1 };
        }
        return u;
      });
      if (migratedDemoUser) {
        safeWriteJSON(STORAGE_KEYS.USERS, storedUsers);
      }
    }
    setUsers(storedUsers);
    setFeedbacks(safeReadJSON<FeedbackEntry[]>(STORAGE_KEYS.FEEDBACKS, []));

    // Ensure demo account has seeded academic data if missing
    const demoKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${DEMO_USER_ID}`;
    if (!window.localStorage.getItem(demoKey)) {
      safeWriteJSON(demoKey, createDemoAcademicData());
    }

    // Ensure shared class registry is initialized with demo codes & announcements
    const defaults = getDefaultClassRegistry();
    const storedRegistry = safeReadJSON<Record<string, SharedClassRecord>>(
      CLASS_REGISTRY_KEY,
      {}
    );
    const mergedRegistry: Record<string, SharedClassRecord> = {
      ...defaults,
      ...storedRegistry,
    };
    // Backfill default announcements if older stored registry didn't have them
    for (const key of Object.keys(defaults)) {
      if (!mergedRegistry[key]?.announcements) {
        mergedRegistry[key] = {
          ...mergedRegistry[key],
          announcements: defaults[key].announcements || [],
        };
      }
    }
    safeWriteJSON(CLASS_REGISTRY_KEY, mergedRegistry);
    setClassRegistry(mergedRegistry);

    const defaultGroups = getDefaultGroupRegistry();
    const storedGroups = safeReadJSON<Record<string, StudyGroup>>(
      GROUP_REGISTRY_KEY,
      {}
    );
    const mergedGroups: Record<string, StudyGroup> = {
      ...defaultGroups,
      ...storedGroups,
    };
    safeWriteJSON(GROUP_REGISTRY_KEY, mergedGroups);
    setGroupRegistry(mergedGroups);

    const seen = safeReadJSON<boolean>(STORAGE_KEYS.INTRO_SEEN, false);
    setIntroSeen(seen);

    const sessionUserId = safeReadJSON<string | null>(STORAGE_KEYS.SESSION, null);
    if (sessionUserId) {
      const found = storedUsers.find((u) => u.id === sessionUserId) || null;
      setCurrentUser(found);
      if (found) {
        const data = safeReadJSON<UserAcademicData>(
          `${STORAGE_KEYS.USER_DATA_PREFIX}${found.id}`,
          found.id === DEMO_USER_ID ? createDemoAcademicData() : createEmptyAcademicData()
        );
        let upgraded = migrateCalendar(data, found.id === DEMO_USER_ID);
        if (found.id === DEMO_USER_ID) {
          const demoById = Object.fromEntries(
            Object.values(defaultGroups).map((g) => [g.id, g])
          );
          if (upgraded.groups.some((g) => demoById[g.id] && !g.code)) {
            upgraded = {
              ...upgraded,
              groups: upgraded.groups.map((g) =>
                demoById[g.id] && !g.code ? { ...demoById[g.id], ...g, code: demoById[g.id].code, workspaceUrl: g.workspaceUrl || demoById[g.id].workspaceUrl, notes: g.notes || demoById[g.id].notes, subtasks: g.subtasks || demoById[g.id].subtasks, progress: g.subtasks ? g.progress : demoById[g.id].progress } : g
              ),
            };
          }
        }
        if (data !== upgraded) safeWriteJSON(STORAGE_KEYS.USER_DATA_PREFIX + found.id, upgraded);
        setAcademicData(upgraded);
        const savedReadAt = safeReadJSON<string | null>(
          `${STORAGE_KEYS.NOTIFS_READ_PREFIX}${found.id}`,
          null
        );
        setNotifsLastReadAt(savedReadAt);
      }
    }

    setHydrated(true);
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setTheme(mode);
    safeWriteJSON(STORAGE_KEYS.THEME, mode);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", mode === "dark");
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(theme === "dark" ? "light" : "dark");
  }, [theme, setThemeMode]);

  const setSnowMode = useCallback((mode: SnowMode) => {
    setSnowModeState(mode);
    safeWriteJSON(STORAGE_KEYS.SNOW, mode);
  }, []);

  const setTimeFormat = useCallback((fmt: TimeFormat) => {
    setTimeFormatState(fmt);
    safeWriteJSON(STORAGE_KEYS.TIME_FORMAT, fmt);
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    safeWriteJSON(STORAGE_KEYS.LANGUAGE, lang);
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, []);

  const markIntroSeen = useCallback(() => {
    setIntroSeen(true);
    safeWriteJSON(STORAGE_KEYS.INTRO_SEEN, true);
  }, []);

  const completeSplash = useCallback(() => {
    setIsReplayingSplash(false);
    if (currentUser) {
      setScreen("app");
    } else if (!introSeen) {
      setScreen("intro");
    } else {
      setScreen("login");
    }
  }, [currentUser, introSeen]);

  const replaySplash = useCallback(() => {
    setIsReplayingSplash(true);
    setScreen("splash");
  }, []);

  useBackHandler(screen === "splash" && isReplayingSplash, completeSplash, 100);

  const activateUserSession = useCallback((user: UserAccount, isNewCleanAccount = false) => {
    setCurrentUser(user);
    safeWriteJSON(STORAGE_KEYS.SESSION, user.id);

    const dataKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${user.id}`;
    let data: UserAcademicData;
    if (isNewCleanAccount) {
      data = createEmptyAcademicData();
      safeWriteJSON(dataKey, data);
    } else {
      data = safeReadJSON<UserAcademicData>(
        dataKey,
        user.id === DEMO_USER_ID ? createDemoAcademicData() : createEmptyAcademicData()
      );
      data = migrateCalendar(data, user.id === DEMO_USER_ID);
      safeWriteJSON(dataKey, data);
    }
    setAcademicData(data);
    const savedReadAt = safeReadJSON<string | null>(
      `${STORAGE_KEYS.NOTIFS_READ_PREFIX}${user.id}`,
      null
    );
    setNotifsLastReadAt(savedReadAt);
    setActiveTab("home");
    setScreen("app");
  }, []);

  const updateAcademicData = useCallback(
    (updater: (prev: UserAcademicData) => UserAcademicData) => {
      setAcademicData((prev) => {
        const next = updater(prev);
        if (currentUser) {
          safeWriteJSON(`${STORAGE_KEYS.USER_DATA_PREFIX}${currentUser.id}`, next);
        }
        return next;
      });
    },
    [currentUser]
  );

  const addTask = useCallback(
    (task: Omit<TaskItem, "id">) => {
      const newTask: TaskItem = {
        ...task,
        createdAt: task.createdAt || new Date().toISOString(),
        id: `tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      };
      updateAcademicData((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
      }));
    },
    [updateAcademicData]
  );

  const updateTaskStatus = useCallback(
    (taskId: string, status: TaskStatus) => {
      updateAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
      }));
    },
    [updateAcademicData]
  );

  const updateTask = useCallback(
    (taskId: string, patch: Partial<Omit<TaskItem, "id">>) => {
      updateAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
      }));
    },
    [updateAcademicData]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      updateAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
    },
    [updateAcademicData]
  );

  const addSchedule = useCallback(
    (schedule: Omit<ScheduleItem, "id">) => {
      const newSchedule: ScheduleItem = {
        ...schedule,
        id: `sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      };
      updateAcademicData((prev) => ({
        ...prev,
        schedules: [...prev.schedules, newSchedule].sort((a, b) =>
          a.startTime.localeCompare(b.startTime)
        ),
      }));
    },
    [updateAcademicData]
  );

  const deleteSchedule = useCallback(
    (scheduleId: string) => {
      updateAcademicData((prev) => ({
        ...prev,
        schedules: prev.schedules.filter((s) => s.id !== scheduleId),
      }));
    },
    [updateAcademicData]
  );

  const importFromIcs = useCallback(
    (data: {
      tasks: Omit<TaskItem, "id">[];
      schedules: Omit<ScheduleItem, "id">[];
      events: Omit<AcademicEvent, "id">[];
    }) => {
      const stamp = Date.now().toString(36);
      function unique<T>(existing:T[],incoming:T[],key:(item:T)=>string) {
        const seen=new Set(existing.map(key));
        return incoming.filter(item=>{
          const value=key(item);
          if(seen.has(value)) return false;
          seen.add(value);
          return true;
        });
      }
      const events=unique(academicData.events,data.events,e=>JSON.stringify([e.title,e.startDate,e.endDate]));
      const schedules=unique(academicData.schedules,data.schedules,s=>JSON.stringify([s.course,s.date,s.day,s.startTime,s.endTime,s.exam,s.from,s.until]));
      const tasks=unique(academicData.tasks,data.tasks,t=>JSON.stringify([t.title,t.deadline,t.course]));
      const nowIso = new Date().toISOString();
      const createdTasks: TaskItem[] = tasks.map((t, i) => ({
        ...t,
        createdAt: t.createdAt || nowIso,
        id: `tsk_ics_${stamp}_${i}`,
      }));
      const createdSchedules: ScheduleItem[] = schedules.map((s, i) => ({
        ...s,
        id: `sch_ics_${stamp}_${i}`,
      }));

      updateAcademicData((prev) => ({
        ...prev,
        tasks: [...createdTasks, ...prev.tasks],
        events: [...prev.events, ...events.map((e,i) => ({ ...e, id: "evt_ics_" + stamp + "_" + i }))],
        schedules: [...prev.schedules, ...createdSchedules].sort((a, b) =>
          a.startTime.localeCompare(b.startTime)
        ),
      }));

      return {
        addedTasks: createdTasks.length,
        addedSchedules: createdSchedules.length + events.length,
      };
    },
    [academicData,updateAcademicData]
  );

  const updateCurrentUserProfile = useCallback(
    (patch: {
      name?: string;
      major?: string;
      semester?: number;
      avatarUrl?: string | null;
      waNumber?: string;
      waReminderEnabled?: boolean;
      waReminderLeadTime?: WaReminderLeadTime;
    }) => {
      if (!currentUser) return;
      const nextAvatar =
        patch.avatarUrl === null
          ? undefined
          : patch.avatarUrl !== undefined
          ? patch.avatarUrl
          : currentUser.avatarUrl;
      const updated: UserAccount = {
        ...currentUser,
        ...patch,
        avatarUrl: nextAvatar,
      };
      setCurrentUser(updated);
      setUsers((prev) => {
        const next = prev.map((u) => (u.id === updated.id ? updated : u));
        safeWriteJSON(STORAGE_KEYS.USERS, next);
        return next;
      });
    },
    [currentUser]
  );

  const changePassword = useCallback(
    (oldPassword: string, newPassword: string) => {
      if (!currentUser) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }
      if (newPassword.length < 6) {
        return {
          ok: false,
          error: tr(
            language,
            "Kata sandi baru minimal 6 karakter.",
            "New password must be at least 6 characters."
          ),
        };
      }
      if (
        currentUser.authProvider === "email" &&
        currentUser.passwordHash !== hashPasswordLocal(oldPassword)
      ) {
        return {
          ok: false,
          error: tr(
            language,
            "Kata sandi lama belum sesuai.",
            "Current password does not match."
          ),
        };
      }
      const updated: UserAccount = {
        ...currentUser,
        passwordHash: hashPasswordLocal(newPassword),
        authProvider: "email",
      };
      setCurrentUser(updated);
      setUsers((prev) => {
        const next = prev.map((u) => (u.id === updated.id ? updated : u));
        safeWriteJSON(STORAGE_KEYS.USERS, next);
        return next;
      });
      return { ok: true };
    },
    [currentUser, language]
  );

  const changeEmail = useCallback(
    (newEmail: string, currentPassword?: string) => {
      if (!currentUser) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }
      if (currentUser.id === DEMO_USER_ID) {
        return {
          ok: false,
          error: tr(
            language,
            "Email akun Demo Pameran tidak dapat diubah agar kredensial demo tetap konsisten.",
            "The Exhibition Demo Account email cannot be changed to keep demo login consistent."
          ),
        };
      }
      const normalized = normalizeEmail(newEmail);
      if (!normalized || !normalized.includes("@") || !normalized.includes(".")) {
        return {
          ok: false,
          error: tr(
            language,
            "Format email baru belum valid.",
            "Please enter a valid email address."
          ),
        };
      }
      if (normalized === normalizeEmail(currentUser.email)) {
        return {
          ok: false,
          error: tr(
            language,
            "Email baru sama dengan email saat ini.",
            "The new email is the same as your current email."
          ),
        };
      }
      if (
        users.some(
          (u) =>
            u.id !== currentUser.id && normalizeEmail(u.email) === normalized
        )
      ) {
        return {
          ok: false,
          error: tr(
            language,
            "Email tersebut sudah digunakan oleh akun lain.",
            "That email is already registered to another account."
          ),
        };
      }
      if (
        currentUser.authProvider === "email" &&
        currentUser.passwordHash !== hashPasswordLocal(currentPassword || "")
      ) {
        return {
          ok: false,
          error: tr(
            language,
            "Kata sandi saat ini belum sesuai.",
            "Current password does not match."
          ),
        };
      }

      const updated: UserAccount = {
        ...currentUser,
        email: normalized,
      };
      setCurrentUser(updated);
      setUsers((prev) => {
        const next = prev.map((u) => (u.id === updated.id ? updated : u));
        safeWriteJSON(STORAGE_KEYS.USERS, next);
        return next;
      });
      return { ok: true };
    },
    [currentUser, users, language]
  );

  const submitFeedback = useCallback(
    (
      input:
        | string
        | {
            message: string;
            rating?: number;
            category?: FeedbackCategory;
            attachmentName?: string;
          }
    ) => {
      const normalized =
        typeof input === "string" ? { message: input } : input;
      const trimmed = normalized.message.trim();
      if (!trimmed) return;
      const entry: FeedbackEntry = {
        id: `fb_${Date.now().toString(36)}`,
        userId: currentUser?.id || "guest",
        userName: currentUser?.name || "Mahasiswa",
        userEmail: currentUser?.email || "-",
        message: trimmed,
        rating: normalized.rating,
        category: normalized.category,
        attachmentName: normalized.attachmentName,
        createdAt: new Date().toISOString(),
      };
      setFeedbacks((prev) => {
        const next = [entry, ...prev];
        safeWriteJSON(STORAGE_KEYS.FEEDBACKS, next);
        return next;
      });
    },
    [currentUser]
  );

  const markAllNotifsRead = useCallback(() => {
    const nowIso = new Date().toISOString();
    setNotifsLastReadAt(nowIso);
    if (currentUser) {
      safeWriteJSON(`${STORAGE_KEYS.NOTIFS_READ_PREFIX}${currentUser.id}`, nowIso);
    }
  }, [currentUser]);

  const persistRegistry = useCallback(
    (next: Record<string, SharedClassRecord>) => {
      setClassRegistry(next);
      safeWriteJSON(CLASS_REGISTRY_KEY, next);
    },
    []
  );

  const persistGroupRegistry = useCallback(
    (next: Record<string, StudyGroup>) => {
      setGroupRegistry(next);
      safeWriteJSON(GROUP_REGISTRY_KEY, next);
    },
    []
  );

  const resetCurrentUserData = useCallback(() => {
    if (!currentUser) return;
    const defaults = getDefaultClassRegistry();
    const nextRegistry: Record<string, SharedClassRecord> = { ...classRegistry };

    if (currentUser.id === DEMO_USER_ID) {
      for (const key of Object.keys(nextRegistry)) {
        if (defaults[key]) {
          nextRegistry[key] = defaults[key];
        } else if (
          nextRegistry[key].adminUserId === DEMO_USER_ID &&
          nextRegistry[key].memberCount <= 1
        ) {
          delete nextRegistry[key];
        } else if (academicData.classes.some((c) => c.code === key)) {
          nextRegistry[key] = {
            ...nextRegistry[key],
            memberCount: Math.max(0, nextRegistry[key].memberCount - 1),
          };
        }
      }
      persistGroupRegistry({
        ...groupRegistry,
        ...getDefaultGroupRegistry(),
      });
    } else {
      for (const cls of academicData.classes) {
        const rec = nextRegistry[cls.code];
        if (!rec) continue;
        const nextCount = Math.max(0, rec.memberCount - 1);
        if (!defaults[cls.code] && nextCount === 0) {
          delete nextRegistry[cls.code];
        } else {
          nextRegistry[cls.code] = { ...rec, memberCount: nextCount };
        }
      }
    }
    persistRegistry(nextRegistry);

    const fresh =
      currentUser.id === DEMO_USER_ID
        ? createDemoAcademicData()
        : createEmptyAcademicData();
    setAcademicData(fresh);
    safeWriteJSON(`${STORAGE_KEYS.USER_DATA_PREFIX}${currentUser.id}`, fresh);

    setNotifsLastReadAt(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(
        `${STORAGE_KEYS.NOTIFS_READ_PREFIX}${currentUser.id}`
      );
      window.localStorage.removeItem(
        `${STORAGE_KEYS.ALIN_CHAT_PREFIX}${currentUser.id}`
      );
      window.dispatchEvent(new CustomEvent("jadwalin:alin-reset"));
    }
  }, [
    currentUser,
    classRegistry,
    groupRegistry,
    academicData.classes,
    persistRegistry,
    persistGroupRegistry,
  ]);

  const deleteCurrentAccount = useCallback(() => {
    if (!currentUser) {
      return {
        ok: false,
        error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
      };
    }
    if (currentUser.id === DEMO_USER_ID) {
      return {
        ok: false,
        error: tr(
          language,
          "Akun Demo Pameran tidak dapat dihapus permanen. Gunakan menu Reset Data.",
          "The Exhibition Demo Account cannot be permanently deleted. Use Reset Data instead."
        ),
      };
    }

    const defaults = getDefaultClassRegistry();
    const nextRegistry: Record<string, SharedClassRecord> = { ...classRegistry };
    for (const cls of academicData.classes) {
      const rec = nextRegistry[cls.code];
      if (!rec) continue;
      const nextCount = Math.max(0, rec.memberCount - 1);
      if (!defaults[cls.code] && nextCount === 0) {
        delete nextRegistry[cls.code];
      } else {
        nextRegistry[cls.code] = { ...rec, memberCount: nextCount };
      }
    }
    persistRegistry(nextRegistry);

    const defaultGroups = getDefaultGroupRegistry();
    const nextGroups: Record<string, StudyGroup> = { ...groupRegistry };
    for (const grp of academicData.groups) {
      if (!grp.code || !nextGroups[grp.code]) continue;
      const nextCount = Math.max(0, nextGroups[grp.code].memberCount - 1);
      if (!defaultGroups[grp.code] && nextCount === 0) {
        delete nextGroups[grp.code];
      } else {
        nextGroups[grp.code] = { ...nextGroups[grp.code], memberCount: nextCount };
      }
    }
    persistGroupRegistry(nextGroups);

    const uid = currentUser.id;
    const nextUsers = users.filter((u) => u.id !== uid);
    setUsers(nextUsers);
    safeWriteJSON(STORAGE_KEYS.USERS, nextUsers);

    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEYS.SESSION);
      window.localStorage.removeItem(`${STORAGE_KEYS.USER_DATA_PREFIX}${uid}`);
      window.localStorage.removeItem(`${STORAGE_KEYS.NOTIFS_READ_PREFIX}${uid}`);
      window.localStorage.removeItem(`${STORAGE_KEYS.ALIN_CHAT_PREFIX}${uid}`);
    }

    setCurrentUser(null);
    setAcademicData(createEmptyAcademicData());
    setNotifsLastReadAt(null);
    setScreen("login");
    return { ok: true };
  }, [
    currentUser,
    language,
    users,
    classRegistry,
    groupRegistry,
    academicData.classes,
    academicData.groups,
    persistRegistry,
    persistGroupRegistry,
  ]);

  const createClassRoom = useCallback(
    (input: { name: string; code: string }) => {
      if (!currentUser) {
        return {
          ok: false,
          error: tr(
            language,
            "Harap masuk terlebih dahulu.",
            "Please sign in first."
          ),
        };
      }
      const name = input.name.trim();
      const code = normalizeClassCode(input.code);
      if (!name || code.length < 4) {
        return {
          ok: false,
          error: tr(
            language,
            "Nama kelas wajib diisi dan kode minimal 4 karakter.",
            "Class name is required and code must be at least 4 characters."
          ),
        };
      }
      if (classRegistry[code]) {
        return {
          ok: false,
          error: tr(
            language,
            `Kode ${code} sudah dipakai. Pilih kode unik lain ya.`,
            `Code ${code} is already taken. Please pick another unique code.`
          ),
        };
      }

      const nowIso = new Date().toISOString();
      const newRecord: SharedClassRecord = {
        code,
        name,
        adminUserId: currentUser.id,
        memberCount: 1,
        createdAt: nowIso,
        tasks: [],
        schedules: [],
        announcements: [],
      };
      persistRegistry({ ...classRegistry, [code]: newRecord });

      const newClass: ClassRoom = {
        id: `cls_${Date.now().toString(36)}`,
        code,
        name,
        role: "admin",
        memberCount: 1,
        createdAt: nowIso,
      };
      updateAcademicData((prev) => ({
        ...prev,
        classes: [newClass, ...prev.classes],
      }));

      return { ok: true, code };
    },
    [currentUser, language, classRegistry, persistRegistry, updateAcademicData]
  );

  const updateClassNameAsAdmin = useCallback(
    (classCode: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) {
        return {
          ok: false,
          error: tr(
            language,
            "Nama kelas tidak boleh kosong.",
            "Class name cannot be empty."
          ),
        };
      }
      const record = classRegistry[classCode];
      if (record) {
        persistRegistry({
          ...classRegistry,
          [classCode]: {
            ...record,
            name: trimmed,
            announcements: (record.announcements || []).map((a) => ({
              ...a,
              className: trimmed,
            })),
          },
        });
      }
      updateAcademicData((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.code === classCode ? { ...c, name: trimmed } : c
        ),
      }));
      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(memberKey, null);
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          safeWriteJSON(memberKey, {
            ...memberData,
            classes: memberData.classes.map((c) =>
              c.code === classCode ? { ...c, name: trimmed } : c
            ),
          });
        }
      }
      return { ok: true };
    },
    [language, classRegistry, users, currentUser, persistRegistry, updateAcademicData]
  );

  const joinClassByCode = useCallback(
    (rawCode: string) => {
      if (!currentUser) {
        return {
          ok: false,
          error: tr(
            language,
            "Harap masuk terlebih dahulu.",
            "Please sign in first."
          ),
        };
      }
      const code = normalizeClassCode(rawCode);
      const record = classRegistry[code];
      if (!record) {
        return {
          ok: false,
          error: tr(
            language,
            `Kode "${code || rawCode}" tidak ditemukan. Coba BISDIG-26A, UIUX-26B, atau STAT-26C.`,
            `Code "${code || rawCode}" not found. Try BISDIG-26A, UIUX-26B, or STAT-26C.`
          ),
        };
      }

      if (academicData.classes.some((c) => c.code === code)) {
        return {
          ok: false,
          error: tr(
            language,
            `Kamu sudah tergabung di kelas ${record.name} (${code}).`,
            `You have already joined ${record.name} (${code}).`
          ),
        };
      }

      const updatedRecord: SharedClassRecord = {
        ...record,
        memberCount: record.memberCount + 1,
      };
      persistRegistry({ ...classRegistry, [code]: updatedRecord });

      const stamp = Date.now().toString(36);
      const nowIso = new Date().toISOString();
      const newTasks: TaskItem[] = record.tasks.map(({ notes, ...t }, i) => ({
        ...t,
        // Legacy class records stored the shared instructions in notes.
        description: t.description ?? notes,
        createdAt: t.createdAt || nowIso,
        id: `tsk_cls_${code}_${stamp}_${i}`,
        status: "belum_mulai",
        sourceClassCode: code,
      }));
      const newSchedules: ScheduleItem[] = record.schedules.map((s, i) => ({
        ...s,
        id: `sch_cls_${code}_${stamp}_${i}`,
        sourceClassCode: code,
      }));

      const joinedClass: ClassRoom = {
        id: `cls_${stamp}`,
        code,
        name: record.name,
        role: record.adminUserId === currentUser.id ? "admin" : "member",
        memberCount: updatedRecord.memberCount,
        createdAt: nowIso,
      };

      updateAcademicData((prev) => ({
        ...prev,
        classes: [joinedClass, ...prev.classes],
        tasks: [...newTasks, ...prev.tasks],
        schedules: [...prev.schedules, ...newSchedules].sort((a, b) =>
          a.startTime.localeCompare(b.startTime)
        ),
      }));

      return {
        ok: true,
        className: record.name,
        syncedTasks: newTasks.length,
        syncedSchedules: newSchedules.length,
      };
    },
    [currentUser, language, classRegistry, academicData.classes, persistRegistry, updateAcademicData]
  );

  const leaveClassRoom = useCallback(
    (classCode: string) => {
      const record = classRegistry[classCode];
      if (record) {
        const defaults = getDefaultClassRegistry();
        const nextCount = Math.max(0, record.memberCount - 1);
        const nextRegistry = { ...classRegistry };
        if (!defaults[classCode] && nextCount === 0) {
          delete nextRegistry[classCode];
        } else {
          nextRegistry[classCode] = { ...record, memberCount: nextCount };
        }
        persistRegistry(nextRegistry);
      }

      updateAcademicData((prev) => ({
        ...prev,
        classes: prev.classes.filter((c) => c.code !== classCode),
        tasks: prev.tasks.filter((t) => t.sourceClassCode !== classCode),
        schedules: prev.schedules.filter((s) => s.sourceClassCode !== classCode),
      }));
    },
    [classRegistry, persistRegistry, updateAcademicData]
  );

  const addClassTaskAsAdmin = useCallback(
    (
      classCode: string,
      task: Omit<TaskItem, "id" | "status" | "sourceClassCode" | "notes">
    ) => {
      const nowIso = new Date().toISOString();
      const sharedSyncId =
        task.sharedSyncId ||
        `sync_tsk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const record = classRegistry[classCode];
      if (record) {
        const nextRecord: SharedClassRecord = {
          ...record,
          tasks: [
            {
              title: task.title,
              course: task.course,
              deadline: task.deadline,
              description: task.description,
              elenaUrl: task.elenaUrl,
              sourceClassCode: classCode,
              sharedSyncId,
              createdAt: nowIso,
            },
            ...record.tasks,
          ],
        };
        persistRegistry({ ...classRegistry, [classCode]: nextRecord });
      }

      // Sync to other local users on this device who have already joined this class
      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(memberKey, null);
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          const syncedTask: TaskItem = {
            ...task,
            sharedSyncId,
            createdAt: nowIso,
            id: `tsk_cls_${classCode}_${Date.now().toString(36)}_${u.id.slice(-4)}`,
            status: "belum_mulai",
            sourceClassCode: classCode,
          };
          safeWriteJSON(memberKey, {
            ...memberData,
            tasks: [syncedTask, ...memberData.tasks],
          });
        }
      }

      addTask({
        ...task,
        sharedSyncId,
        createdAt: nowIso,
        status: "belum_mulai",
        sourceClassCode: classCode,
      });
    },
    [classRegistry, users, currentUser, persistRegistry, addTask]
  );

  const updateClassTaskAsAdmin = useCallback(
    (
      classCode: string,
      taskId: string,
      patch: {
        title: string;
        course: string;
        deadline: string;
        description?: string;
        elenaUrl?: string;
      }
    ) => {
      const target = academicData.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const matchesShared = (item: Pick<TaskItem, "sharedSyncId" | "title" | "course" | "sourceClassCode">) =>
        item.sourceClassCode === classCode &&
        (target.sharedSyncId && item.sharedSyncId
          ? item.sharedSyncId === target.sharedSyncId
          : item.title === target.title && item.course === target.course);

      const record = classRegistry[classCode];
      if (record) {
        persistRegistry({
          ...classRegistry,
          [classCode]: {
            ...record,
            tasks: record.tasks.map((t) =>
              matchesShared(t) ? { ...t, ...patch } : t
            ),
          },
        });
      }

      updateAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, ...patch } : t
        ),
      }));

      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(memberKey, null);
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          safeWriteJSON(memberKey, {
            ...memberData,
            tasks: memberData.tasks.map((t) =>
              matchesShared(t) ? { ...t, ...patch } : t
            ),
          });
        }
      }
    },
    [academicData.tasks, classRegistry, users, currentUser, persistRegistry, updateAcademicData]
  );

  const deleteClassTaskAsAdmin = useCallback(
    (classCode: string, taskId: string) => {
      const target = academicData.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const matchesShared = (item: Pick<TaskItem, "sharedSyncId" | "title" | "course" | "sourceClassCode">) =>
        item.sourceClassCode === classCode &&
        (target.sharedSyncId && item.sharedSyncId
          ? item.sharedSyncId === target.sharedSyncId
          : item.title === target.title && item.course === target.course);

      const record = classRegistry[classCode];
      if (record) {
        persistRegistry({
          ...classRegistry,
          [classCode]: {
            ...record,
            tasks: record.tasks.filter((t) => !matchesShared(t)),
          },
        });
      }

      updateAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));

      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(memberKey, null);
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          safeWriteJSON(memberKey, {
            ...memberData,
            tasks: memberData.tasks.filter((t) => !matchesShared(t)),
          });
        }
      }
    },
    [academicData.tasks, classRegistry, users, currentUser, persistRegistry, updateAcademicData]
  );

  const addClassScheduleAsAdmin = useCallback(
    (
      classCode: string,
      schedule: Omit<ScheduleItem, "id" | "sourceClassCode">
    ) => {
      const sharedSyncId =
        schedule.sharedSyncId ||
        `sync_sch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const record = classRegistry[classCode];
      if (record) {
        const nextRecord: SharedClassRecord = {
          ...record,
          schedules: [
            ...record.schedules,
            { ...schedule, sharedSyncId, sourceClassCode: classCode },
          ],
        };
        persistRegistry({ ...classRegistry, [classCode]: nextRecord });
      }

      // Sync to other local users on this device who have already joined this class
      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(memberKey, null);
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          const syncedSchedule: ScheduleItem = {
            ...schedule,
            sharedSyncId,
            id: `sch_cls_${classCode}_${Date.now().toString(36)}_${u.id.slice(-4)}`,
            sourceClassCode: classCode,
          };
          safeWriteJSON(memberKey, {
            ...memberData,
            schedules: [...memberData.schedules, syncedSchedule].sort((a, b) =>
              a.startTime.localeCompare(b.startTime)
            ),
          });
        }
      }

      addSchedule({
        ...schedule,
        sharedSyncId,
        sourceClassCode: classCode,
      });
    },
    [classRegistry, users, currentUser, persistRegistry, addSchedule]
  );

  const updateClassScheduleAsAdmin = useCallback(
    (
      classCode: string,
      scheduleId: string,
      patch: {
        day: DayName;
        course: string;
        startTime: string;
        endTime: string;
        room: string;
        type: ScheduleItem["type"];
      }
    ) => {
      const target = academicData.schedules.find((s) => s.id === scheduleId);
      if (!target) return;
      const matchesShared = (
        item: Pick<ScheduleItem, "sharedSyncId" | "course" | "day" | "startTime" | "sourceClassCode">
      ) =>
        item.sourceClassCode === classCode &&
        (target.sharedSyncId && item.sharedSyncId
          ? item.sharedSyncId === target.sharedSyncId
          : item.course === target.course &&
            item.day === target.day &&
            item.startTime === target.startTime);

      const record = classRegistry[classCode];
      if (record) {
        persistRegistry({
          ...classRegistry,
          [classCode]: {
            ...record,
            schedules: record.schedules.map((s) =>
              matchesShared(s) ? { ...s, ...patch } : s
            ),
          },
        });
      }

      updateAcademicData((prev) => ({
        ...prev,
        schedules: prev.schedules
          .map((s) => (s.id === scheduleId ? { ...s, ...patch } : s))
          .sort((a, b) => a.startTime.localeCompare(b.startTime)),
      }));

      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(memberKey, null);
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          safeWriteJSON(memberKey, {
            ...memberData,
            schedules: memberData.schedules
              .map((s) => (matchesShared(s) ? { ...s, ...patch } : s))
              .sort((a, b) => a.startTime.localeCompare(b.startTime)),
          });
        }
      }
    },
    [
      academicData.schedules,
      classRegistry,
      users,
      currentUser,
      persistRegistry,
      updateAcademicData,
    ]
  );

  const deleteClassScheduleAsAdmin = useCallback(
    (classCode: string, scheduleId: string) => {
      const target = academicData.schedules.find((s) => s.id === scheduleId);
      if (!target) return;
      const matchesShared = (
        item: Pick<ScheduleItem, "sharedSyncId" | "course" | "day" | "startTime" | "sourceClassCode">
      ) =>
        item.sourceClassCode === classCode &&
        (target.sharedSyncId && item.sharedSyncId
          ? item.sharedSyncId === target.sharedSyncId
          : item.course === target.course &&
            item.day === target.day &&
            item.startTime === target.startTime);

      const record = classRegistry[classCode];
      if (record) {
        persistRegistry({
          ...classRegistry,
          [classCode]: {
            ...record,
            schedules: record.schedules.filter((s) => !matchesShared(s)),
          },
        });
      }

      updateAcademicData((prev) => ({
        ...prev,
        schedules: prev.schedules.filter((s) => s.id !== scheduleId),
      }));

      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(memberKey, null);
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          safeWriteJSON(memberKey, {
            ...memberData,
            schedules: memberData.schedules.filter((s) => !matchesShared(s)),
          });
        }
      }
    },
    [
      academicData.schedules,
      classRegistry,
      users,
      currentUser,
      persistRegistry,
      updateAcademicData,
    ]
  );

  const addClassAnnouncementAsAdmin = useCallback(
    (
      classCode: string,
      input: { title: string; message: string; priority: "info" | "penting" }
    ) => {
      const record = classRegistry[classCode];
      if (!record || !currentUser) return;
      const newAnn: ClassAnnouncement = {
        id: `ann_${Date.now().toString(36)}`,
        classCode,
        className: record.name,
        title: input.title.trim(),
        message: input.message.trim(),
        priority: input.priority,
        authorName: `${currentUser.name} (Admin)`,
        createdAt: new Date().toISOString(),
      };
      const nextRecord: SharedClassRecord = {
        ...record,
        announcements: [newAnn, ...(record.announcements || [])],
      };
      persistRegistry({ ...classRegistry, [classCode]: nextRecord });
    },
    [classRegistry, currentUser, persistRegistry]
  );

  const updateClassAnnouncementAsAdmin = useCallback(
    (
      classCode: string,
      announcementId: string,
      patch: { title: string; message: string; priority: "info" | "penting" }
    ) => {
      const record = classRegistry[classCode];
      if (!record) return;
      const nextRecord: SharedClassRecord = {
        ...record,
        announcements: (record.announcements || []).map((a) =>
          a.id === announcementId
            ? {
                ...a,
                title: patch.title.trim(),
                message: patch.message.trim(),
                priority: patch.priority,
              }
            : a
        ),
      };
      persistRegistry({ ...classRegistry, [classCode]: nextRecord });
    },
    [classRegistry, persistRegistry]
  );

  const deleteClassAnnouncementAsAdmin = useCallback(
    (classCode: string, announcementId: string) => {
      const record = classRegistry[classCode];
      if (!record) return;
      const nextRecord: SharedClassRecord = {
        ...record,
        announcements: (record.announcements || []).filter(
          (a) => a.id !== announcementId
        ),
      };
      persistRegistry({ ...classRegistry, [classCode]: nextRecord });
    },
    [classRegistry, persistRegistry]
  );

  const myClassAnnouncements: ClassAnnouncement[] = academicData.classes
    .flatMap((c) => classRegistry[c.code]?.announcements || [])
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  const hasUnreadNotifs = (() => {
    const lastReadMs = notifsLastReadAt ? Date.parse(notifsLastReadAt) : 0;
    const isAfterLastRead = (iso: string) =>
      !notifsLastReadAt || Date.parse(iso) > lastReadMs;

    const hasNewAnnouncement = myClassAnnouncements.some((ann) =>
      isAfterLastRead(ann.createdAt)
    );
    if (hasNewAnnouncement) return true;

    const now = new Date();
    const hasUnreadUrgentTask = academicData.tasks.some((t) => {
      const triggerIso = getTaskUnreadTriggerIso(t, now);
      return Boolean(triggerIso && isAfterLastRead(triggerIso));
    });
    if (hasUnreadUrgentTask) return true;

    const today = localDate(now);
    const horizon = shift(today, 7);
    const hasUnreadExam = academicData.schedules.some(
      (s) =>
        Boolean(
          s.exam &&
            s.date &&
            s.date >= today &&
            s.date <= horizon &&
            isAfterLastRead(reminderDate(s.date, today))
        )
    );
    if (hasUnreadExam) return true;

    return academicData.events.some(
      (e) =>
        e.endDate >= today &&
        e.startDate <= horizon &&
        isAfterLastRead(reminderDate(e.startDate, today))
    );
  })();

  const computeProgressFromSubtasks = (
    subtasks: StudyGroupSubtask[] | undefined,
    fallback: number
  ) => {
    if (!subtasks || subtasks.length === 0) return fallback;
    const doneCount = subtasks.filter((s) => s.done).length;
    return Math.round((doneCount / subtasks.length) * 100);
  };

  const syncSharedGroup = useCallback(
    (updatedGroup: StudyGroup) => {
      if (updatedGroup.code) {
        persistGroupRegistry({
          ...groupRegistry,
          [updatedGroup.code]: updatedGroup,
        });
      }
      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(memberKey, null);
        if (
          memberData?.groups?.some(
            (g) =>
              g.id === updatedGroup.id ||
              (Boolean(updatedGroup.code) && g.code === updatedGroup.code)
          )
        ) {
          safeWriteJSON(memberKey, {
            ...memberData,
            groups: memberData.groups.map((g) =>
              g.id === updatedGroup.id ||
              (Boolean(updatedGroup.code) && g.code === updatedGroup.code)
                ? { ...updatedGroup, id: g.id }
                : g
            ),
          });
        }
      }
    },
    [groupRegistry, users, currentUser, persistGroupRegistry]
  );

  const addStudyGroup = useCallback(
    (input: {
      name: string;
      course: string;
      memberCount: number;
      code?: string;
      workspaceUrl?: string;
      notes?: string;
    }) => {
      const name = input.name.trim();
      const course = input.course.trim();
      if (!name || !course) {
        return {
          ok: false,
          error: tr(
            language,
            "Nama kelompok dan mata kuliah wajib diisi.",
            "Group name and course are required."
          ),
        };
      }

      let code = input.code ? normalizeClassCode(input.code) : "";
      if (code && code.length < 4) {
        return {
          ok: false,
          error: tr(
            language,
            "Kode kelompok minimal 4 karakter.",
            "Group code must be at least 4 characters."
          ),
        };
      }
      if (!code) {
        const prefix =
          course
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 4) || "TIM";
        const suffix = Math.floor(10 + Math.random() * 90);
        code = `GRP-${prefix}${suffix}`;
        while (groupRegistry[code]) {
          code = `GRP-${prefix}${Math.floor(10 + Math.random() * 90)}`;
        }
      } else if (groupRegistry[code]) {
        return {
          ok: false,
          error: tr(
            language,
            `Kode kelompok ${code} sudah dipakai. Pilih kode lain ya.`,
            `Group code ${code} is already taken. Please pick another code.`
          ),
        };
      }

      const initial = (currentUser?.name || "Z").charAt(0).toUpperCase();
      const newGroup: StudyGroup = {
        id: `grp_${Date.now().toString(36)}`,
        code,
        name,
        course,
        memberCount: Math.max(2, input.memberCount),
        memberInitials: [initial, "N", "A"],
        progress: 0,
        workspaceUrl: input.workspaceUrl?.trim() || undefined,
        notes: input.notes?.trim() || undefined,
        subtasks: [],
      };
      persistGroupRegistry({ ...groupRegistry, [code]: newGroup });
      updateAcademicData((prev) => ({
        ...prev,
        groups: [newGroup, ...prev.groups],
      }));
      return { ok: true, code, groupId: newGroup.id };
    },
    [currentUser, language, groupRegistry, persistGroupRegistry, updateAcademicData]
  );

  const joinStudyGroupByCode = useCallback(
    (rawCode: string) => {
      if (!currentUser) {
        return {
          ok: false,
          error: tr(
            language,
            "Harap masuk terlebih dahulu.",
            "Please sign in first."
          ),
        };
      }
      const code = normalizeClassCode(rawCode);
      const record = groupRegistry[code];
      if (!record) {
        return {
          ok: false,
          error: tr(
            language,
            `Kode kelompok "${code || rawCode}" tidak ditemukan. Coba GRP-BMC4, GRP-MVP1, atau GRP-STAT2.`,
            `Group code "${code || rawCode}" not found. Try GRP-BMC4, GRP-MVP1, or GRP-STAT2.`
          ),
        };
      }
      if (
        academicData.groups.some(
          (g) => g.code === code || g.id === record.id
        )
      ) {
        return {
          ok: false,
          error: tr(
            language,
            `Kamu sudah tergabung di ${record.name} (${code}).`,
            `You have already joined ${record.name} (${code}).`
          ),
        };
      }

      const joined: StudyGroup = {
        ...record,
        id: `grp_join_${Date.now().toString(36)}`,
        code,
        memberCount: record.memberCount + 1,
      };
      syncSharedGroup(joined);
      updateAcademicData((prev) => ({
        ...prev,
        groups: [joined, ...prev.groups],
      }));
      return {
        ok: true,
        groupName: joined.name,
        groupId: joined.id,
        code,
      };
    },
    [currentUser, language, groupRegistry, academicData.groups, syncSharedGroup, updateAcademicData]
  );

  const updateStudyGroup = useCallback(
    (
      groupId: string,
      patch: {
        name?: string;
        course?: string;
        memberCount?: number;
        workspaceUrl?: string;
        notes?: string;
      }
    ) => {
      let synced: StudyGroup | null = null;
      updateAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => {
          if (g.id !== groupId) return g;
          const next: StudyGroup = {
            ...g,
            name: patch.name !== undefined ? patch.name.trim() || g.name : g.name,
            course:
              patch.course !== undefined
                ? patch.course.trim() || g.course
                : g.course,
            memberCount:
              patch.memberCount !== undefined
                ? Math.max(2, patch.memberCount)
                : g.memberCount,
            workspaceUrl:
              patch.workspaceUrl !== undefined
                ? patch.workspaceUrl.trim() || undefined
                : g.workspaceUrl,
            notes:
              patch.notes !== undefined
                ? patch.notes.trim() || undefined
                : g.notes,
          };
          synced = next;
          return next;
        }),
      }));
      if (synced) syncSharedGroup(synced);
    },
    [updateAcademicData, syncSharedGroup]
  );

  const addStudyGroupSubtask = useCallback(
    (groupId: string, input: { title: string; assignee?: string }) => {
      const title = input.title.trim();
      if (!title) return;
      let synced: StudyGroup | null = null;
      const newSubtask: StudyGroupSubtask = {
        id: `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        title,
        assignee: input.assignee?.trim() || undefined,
        done: false,
      };
      updateAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => {
          if (g.id !== groupId) return g;
          const subtasks = [...(g.subtasks || []), newSubtask];
          const next: StudyGroup = {
            ...g,
            subtasks,
            progress: computeProgressFromSubtasks(subtasks, g.progress),
          };
          synced = next;
          return next;
        }),
      }));
      if (synced) syncSharedGroup(synced);
    },
    [updateAcademicData, syncSharedGroup]
  );

  const toggleStudyGroupSubtask = useCallback(
    (groupId: string, subtaskId: string) => {
      let synced: StudyGroup | null = null;
      updateAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => {
          if (g.id !== groupId) return g;
          const subtasks = (g.subtasks || []).map((s) =>
            s.id === subtaskId ? { ...s, done: !s.done } : s
          );
          const next: StudyGroup = {
            ...g,
            subtasks,
            progress: computeProgressFromSubtasks(subtasks, g.progress),
          };
          synced = next;
          return next;
        }),
      }));
      if (synced) syncSharedGroup(synced);
    },
    [updateAcademicData, syncSharedGroup]
  );

  const deleteStudyGroupSubtask = useCallback(
    (groupId: string, subtaskId: string) => {
      let synced: StudyGroup | null = null;
      updateAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => {
          if (g.id !== groupId) return g;
          const subtasks = (g.subtasks || []).filter((s) => s.id !== subtaskId);
          const next: StudyGroup = {
            ...g,
            subtasks,
            progress: computeProgressFromSubtasks(subtasks, g.progress),
          };
          synced = next;
          return next;
        }),
      }));
      if (synced) syncSharedGroup(synced);
    },
    [updateAcademicData, syncSharedGroup]
  );

  const updateStudyGroupProgress = useCallback(
    (groupId: string, progress: number) => {
      let synced: StudyGroup | null = null;
      updateAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.map((g) => {
          if (g.id !== groupId) return g;
          const next: StudyGroup = {
            ...g,
            progress: Math.max(0, Math.min(100, progress)),
          };
          synced = next;
          return next;
        }),
      }));
      if (synced) syncSharedGroup(synced);
    },
    [updateAcademicData, syncSharedGroup]
  );

  const deleteStudyGroup = useCallback(
    (groupId: string) => {
      const target = academicData.groups.find((g) => g.id === groupId);
      if (target?.code && groupRegistry[target.code]) {
        const defaultGroups = getDefaultGroupRegistry();
        const rec = groupRegistry[target.code];
        const nextCount = Math.max(0, rec.memberCount - 1);
        const nextGroups = { ...groupRegistry };
        if (!defaultGroups[target.code] && nextCount === 0) {
          delete nextGroups[target.code];
        } else {
          nextGroups[target.code] = { ...rec, memberCount: nextCount };
        }
        persistGroupRegistry(nextGroups);
      }
      updateAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.filter((g) => g.id !== groupId),
      }));
    },
    [academicData.groups, groupRegistry, persistGroupRegistry, updateAcademicData]
  );

  const checkEmailExists = useCallback(
    (email: string) => {
      const normalized = normalizeEmail(email);
      return users.some((u) => normalizeEmail(u.email) === normalized);
    },
    [users]
  );

  const loginWithEmail = useCallback(
    (email: string, password: string): AuthResult => {
      const normalized = normalizeEmail(email);
      if (!normalized || !password) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: tr(
            language,
            "Email dan kata sandi wajib diisi.",
            "Email and password are required."
          ),
        };
      }

      const found = users.find(
        (u) =>
          normalizeEmail(u.email) === normalized ||
          u.name.trim().toLowerCase() === normalized
      );

      if (!found) {
        return {
          ok: false,
          code: "EMAIL_NOT_FOUND",
          error: tr(
            language,
            "Email belum terdaftar di perangkat ini. Yuk buat akun baru dulu!",
            "This email isn't registered on this device yet. Let's create a new account!"
          ),
        };
      }

      if (found.passwordHash !== hashPasswordLocal(password)) {
        return {
          ok: false,
          code: "WRONG_PASSWORD",
          error: tr(
            language,
            "Kata sandi belum sesuai. Coba periksa kembali ya.",
            "Incorrect password. Please check and try again."
          ),
        };
      }

      activateUserSession(found, false);
      return { ok: true };
    },
    [users, language, activateUserSession]
  );

  const registerWithEmail = useCallback(
    (input: {
      name: string;
      email: string;
      password: string;
      major?: string;
      semester?: number;
    }): AuthResult => {
      const name = input.name.trim();
      const normalized = normalizeEmail(input.email);
      if (!name || !normalized || !input.password) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: tr(
            language,
            "Lengkapi nama, email, dan kata sandi.",
            "Please fill in your name, email, and password."
          ),
        };
      }
      if (!normalized.includes("@") || !normalized.includes(".")) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: tr(
            language,
            "Format email belum valid.",
            "Please enter a valid email address."
          ),
        };
      }
      if (input.password.length < 6) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: tr(
            language,
            "Kata sandi minimal 6 karakter.",
            "Password must be at least 6 characters."
          ),
        };
      }

      const exists = users.some((u) => normalizeEmail(u.email) === normalized);
      if (exists) {
        return {
          ok: false,
          code: "EMAIL_EXISTS",
          error: tr(
            language,
            "Email ini sudah terdaftar. Yuk langsung masuk ke akunmu!",
            "This email is already registered. Let's sign in to your account!"
          ),
        };
      }

      const newUser: UserAccount = {
        id: `usr_${Date.now().toString(36)}`,
        name,
        email: normalized,
        major: input.major?.trim() || "Bisnis Digital",
        semester: input.semester || 3,
        passwordHash: hashPasswordLocal(input.password),
        authProvider: "email",
        waReminderEnabled: false,
        privacyAccepted: true,
        createdAt: new Date().toISOString(),
      };

      const nextUsers = [...users, newUser];
      setUsers(nextUsers);
      safeWriteJSON(STORAGE_KEYS.USERS, nextUsers);
      markIntroSeen();
      // New accounts start completely clean/empty until user adds tasks or joins a class code
      activateUserSession(newUser, true);
      return { ok: true };
    },
    [users, language, markIntroSeen, activateUserSession]
  );

  const resetLocalPassword = useCallback(
    (email: string, newPassword: string): AuthResult => {
      const normalized = normalizeEmail(email);
      if (newPassword.length < 6) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: tr(
            language,
            "Kata sandi baru minimal 6 karakter.",
            "New password must be at least 6 characters."
          ),
        };
      }
      const idx = users.findIndex((u) => normalizeEmail(u.email) === normalized);
      if (idx === -1) {
        return {
          ok: false,
          code: "EMAIL_NOT_FOUND",
          error: tr(
            language,
            "Email tidak ditemukan di perangkat ini.",
            "Email not found on this device."
          ),
        };
      }

      const nextUsers = [...users];
      nextUsers[idx] = {
        ...nextUsers[idx],
        passwordHash: hashPasswordLocal(newPassword),
      };
      setUsers(nextUsers);
      safeWriteJSON(STORAGE_KEYS.USERS, nextUsers);
      return { ok: true };
    },
    [users, language]
  );

  const loginWithGoogleSim = useCallback(
    (input: { mode: "demo" } | { mode: "custom"; name: string; email: string }): AuthResult => {
      if (input.mode === "demo") {
        const demo = users.find((u) => u.id === DEMO_USER_ID) || DEMO_USER_ACCOUNT;
        markIntroSeen();
        activateUserSession(demo, false);
        return { ok: true };
      }

      const normalized = normalizeEmail(input.email);
      const name = input.name.trim();
      if (!name || !normalized.includes("@")) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: tr(
            language,
            "Masukkan nama dan email Google yang valid.",
            "Please enter a valid name and Google email."
          ),
        };
      }

      const existing = users.find((u) => normalizeEmail(u.email) === normalized);
      if (existing) {
        markIntroSeen();
        activateUserSession(existing, false);
        return { ok: true };
      }

      const newUser: UserAccount = {
        id: `usr_g_${Date.now().toString(36)}`,
        name,
        email: normalized,
        major: "Bisnis Digital",
        semester: 3,
        passwordHash: hashPasswordLocal(`google_sim_${Date.now()}`),
        authProvider: "google_sim",
        waReminderEnabled: false,
        privacyAccepted: true,
        createdAt: new Date().toISOString(),
      };
      const nextUsers = [...users, newUser];
      setUsers(nextUsers);
      safeWriteJSON(STORAGE_KEYS.USERS, nextUsers);
      markIntroSeen();
      activateUserSession(newUser, true);
      return { ok: true };
    },
    [users, language, markIntroSeen, activateUserSession]
  );

  const loginWithWhatsAppSim = useCallback(
    (input: { name: string; waNumber: string }): AuthResult => {
      const name = input.name.trim();
      const cleanedWa = input.waNumber.replace(/[^0-9+]/g, "");
      if (!name || cleanedWa.length < 9) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: tr(
            language,
            "Masukkan nama dan nomor WhatsApp yang valid.",
            "Please enter a valid name and WhatsApp number."
          ),
        };
      }

      const existing = users.find((u) => u.waNumber === cleanedWa);
      if (existing) {
        markIntroSeen();
        activateUserSession(existing, false);
        return { ok: true };
      }

      const pseudoEmail = `wa_${cleanedWa.slice(-8)}@jadwalin.local`;
      const newUser: UserAccount = {
        id: `usr_wa_${Date.now().toString(36)}`,
        name,
        email: pseudoEmail,
        major: "Bisnis Digital",
        semester: 3,
        passwordHash: hashPasswordLocal(`wa_sim_${cleanedWa}`),
        authProvider: "whatsapp_sim",
        waNumber: cleanedWa,
        waReminderEnabled: true, // Auto-connects WA reminder H-2!
        privacyAccepted: true,
        createdAt: new Date().toISOString(),
      };
      const nextUsers = [...users, newUser];
      setUsers(nextUsers);
      safeWriteJSON(STORAGE_KEYS.USERS, nextUsers);
      markIntroSeen();
      activateUserSession(newUser, true);
      return { ok: true };
    },
    [users, language, markIntroSeen, activateUserSession]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
    setAcademicData(createEmptyAcademicData());
    setNotifsLastReadAt(null);
    setScreen("login");
  }, []);

  return (
    <AppContext.Provider
      value={{
        hydrated,
        theme,
        toggleTheme,
        setThemeMode,
        snowMode,
        setSnowMode,
        timeFormat,
        setTimeFormat,
        language,
        setLanguage,
        screen,
        setScreen,
        prefilledEmail,
        setPrefilledEmail,
        activeTab,
        setActiveTab,
        users,
        currentUser,
        academicData,
        updateAcademicData,
        addTask,
        updateTaskStatus,
        updateTask,
        deleteTask,
        addSchedule,
        deleteSchedule,
        importFromIcs,
        updateCurrentUserProfile,
        changePassword,
        changeEmail,
        resetCurrentUserData,
        deleteCurrentAccount,
        feedbacks,
        submitFeedback,
        classRegistry,
        groupRegistry,
        myClassAnnouncements,
        notifsLastReadAt,
        hasUnreadNotifs,
        markAllNotifsRead,
        createClassRoom,
        updateClassNameAsAdmin,
        joinClassByCode,
        leaveClassRoom,
        addClassTaskAsAdmin,
        updateClassTaskAsAdmin,
        deleteClassTaskAsAdmin,
        addClassScheduleAsAdmin,
        updateClassScheduleAsAdmin,
        deleteClassScheduleAsAdmin,
        addClassAnnouncementAsAdmin,
        updateClassAnnouncementAsAdmin,
        deleteClassAnnouncementAsAdmin,
        addStudyGroup,
        joinStudyGroupByCode,
        updateStudyGroup,
        addStudyGroupSubtask,
        toggleStudyGroupSubtask,
        deleteStudyGroupSubtask,
        updateStudyGroupProgress,
        deleteStudyGroup,
        introSeen,
        markIntroSeen,
        completeSplash,
        replaySplash,
        checkEmailExists,
        loginWithEmail,
        registerWithEmail,
        resetLocalPassword,
        loginWithGoogleSim,
        loginWithWhatsAppSim,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
