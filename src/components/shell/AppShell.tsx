"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, ShieldAlert, Wrench } from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  createClient as createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { TaskDetails } from "@/components/modals/TaskDetails";
import { BottomNav } from "@/components/shell/BottomNav";
import { HomeTab } from "@/components/tabs/HomeTab";
import { TugasTab } from "@/components/tabs/TugasTab";
import type { ScheduleView } from "@/lib/schedule";
import type { TaskItem, TaskStatus } from "@/types/jadwalin";
import { JadwalTab } from "@/components/tabs/JadwalTab";
import { KelasTab } from "@/components/tabs/KelasTab";
import { ProfilTab } from "@/components/tabs/ProfilTab";
import { WhatsAppReminderModal } from "@/components/modals/WhatsAppReminderModal";
import { AlinModal } from "@/components/modals/AlinModal";
import { NotificationsScreen } from "@/components/modals/NotificationsScreen";
import { HomeSearchScreen } from "@/components/modals/HomeSearchScreen";
import { PwaInstallBanner } from "@/components/pwa/PwaInstallBanner";
import { TAB_TRANSITION } from "@/lib/motion";
import { playSound } from "@/lib/sound";

export function AppShell() {
  const { activeTab, setActiveTab, updateTaskStatus, currentUser, logout, language } =
    useApp();
  const [isOpsAdmin, setIsOpsAdmin] = useState(false);
  const [accountGate, setAccountGate] = useState<{
    isBanned: boolean;
    bannedReason: string | null;
    maintenanceMode: boolean;
    maintenanceMessage: string;
  } | null>(null);

  useEffect(() => {
    let alive = true;
    const checkStatus = async () => {
      try {
        const res = await fetch("/api/account/status", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          isAdmin?: boolean;
          isBanned?: boolean;
          bannedReason?: string | null;
          forceLogoutAt?: string | null;
          lastSignInAt?: string | null;
          maintenanceMode?: boolean;
          maintenanceMessage?: string;
        };
        if (!alive) return;

        setIsOpsAdmin(Boolean(data.isAdmin));

        // Enforce immediate remote Kill Session
        if (
          data.authenticated &&
          !data.isAdmin &&
          data.forceLogoutAt &&
          data.lastSignInAt &&
          Date.parse(data.forceLogoutAt) > Date.parse(data.lastSignInAt)
        ) {
          logout();
          return;
        }

        setAccountGate({
          isBanned: Boolean(data.isBanned),
          bannedReason: data.bannedReason || null,
          maintenanceMode: Boolean(data.maintenanceMode),
          maintenanceMessage: data.maintenanceMessage || "",
        });
      } catch {
        // Offline / transient network error — keep app usable
      }
    };

    void checkStatus();
    const timer = window.setInterval(checkStatus, 60_000);

    // Subscribe to Supabase Realtime for instant (<1s) Kick Session, Ban & Maintenance enforcement
    let channel: ReturnType<
      ReturnType<typeof createSupabaseBrowserClient>["channel"]
    > | null = null;
    let sb: ReturnType<typeof createSupabaseBrowserClient> | null = null;

    if (currentUser?.id && isSupabaseConfigured()) {
      try {
        sb = createSupabaseBrowserClient();
        channel = sb
          .channel(`account-guard-${currentUser.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "user_controls",
              filter: `user_id=eq.${currentUser.id}`,
            },
            () => {
              void checkStatus();
            }
          )
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "app_settings",
            },
            () => {
              void checkStatus();
            }
          )
          .subscribe();
      } catch {
        // Non-fatal; 60s polling fallback stays active
      }
    }

    return () => {
      alive = false;
      window.clearInterval(timer);
      if (sb && channel) {
        void sb.removeChannel(channel);
      }
    };
  }, [currentUser?.id, logout]);
  const [scheduleView, setScheduleView] = useState<ScheduleView>("classes");
  const [scheduleDay, setScheduleDay] = useState<string | null>(null);
  const [pendingClassCode, setPendingClassCode] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [quickUndo, setQuickUndo] = useState<{
    id: string;
    previous: TaskStatus;
  } | null>(null);
  const [showWaModal, setShowWaModal] = useState(false);
  const [showAlinModal, setShowAlinModal] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    if (activeTab !== "jadwal") {
      setScheduleView("classes");
      setScheduleDay(null);
    }
  }, [activeTab]);

  function openSchedule(v: ScheduleView, key?: string) {
    setScheduleView(v);
    setScheduleDay(key || null);
    setActiveTab("jadwal");
  }

  const openClassDetail = useCallback(
    (classCode: string) => {
      setPendingClassCode(classCode);
      setActiveTab("kelas");
    },
    [setActiveTab]
  );

  const handleQuickToggleTask = useCallback(
    (task: TaskItem) => {
      if (task.status === "selesai") {
        playSound("soft");
        updateTaskStatus(task.id, "belum_mulai");
        setQuickUndo((prev) => (prev?.id === task.id ? null : prev));
      } else {
        playSound("check");
        setQuickUndo({ id: task.id, previous: task.status });
        updateTaskStatus(task.id, "selesai");
      }
    },
    [updateTaskStatus]
  );

  const clearQuickUndo = useCallback(() => setQuickUndo(null), []);

  if (accountGate?.isBanned) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-white px-6 text-center dark:bg-[#09090B]">
        <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400">
          <ShieldAlert size={28} />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-zinc-100">
          {language === "en" ? "Account Suspended" : "Akun Ditangguhkan"}
        </h1>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          {accountGate.bannedReason ||
            (language === "en"
              ? "Your account access has been temporarily suspended by the administrator."
              : "Akses akun kamu sedang ditangguhkan oleh pengelola Jadwalin.")}
        </p>
        <button
          type="button"
          onClick={logout}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
        >
          <LogOut size={16} />
          {language === "en" ? "Sign Out" : "Keluar Akun"}
        </button>
      </div>
    );
  }

  if (accountGate?.maintenanceMode) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-white px-6 text-center dark:bg-[#09090B]">
        <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <Wrench size={26} />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-zinc-100">
          {language === "en" ? "Under Maintenance" : "Sedang Pemeliharaan"}
        </h1>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
          {accountGate.maintenanceMessage ||
            (language === "en"
              ? "Jadwalin is undergoing scheduled maintenance. Please check back in a moment."
              : "Jadwalin sedang dalam pemeliharaan singkat. Silakan kembali beberapa saat lagi ya.")}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative min-h-dvh w-full ${activeTab === "home" ? "bg-[#FAFAFA]" : "bg-white"} dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 pb-[calc(6rem+env(safe-area-inset-bottom))]`}
    >
      <PwaInstallBanner />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={TAB_TRANSITION}
        >
          {activeTab === "home" && (
            <HomeTab
              onSchedule={openSchedule}
              onOpenTask={setTaskId}
              onQuickToggleTask={handleQuickToggleTask}
              onOpenAlin={() => setShowAlinModal(true)}
              onOpenNotifs={() => setShowNotifs(true)}
              onOpenSearch={() => setShowSearch(true)}
            />
          )}

          {activeTab === "tugas" && (
            <TugasTab
              onOpenTask={setTaskId}
              onQuickToggleTask={handleQuickToggleTask}
              onOpenWaModal={() => setShowWaModal(true)}
              onOpenAlin={() => setShowAlinModal(true)}
            />
          )}

          {activeTab === "jadwal" && (
            <JadwalTab
              key={scheduleView + (scheduleDay || "")}
              initialView={scheduleView}
              initialDay={scheduleDay}
              onOpenAlin={() => setShowAlinModal(true)}
            />
          )}

          {activeTab === "kelas" && (
            <KelasTab
              onOpenTask={setTaskId}
              onSchedule={openSchedule}
              initialClassCode={pendingClassCode}
              onConsumeInitialClassCode={() => setPendingClassCode(null)}
            />
          )}

          {activeTab === "profil" && (
            <ProfilTab
              onOpenWaModal={() => setShowWaModal(true)}
              onOpenNotifs={() => setShowNotifs(true)}
              isOpsAuthorized={isOpsAdmin}
            />
          )}
        </motion.div>
      </AnimatePresence>

      <BottomNav
        activeTab={activeTab}
        onChange={(tab) => {
          setScheduleView("classes");
          setScheduleDay(null);
          setActiveTab(tab);
        }}
      />

      {/* Dedicated Full-Screen Home Search (no history) */}
      <HomeSearchScreen
        open={showSearch}
        onClose={() => setShowSearch(false)}
        onOpenTask={setTaskId}
        onQuickToggleTask={handleQuickToggleTask}
        onSchedule={openSchedule}
        onOpenClass={openClassDetail}
        onOpenClassesTab={() => setActiveTab("kelas")}
      />

      {/* Shared WhatsApp Reminder Modal */}
      <WhatsAppReminderModal
        open={showWaModal}
        onClose={() => setShowWaModal(false)}
      />

      {/* Full-Screen Alin AI Chat */}
      <AlinModal
        open={showAlinModal}
        onClose={() => setShowAlinModal(false)}
        onNavigateToTasks={() => setActiveTab("tugas")}
        onNavigateToSchedule={(date) => openSchedule("classes", date)}
      />

      {/* Full-Screen Notifications (Semua | Kelas | Deadline | Jadwal) */}
      <NotificationsScreen
        onSchedule={openSchedule}
        onOpenTask={setTaskId}
        onOpenClass={openClassDetail}
        open={showNotifs}
        onClose={() => setShowNotifs(false)}
      />
      <TaskDetails
        taskId={taskId}
        onClose={() => setTaskId(null)}
        externalUndo={quickUndo}
        onClearExternalUndo={clearQuickUndo}
      />
    </div>
  );
}
