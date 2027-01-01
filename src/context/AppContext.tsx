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
import { MotionConfig } from "framer-motion";
import { localDate, reminderDate, shift } from "@/lib/schedule";
import { setSoundEngineEnabled } from "@/lib/sound";
import { useBackHandler } from "@/lib/backNavigation";
import type {
  AcademicEvent,
  AppScreen,
  BottomTab,
  ClassAnnouncement,
  DayName,
  FeedbackCategory,
  FeedbackEntry,
  Language,
  MemberProfile,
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
import { normalizeClassCode, SharedClassRecord } from "@/lib/classCatalog";
import {
  createEmptyAcademicData,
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
  fetchCloudClassMembers,
  fetchCloudSnapshot,
  fetchCloudStudyGroupMembers,
  insertCloudAnnouncement,
  insertCloudFeedback,
  insertCloudTask,
  joinCloudClassByCode,
  joinCloudStudyGroupByCode,
  leaveCloudClassRoom,
  removeCloudClassMember,
  removeCloudStudyGroupMember,
  renameCloudClassRoom,
  resetCloudAccountData,
  syncSchedulesAndEventsDiff,
  toEventInsertPayload,
  toScheduleInsertPayload,
  TypedSupabaseClient,
  updateCloudAnnouncement,
  updateCloudClassMemberRole,
  updateCloudClassSchedule,
  updateCloudStudyGroup,
  updateCloudStudyGroupMemberRole,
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
  authMode: "cloud" | null;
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
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;

  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  prefilledEmail: string;
  setPrefilledEmail: (email: string) => void;

  activeTab: BottomTab;
  setActiveTab: (tab: BottomTab) => void;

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
  getClassMembers: (classCode: string) => Promise<MemberProfile[]>;
  setClassMemberRoleAsAdmin: (
    classCode: string,
    targetUserId: string,
    role: "admin" | "member"
  ) => Promise<{ ok: boolean; error?: string }>;
  removeClassMemberAsAdmin: (
    classCode: string,
    targetUserId: string
  ) => Promise<{ ok: boolean; error?: string }>;
  getStudyGroupMembers: (groupId: string) => Promise<MemberProfile[]>;
  setStudyGroupMemberRoleAsLeader: (
    groupId: string,
    targetUserId: string,
    role: "leader" | "member"
  ) => Promise<{ ok: boolean; error?: string }>;
  removeStudyGroupMemberAsLeader: (
    groupId: string,
    targetUserId: string
  ) => Promise<{ ok: boolean; error?: string }>;

  introSeen: boolean;
  markIntroSeen: () => void;
  completeSplash: () => void;
  replaySplash: () => void;

  loginWithEmail: (email: string, password: string) => Promise<AuthResult>;
  registerWithEmail: (input: {
    name: string;
    email: string;
    password: string;
    major?: string;
    semester?: number;
  }) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  loginWithGoogleOAuth: () => Promise<AuthResult>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo<TypedSupabaseClient | null>(() => {
    if (typeof window === "undefined" || !isSupabaseConfigured()) return null;
    return createSupabaseBrowserClient();
  }, []);

  const [hydrated, setHydrated] = useState(false);
  const [authMode, setAuthMode] = useState<"cloud" | null>(null);
  const authModeRef = useRef<"cloud" | null>(null);
  authModeRef.current = authMode;

  const [authErrorNotice, setAuthErrorNotice] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const [snowMode, setSnowModeState] = useState<SnowMode>("auto");
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [timeFormat, setTimeFormatState] = useState<TimeFormat>("24h");
  const [language, setLanguageState] = useState<Language>("id");
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(true);
  const [screen, setScreen] = useState<AppScreen>("splash");
  const screenRef = useRef<AppScreen>("splash");
  screenRef.current = screen;

  const [isReplayingSplash, setIsReplayingSplash] = useState(false);
  const [prefilledEmail, setPrefilledEmail] = useState("");
  const [activeTab, setActiveTabState] = useState<BottomTab>("home");
  const tabHistoryRef = useRef<BottomTab[]>(["home"]);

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

  // Hydrate local UI preferences & Supabase Auth session on mount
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

      // Clean up legacy local demo sandbox keys if present from older versions
      try {
        window.localStorage.removeItem(STORAGE_KEYS.LEGACY_SESSION);
        window.localStorage.removeItem(STORAGE_KEYS.LEGACY_USERS);
        window.localStorage.removeItem(STORAGE_KEYS.LEGACY_CLASS_REGISTRY);
        window.localStorage.removeItem(STORAGE_KEYS.LEGACY_GROUP_REGISTRY);
        window.localStorage.removeItem(
          `${STORAGE_KEYS.LEGACY_USER_DATA_PREFIX}usr_demo_zidan`
        );
      } catch {
        // Ignore storage cleanup errors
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

    const storedSound = safeReadJSON<boolean>(STORAGE_KEYS.SOUND, true);
    const validSound = storedSound !== false;
    setSoundEnabledState(validSound);
    setSoundEngineEnabled(validSound);

    setFeedbacks(safeReadJSON<FeedbackEntry[]>(STORAGE_KEYS.FEEDBACKS, []));

    const seen = safeReadJSON<boolean>(STORAGE_KEYS.INTRO_SEEN, false);
    setIntroSeen(seen);

    const hydrateAuth = async () => {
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
        session?.user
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
        setClassRegistry({});
        setGroupRegistry({});
        classCodeToIdRef.current = {};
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

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSoundEnabledState(enabled);
    setSoundEngineEnabled(enabled);
    safeWriteJSON(STORAGE_KEYS.SOUND, enabled);
  }, []);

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

  const updateAcademicData = useCallback(
    (updater: (prev: UserAcademicData) => UserAcademicData) => {
      setAcademicData((prev) => {
        const rawNext = updater(prev);

        // Ensure all newly added schedules & academic events receive valid UUIDs immediately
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

        return rawNext;
      });
    },
    [supabase, refreshCloudData]
  );

  const addTask = useCallback(
    (task: Omit<TaskItem, "id">) => {
      const id = generateUuid();
      const newTask: TaskItem = {
        ...task,
        createdAt: task.createdAt || new Date().toISOString(),
        id,
      };

      setAcademicData((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));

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
      setAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
      }));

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
      setAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, ...patch } : t
        ),
      }));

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
      setAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));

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
      const newSchedule: ScheduleItem = {
        ...schedule,
        id: generateUuid(),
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

      const createdTasks: TaskItem[] = tasks.map((t) => ({
        ...t,
        createdAt: t.createdAt || nowIso,
        id: generateUuid(),
      }));
      const createdSchedules: ScheduleItem[] = schedules.map((s) => ({
        ...s,
        id: generateUuid(),
      }));
      const createdEvents: AcademicEvent[] = events.map((e) => ({
        ...e,
        id: generateUuid(),
      }));

      setAcademicData((prev) => ({
        ...prev,
        tasks: [...createdTasks, ...prev.tasks],
        events: [...prev.events, ...createdEvents],
        schedules: [...prev.schedules, ...createdSchedules].sort((a, b) =>
          a.startTime.localeCompare(b.startTime)
        ),
      }));

      if (authModeRef.current === "cloud" && supabase && currentUserRef.current) {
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
      if (!currentUser || !supabase || !isUuid(currentUser.id)) {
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
        const pgCode =
          typeof err === "object" && err !== null && "code" in err
            ? String((err as { code?: unknown }).code)
            : "";
        const rawMsg =
          err instanceof Error
            ? err.message
            : typeof err === "object" && err !== null && "message" in err
              ? String((err as { message?: unknown }).message)
              : "";
        const isDuplicateWa =
          pgCode === "23505" &&
          (rawMsg.includes("whatsapp") || rawMsg.includes("profiles_whatsapp"));
        return {
          ok: false,
          error: isDuplicateWa
            ? tr(
                language,
                "Nomor WhatsApp ini sudah terhubung ke akun Jadwalin lain.",
                "This WhatsApp number is already linked to another Jadwalin account."
              )
            : rawMsg ||
              tr(
                language,
                "Gagal memperbarui profil ke cloud.",
                "Failed to update cloud profile."
              ),
        };
      }
    },
    [currentUser, supabase, language]
  );

  const changePassword = useCallback(
    async (
      oldPassword: string,
      newPassword: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || !supabase) {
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
    },
    [currentUser, supabase, language]
  );

  const changeEmail = useCallback(
    async (
      newEmail: string,
      currentPassword?: string
    ): Promise<{ ok: boolean; error?: string; notice?: string }> => {
      if (!currentUser || !supabase) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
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
    },
    [currentUser, supabase, language]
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
      const id = generateUuid();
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

      if (supabase && currentUser) {
        void insertCloudFeedback(supabase, currentUser.id, {
          id,
          message: trimmed,
          rating: normalized.rating,
          category: normalized.category,
          attachmentName: normalized.attachmentName,
        });
      }
    },
    [currentUser, supabase]
  );

  const markAllNotifsRead = useCallback(() => {
    const nowIso = new Date().toISOString();
    setNotifsLastReadAt(nowIso);
    if (currentUser) {
      safeWriteJSON(
        `${STORAGE_KEYS.NOTIFS_READ_PREFIX}${currentUser.id}`,
        nowIso
      );
      if (supabase && isUuid(currentUser.id)) {
        void updateCloudUserPrefs(supabase, currentUser.id, {
          notifsLastReadAt: nowIso,
        });
      }
    }
  }, [currentUser, supabase]);

  const resetCurrentUserData = useCallback(async () => {
    if (!currentUser || !supabase || !isUuid(currentUser.id)) return;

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
  }, [currentUser, supabase, refreshCloudData]);

  const deleteCurrentAccount = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    if (!currentUser || !supabase) {
      return {
        ok: false,
        error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
      };
    }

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
      setClassRegistry({});
      setGroupRegistry({});
      classCodeToIdRef.current = {};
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
  }, [currentUser, supabase, language]);

  /* ---------- Classes & Announcements ---------- */

  const createClassRoom = useCallback(
    async (input: {
      name: string;
      code: string;
    }): Promise<{ ok: boolean; error?: string; code?: string }> => {
      if (!currentUser || !supabase || !isUuid(currentUser.id)) {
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
    },
    [currentUser, supabase, refreshCloudData, language, classRegistry]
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
      if (!supabase) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }

      const classId = classCodeToIdRef.current[classCode];
      if (!classId) {
        return {
          ok: false,
          error: tr(language, "Kelas tidak ditemukan.", "Class not found."),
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
              : tr(
                  language,
                  "Gagal mengubah nama kelas.",
                  "Failed to rename class."
                ),
        };
      }
    },
    [language, supabase, refreshCloudData]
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
      if (!currentUser || !supabase) {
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

      try {
        const joined = await joinCloudClassByCode(supabase, code);
        const snap = await refreshCloudData();
        const syncedTasks =
          snap?.academicData.tasks.filter(
            (t) => t.sourceClassCode === joined.code
          ).length || 0;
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
            `Kode kelas "${code}" tidak ditemukan. Pastikan Admin Kelas sudah membuat kode tersebut.`,
            `Class code "${code}" was not found. Make sure your Class Admin has created it.`
          ),
        };
      }
    },
    [currentUser, supabase, refreshCloudData, language, academicData.classes]
  );

  const leaveClassRoom = useCallback(
    (classCode: string) => {
      if (!supabase || !currentUser) return;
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
    },
    [supabase, currentUser, refreshCloudData]
  );

  const addClassTaskAsAdmin = useCallback(
    (
      classCode: string,
      task: Omit<TaskItem, "id" | "status" | "sourceClassCode" | "notes">
    ) => {
      if (!supabase || !currentUser) return;
      const classId = classCodeToIdRef.current[classCode];
      if (!classId) return;
      const nowIso = new Date().toISOString();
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
      )
        .then(() => {
          void fetch("/api/push/class-notify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              classId,
              className: classRegistry[classCode]?.name,
              kind: "task",
              title: created.title,
              message: created.course,
            }),
          }).catch(() => {});
        })
        .catch(() => {
          void refreshCloudData();
        });
    },
    [supabase, currentUser, refreshCloudData, classRegistry]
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
      void classCode;
      const target = academicData.tasks.find((t) => t.id === taskId);
      if (!target || !supabase || !currentUser) return;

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
    },
    [academicData.tasks, supabase, currentUser, refreshCloudData]
  );

  const deleteClassTaskAsAdmin = useCallback(
    (classCode: string, taskId: string) => {
      void classCode;
      if (!supabase) return;
      setAcademicData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
      void deleteCloudTask(supabase, taskId).catch(() => {
        void refreshCloudData();
      });
    },
    [supabase, refreshCloudData]
  );

  const addClassScheduleAsAdmin = useCallback(
    (
      classCode: string,
      schedule: Omit<ScheduleItem, "id" | "sourceClassCode">
    ) => {
      if (!supabase || !currentUser) return;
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
    },
    [supabase, currentUser, refreshCloudData]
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
      void classCode;
      if (!supabase) return;
      setAcademicData((prev) => ({
        ...prev,
        schedules: prev.schedules
          .map((s) => (s.id === scheduleId ? { ...s, ...patch } : s))
          .sort((a, b) => a.startTime.localeCompare(b.startTime)),
      }));
      void updateCloudClassSchedule(supabase, scheduleId, patch).catch(() => {
        void refreshCloudData();
      });
    },
    [supabase, refreshCloudData]
  );

  const deleteClassScheduleAsAdmin = useCallback(
    (classCode: string, scheduleId: string) => {
      void classCode;
      if (!supabase) return;
      setAcademicData((prev) => ({
        ...prev,
        schedules: prev.schedules.filter((s) => s.id !== scheduleId),
      }));
      void deleteCloudSchedule(supabase, scheduleId).catch(() => {
        void refreshCloudData();
      });
    },
    [supabase, refreshCloudData]
  );

  const addClassAnnouncementAsAdmin = useCallback(
    (
      classCode: string,
      input: { title: string; message: string; priority: "info" | "penting" }
    ) => {
      const record = classRegistry[classCode];
      if (!record || !currentUser || !supabase) return;

      const id = generateUuid();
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
        )
          .then(() => {
            void fetch("/api/push/class-notify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                classId,
                className: record.name,
                kind: "announcement",
                title: newAnn.title,
                message: newAnn.message,
              }),
            }).catch(() => {});
          })
          .catch(() => {
            void refreshCloudData();
          });
      }
    },
    [classRegistry, currentUser, supabase, refreshCloudData]
  );

  const updateClassAnnouncementAsAdmin = useCallback(
    (
      classCode: string,
      announcementId: string,
      patch: { title: string; message: string; priority: "info" | "penting" }
    ) => {
      const record = classRegistry[classCode];
      if (!record || !supabase) return;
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

      setClassRegistry((prev) => ({ ...prev, [classCode]: nextRecord }));
      void updateCloudAnnouncement(supabase, announcementId, {
        title: patch.title.trim(),
        message: patch.message.trim(),
        priority: patch.priority,
      }).catch(() => {
        void refreshCloudData();
      });
    },
    [classRegistry, supabase, refreshCloudData]
  );

  const deleteClassAnnouncementAsAdmin = useCallback(
    (classCode: string, announcementId: string) => {
      const record = classRegistry[classCode];
      if (!record || !supabase) return;
      const nextRecord: SharedClassRecord = {
        ...record,
        announcements: (record.announcements || []).filter(
          (a) => a.id !== announcementId
        ),
      };

      setClassRegistry((prev) => ({ ...prev, [classCode]: nextRecord }));
      void deleteCloudAnnouncement(supabase, announcementId).catch(() => {
        void refreshCloudData();
      });
    },
    [classRegistry, supabase, refreshCloudData]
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
      if (!currentUser || !supabase) {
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
    },
    [currentUser, supabase, refreshCloudData, language, groupRegistry]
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
      if (!currentUser || !supabase) {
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
            `Kode kelompok "${code}" tidak ditemukan.`,
            `Group code "${code}" was not found.`
          ),
        };
      }
    },
    [currentUser, supabase, refreshCloudData, language, academicData.groups]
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
      setAcademicData((prev) => ({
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
      }));

      if (supabase && synced) {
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
      }
    },
    [supabase, refreshCloudData]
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

      setAcademicData((prev) => ({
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
      }));

      if (supabase && synced) {
        const s = synced as StudyGroup;
        void updateCloudStudyGroup(supabase, groupId, {
          subtasks: s.subtasks || [],
          progress: s.progress,
        }).catch(() => {
          void refreshCloudData();
        });
      }
    },
    [supabase, refreshCloudData]
  );

  const toggleStudyGroupSubtask = useCallback(
    (groupId: string, subtaskId: string) => {
      let synced: StudyGroup | null = null;
      setAcademicData((prev) => ({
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
      }));

      if (supabase && synced) {
        const s = synced as StudyGroup;
        void updateCloudStudyGroup(supabase, groupId, {
          subtasks: s.subtasks || [],
          progress: s.progress,
        }).catch(() => {
          void refreshCloudData();
        });
      }
    },
    [supabase, refreshCloudData]
  );

  const deleteStudyGroupSubtask = useCallback(
    (groupId: string, subtaskId: string) => {
      let synced: StudyGroup | null = null;
      setAcademicData((prev) => ({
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
      }));

      if (supabase && synced) {
        const s = synced as StudyGroup;
        void updateCloudStudyGroup(supabase, groupId, {
          subtasks: s.subtasks || [],
          progress: s.progress,
        }).catch(() => {
          void refreshCloudData();
        });
      }
    },
    [supabase, refreshCloudData]
  );

  const updateStudyGroupProgress = useCallback(
    (groupId: string, progress: number) => {
      const clamped = Math.max(0, Math.min(100, progress));
      setAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id === groupId ? { ...g, progress: clamped } : g
        ),
      }));

      if (supabase) {
        void updateCloudStudyGroup(supabase, groupId, {
          progress: clamped,
        }).catch(() => {
          void refreshCloudData();
        });
      }
    },
    [supabase, refreshCloudData]
  );

  const deleteStudyGroup = useCallback(
    (groupId: string) => {
      if (!supabase || !currentUser) return;
      setAcademicData((prev) => ({
        ...prev,
        groups: prev.groups.filter((g) => g.id !== groupId),
      }));
      void deleteOrLeaveCloudStudyGroup(
        supabase,
        currentUser.id,
        groupId
      ).then(() => refreshCloudData());
    },
    [supabase, currentUser, refreshCloudData]
  );

  /* ---------- Class & Study Group Member Management ---------- */

  const getClassMembers = useCallback(
    async (classCode: string): Promise<MemberProfile[]> => {
      if (!supabase) return [];
      const classId = classCodeToIdRef.current[classCode];
      if (!classId) return [];
      return fetchCloudClassMembers(supabase, classId);
    },
    [supabase]
  );

  const setClassMemberRoleAsAdmin = useCallback(
    async (
      classCode: string,
      targetUserId: string,
      role: "admin" | "member"
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase || !currentUser) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }
      if (targetUserId === currentUser.id) {
        return {
          ok: false,
          error: tr(
            language,
            "Tidak dapat mengubah peran akunmu sendiri di sini.",
            "You cannot change your own role here."
          ),
        };
      }
      const classId = classCodeToIdRef.current[classCode];
      if (!classId) {
        return {
          ok: false,
          error: tr(language, "Kelas tidak ditemukan.", "Class not found."),
        };
      }
      try {
        await updateCloudClassMemberRole(supabase, classId, targetUserId, role);
        await refreshCloudData();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : tr(language, "Gagal mengubah peran anggota.", "Failed to update member role."),
        };
      }
    },
    [supabase, currentUser, language, refreshCloudData]
  );

  const removeClassMemberAsAdmin = useCallback(
    async (
      classCode: string,
      targetUserId: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase || !currentUser) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }
      if (targetUserId === currentUser.id) {
        return {
          ok: false,
          error: tr(
            language,
            "Gunakan tombol Keluar dari Kelas untuk keluar sendiri.",
            "Use Leave Class to leave on your own."
          ),
        };
      }
      const classId = classCodeToIdRef.current[classCode];
      if (!classId) {
        return {
          ok: false,
          error: tr(language, "Kelas tidak ditemukan.", "Class not found."),
        };
      }
      try {
        await removeCloudClassMember(supabase, classId, targetUserId);
        await refreshCloudData();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : tr(language, "Gagal mengeluarkan anggota.", "Failed to remove member."),
        };
      }
    },
    [supabase, currentUser, language, refreshCloudData]
  );

  const getStudyGroupMembers = useCallback(
    async (groupId: string): Promise<MemberProfile[]> => {
      if (!supabase || !isUuid(groupId)) return [];
      return fetchCloudStudyGroupMembers(supabase, groupId);
    },
    [supabase]
  );

  const setStudyGroupMemberRoleAsLeader = useCallback(
    async (
      groupId: string,
      targetUserId: string,
      role: "leader" | "member"
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase || !currentUser) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }
      if (targetUserId === currentUser.id) {
        return {
          ok: false,
          error: tr(
            language,
            "Tidak dapat mengubah peran akunmu sendiri di sini.",
            "You cannot change your own role here."
          ),
        };
      }
      try {
        await updateCloudStudyGroupMemberRole(
          supabase,
          groupId,
          targetUserId,
          role
        );
        await refreshCloudData();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : tr(language, "Gagal mengubah peran anggota.", "Failed to update member role."),
        };
      }
    },
    [supabase, currentUser, language, refreshCloudData]
  );

  const removeStudyGroupMemberAsLeader = useCallback(
    async (
      groupId: string,
      targetUserId: string
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase || !currentUser) {
        return {
          ok: false,
          error: tr(language, "Sesi tidak ditemukan.", "Session not found."),
        };
      }
      if (targetUserId === currentUser.id) {
        return {
          ok: false,
          error: tr(
            language,
            "Gunakan tombol Keluar / Hapus Kelompok untuk keluar sendiri.",
            "Use Leave / Delete Group to leave on your own."
          ),
        };
      }
      try {
        await removeCloudStudyGroupMember(supabase, groupId, targetUserId);
        await refreshCloudData();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : tr(language, "Gagal mengeluarkan anggota.", "Failed to remove member."),
        };
      }
    },
    [supabase, currentUser, language, refreshCloudData]
  );

  /* ---------- Authentication (Supabase Cloud) ---------- */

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
    },
    [language, supabase, applyCloudSnapshot]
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

      const major = input.major?.trim() || "Bisnis Digital";
      const semester = input.semester || 3;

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
    },
    [language, supabase, applyCloudSnapshot]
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

  const logout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    }
    setAuthMode(null);
    authModeRef.current = null;
    setCurrentUser(null);
    setAcademicData(createEmptyAcademicData());
    setClassRegistry({});
    setGroupRegistry({});
    classCodeToIdRef.current = {};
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
        soundEnabled,
        setSoundEnabled,
        screen,
        setScreen,
        prefilledEmail,
        setPrefilledEmail,
        activeTab,
        setActiveTab,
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
        getClassMembers,
        setClassMemberRoleAsAdmin,
        removeClassMemberAsAdmin,
        getStudyGroupMembers,
        setStudyGroupMemberRoleAsLeader,
        removeStudyGroupMemberAsLeader,
        introSeen,
        markIntroSeen,
        completeSplash,
        replaySplash,
        loginWithEmail,
        registerWithEmail,
        requestPasswordReset,
        loginWithGoogleOAuth,
        logout,
      }}
    >
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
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
