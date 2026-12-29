"use client";

import React, { useState } from "react";
import { useApp } from "@/context/AppContext";
import { TaskDetails } from "@/components/modals/TaskDetails";
import { BottomNav } from "@/components/shell/BottomNav";
import { HomeTab } from "@/components/tabs/HomeTab";
import { TugasTab } from "@/components/tabs/TugasTab";
import type { ScheduleView } from "@/lib/schedule";
import { JadwalTab } from "@/components/tabs/JadwalTab";
import { KelasTab } from "@/components/tabs/KelasTab";
import { ProfilTab } from "@/components/tabs/ProfilTab";
import { WhatsAppReminderModal } from "@/components/modals/WhatsAppReminderModal";
import { AlinModal } from "@/components/modals/AlinModal";
import { NotificationsScreen } from "@/components/modals/NotificationsScreen";
import { PwaInstallBanner } from "@/components/pwa/PwaInstallBanner";

export function AppShell() {
  const { activeTab, setActiveTab } = useApp();
  const [scheduleView, setScheduleView] = useState<ScheduleView>("classes");
  const [scheduleDay, setScheduleDay] = useState<string | null>(null);
  function openSchedule(v: ScheduleView, key?: string) {
    setScheduleView(v);
    setScheduleDay(key || null);
    setActiveTab("jadwal");
  }
  const [taskId, setTaskId] = useState<string | null>(null);
  const [showWaModal, setShowWaModal] = useState(false);
  const [showAlinModal, setShowAlinModal] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);

  return (
    <div
      className={`relative min-h-dvh w-full ${activeTab === "tugas" || activeTab === "jadwal" || activeTab === "profil" ? "bg-white" : activeTab === "home" ? "bg-[#FAFAFA]" : "bg-[#F8FAFC]"} dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 pb-[calc(6rem+env(safe-area-inset-bottom))]`}
    >
      <PwaInstallBanner />
      {activeTab === "home" && (
        <HomeTab
          onSchedule={openSchedule}
          onOpenTask={setTaskId}
          onOpenAlin={() => setShowAlinModal(true)}
          onOpenNotifs={() => setShowNotifs(true)}
        />
      )}

      {activeTab === "tugas" && (
        <TugasTab
          onOpenTask={setTaskId}
          onOpenWaModal={() => setShowWaModal(true)}
          onOpenAlin={() => setShowAlinModal(true)}
        />
      )}

      {activeTab === "jadwal" && (
        <JadwalTab
          key={scheduleView + scheduleDay}
          initialView={scheduleView}
          initialDay={scheduleDay}
          onOpenAlin={() => setShowAlinModal(true)}
        />
      )}

      {activeTab === "kelas" && <KelasTab onOpenTask={setTaskId} />}

      {activeTab === "profil" && (
        <ProfilTab onOpenWaModal={() => setShowWaModal(true)} onOpenNotifs={() => setShowNotifs(true)} />
      )}

      <BottomNav
        activeTab={activeTab}
        onChange={(tab) => {
          setScheduleView("classes");
          setScheduleDay(null);
          setActiveTab(tab);
        }}
      />

      {/* Shared WhatsApp Reminder Modal */}
      <WhatsAppReminderModal open={showWaModal} onClose={() => setShowWaModal(false)} />

      {/* Full-Screen Alin AI Chat */}
      <AlinModal open={showAlinModal} onClose={() => setShowAlinModal(false)} />

      {/* Full-Screen Notifications (Semua | Kelas | Deadline | Jadwal) */}
      <NotificationsScreen
        onSchedule={openSchedule}
        onOpenTask={setTaskId}
        open={showNotifs}
        onClose={() => setShowNotifs(false)}
      />
      <TaskDetails taskId={taskId} onClose={() => setTaskId(null)} />
    </div>
  );
}
