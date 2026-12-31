"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/context/AppContext";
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
  const { activeTab, setActiveTab, updateTaskStatus } = useApp();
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
