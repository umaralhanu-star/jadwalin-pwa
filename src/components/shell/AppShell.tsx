"use client";

import React, { useState } from "react";
import { useApp } from "@/context/AppContext";
import { BottomNav } from "@/components/shell/BottomNav";
import { HomeTab } from "@/components/tabs/HomeTab";
import { TugasTab } from "@/components/tabs/TugasTab";
import { JadwalTab } from "@/components/tabs/JadwalTab";
import { KelasTab } from "@/components/tabs/KelasTab";
import { ProfilTab } from "@/components/tabs/ProfilTab";
import { WhatsAppReminderModal } from "@/components/modals/WhatsAppReminderModal";
import { AlinModal } from "@/components/modals/AlinModal";
import { NotificationsScreen } from "@/components/modals/NotificationsScreen";
import { PwaInstallBanner } from "@/components/pwa/PwaInstallBanner";

export function AppShell() {
  const { activeTab, setActiveTab } = useApp();
  const [showWaModal, setShowWaModal] = useState(false);
  const [showAlinModal, setShowAlinModal] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);

  return (
    <div className={`relative min-h-dvh w-full ${activeTab === "home" ? "bg-[#FAFAFA]" : "bg-[#F8FAFC]"} dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 pb-[calc(6rem+env(safe-area-inset-bottom))]`}>
      <PwaInstallBanner />
      {activeTab === "home" && (
        <HomeTab
          onOpenAlin={() => setShowAlinModal(true)}
          onOpenNotifs={() => setShowNotifs(true)}
        />
      )}

      {activeTab === "tugas" && (
        <TugasTab onOpenWaModal={() => setShowWaModal(true)} />
      )}

      {activeTab === "jadwal" && <JadwalTab />}

      {activeTab === "kelas" && <KelasTab />}

      {activeTab === "profil" && (
        <ProfilTab
          onOpenWaModal={() => setShowWaModal(true)}
          onOpenNotifs={() => setShowNotifs(true)}
        />
      )}

      <BottomNav activeTab={activeTab} onChange={setActiveTab} />

      {/* Shared WhatsApp Reminder Modal */}
      <WhatsAppReminderModal
        open={showWaModal}
        onClose={() => setShowWaModal(false)}
      />

      {/* Full-Screen Alin AI Chat */}
      <AlinModal
        open={showAlinModal}
        onClose={() => setShowAlinModal(false)}
      />

      {/* Full-Screen Notifications (Semua | Kelas | Deadline | Jadwal) */}
      <NotificationsScreen
        open={showNotifs}
        onClose={() => setShowNotifs(false)}
      />
    </div>
  );
}
