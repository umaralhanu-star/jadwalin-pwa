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
  Language,
  ScheduleItem,
  SnowMode,
  StudyGroup,
  TaskItem,
  TaskStatus,
  ThemeMode,
  TimeFormat,
  UserAcademicData,
  UserAccount,
  WaReminderLeadTime,
} from "@/types/jadwalin";
import { isTaskUrgent } from "@/lib/dateUtils";
import {
  CLASS_REGISTRY_KEY,
  getDefaultClassRegistry,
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
  resetCurrentUserData: () => void;

  // Tahap 3 Kelas & Kelompok helpers
  classRegistry: Record<string, SharedClassRecord>;
  myClassAnnouncements: ClassAnnouncement[];
  notifsLastReadAt: string | null;
  hasUnreadNotifs: boolean;
  markAllNotifsRead: () => void;
  createClassRoom: (input: { name: string; code: string }) => {
    ok: boolean;
    error?: string;
    code?: string;
  };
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
  addClassScheduleAsAdmin: (
    classCode: string,
    schedule: Omit<ScheduleItem, "id" | "sourceClassCode">
  ) => void;
  addClassAnnouncementAsAdmin: (
    classCode: string,
    input: { title: string; message: string; priority: "info" | "penting" }
  ) => void;
  addStudyGroup: (input: {
    name: string;
    course: string;
    memberCount: number;
  }) => void;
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
  const [notifsLastReadAt, setNotifsLastReadAt] = useState<string | null>(null);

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
    }
    setUsers(storedUsers);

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
        const upgraded = migrateCalendar(data, found.id === DEMO_USER_ID);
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
    if (currentUser) {
      setScreen("app");
    } else if (!introSeen) {
      setScreen("intro");
    } else {
      setScreen("login");
    }
  }, [currentUser, introSeen]);

  const replaySplash = useCallback(() => {
    setScreen("splash");
  }, []);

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
      const createdTasks: TaskItem[] = tasks.map((t, i) => ({
        ...t,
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
        return { ok: false, error: "Sesi tidak ditemukan." };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: "Kata sandi baru minimal 6 karakter." };
      }
      if (
        currentUser.authProvider === "email" &&
        currentUser.passwordHash !== hashPasswordLocal(oldPassword)
      ) {
        return { ok: false, error: "Kata sandi lama belum sesuai." };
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
    [currentUser]
  );

  const markAllNotifsRead = useCallback(() => {
    const nowIso = new Date().toISOString();
    setNotifsLastReadAt(nowIso);
    if (currentUser) {
      safeWriteJSON(`${STORAGE_KEYS.NOTIFS_READ_PREFIX}${currentUser.id}`, nowIso);
    }
  }, [currentUser]);

  const resetCurrentUserData = useCallback(() => {
    if (!currentUser) return;
    const fresh =
      currentUser.id === DEMO_USER_ID
        ? createDemoAcademicData()
        : createEmptyAcademicData();
    setAcademicData(fresh);
    safeWriteJSON(`${STORAGE_KEYS.USER_DATA_PREFIX}${currentUser.id}`, fresh);
  }, [currentUser]);

  const persistRegistry = useCallback(
    (next: Record<string, SharedClassRecord>) => {
      setClassRegistry(next);
      safeWriteJSON(CLASS_REGISTRY_KEY, next);
    },
    []
  );

  const createClassRoom = useCallback(
    (input: { name: string; code: string }) => {
      if (!currentUser) return { ok: false, error: "Harap masuk terlebih dahulu." };
      const name = input.name.trim();
      const code = normalizeClassCode(input.code);
      if (!name || code.length < 4) {
        return {
          ok: false,
          error: "Nama kelas wajib diisi dan kode minimal 4 karakter.",
        };
      }
      if (classRegistry[code]) {
        return {
          ok: false,
          error: `Kode ${code} sudah dipakai. Pilih kode unik lain ya.`,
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
    [currentUser, classRegistry, persistRegistry, updateAcademicData]
  );

  const joinClassByCode = useCallback(
    (rawCode: string) => {
      if (!currentUser) return { ok: false, error: "Harap masuk terlebih dahulu." };
      const code = normalizeClassCode(rawCode);
      const record = classRegistry[code];
      if (!record) {
        return {
          ok: false,
          error: `Kode "${code || rawCode}" tidak ditemukan. Coba BISDIG-26A, UIUX-26B, atau STAT-26C.`,
        };
      }

      if (academicData.classes.some((c) => c.code === code)) {
        return {
          ok: false,
          error: `Kamu sudah tergabung di kelas ${record.name} (${code}).`,
        };
      }

      const updatedRecord: SharedClassRecord = {
        ...record,
        memberCount: record.memberCount + 1,
      };
      persistRegistry({ ...classRegistry, [code]: updatedRecord });

      const stamp = Date.now().toString(36);
      const newTasks: TaskItem[] = record.tasks.map(({ notes, ...t }, i) => ({
        ...t,
        // Legacy class records stored the shared instructions in notes.
        description: t.description ?? notes,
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
        createdAt: new Date().toISOString(),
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
    [currentUser, classRegistry, academicData.classes, persistRegistry, updateAcademicData]
  );

  const leaveClassRoom = useCallback(
    (classCode: string) => {
      updateAcademicData((prev) => ({
        ...prev,
        classes: prev.classes.filter((c) => c.code !== classCode),
        tasks: prev.tasks.filter((t) => t.sourceClassCode !== classCode),
        schedules: prev.schedules.filter((s) => s.sourceClassCode !== classCode),
      }));
    },
    [updateAcademicData]
  );

  const addClassTaskAsAdmin = useCallback(
    (
      classCode: string,
      task: Omit<TaskItem, "id" | "status" | "sourceClassCode" | "notes">
    ) => {
      const record = classRegistry[classCode];
      if (record) {
        const nextRecord: SharedClassRecord = {
          ...record,
          tasks: [{
            title: task.title, course: task.course, deadline: task.deadline,
            description: task.description, elenaUrl: task.elenaUrl, sourceClassCode: classCode,
          }, ...record.tasks],
        };
        persistRegistry({ ...classRegistry, [classCode]: nextRecord });
      }
      addTask({
        ...task,
        status: "belum_mulai",
        sourceClassCode: classCode,
      });
    },
    [classRegistry, persistRegistry, addTask]
  );

  const addClassScheduleAsAdmin = useCallback(
    (
      classCode: string,
      schedule: Omit<ScheduleItem, "id" | "sourceClassCode">
    ) => {
      const record = classRegistry[classCode];
      if (record) {
        const nextRecord: SharedClassRecord = {
          ...record,
          schedules: [
            ...record.schedules,
            { ...schedule, sourceClassCode: classCode },
          ],
        };
        persistRegistry({ ...classRegistry, [classCode]: nextRecord });
      }
      addSchedule({
        ...schedule,
        sourceClassCode: classCode,
      });
    },
    [classRegistry, persistRegistry, addSchedule]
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

  const myClassAnnouncements: ClassAnnouncement[] = academicData.classes
    .flatMap((c) => classRegistry[c.code]?.announcements || [])
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  const hasUnreadNotifs = (() => {
    const hasNewAnnouncement = myClassAnnouncements.some(
      (ann) =>
        !notifsLastReadAt ||
        new Date(ann.createdAt).getTime() > new Date(notifsLastReadAt).getTime()
    );
    if (hasNewAnnouncement) return true;
    const hasUrgentTask = academicData.tasks.some(isTaskUrgent);
    const today=localDate();
    const horizon=shift(today,7);
    const unread=(key:string)=>key>=today && key<=horizon && (!notifsLastReadAt ||
      Date.parse(reminderDate(key,today))>Date.parse(notifsLastReadAt));
    return (!notifsLastReadAt && hasUrgentTask) || academicData.schedules.some(s=>s.exam && s.date && unread(s.date)) ||
      academicData.events.some(e=>unread(e.startDate));
  })();

  const addStudyGroup = useCallback(
    (input: { name: string; course: string; memberCount: number }) => {
      const initial = (currentUser?.name || "Z").charAt(0).toUpperCase();
      const newGroup: StudyGroup = {
        id: `grp_${Date.now().toString(36)}`,
        name: input.name.trim(),
        course: input.course.trim(),
        memberCount: Math.max(2, input.memberCount),
        memberInitials: [initial, "N", "A"],
        progress: 0,
      };
      updateAcademicData((prev) => ({
        ...prev,
        groups: [newGroup, ...prev.groups],
      }));
    },
    [currentUser, updateAcademicData]
  );

  const updateStudyGroupProgress = useCallback(
    (groupId: string, progress: number) => {
      updateAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id === groupId
            ? { ...g, progress: Math.max(0, Math.min(100, progress)) }
            : g
        ),
      }));
    },
    [updateAcademicData]
  );

  const deleteStudyGroup = useCallback(
    (groupId: string) => {
      updateAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.filter((g) => g.id !== groupId),
      }));
    },
    [updateAcademicData]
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
        return { ok: false, code: "INVALID_INPUT", error: "Email dan kata sandi wajib diisi." };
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
          error: "Email belum terdaftar di perangkat ini. Yuk buat akun baru dulu!",
        };
      }

      if (found.passwordHash !== hashPasswordLocal(password)) {
        return {
          ok: false,
          code: "WRONG_PASSWORD",
          error: "Kata sandi belum sesuai. Coba periksa kembali ya.",
        };
      }

      activateUserSession(found, false);
      return { ok: true };
    },
    [users, activateUserSession]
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
        return { ok: false, code: "INVALID_INPUT", error: "Lengkapi nama, email, dan kata sandi." };
      }
      if (!normalized.includes("@") || !normalized.includes(".")) {
        return { ok: false, code: "INVALID_INPUT", error: "Format email belum valid." };
      }
      if (input.password.length < 6) {
        return { ok: false, code: "INVALID_INPUT", error: "Kata sandi minimal 6 karakter." };
      }

      const exists = users.some((u) => normalizeEmail(u.email) === normalized);
      if (exists) {
        return {
          ok: false,
          code: "EMAIL_EXISTS",
          error: "Email ini sudah terdaftar. Yuk langsung masuk ke akunmu!",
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
    [users, markIntroSeen, activateUserSession]
  );

  const resetLocalPassword = useCallback(
    (email: string, newPassword: string): AuthResult => {
      const normalized = normalizeEmail(email);
      if (newPassword.length < 6) {
        return { ok: false, code: "INVALID_INPUT", error: "Kata sandi baru minimal 6 karakter." };
      }
      const idx = users.findIndex((u) => normalizeEmail(u.email) === normalized);
      if (idx === -1) {
        return {
          ok: false,
          code: "EMAIL_NOT_FOUND",
          error: "Email tidak ditemukan di perangkat ini.",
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
    [users]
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
        return { ok: false, code: "INVALID_INPUT", error: "Masukkan nama dan email Google yang valid." };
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
    [users, markIntroSeen, activateUserSession]
  );

  const loginWithWhatsAppSim = useCallback(
    (input: { name: string; waNumber: string }): AuthResult => {
      const name = input.name.trim();
      const cleanedWa = input.waNumber.replace(/[^0-9+]/g, "");
      if (!name || cleanedWa.length < 9) {
        return { ok: false, code: "INVALID_INPUT", error: "Masukkan nama dan nomor WhatsApp yang valid." };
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
    [users, markIntroSeen, activateUserSession]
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
        resetCurrentUserData,
        classRegistry,
        myClassAnnouncements,
        notifsLastReadAt,
        hasUnreadNotifs,
        markAllNotifsRead,
        createClassRoom,
        joinClassByCode,
        leaveClassRoom,
        addClassTaskAsAdmin,
        addClassScheduleAsAdmin,
        addClassAnnouncementAsAdmin,
        addStudyGroup,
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
