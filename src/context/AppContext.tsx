"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { migrateCalendar, localDate, reminderDate, shift } from "@/lib/schedule";
import { useBackHandler } from "@/lib/backNavigation";
import type {
  AcademicEvent,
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
import {
  createClient as createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { ensureEntityUuid, generateUuid, isUuid } from "@/lib/supabase/mappers";
import {
  createCloudClassRoom,
  createCloudStudyGroup,
  deleteCloudAnnouncement,
  deleteCloudSchedule,
  deleteCloudTask,
  deleteOrLeaveCloudStudyGroup,
  fetchCloudSnapshot,
  insertCloudAnnouncement,
  insertCloudFeedback,
  insertCloudTask,
  joinCloudClassByCode,
  joinCloudStudyGroupByCode,
  leaveCloudClassRoom,
  renameCloudClassRoom,
  resetCloudAccountData,
  syncSchedulesAndEventsDiff,
  toEventInsertPayload,
  toScheduleInsertPayload,
  TypedSupabaseClient,
  updateCloudAnnouncement,
  updateCloudClassSchedule,
  updateCloudStudyGroup,
  updateCloudTask,
  updateCloudUserPrefs,
  updateCloudUserProfile,
} from "@/lib/supabase/repository";

export interface AuthResult {
  ok: boolean;
  error?: string;
  notice?: string;
  code?:
    | "EMAIL_NOT_FOUND"
    | "EMAIL_EXISTS"
    | "WRONG_PASSWORD"
    | "INVALID_INPUT"
    | "EMAIL_CONFIRM_REQUIRED";
}

interface AppContextValue {
  hydrated: boolean;
  authMode: "demo" | "cloud" | null;
  isCloudAccount: boolean;
  authErrorNotice: string | null;
  clearAuthErrorNotice: () => void;
  recoveryMode: boolean;
  dismissRecoveryMode: () => void;
  completePasswordRecovery: (newPassword: string) => Promise<AuthResult>;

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
  updateAcademicData: (
    updater: (prev: UserAcademicData) => UserAcademicData
  ) => void;

  // CRUD & Profile helpers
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
  }) => Promise<{ ok: boolean; error?: string }>;
  changePassword: (
    oldPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  changeEmail: (
    newEmail: string,
    currentPassword?: string
  ) => Promise<{ ok: boolean; error?: string; notice?: string }>;
  resetCurrentUserData: () => Promise<void>;
  deleteCurrentAccount: () => Promise<{ ok: boolean; error?: string }>;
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

  // Kelas & Kelompok helpers
  classRegistry: Record<string, SharedClassRecord>;
  groupRegistry: Record<string, StudyGroup>;
  myClassAnnouncements: ClassAnnouncement[];
  notifsLastReadAt: string | null;
  hasUnreadNotifs: boolean;
  markAllNotifsRead: () => void;
  createClassRoom: (input: {
    name: string;
    code: string;
  }) => Promise<{ ok: boolean; error?: string; code?: string }>;
  updateClassNameAsAdmin: (
    classCode: string,
    newName: string
  ) => Promise<{ ok: boolean; error?: string }>;
  joinClassByCode: (rawCode: string) => Promise<{
    ok: boolean;
    error?: string;
    syncedTasks?: number;
    syncedSchedules?: number;
    className?: string;
  }>;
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
  }) => Promise<{
    ok: boolean;
    error?: string;
    code?: string;
    groupId?: string;
  }>;
  joinStudyGroupByCode: (rawCode: string) => Promise<{
    ok: boolean;
    error?: string;
    groupName?: string;
    groupId?: string;
    code?: string;
  }>;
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
  loginWithEmail: (email: string, password: string) => Promise<AuthResult>;
  registerWithEmail: (input: {
    name: string;
    email: string;
    password: string;
    major?: string;
    semester?: number;
  }) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  resetLocalPassword: (email: string, newPassword: string) => AuthResult;
  loginWithDemoAccount: () => AuthResult;
  loginWithGoogleOAuth: () => Promise<AuthResult>;
  loginWithGoogleSim: (
    input: { mode: "demo" } | { mode: "custom"; name: string; email: string }
  ) => AuthResult;
  loginWithWhatsAppSim: (input: {
    name: string;
    waNumber: string;
  }) => AuthResult;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo<TypedSupabaseClient | null>(() => {
    if (typeof window === "undefined" || !isSupabaseConfigured()) return null;
    return createSupabaseBrowserClient();
  }, []);

  const [hydrated, setHydrated] = useState(false);
  const [authMode, setAuthMode] = useState<"demo" | "cloud" | null>(null);
  const authModeRef = useRef<"demo" | "cloud" | null>(null);
  authModeRef.current = authMode;

  const [authErrorNotice, setAuthErrorNotice] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const [snowMode, setSnowModeState] = useState<SnowMode>("auto");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [timeFormat, setTimeFormatState] = useState<TimeFormat>("24h");
  const [language, setLanguageState] = useState<Language>("id");
  const [screen, setScreen] = useState<AppScreen>("splash");
  const screenRef = useRef<AppScreen>("splash");
  screenRef.current = screen;

  const [isReplayingSplash, setIsReplayingSplash] = useState(false);
  const [prefilledEmail, setPrefilledEmail] = useState("");
  const [activeTab, setActiveTabState] = useState<BottomTab>("home");
  const tabHistoryRef = useRef<BottomTab[]>(["home"]);

  const [users, setUsers] = useState<UserAccount[]>([DEMO_USER_ACCOUNT]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const currentUserRef = useRef<UserAccount | null>(null);
  currentUserRef.current = currentUser;

  const [introSeen, setIntroSeen] = useState(false);
  const [academicData, setAcademicData] = useState<UserAcademicData>(
    createEmptyAcademicData()
  );
  const [classRegistry, setClassRegistry] = useState<
    Record<string, SharedClassRecord>
  >({});
  const [groupRegistry, setGroupRegistry] = useState<
    Record<string, StudyGroup>
  >({});
  const classCodeToIdRef = useRef<Record<string, string>>({});
  const localClassRegistryRef = useRef<Record<string, SharedClassRecord>>({});
  const localGroupRegistryRef = useRef<Record<string, StudyGroup>>({});

  const [notifsLastReadAt, setNotifsLastReadAt] = useState<string | null>(null);
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const skipSplashRef = useRef(false);

  const isCloudAccount =
    authMode === "cloud" &&
    Boolean(currentUser && isUuid(currentUser.id));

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

    let meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = statusBarColor;
  }, [hydrated, screen, theme, activeTab]);

  const applyCloudSnapshot = useCallback(
    (
      snapshot: Awaited<ReturnType<typeof fetchCloudSnapshot>>,
      navigateToApp = false
    ) => {
      classCodeToIdRef.current = snapshot.classCodeToId;
      setAuthMode("cloud");
      authModeRef.current = "cloud";
      setCurrentUser(snapshot.account);
      currentUserRef.current = snapshot.account;
      setAcademicData(snapshot.academicData);
      setClassRegistry(snapshot.classRegistry);
      setGroupRegistry(snapshot.groupRegistry);
      setNotifsLastReadAt(snapshot.prefs.notifsLastReadAt);

      // Sync cloud preferences to UI & local cache
      setTheme(snapshot.prefs.theme);
      safeWriteJSON(STORAGE_KEYS.THEME, snapshot.prefs.theme);
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle(
          "dark",
          snapshot.prefs.theme === "dark"
        );
      }

      setSnowModeState(snapshot.prefs.snowMode);
      safeWriteJSON(STORAGE_KEYS.SNOW, snapshot.prefs.snowMode);

      setTimeFormatState(snapshot.prefs.timeFormat);
      safeWriteJSON(STORAGE_KEYS.TIME_FORMAT, snapshot.prefs.timeFormat);

      setLanguageState(snapshot.prefs.language);
      safeWriteJSON(STORAGE_KEYS.LANGUAGE, snapshot.prefs.language);
      if (typeof document !== "undefined") {
        document.documentElement.lang = snapshot.prefs.language;
      }

      if (snapshot.prefs.onboardingCompleted) {
        setIntroSeen(true);
        safeWriteJSON(STORAGE_KEYS.INTRO_SEEN, true);
      }

      if (navigateToApp) {
        setIntroSeen(true);
        safeWriteJSON(STORAGE_KEYS.INTRO_SEEN, true);
        setActiveTab("home");
        setScreen("app");
      }
    },
    [setActiveTab]
  );

  const refreshCloudData = useCallback(
    async (explicitUser?: User | null) => {
      if (!supabase) return null;
      let user = explicitUser;
      if (!user) {
        const { data } = await supabase.auth.getUser();
        user = data.user;
      }
      if (!user) return null;
      const snap = await fetchCloudSnapshot(supabase, user);
      applyCloudSnapshot(snap, false);
      return snap;
    },
    [supabase, applyCloudSnapshot]
  );

  // Hydrate local preferences, local demo data & Supabase Auth session on mount
  useEffect(() => {
    let cancelled = false;

    // 1. Inspect URL params from OAuth / Password Recovery redirects
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const authErr = url.searchParams.get("auth_error");
      const authFlag = url.searchParams.get("auth");
      if (authErr || authFlag) {
        skipSplashRef.current = true;
        if (authErr) setAuthErrorNotice(authErr);
        if (authFlag === "recovery") setRecoveryMode(true);
        url.searchParams.delete("auth_error");
        url.searchParams.delete("auth");
        window.history.replaceState({}, "", url.pathname + url.search);
      }
    }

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

    const demoKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${DEMO_USER_ID}`;
    if (!window.localStorage.getItem(demoKey)) {
      safeWriteJSON(demoKey, createDemoAcademicData());
    }

    const defaults = getDefaultClassRegistry();
    const storedRegistry = safeReadJSON<Record<string, SharedClassRecord>>(
      CLASS_REGISTRY_KEY,
      {}
    );
    const mergedRegistry: Record<string, SharedClassRecord> = {
      ...defaults,
      ...storedRegistry,
    };
    for (const key of Object.keys(defaults)) {
      if (!mergedRegistry[key]?.announcements) {
        mergedRegistry[key] = {
          ...mergedRegistry[key],
          announcements: defaults[key].announcements || [],
        };
      }
    }
    safeWriteJSON(CLASS_REGISTRY_KEY, mergedRegistry);
    localClassRegistryRef.current = mergedRegistry;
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
    localGroupRegistryRef.current = mergedGroups;
    setGroupRegistry(mergedGroups);

    const seen = safeReadJSON<boolean>(STORAGE_KEYS.INTRO_SEEN, false);
    setIntroSeen(seen);

    const hydrateAuth = async () => {
      const localSessionUserId = safeReadJSON<string | null>(
        STORAGE_KEYS.SESSION,
        null
      );

      // Local Sandbox mode (Demo Zidan or local simulated WA/Google account)
      if (localSessionUserId) {
        const found =
          storedUsers.find((u) => u.id === localSessionUserId) || null;
        if (found) {
          setAuthMode("demo");
          authModeRef.current = "demo";
          setCurrentUser(found);
          const data = safeReadJSON<UserAcademicData>(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${found.id}`,
            found.id === DEMO_USER_ID
              ? createDemoAcademicData()
              : createEmptyAcademicData()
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
                  demoById[g.id] && !g.code
                    ? {
                        ...demoById[g.id],
                        ...g,
                        code: demoById[g.id].code,
                        workspaceUrl:
                          g.workspaceUrl || demoById[g.id].workspaceUrl,
                        notes: g.notes || demoById[g.id].notes,
                        subtasks: g.subtasks || demoById[g.id].subtasks,
                        progress: g.subtasks
                          ? g.progress
                          : demoById[g.id].progress,
                      }
                    : g
                ),
              };
            }
          }
          if (data !== upgraded) {
            safeWriteJSON(
              STORAGE_KEYS.USER_DATA_PREFIX + found.id,
              upgraded
            );
          }
          setAcademicData(upgraded);
          const savedReadAt = safeReadJSON<string | null>(
            `${STORAGE_KEYS.NOTIFS_READ_PREFIX}${found.id}`,
            null
          );
          setNotifsLastReadAt(savedReadAt);
          setHydrated(true);
          return;
        }
      }

      // Check Supabase Cloud session
      if (supabase) {
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user && !cancelled) {
            const snap = await fetchCloudSnapshot(supabase, user);
            if (!cancelled) {
              applyCloudSnapshot(snap, false);
              if (skipSplashRef.current) {
                setScreen("app");
              }
            }
          } else if (skipSplashRef.current && !cancelled) {
            setScreen("login");
          }
        } catch {
          if (skipSplashRef.current && !cancelled) {
            setScreen("login");
          }
        }
      }

      if (!cancelled) {
        setHydrated(true);
      }
    };

    void hydrateAuth();

    return () => {
      cancelled = true;
    };
  }, [supabase, applyCloudSnapshot]);

  // Listen to Supabase Auth state transitions (OAuth redirect, Password Recovery, Token updates)
  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        setRecoveryMode(true);
        setScreen("login");
        return;
      }

      if (
        (event === "SIGNED_IN" || event === "USER_UPDATED") &&
        session?.user &&
        authModeRef.current !== "demo"
      ) {
        void fetchCloudSnapshot(supabase, session.user)
          .then((snap) => {
            const shouldEnterApp =
              screenRef.current === "login" ||
              screenRef.current === "register" ||
              skipSplashRef.current;
            applyCloudSnapshot(snap, shouldEnterApp);
          })
          .catch(() => {});
      }

      if (event === "SIGNED_OUT" && authModeRef.current === "cloud") {
        setAuthMode(null);
        authModeRef.current = null;
        setCurrentUser(null);
        setAcademicData(createEmptyAcademicData());
        setClassRegistry(localClassRegistryRef.current);
        setGroupRegistry(localGroupRegistryRef.current);
        setNotifsLastReadAt(null);
        if (screenRef.current === "app") {
          setScreen("login");
        }
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase, applyCloudSnapshot]);

  // Supabase Realtime cross-device synchronization when signed in with a Cloud account
  useEffect(() => {
    if (!supabase || !isCloudAccount || !currentUser?.id) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const scheduleRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void refreshCloudData();
      }, 320);
    };

    const tables = [
      "tasks",
      "task_user_status",
      "schedules",
      "academic_events",
      "classes",
      "class_members",
      "class_announcements",
      "study_groups",
      "study_group_members",
      "notifications",
      "profiles",
    ] as const;

    let channel = supabase.channel(`jadwalin-sync-${currentUser.id}`);
    for (const table of tables) {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        scheduleRefresh
      );
    }
    channel.subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [supabase, isCloudAccount, currentUser?.id, refreshCloudData]);

  const clearAuthErrorNotice = useCallback(() => setAuthErrorNotice(null), []);
  const dismissRecoveryMode = useCallback(() => setRecoveryMode(false), []);

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      setTheme(mode);
      safeWriteJSON(STORAGE_KEYS.THEME, mode);
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", mode === "dark");
      }
      if (supabase && authModeRef.current === "cloud" && currentUserRef.current) {
        void updateCloudUserPrefs(supabase, currentUserRef.current.id, {
          theme: mode,
        });
      }
    },
    [supabase]
  );

  const toggleTheme = useCallback(() => {
    setThemeMode(theme === "dark" ? "light" : "dark");
  }, [theme, setThemeMode]);

  const setSnowMode = useCallback(
    (mode: SnowMode) => {
      setSnowModeState(mode);
      safeWriteJSON(STORAGE_KEYS.SNOW, mode);
      if (supabase && authModeRef.current === "cloud" && currentUserRef.current) {
        void updateCloudUserPrefs(supabase, currentUserRef.current.id, {
          snowMode: mode,
        });
      }
    },
    [supabase]
  );

  const setTimeFormat = useCallback(
    (fmt: TimeFormat) => {
      setTimeFormatState(fmt);
      safeWriteJSON(STORAGE_KEYS.TIME_FORMAT, fmt);
      if (supabase && authModeRef.current === "cloud" && currentUserRef.current) {
        void updateCloudUserPrefs(supabase, currentUserRef.current.id, {
          timeFormat: fmt,
        });
      }
    },
    [supabase]
  );

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      safeWriteJSON(STORAGE_KEYS.LANGUAGE, lang);
      if (typeof document !== "undefined") {
        document.documentElement.lang = lang;
      }
      if (supabase && authModeRef.current === "cloud" && currentUserRef.current) {
        void updateCloudUserPrefs(supabase, currentUserRef.current.id, {
          language: lang,
        });
      }
    },
    [supabase]
  );

  const markIntroSeen = useCallback(() => {
    setIntroSeen(true);
    safeWriteJSON(STORAGE_KEYS.INTRO_SEEN, true);
    if (supabase && authModeRef.current === "cloud" && currentUserRef.current) {
      void updateCloudUserPrefs(supabase, currentUserRef.current.id, {
        onboardingCompleted: true,
      });
    }
  }, [supabase]);

  const completeSplash = useCallback(() => {
    setIsReplayingSplash(false);
    if (recoveryMode) {
      setScreen("login");
    } else if (currentUser) {
      setScreen("app");
    } else if (!introSeen) {
      setScreen("intro");
    } else {
      setScreen("login");
    }
  }, [currentUser, introSeen, recoveryMode]);

  const replaySplash = useCallback(() => {
    setIsReplayingSplash(true);
    setScreen("splash");
  }, []);

  useBackHandler(screen === "splash" && isReplayingSplash, completeSplash, 100);

  const activateLocalUserSession = useCallback(
    (user: UserAccount, isNewCleanAccount = false) => {
      setAuthMode("demo");
      authModeRef.current = "demo";
      setCurrentUser(user);
      currentUserRef.current = user;
      safeWriteJSON(STORAGE_KEYS.SESSION, user.id);

      setClassRegistry(localClassRegistryRef.current);
      setGroupRegistry(localGroupRegistryRef.current);

      const dataKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${user.id}`;
      let data: UserAcademicData;
      if (isNewCleanAccount) {
        data = createEmptyAcademicData();
        safeWriteJSON(dataKey, data);
      } else {
        data = safeReadJSON<UserAcademicData>(
          dataKey,
          user.id === DEMO_USER_ID
            ? createDemoAcademicData()
            : createEmptyAcademicData()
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
    },
    [setActiveTab]
  );

  const updateAcademicData = useCallback(
    (updater: (prev: UserAcademicData) => UserAcademicData) => {
      setAcademicData((prev) => {
        const rawNext = updater(prev);

        // In Cloud mode, ensure all newly added schedules & academic events receive valid UUIDs immediately
        if (
          supabase &&
          authModeRef.current === "cloud" &&
          currentUserRef.current &&
          isUuid(currentUserRef.current.id)
        ) {
          const uid = currentUserRef.current.id;
          const normalizedSchedules =
            rawNext.schedules === prev.schedules
              ? rawNext.schedules
              : rawNext.schedules.map((s) => {
                  if (isUuid(s.id)) return s;
                  const { id } = ensureEntityUuid(s.id);
                  return { ...s, id };
                });

          const normalizedEvents =
            rawNext.events === prev.events
              ? rawNext.events
              : rawNext.events.map((e) => {
                  if (isUuid(e.id)) return e;
                  const { id, externalUid } = ensureEntityUuid(e.id);
                  return {
                    ...e,
                    id,
                    externalUid: e.externalUid || externalUid,
                  };
                });

          const next: UserAcademicData = {
            ...rawNext,
            schedules: normalizedSchedules,
            events: normalizedEvents,
          };

          if (
            prev.schedules !== next.schedules ||
            prev.events !== next.events
          ) {
            void syncSchedulesAndEventsDiff({
              supabase,
              userId: uid,
              prevSchedules: prev.schedules,
              nextSchedules: next.schedules,
              prevEvents: prev.events,
              nextEvents: next.events,
              classCodeToId: classCodeToIdRef.current,
            }).catch(() => {
              void refreshCloudData();
            });
          }
          return next;
        }

        if (currentUserRef.current) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUserRef.current.id}`,
            rawNext
          );
        }
        return rawNext;
      });
    },
    [supabase, refreshCloudData]
  );

  const addTask = useCallback(
    (task: Omit<TaskItem, "id">) => {
      const id =
        authModeRef.current === "cloud"
          ? generateUuid()
          : `tsk_${Date.now().toString(36)}_${Math.random()
              .toString(36)
              .slice(2, 6)}`;
      const newTask: TaskItem = {
        ...task,
        createdAt: task.createdAt || new Date().toISOString(),
        id,
      };

      setAcademicData((prev) => {
        const next = { ...prev, tasks: [newTask, ...prev.tasks] };
        if (authModeRef.current !== "cloud" && currentUserRef.current) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUserRef.current.id}`,
            next
          );
        }
        return next;
      });

      if (
        supabase &&
        authModeRef.current === "cloud" &&
        currentUserRef.current
      ) {
        const classId = task.sourceClassCode
          ? classCodeToIdRef.current[task.sourceClassCode] || null
          : null;
        void insertCloudTask(
          supabase,
          currentUserRef.current.id,
          newTask,
          classId
        ).catch(() => {
          void refreshCloudData();
        });
      }
    },
    [supabase, refreshCloudData]
  );

  const updateTaskStatus = useCallback(
    (taskId: string, status: TaskStatus) => {
      const target = academicData.tasks.find((t) => t.id === taskId);
      setAcademicData((prev) => {
        const next = {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, status } : t
          ),
        };
        if (authModeRef.current !== "cloud" && currentUserRef.current) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUserRef.current.id}`,
            next
          );
        }
        return next;
      });

      if (
        supabase &&
        authModeRef.current === "cloud" &&
        currentUserRef.current &&
        target
      ) {
        const isClassTask = Boolean(target.sourceClassCode);
        const cls = target.sourceClassCode
          ? academicData.classes.find((c) => c.code === target.sourceClassCode)
          : undefined;
        void updateCloudTask(
          supabase,
          currentUserRef.current.id,
          target,
          { status },
          isClassTask,
          cls?.role === "admin"
        ).catch(() => {
          void refreshCloudData();
        });
      }
    },
    [academicData.tasks, academicData.classes, supabase, refreshCloudData]
  );

  const updateTask = useCallback(
    (taskId: string, patch: Partial<Omit<TaskItem, "id">>) => {
      const target = academicData.tasks.find((t) => t.id === taskId);
      setAcademicData((prev) => {
        const next = {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, ...patch } : t
          ),
        };
        if (authModeRef.current !== "cloud" && currentUserRef.current) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUserRef.current.id}`,
            next
          );
        }
        return next;
      });

      if (
        supabase &&
        authModeRef.current === "cloud" &&
        currentUserRef.current &&
        target
      ) {
        const isClassTask = Boolean(target.sourceClassCode);
        const cls = target.sourceClassCode
          ? academicData.classes.find((c) => c.code === target.sourceClassCode)
          : undefined;
        void updateCloudTask(
          supabase,
          currentUserRef.current.id,
          target,
          patch,
          isClassTask,
          cls?.role === "admin"
        ).catch(() => {
          void refreshCloudData();
        });
      }
    },
    [academicData.tasks, academicData.classes, supabase, refreshCloudData]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      setAcademicData((prev) => {
        const next = {
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== taskId),
        };
        if (authModeRef.current !== "cloud" && currentUserRef.current) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUserRef.current.id}`,
            next
          );
        }
        return next;
      });

      if (supabase && authModeRef.current === "cloud") {
        void deleteCloudTask(supabase, taskId).catch(() => {
          void refreshCloudData();
        });
      }
    },
    [supabase, refreshCloudData]
  );

  const addSchedule = useCallback(
    (schedule: Omit<ScheduleItem, "id">) => {
      const id =
        authModeRef.current === "cloud"
          ? generateUuid()
          : `sch_${Date.now().toString(36)}_${Math.random()
              .toString(36)
              .slice(2, 6)}`;
      const newSchedule: ScheduleItem = {
        ...schedule,
        id,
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
      function unique<T>(
        existing: T[],
        incoming: T[],
        key: (item: T) => string
      ) {
        const seen = new Set(existing.map(key));
        return incoming.filter((item) => {
          const value = key(item);
          if (seen.has(value)) return false;
          seen.add(value);
          return true;
        });
      }
      const events = unique(academicData.events, data.events, (e) =>
        JSON.stringify([e.title, e.startDate, e.endDate])
      );
      const schedules = unique(academicData.schedules, data.schedules, (s) =>
        JSON.stringify([
          s.course,
          s.date,
          s.day,
          s.startTime,
          s.endTime,
          s.exam,
          s.from,
          s.until,
        ])
      );
      const tasks = unique(academicData.tasks, data.tasks, (t) =>
        JSON.stringify([t.title, t.deadline, t.course])
      );
      const nowIso = new Date().toISOString();
      const isCloud = authModeRef.current === "cloud";

      const createdTasks: TaskItem[] = tasks.map((t, i) => ({
        ...t,
        createdAt: t.createdAt || nowIso,
        id: isCloud ? generateUuid() : `tsk_ics_${stamp}_${i}`,
      }));
      const createdSchedules: ScheduleItem[] = schedules.map((s, i) => ({
        ...s,
        id: isCloud ? generateUuid() : `sch_ics_${stamp}_${i}`,
      }));
      const createdEvents: AcademicEvent[] = events.map((e, i) => ({
        ...e,
        id: isCloud ? generateUuid() : `evt_ics_${stamp}_${i}`,
      }));

      setAcademicData((prev) => {
        const next: UserAcademicData = {
          ...prev,
          tasks: [...createdTasks, ...prev.tasks],
          events: [...prev.events, ...createdEvents],
          schedules: [...prev.schedules, ...createdSchedules].sort((a, b) =>
            a.startTime.localeCompare(b.startTime)
          ),
        };
        if (!isCloud && currentUserRef.current) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUserRef.current.id}`,
            next
          );
        }
        return next;
      });

      if (isCloud && supabase && currentUserRef.current) {
        const uid = currentUserRef.current.id;
        const ops: PromiseLike<unknown>[] = [];
        if (createdTasks.length > 0) {
          ops.push(
            supabase.from("tasks").insert(
              createdTasks.map((t) => ({
                id: t.id,
                user_id: uid,
                title: t.title,
                course_name: t.course || "Mata Kuliah Umum",
                description: t.description || null,
                due_at: t.deadline,
                elena_url: t.elenaUrl || null,
                status: "todo",
                source: "ics",
              }))
            )
          );
        }
        if (createdSchedules.length > 0) {
          ops.push(
            supabase
              .from("schedules")
              .insert(
                createdSchedules.map((s) =>
                  toScheduleInsertPayload(
                    uid,
                    s,
                    classCodeToIdRef.current,
                    "ics"
                  )
                )
              )
          );
        }
        if (createdEvents.length > 0) {
          ops.push(
            supabase
              .from("academic_events")
              .insert(
                createdEvents.map((e) => toEventInsertPayload(uid, e, "ics"))
              )
          );
        }
        if (ops.length > 0) {
          void Promise.all(ops).catch(() => {
            void refreshCloudData();
          });
        }
      }

      return {
        addedTasks: createdTasks.length,
        addedSchedules: createdSchedules.length + createdEvents.length,
      };
    },
    [academicData, supabase, refreshCloudData]
  );

  const updateCurrentUserProfile = useCallback(
    async (patch: {
      name?: string;
      major?: string;
      semester?: number;
      avatarUrl?: string | null;
      waNumber?: string;
      waReminderEnabled?: boolean;
      waReminderLeadTime?: WaReminderLeadTime;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }

      const prevUser = currentUser;
      const optimisticAvatar =
        patch.avatarUrl === null
          ? undefined
          : patch.avatarUrl !== undefined
          ? patch.avatarUrl
          : currentUser.avatarUrl;

      const optimisticUser: UserAccount = {
        ...currentUser,
        ...patch,
        avatarUrl: optimisticAvatar,
      };
      setCurrentUser(optimisticUser);

      if (authMode === "cloud" && supabase && isUuid(currentUser.id)) {
        try {
          const uploadedAvatarUrl = await updateCloudUserProfile(
            supabase,
            currentUser.id,
            patch
          );
          if (uploadedAvatarUrl !== undefined) {
            setCurrentUser((curr) =>
              curr
                ? { ...curr, avatarUrl: uploadedAvatarUrl || undefined }
                : curr
            );
          }
          return { ok: true };
        } catch (err) {
          setCurrentUser(prevUser);
          return {
            ok: false,
            error:
              err instanceof Error
                ? err.message
                : tr(
                    language,
                    "Gagal memperbarui profil ke cloud.",
                    "Failed to update cloud profile."
                  ),
          };
        }
      }

      setUsers((prev) => {
        const next = prev.map((u) =>
          u.id === optimisticUser.id ? optimisticUser : u
        );
        safeWriteJSON(STORAGE_KEYS.USERS, next);
        return next;
      });
      return { ok: true };
    },
    [currentUser, authMode, supabase, language]
  );

  const changePassword = useCallback(
    async (
      oldPassword: string,
      newPassword: string
    ): Promise<{ ok: boolean; error?: string }> => {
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

      if (authMode === "cloud" && supabase) {
        if (currentUser.authProvider === "email") {
          const { error: verifyErr } = await supabase.auth.signInWithPassword({
            email: currentUser.email,
            password: oldPassword,
          });
          if (verifyErr) {
            return {
              ok: false,
              error: tr(
                language,
                "Kata sandi lama belum sesuai.",
                "Current password does not match."
              ),
            };
          }
        }
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });
        if (error) {
          return { ok: false, error: error.message };
        }
        return { ok: true };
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
    [currentUser, authMode, supabase, language]
  );

  const changeEmail = useCallback(
    async (
      newEmail: string,
      currentPassword?: string
    ): Promise<{ ok: boolean; error?: string; notice?: string }> => {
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
      if (
        !normalized ||
        !normalized.includes("@") ||
        !normalized.includes(".")
      ) {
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

      if (authMode === "cloud" && supabase) {
        if (currentUser.authProvider === "email") {
          const { error: verifyErr } = await supabase.auth.signInWithPassword({
            email: currentUser.email,
            password: currentPassword || "",
          });
          if (verifyErr) {
            return {
              ok: false,
              error: tr(
                language,
                "Kata sandi saat ini belum sesuai.",
                "Current password does not match."
              ),
            };
          }
        }

        const redirectTo =
          typeof window !== "undefined"
            ? `${window.location.origin}/auth/callback`
            : undefined;
        const { data, error } = await supabase.auth.updateUser(
          { email: normalized },
          { emailRedirectTo: redirectTo }
        );
        if (error) {
          return { ok: false, error: error.message };
        }

        if (data.user?.email && normalizeEmail(data.user.email) === normalized) {
          setCurrentUser((prev) =>
            prev ? { ...prev, email: normalized } : prev
          );
          return {
            ok: true,
            notice: tr(
              language,
              "Alamat email berhasil diperbarui.",
              "Email address updated successfully."
            ),
          };
        }

        return {
          ok: true,
          notice: tr(
            language,
            "Tautan konfirmasi perubahan email telah dikirim ke alamat email barumu.",
            "A confirmation link has been sent to your new email address."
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
    [currentUser, authMode, supabase, users, language]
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
      const id = authMode === "cloud" ? generateUuid() : `fb_${Date.now().toString(36)}`;
      const entry: FeedbackEntry = {
        id,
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

      if (authMode === "cloud" && supabase && currentUser) {
        void insertCloudFeedback(supabase, currentUser.id, {
          id,
          message: trimmed,
          rating: normalized.rating,
          category: normalized.category,
          attachmentName: normalized.attachmentName,
        });
      }
    },
    [currentUser, authMode, supabase]
  );

  const markAllNotifsRead = useCallback(() => {
    const nowIso = new Date().toISOString();
    setNotifsLastReadAt(nowIso);
    if (currentUser) {
      safeWriteJSON(
        `${STORAGE_KEYS.NOTIFS_READ_PREFIX}${currentUser.id}`,
        nowIso
      );
      if (authMode === "cloud" && supabase && isUuid(currentUser.id)) {
        void updateCloudUserPrefs(supabase, currentUser.id, {
          notifsLastReadAt: nowIso,
        });
      }
    }
  }, [currentUser, authMode, supabase]);

  const persistRegistry = useCallback(
    (next: Record<string, SharedClassRecord>) => {
      localClassRegistryRef.current = next;
      setClassRegistry(next);
      safeWriteJSON(CLASS_REGISTRY_KEY, next);
    },
    []
  );

  const persistGroupRegistry = useCallback(
    (next: Record<string, StudyGroup>) => {
      localGroupRegistryRef.current = next;
      setGroupRegistry(next);
      safeWriteJSON(GROUP_REGISTRY_KEY, next);
    },
    []
  );

  const resetCurrentUserData = useCallback(async () => {
    if (!currentUser) return;

    if (authMode === "cloud" && supabase && isUuid(currentUser.id)) {
      await resetCloudAccountData(supabase, currentUser.id);
      setAcademicData(createEmptyAcademicData());
      setClassRegistry({});
      setGroupRegistry({});
      classCodeToIdRef.current = {};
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
      await refreshCloudData();
      return;
    }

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
    authMode,
    supabase,
    refreshCloudData,
    classRegistry,
    groupRegistry,
    academicData.classes,
    persistRegistry,
    persistGroupRegistry,
  ]);

  const deleteCurrentAccount = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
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

    if (authMode === "cloud" && supabase) {
      try {
        const res = await fetch("/api/account/delete", { method: "POST" });
        const json = (await res.json()) as {
          ok?: boolean;
          error?: string;
          errorEn?: string;
        };
        if (!res.ok || !json.ok) {
          return {
            ok: false,
            error:
              language === "en"
                ? json.errorEn || json.error || "Failed to delete account."
                : json.error || "Gagal menghapus akun.",
          };
        }

        const uid = currentUser.id;
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(
            `${STORAGE_KEYS.NOTIFS_READ_PREFIX}${uid}`
          );
          window.localStorage.removeItem(
            `${STORAGE_KEYS.ALIN_CHAT_PREFIX}${uid}`
          );
        }
        setAuthMode(null);
        authModeRef.current = null;
        setCurrentUser(null);
        setAcademicData(createEmptyAcademicData());
        setClassRegistry(localClassRegistryRef.current);
        setGroupRegistry(localGroupRegistryRef.current);
        setNotifsLastReadAt(null);
        setScreen("login");
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: tr(
            language,
            "Koneksi gagal saat menghapus akun. Coba lagi sebentar ya.",
            "Connection error while deleting account. Please try again."
          ),
        };
      }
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
        nextGroups[grp.code] = {
          ...nextGroups[grp.code],
          memberCount: nextCount,
        };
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

    setAuthMode(null);
    authModeRef.current = null;
    setCurrentUser(null);
    setAcademicData(createEmptyAcademicData());
    setNotifsLastReadAt(null);
    setScreen("login");
    return { ok: true };
  }, [
    currentUser,
    authMode,
    supabase,
    language,
    users,
    classRegistry,
    groupRegistry,
    academicData.classes,
    academicData.groups,
    persistRegistry,
    persistGroupRegistry,
  ]);

  /* ---------- Classes & Announcements ---------- */

  const createClassRoom = useCallback(
    async (input: {
      name: string;
      code: string;
    }): Promise<{ ok: boolean; error?: string; code?: string }> => {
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
      if (!name || code.length < 4 || code.length > 24) {
        return {
          ok: false,
          error: tr(
            language,
            "Nama kelas wajib diisi dan kode harus 4–24 karakter.",
            "Class name is required and code must be 4–24 characters."
          ),
        };
      }

      if (authMode === "cloud" && supabase && isUuid(currentUser.id)) {
        try {
          await createCloudClassRoom(supabase, currentUser.id, { name, code });
          await refreshCloudData();
          return { ok: true, code };
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          const isDuplicate =
            /duplicate|unique|23505/i.test(msg) || Boolean(classRegistry[code]);
          return {
            ok: false,
            error: isDuplicate
              ? tr(
                  language,
                  `Kode ${code} sudah dipakai. Pilih kode unik lain ya.`,
                  `Code ${code} is already taken. Please pick another unique code.`
                )
              : msg ||
                tr(
                  language,
                  "Gagal membuat kelas baru.",
                  "Failed to create class."
                ),
          };
        }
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
    [
      currentUser,
      authMode,
      supabase,
      refreshCloudData,
      language,
      classRegistry,
      persistRegistry,
      updateAcademicData,
    ]
  );

  const updateClassNameAsAdmin = useCallback(
    async (
      classCode: string,
      newName: string
    ): Promise<{ ok: boolean; error?: string }> => {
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

      if (authMode === "cloud" && supabase) {
        const classId = classCodeToIdRef.current[classCode];
        if (!classId) {
          return {
            ok: false,
            error: tr(
              language,
              "Kelas tidak ditemukan.",
              "Class not found."
            ),
          };
        }
        setAcademicData((prev) => ({
          ...prev,
          classes: prev.classes.map((c) =>
            c.code === classCode ? { ...c, name: trimmed } : c
          ),
        }));
        setClassRegistry((prev) => {
          const rec = prev[classCode];
          if (!rec) return prev;
          return {
            ...prev,
            [classCode]: {
              ...rec,
              name: trimmed,
              announcements: (rec.announcements || []).map((a) => ({
                ...a,
                className: trimmed,
              })),
            },
          };
        });
        try {
          await renameCloudClassRoom(supabase, classId, trimmed);
          return { ok: true };
        } catch (err) {
          await refreshCloudData();
          return {
            ok: false,
            error:
              err instanceof Error
                ? err.message
                : tr(language, "Gagal mengubah nama kelas.", "Failed to rename class."),
          };
        }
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
        const memberData = safeReadJSON<UserAcademicData | null>(
          memberKey,
          null
        );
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
    [
      language,
      authMode,
      supabase,
      refreshCloudData,
      classRegistry,
      users,
      currentUser,
      persistRegistry,
      updateAcademicData,
    ]
  );

  const joinClassByCode = useCallback(
    async (
      rawCode: string
    ): Promise<{
      ok: boolean;
      error?: string;
      syncedTasks?: number;
      syncedSchedules?: number;
      className?: string;
    }> => {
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
      if (!code) {
        return {
          ok: false,
          error: tr(
            language,
            "Masukkan kode kelas terlebih dahulu.",
            "Please enter a class code."
          ),
        };
      }

      if (academicData.classes.some((c) => c.code === code)) {
        const existing = academicData.classes.find((c) => c.code === code)!;
        return {
          ok: false,
          error: tr(
            language,
            `Kamu sudah tergabung di kelas ${existing.name} (${code}).`,
            `You have already joined ${existing.name} (${code}).`
          ),
        };
      }

      if (authMode === "cloud" && supabase) {
        try {
          const joined = await joinCloudClassByCode(supabase, code);
          const snap = await refreshCloudData();
          const syncedTasks =
            snap?.academicData.tasks.filter((t) => t.sourceClassCode === joined.code)
              .length || 0;
          const syncedSchedules =
            snap?.academicData.schedules.filter(
              (s) => s.sourceClassCode === joined.code
            ).length || 0;
          return {
            ok: true,
            className: joined.name,
            syncedTasks,
            syncedSchedules,
          };
        } catch {
          return {
            ok: false,
            error: tr(
              language,
              `Kode kelas "${code}" belum ditemukan di Supabase Cloud. Pastikan Admin Kelas sudah membuat kode tersebut.`,
              `Class code "${code}" was not found in Supabase Cloud. Make sure your Class Admin has created it.`
            ),
          };
        }
      }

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

      const updatedRecord: SharedClassRecord = {
        ...record,
        memberCount: record.memberCount + 1,
      };
      persistRegistry({ ...classRegistry, [code]: updatedRecord });

      const stamp = Date.now().toString(36);
      const nowIso = new Date().toISOString();
      const newTasks: TaskItem[] = record.tasks.map(({ notes, ...t }, i) => ({
        ...t,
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
    [
      currentUser,
      authMode,
      supabase,
      refreshCloudData,
      language,
      classRegistry,
      academicData.classes,
      persistRegistry,
      updateAcademicData,
    ]
  );

  const leaveClassRoom = useCallback(
    (classCode: string) => {
      if (authMode === "cloud" && supabase && currentUser) {
        const classId = classCodeToIdRef.current[classCode];
        setAcademicData((prev) => ({
          ...prev,
          classes: prev.classes.filter((c) => c.code !== classCode),
          tasks: prev.tasks.filter((t) => t.sourceClassCode !== classCode),
          schedules: prev.schedules.filter(
            (s) => s.sourceClassCode !== classCode
          ),
        }));
        setClassRegistry((prev) => {
          const next = { ...prev };
          delete next[classCode];
          return next;
        });
        if (classId) {
          void leaveCloudClassRoom(supabase, currentUser.id, classId).then(() =>
            refreshCloudData()
          );
        }
        return;
      }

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
    [
      authMode,
      supabase,
      currentUser,
      refreshCloudData,
      classRegistry,
      persistRegistry,
      updateAcademicData,
    ]
  );

  const addClassTaskAsAdmin = useCallback(
    (
      classCode: string,
      task: Omit<TaskItem, "id" | "status" | "sourceClassCode" | "notes">
    ) => {
      const nowIso = new Date().toISOString();

      if (authMode === "cloud" && supabase && currentUser) {
        const classId = classCodeToIdRef.current[classCode];
        if (!classId) return;
        const id = generateUuid();
        const created: TaskItem = {
          ...task,
          id,
          sharedSyncId: id,
          sourceClassCode: classCode,
          status: "belum_mulai",
          createdAt: nowIso,
        };
        setAcademicData((prev) => ({
          ...prev,
          tasks: [created, ...prev.tasks],
        }));
        void insertCloudTask(
          supabase,
          currentUser.id,
          created,
          classId,
          "class"
        ).catch(() => {
          void refreshCloudData();
        });
        return;
      }

      const sharedSyncId =
        task.sharedSyncId ||
        `sync_tsk_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 5)}`;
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

      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(
          memberKey,
          null
        );
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          const syncedTask: TaskItem = {
            ...task,
            sharedSyncId,
            createdAt: nowIso,
            id: `tsk_cls_${classCode}_${Date.now().toString(36)}_${u.id.slice(
              -4
            )}`,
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
    [
      authMode,
      supabase,
      currentUser,
      refreshCloudData,
      classRegistry,
      users,
      persistRegistry,
      addTask,
    ]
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

      if (authMode === "cloud" && supabase && currentUser) {
        setAcademicData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, ...patch } : t
          ),
        }));
        void updateCloudTask(
          supabase,
          currentUser.id,
          target,
          patch,
          true,
          true
        ).catch(() => {
          void refreshCloudData();
        });
        return;
      }

      const matchesShared = (
        item: Pick<
          TaskItem,
          "sharedSyncId" | "title" | "course" | "sourceClassCode"
        >
      ) =>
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
        const memberData = safeReadJSON<UserAcademicData | null>(
          memberKey,
          null
        );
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
    [
      academicData.tasks,
      authMode,
      supabase,
      currentUser,
      refreshCloudData,
      classRegistry,
      users,
      persistRegistry,
      updateAcademicData,
    ]
  );

  const deleteClassTaskAsAdmin = useCallback(
    (classCode: string, taskId: string) => {
      const target = academicData.tasks.find((t) => t.id === taskId);
      if (!target) return;

      if (authMode === "cloud" && supabase) {
        setAcademicData((prev) => ({
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== taskId),
        }));
        void deleteCloudTask(supabase, taskId).catch(() => {
          void refreshCloudData();
        });
        return;
      }

      const matchesShared = (
        item: Pick<
          TaskItem,
          "sharedSyncId" | "title" | "course" | "sourceClassCode"
        >
      ) =>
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
        const memberData = safeReadJSON<UserAcademicData | null>(
          memberKey,
          null
        );
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          safeWriteJSON(memberKey, {
            ...memberData,
            tasks: memberData.tasks.filter((t) => !matchesShared(t)),
          });
        }
      }
    },
    [
      academicData.tasks,
      authMode,
      supabase,
      refreshCloudData,
      classRegistry,
      users,
      currentUser,
      persistRegistry,
      updateAcademicData,
    ]
  );

  const addClassScheduleAsAdmin = useCallback(
    (
      classCode: string,
      schedule: Omit<ScheduleItem, "id" | "sourceClassCode">
    ) => {
      if (authMode === "cloud" && supabase && currentUser) {
        const classId = classCodeToIdRef.current[classCode];
        if (!classId) return;
        const id = generateUuid();
        const created: ScheduleItem = {
          ...schedule,
          id,
          sharedSyncId: id,
          sourceClassCode: classCode,
        };
        setAcademicData((prev) => ({
          ...prev,
          schedules: [...prev.schedules, created].sort((a, b) =>
            a.startTime.localeCompare(b.startTime)
          ),
        }));
        void supabase
          .from("schedules")
          .insert(
            toScheduleInsertPayload(
              currentUser.id,
              created,
              classCodeToIdRef.current,
              "class"
            )
          )
          .then(({ error }) => {
            if (error) void refreshCloudData();
          });
        return;
      }

      const sharedSyncId =
        schedule.sharedSyncId ||
        `sync_sch_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 5)}`;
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

      for (const u of users) {
        if (u.id === currentUser?.id) continue;
        const memberKey = `${STORAGE_KEYS.USER_DATA_PREFIX}${u.id}`;
        const memberData = safeReadJSON<UserAcademicData | null>(
          memberKey,
          null
        );
        if (memberData?.classes?.some((c) => c.code === classCode)) {
          const syncedSchedule: ScheduleItem = {
            ...schedule,
            sharedSyncId,
            id: `sch_cls_${classCode}_${Date.now().toString(36)}_${u.id.slice(
              -4
            )}`,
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
    [
      authMode,
      supabase,
      currentUser,
      refreshCloudData,
      classRegistry,
      users,
      persistRegistry,
      addSchedule,
    ]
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

      if (authMode === "cloud" && supabase) {
        setAcademicData((prev) => ({
          ...prev,
          schedules: prev.schedules
            .map((s) => (s.id === scheduleId ? { ...s, ...patch } : s))
            .sort((a, b) => a.startTime.localeCompare(b.startTime)),
        }));
        void updateCloudClassSchedule(supabase, scheduleId, patch).catch(() => {
          void refreshCloudData();
        });
        return;
      }

      const matchesShared = (
        item: Pick<
          ScheduleItem,
          "sharedSyncId" | "course" | "day" | "startTime" | "sourceClassCode"
        >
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
        const memberData = safeReadJSON<UserAcademicData | null>(
          memberKey,
          null
        );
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
      authMode,
      supabase,
      refreshCloudData,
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

      if (authMode === "cloud" && supabase) {
        setAcademicData((prev) => ({
          ...prev,
          schedules: prev.schedules.filter((s) => s.id !== scheduleId),
        }));
        void deleteCloudSchedule(supabase, scheduleId).catch(() => {
          void refreshCloudData();
        });
        return;
      }

      const matchesShared = (
        item: Pick<
          ScheduleItem,
          "sharedSyncId" | "course" | "day" | "startTime" | "sourceClassCode"
        >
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
        const memberData = safeReadJSON<UserAcademicData | null>(
          memberKey,
          null
        );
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
      authMode,
      supabase,
      refreshCloudData,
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

      const id =
        authMode === "cloud"
          ? generateUuid()
          : `ann_${Date.now().toString(36)}`;
      const newAnn: ClassAnnouncement = {
        id,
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

      if (authMode === "cloud" && supabase) {
        setClassRegistry((prev) => ({ ...prev, [classCode]: nextRecord }));
        const classId = classCodeToIdRef.current[classCode];
        if (classId) {
          void insertCloudAnnouncement(
            supabase,
            currentUser.id,
            classId,
            currentUser.name,
            {
              id,
              title: newAnn.title,
              message: newAnn.message,
              priority: newAnn.priority,
            }
          ).catch(() => {
            void refreshCloudData();
          });
        }
        return;
      }

      persistRegistry({ ...classRegistry, [classCode]: nextRecord });
    },
    [
      classRegistry,
      currentUser,
      authMode,
      supabase,
      refreshCloudData,
      persistRegistry,
    ]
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

      if (authMode === "cloud" && supabase) {
        setClassRegistry((prev) => ({ ...prev, [classCode]: nextRecord }));
        void updateCloudAnnouncement(supabase, announcementId, {
          title: patch.title.trim(),
          message: patch.message.trim(),
          priority: patch.priority,
        }).catch(() => {
          void refreshCloudData();
        });
        return;
      }

      persistRegistry({ ...classRegistry, [classCode]: nextRecord });
    },
    [classRegistry, authMode, supabase, refreshCloudData, persistRegistry]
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

      if (authMode === "cloud" && supabase) {
        setClassRegistry((prev) => ({ ...prev, [classCode]: nextRecord }));
        void deleteCloudAnnouncement(supabase, announcementId).catch(() => {
          void refreshCloudData();
        });
        return;
      }

      persistRegistry({ ...classRegistry, [classCode]: nextRecord });
    },
    [classRegistry, authMode, supabase, refreshCloudData, persistRegistry]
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
    const hasUnreadExam = academicData.schedules.some((s) =>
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

  /* ---------- Study Groups ---------- */

  const computeProgressFromSubtasks = (
    subtasks: StudyGroupSubtask[] | undefined,
    fallback: number
  ) => {
    if (!subtasks || subtasks.length === 0) return fallback;
    const doneCount = subtasks.filter((s) => s.done).length;
    return Math.round((doneCount / subtasks.length) * 100);
  };

  const syncSharedGroupLocal = useCallback(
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
        const memberData = safeReadJSON<UserAcademicData | null>(
          memberKey,
          null
        );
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
    async (input: {
      name: string;
      course: string;
      memberCount: number;
      code?: string;
      workspaceUrl?: string;
      notes?: string;
    }): Promise<{
      ok: boolean;
      error?: string;
      code?: string;
      groupId?: string;
    }> => {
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
      if (code && (code.length < 4 || code.length > 24)) {
        return {
          ok: false,
          error: tr(
            language,
            "Kode kelompok harus 4–24 karakter.",
            "Group code must be 4–24 characters."
          ),
        };
      }
      if (!code) {
        const prefix =
          course
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 4) || "TIM";
        const suffix = Math.floor(100 + Math.random() * 900);
        code = `GRP-${prefix}${suffix}`;
        while (groupRegistry[code]) {
          code = `GRP-${prefix}${Math.floor(100 + Math.random() * 900)}`;
        }
      }

      if (authMode === "cloud" && supabase && currentUser) {
        const groupId = generateUuid();
        try {
          await createCloudStudyGroup(supabase, currentUser.id, {
            id: groupId,
            name,
            course,
            code,
            memberCount: Math.max(2, input.memberCount),
            workspaceUrl: input.workspaceUrl?.trim() || undefined,
            notes: input.notes?.trim() || undefined,
          });
          await refreshCloudData();
          return { ok: true, code, groupId };
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          const isDup = /duplicate|unique|23505/i.test(msg);
          return {
            ok: false,
            error: isDup
              ? tr(
                  language,
                  `Kode kelompok ${code} sudah dipakai. Pilih kode lain ya.`,
                  `Group code ${code} is already taken. Please pick another code.`
                )
              : msg ||
                tr(
                  language,
                  "Gagal membuat kelompok.",
                  "Failed to create study group."
                ),
          };
        }
      }

      if (groupRegistry[code]) {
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
    [
      currentUser,
      authMode,
      supabase,
      refreshCloudData,
      language,
      groupRegistry,
      persistGroupRegistry,
      updateAcademicData,
    ]
  );

  const joinStudyGroupByCode = useCallback(
    async (
      rawCode: string
    ): Promise<{
      ok: boolean;
      error?: string;
      groupName?: string;
      groupId?: string;
      code?: string;
    }> => {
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
      if (!code) {
        return {
          ok: false,
          error: tr(
            language,
            "Masukkan kode kelompok terlebih dahulu.",
            "Please enter a group code."
          ),
        };
      }

      if (academicData.groups.some((g) => g.code === code)) {
        const existing = academicData.groups.find((g) => g.code === code)!;
        return {
          ok: false,
          error: tr(
            language,
            `Kamu sudah tergabung di ${existing.name} (${code}).`,
            `You have already joined ${existing.name} (${code}).`
          ),
        };
      }

      if (authMode === "cloud" && supabase) {
        try {
          const joined = await joinCloudStudyGroupByCode(supabase, code);
          await refreshCloudData();
          return {
            ok: true,
            groupName: joined.name,
            groupId: joined.id,
            code: joined.invite_code || code,
          };
        } catch {
          return {
            ok: false,
            error: tr(
              language,
              `Kode kelompok "${code}" belum ditemukan di Supabase Cloud.`,
              `Group code "${code}" was not found in Supabase Cloud.`
            ),
          };
        }
      }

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

      const joined: StudyGroup = {
        ...record,
        id: `grp_join_${Date.now().toString(36)}`,
        code,
        memberCount: record.memberCount + 1,
      };
      syncSharedGroupLocal(joined);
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
    [
      currentUser,
      authMode,
      supabase,
      refreshCloudData,
      language,
      groupRegistry,
      academicData.groups,
      syncSharedGroupLocal,
      updateAcademicData,
    ]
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
      setAcademicData((prev) => {
        const next = {
          ...prev,
          groups: prev.groups.map((g) => {
            if (g.id !== groupId) return g;
            const updated: StudyGroup = {
              ...g,
              name:
                patch.name !== undefined
                  ? patch.name.trim() || g.name
                  : g.name,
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
            synced = updated;
            return updated;
          }),
        };
        if (authMode !== "cloud" && currentUser) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUser.id}`,
            next
          );
        }
        return next;
      });

      if (authMode === "cloud" && supabase && synced) {
        const s = synced as StudyGroup;
        void updateCloudStudyGroup(supabase, groupId, {
          name: s.name,
          course: s.course,
          memberCount: s.memberCount,
          workspaceUrl: s.workspaceUrl || null,
          notes: s.notes || null,
        }).catch(() => {
          void refreshCloudData();
        });
        return;
      }
      if (synced) syncSharedGroupLocal(synced);
    },
    [authMode, supabase, currentUser, refreshCloudData, syncSharedGroupLocal]
  );

  const addStudyGroupSubtask = useCallback(
    (groupId: string, input: { title: string; assignee?: string }) => {
      const title = input.title.trim();
      if (!title) return;
      let synced: StudyGroup | null = null;
      const newSubtask: StudyGroupSubtask = {
        id: `sub_${Date.now().toString(36)}_${Math.random()
          .toString(36)
          .slice(2, 5)}`,
        title,
        assignee: input.assignee?.trim() || undefined,
        done: false,
      };

      setAcademicData((prev) => {
        const next = {
          ...prev,
          groups: prev.groups.map((g) => {
            if (g.id !== groupId) return g;
            const subtasks = [...(g.subtasks || []), newSubtask];
            const updated: StudyGroup = {
              ...g,
              subtasks,
              progress: computeProgressFromSubtasks(subtasks, g.progress),
            };
            synced = updated;
            return updated;
          }),
        };
        if (authMode !== "cloud" && currentUser) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUser.id}`,
            next
          );
        }
        return next;
      });

      if (authMode === "cloud" && supabase && synced) {
        const s = synced as StudyGroup;
        void updateCloudStudyGroup(supabase, groupId, {
          subtasks: s.subtasks || [],
          progress: s.progress,
        }).catch(() => {
          void refreshCloudData();
        });
        return;
      }
      if (synced) syncSharedGroupLocal(synced);
    },
    [authMode, supabase, currentUser, refreshCloudData, syncSharedGroupLocal]
  );

  const toggleStudyGroupSubtask = useCallback(
    (groupId: string, subtaskId: string) => {
      let synced: StudyGroup | null = null;
      setAcademicData((prev) => {
        const next = {
          ...prev,
          groups: prev.groups.map((g) => {
            if (g.id !== groupId) return g;
            const subtasks = (g.subtasks || []).map((s) =>
              s.id === subtaskId ? { ...s, done: !s.done } : s
            );
            const updated: StudyGroup = {
              ...g,
              subtasks,
              progress: computeProgressFromSubtasks(subtasks, g.progress),
            };
            synced = updated;
            return updated;
          }),
        };
        if (authMode !== "cloud" && currentUser) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUser.id}`,
            next
          );
        }
        return next;
      });

      if (authMode === "cloud" && supabase && synced) {
        const s = synced as StudyGroup;
        void updateCloudStudyGroup(supabase, groupId, {
          subtasks: s.subtasks || [],
          progress: s.progress,
        }).catch(() => {
          void refreshCloudData();
        });
        return;
      }
      if (synced) syncSharedGroupLocal(synced);
    },
    [authMode, supabase, currentUser, refreshCloudData, syncSharedGroupLocal]
  );

  const deleteStudyGroupSubtask = useCallback(
    (groupId: string, subtaskId: string) => {
      let synced: StudyGroup | null = null;
      setAcademicData((prev) => {
        const next = {
          ...prev,
          groups: prev.groups.map((g) => {
            if (g.id !== groupId) return g;
            const subtasks = (g.subtasks || []).filter(
              (s) => s.id !== subtaskId
            );
            const updated: StudyGroup = {
              ...g,
              subtasks,
              progress: computeProgressFromSubtasks(subtasks, g.progress),
            };
            synced = updated;
            return updated;
          }),
        };
        if (authMode !== "cloud" && currentUser) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUser.id}`,
            next
          );
        }
        return next;
      });

      if (authMode === "cloud" && supabase && synced) {
        const s = synced as StudyGroup;
        void updateCloudStudyGroup(supabase, groupId, {
          subtasks: s.subtasks || [],
          progress: s.progress,
        }).catch(() => {
          void refreshCloudData();
        });
        return;
      }
      if (synced) syncSharedGroupLocal(synced);
    },
    [authMode, supabase, currentUser, refreshCloudData, syncSharedGroupLocal]
  );

  const updateStudyGroupProgress = useCallback(
    (groupId: string, progress: number) => {
      let synced: StudyGroup | null = null;
      const clamped = Math.max(0, Math.min(100, progress));
      setAcademicData((prev) => {
        const next = {
          ...prev,
          groups: prev.groups.map((g) => {
            if (g.id !== groupId) return g;
            const updated: StudyGroup = { ...g, progress: clamped };
            synced = updated;
            return updated;
          }),
        };
        if (authMode !== "cloud" && currentUser) {
          safeWriteJSON(
            `${STORAGE_KEYS.USER_DATA_PREFIX}${currentUser.id}`,
            next
          );
        }
        return next;
      });

      if (authMode === "cloud" && supabase) {
        void updateCloudStudyGroup(supabase, groupId, {
          progress: clamped,
        }).catch(() => {
          void refreshCloudData();
        });
        return;
      }
      if (synced) syncSharedGroupLocal(synced);
    },
    [authMode, supabase, currentUser, refreshCloudData, syncSharedGroupLocal]
  );

  const deleteStudyGroup = useCallback(
    (groupId: string) => {
      if (authMode === "cloud" && supabase && currentUser) {
        setAcademicData((prev) => ({
          ...prev,
          groups: prev.groups.filter((g) => g.id !== groupId),
        }));
        void deleteOrLeaveCloudStudyGroup(
          supabase,
          currentUser.id,
          groupId
        ).then(() => refreshCloudData());
        return;
      }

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
    [
      authMode,
      supabase,
      currentUser,
      refreshCloudData,
      academicData.groups,
      groupRegistry,
      persistGroupRegistry,
      updateAcademicData,
    ]
  );

  /* ---------- Authentication (Hybrid Demo Sandbox + Supabase Cloud) ---------- */

  const checkEmailExists = useCallback((email: string) => {
    const normalized = normalizeEmail(email);
    return normalized === normalizeEmail(DEMO_USER_ACCOUNT.email);
  }, []);

  const loginWithDemoAccount = useCallback((): AuthResult => {
    if (supabase && authModeRef.current === "cloud") {
      void supabase.auth.signOut({ scope: "local" }).catch(() => {});
    }
    const demo =
      users.find((u) => u.id === DEMO_USER_ID) || DEMO_USER_ACCOUNT;
    markIntroSeen();
    activateLocalUserSession(demo, false);
    return { ok: true };
  }, [supabase, users, markIntroSeen, activateLocalUserSession]);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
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

      // 1. Check Exhibition Demo Account (Zidan) first -> runs in safe Local Sandbox!
      if (
        normalized === normalizeEmail(DEMO_USER_ACCOUNT.email) ||
        normalized === "zidan"
      ) {
        const demo =
          users.find((u) => u.id === DEMO_USER_ID) || DEMO_USER_ACCOUNT;
        if (demo.passwordHash !== hashPasswordLocal(password)) {
          return {
            ok: false,
            code: "WRONG_PASSWORD",
            error: tr(
              language,
              "Kata sandi akun Demo adalah demo123.",
              "The Demo account password is demo123."
            ),
          };
        }
        return loginWithDemoAccount();
      }

      // 2. Supabase Cloud Authentication
      if (supabase) {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(STORAGE_KEYS.SESSION);
        }
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalized,
          password,
        });

        if (error || !data.user) {
          const msg = (error?.message || "").toLowerCase();
          if (msg.includes("email not confirmed")) {
            return {
              ok: false,
              code: "EMAIL_CONFIRM_REQUIRED",
              error: tr(
                language,
                "Email belum diverifikasi. Silakan cek kotak masuk emailmu dan klik tautan aktivasi.",
                "Email is not verified yet. Please check your inbox and click the confirmation link."
              ),
            };
          }
          return {
            ok: false,
            code: "WRONG_PASSWORD",
            error: tr(
              language,
              "Email atau kata sandi belum sesuai, atau akun belum terdaftar.",
              "Incorrect email or password, or account is not registered yet."
            ),
          };
        }

        const snap = await fetchCloudSnapshot(supabase, data.user);
        applyCloudSnapshot(snap, true);
        return { ok: true };
      }

      // Fallback if Supabase env is absent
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
            "Email belum terdaftar. Yuk buat akun baru dulu!",
            "This email isn't registered yet. Let's create a new account!"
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
      activateLocalUserSession(found, false);
      return { ok: true };
    },
    [
      language,
      users,
      loginWithDemoAccount,
      supabase,
      applyCloudSnapshot,
      activateLocalUserSession,
    ]
  );

  const registerWithEmail = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      major?: string;
      semester?: number;
    }): Promise<AuthResult> => {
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
      if (normalized === normalizeEmail(DEMO_USER_ACCOUNT.email)) {
        return {
          ok: false,
          code: "EMAIL_EXISTS",
          error: tr(
            language,
            "Email ini digunakan untuk Akun Demo Pameran. Yuk langsung masuk!",
            "This email belongs to the Exhibition Demo Account. Log in directly!"
          ),
        };
      }

      const major = input.major?.trim() || "Bisnis Digital";
      const semester = input.semester || 3;

      if (supabase) {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(STORAGE_KEYS.SESSION);
        }
        const redirectTo =
          typeof window !== "undefined"
            ? `${window.location.origin}/auth/callback`
            : undefined;

        const { data, error } = await supabase.auth.signUp({
          email: normalized,
          password: input.password,
          options: {
            emailRedirectTo: redirectTo,
            data: {
              full_name: name,
              major,
              semester,
              privacy_accepted: true,
            },
          },
        });

        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes("already registered") || msg.includes("exists")) {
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
          return { ok: false, error: error.message };
        }

        // Supabase returns empty identities array when email already exists and obfuscation is on
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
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

        if (data.session && data.user) {
          await updateCloudUserPrefs(supabase, data.user.id, {
            onboardingCompleted: true,
          });
          const snap = await fetchCloudSnapshot(supabase, data.user);
          applyCloudSnapshot(snap, true);
          return { ok: true };
        }

        // Email confirmation is enabled on Supabase project
        setPrefilledEmail(normalized);
        return {
          ok: false,
          code: "EMAIL_CONFIRM_REQUIRED",
          notice: tr(
            language,
            "Akun berhasil dibuat! Silakan cek kotak masuk emailmu dan klik tautan verifikasi untuk mulai masuk.",
            "Account created! Please check your email inbox and click the verification link to sign in."
          ),
        };
      }

      // Local fallback when Supabase env is absent
      const newUser: UserAccount = {
        id: `usr_${Date.now().toString(36)}`,
        name,
        email: normalized,
        major,
        semester,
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
      activateLocalUserSession(newUser, true);
      return { ok: true };
    },
    [
      language,
      supabase,
      applyCloudSnapshot,
      users,
      markIntroSeen,
      activateLocalUserSession,
    ]
  );

  const loginWithGoogleOAuth = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) {
      return {
        ok: false,
        error: tr(
          language,
          "Konfigurasi Supabase belum aktif.",
          "Supabase is not configured."
        ),
      };
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
    safeWriteJSON(STORAGE_KEYS.INTRO_SEEN, true);
    const redirectTo =
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback`
        : undefined;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          access_type: "offline",
          prompt: "select_account",
        },
      },
    });

    if (error) {
      return {
        ok: false,
        error: error.message,
      };
    }
    return { ok: true };
  }, [supabase, language]);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<AuthResult> => {
      const normalized = normalizeEmail(email);
      if (!normalized || !normalized.includes("@")) {
        return {
          ok: false,
          code: "INVALID_INPUT",
          error: tr(
            language,
            "Masukkan alamat email yang valid.",
            "Please enter a valid email address."
          ),
        };
      }
      if (normalized === normalizeEmail(DEMO_USER_ACCOUNT.email)) {
        return {
          ok: true,
          notice: tr(
            language,
            "Akun Demo Pameran (Zidan) selalu memakai kata sandi: demo123",
            "The Exhibition Demo Account (Zidan) always uses password: demo123"
          ),
        };
      }
      if (!supabase) {
        return {
          ok: false,
          error: tr(
            language,
            "Layanan reset email cloud belum terhubung.",
            "Cloud password reset service is not connected."
          ),
        };
      }

      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}/auth/callback?type=recovery`
          : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
        redirectTo,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      return {
        ok: true,
        notice: tr(
          language,
          "Tautan atur ulang kata sandi telah dikirim ke emailmu. Silakan cek kotak masuk atau folder spam.",
          "Password reset link sent to your email. Please check your inbox or spam folder."
        ),
      };
    },
    [supabase, language]
  );

  const completePasswordRecovery = useCallback(
    async (newPassword: string): Promise<AuthResult> => {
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
      if (!supabase) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }

      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error || !data.user) {
        return {
          ok: false,
          error:
            error?.message ||
            tr(
              language,
              "Gagal menyimpan kata sandi baru.",
              "Failed to save new password."
            ),
        };
      }

      setRecoveryMode(false);
      const snap = await fetchCloudSnapshot(supabase, data.user);
      applyCloudSnapshot(snap, true);
      return { ok: true };
    },
    [supabase, language, applyCloudSnapshot]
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
    (
      input:
        | { mode: "demo" }
        | { mode: "custom"; name: string; email: string }
    ): AuthResult => {
      if (input.mode === "demo") {
        return loginWithDemoAccount();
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
        activateLocalUserSession(existing, false);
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
      activateLocalUserSession(newUser, true);
      return { ok: true };
    },
    [
      loginWithDemoAccount,
      users,
      language,
      markIntroSeen,
      activateLocalUserSession,
    ]
  );

  const loginWithWhatsAppSim = useCallback(
    (input: { name: string; waNumber: string }): AuthResult => {
      if (supabase && authModeRef.current === "cloud") {
        void supabase.auth.signOut({ scope: "local" }).catch(() => {});
      }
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
        activateLocalUserSession(existing, false);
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
        waReminderEnabled: true,
        privacyAccepted: true,
        createdAt: new Date().toISOString(),
      };
      const nextUsers = [...users, newUser];
      setUsers(nextUsers);
      safeWriteJSON(STORAGE_KEYS.USERS, nextUsers);
      markIntroSeen();
      activateLocalUserSession(newUser, true);
      return { ok: true };
    },
    [supabase, users, language, markIntroSeen, activateLocalUserSession]
  );

  const logout = useCallback(async () => {
    if (supabase && authModeRef.current === "cloud") {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
    setAuthMode(null);
    authModeRef.current = null;
    setCurrentUser(null);
    setAcademicData(createEmptyAcademicData());
    setClassRegistry(localClassRegistryRef.current);
    setGroupRegistry(localGroupRegistryRef.current);
    setNotifsLastReadAt(null);
    setScreen("login");
  }, [supabase]);

  return (
    <AppContext.Provider
      value={{
        hydrated,
        authMode,
        isCloudAccount,
        authErrorNotice,
        clearAuthErrorNotice,
        recoveryMode,
        dismissRecoveryMode,
        completePasswordRecovery,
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
        requestPasswordReset,
        resetLocalPassword,
        loginWithDemoAccount,
        loginWithGoogleOAuth,
        loginWithGoogleSim,
        loginWithWhatsAppSim,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside <AppProvider>");
  }
  return ctx;
}
