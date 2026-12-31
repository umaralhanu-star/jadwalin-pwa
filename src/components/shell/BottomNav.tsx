"use client";

import React, { useRef, useState } from "react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { Calendar, FileText, Home, User, Users } from "lucide-react";
import { BottomTab } from "@/types/jadwalin";
import { useApp } from "@/context/AppContext";
import { playSound } from "@/lib/sound";

interface BottomNavProps {
  activeTab: BottomTab;
  onChange: (tab: BottomTab) => void;
}

const NAV_ITEMS: {
  id: BottomTab;
  labelId: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "home", labelId: "Beranda", labelEn: "Home", icon: Home },
  { id: "tugas", labelId: "Tugas", labelEn: "Tasks", icon: FileText },
  { id: "jadwal", labelId: "Jadwal", labelEn: "Schedule", icon: Calendar },
  { id: "kelas", labelId: "Kelas", labelEn: "Classes", icon: Users },
  { id: "profil", labelId: "Profil", labelEn: "Profile", icon: User },
];

const SPRING_TRANSITION = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

const DRAG_THRESHOLD_PX = 6;

export function BottomNav({ activeTab, onChange }: BottomNavProps) {
  const { language } = useApp();
  const navRef = useRef<HTMLElement>(null);

  const [isScrubbing, setIsScrubbing] = useState(false);
  const pointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const didDragRef = useRef(false);
  const lastTabRef = useRef<BottomTab>(activeTab);
  lastTabRef.current = activeTab;

  // Live elastic pull so the active pill tracks finger motion continuously
  const rawPullX = useMotionValue(0);
  const smoothPullX = useSpring(rawPullX, {
    stiffness: 520,
    damping: 34,
    mass: 0.45,
  });

  const triggerHaptic = () => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore on browsers without vibration permission
      }
    }
  };

  const updateFromClientX = (clientX: number) => {
    const navEl = navRef.current;
    if (!navEl) return;
    const rect = navEl.getBoundingClientRect();
    if (rect.width <= 0) return;

    const clampedRatio = Math.max(
      0,
      Math.min(0.9999, (clientX - rect.left) / rect.width)
    );
    const slotIndex = Math.floor(clampedRatio * NAV_ITEMS.length);
    const targetItem = NAV_ITEMS[slotIndex];

    // Elastic follow relative to current slot center
    const slotCenterX =
      rect.left + ((slotIndex + 0.5) / NAV_ITEMS.length) * rect.width;
    const pull = Math.max(-14, Math.min(14, (clientX - slotCenterX) * 0.42));
    rawPullX.set(pull);

    if (targetItem && targetItem.id !== lastTabRef.current) {
      lastTabRef.current = targetItem.id;
      playSound("tap");
      onChange(targetItem.id);
      triggerHaptic();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    didDragRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;

    if (!didDragRef.current) {
      if (Math.abs(e.clientX - startXRef.current) < DRAG_THRESHOLD_PX) {
        return;
      }
      didDragRef.current = true;
      setIsScrubbing(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
    }

    updateFromClientX(e.clientX);
  };

  const finishScrub = (e: React.PointerEvent<HTMLElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    rawPullX.set(0);
    setIsScrubbing(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    // Clear drag flag after click event tick so accidental click doesn't fire
    if (didDragRef.current) {
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 0);
    }
  };

  return (
    <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] px-4 pb-safe pt-2 z-30 pointer-events-none">
      <LayoutGroup id="jadwalin-bottom-nav">
        <nav
          ref={navRef}
          aria-label={language === "en" ? "Main navigation" : "Navigasi utama"}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishScrub}
          onPointerCancel={finishScrub}
          className="pointer-events-auto touch-pan-y select-none flex items-center justify-between gap-1 rounded-full bg-[#0F766E] dark:bg-[#18181B]/95 dark:backdrop-blur-md p-1.5 shadow-md shadow-[#0F766E]/20 dark:shadow-black/35 border border-white/10"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const label = language === "en" ? item.labelEn : item.labelId;

            return (
              <motion.button
                key={item.id}
                layout
                whileTap={{ scale: 0.94 }}
                transition={SPRING_TRANSITION}
                type="button"
                aria-label={label}
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  if (didDragRef.current) return;
                  if (item.id !== activeTab) playSound("tap");
                  onChange(item.id);
                }}
                className={`relative flex items-center justify-center h-11 rounded-full cursor-pointer select-none transition-colors ${
                  isActive
                    ? "px-4 text-[#0F766E] dark:text-[#14B8A6]"
                    : "w-11 text-white/85 dark:text-zinc-400 hover:text-white dark:hover:text-zinc-200"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="active-bottom-nav-pill"
                    style={{ x: smoothPullX }}
                    animate={{ scale: isScrubbing ? 1.04 : 1 }}
                    transition={SPRING_TRANSITION}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#14B8A6]/15 shadow-xs dark:shadow-none"
                  />
                )}

                <motion.span
                  style={isActive ? { x: smoothPullX } : undefined}
                  className="relative z-10 flex items-center justify-center"
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <AnimatePresence initial={false} mode="popLayout">
                    {isActive && (
                      <motion.span
                        key={item.id}
                        initial={{ opacity: 0, width: 0, marginLeft: 0 }}
                        animate={{ opacity: 1, width: "auto", marginLeft: 7 }}
                        exit={{ opacity: 0, width: 0, marginLeft: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="overflow-hidden whitespace-nowrap text-xs font-bold leading-none"
                      >
                        {label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.span>
              </motion.button>
            );
          })}
        </nav>
      </LayoutGroup>
    </div>
  );
}
