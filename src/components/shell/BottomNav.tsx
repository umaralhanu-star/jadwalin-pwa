"use client";

import React from "react";
import { Calendar, FileText, Home, User, Users } from "lucide-react";
import { BottomTab } from "@/types/jadwalin";

interface BottomNavProps {
  activeTab: BottomTab;
  onChange: (tab: BottomTab) => void;
}

const NAV_ITEMS: {
  id: BottomTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "tugas", label: "Tugas", icon: FileText },
  { id: "jadwal", label: "Jadwal", icon: Calendar },
  { id: "kelas", label: "Kelas", icon: Users },
  { id: "profil", label: "Profil", icon: User },
];

export function BottomNav({ activeTab, onChange }: BottomNavProps) {
  return (
    <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 pb-safe pt-2 z-30 pointer-events-none">
      <nav
        aria-label="Navigasi utama"
        className="pointer-events-auto flex items-center justify-between gap-1 rounded-[28px] bg-[#0F766E] dark:bg-[#18181B]/95 dark:backdrop-blur-md p-1 shadow-md shadow-[#0F766E]/15 dark:shadow-black/30 border border-white/10"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => onChange(item.id)}
              className={`flex-1 flex flex-col items-center justify-center min-h-11 py-1.5 px-1 rounded-[22px] transition-all duration-200 cursor-pointer ${
                isActive
                  ? "bg-white dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] shadow-xs dark:shadow-none"
                  : "text-white/85 dark:text-zinc-400 hover:text-white dark:hover:text-zinc-200"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="mt-0.5 text-[11px] font-semibold leading-none">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
