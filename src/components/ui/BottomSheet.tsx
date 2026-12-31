"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useBackHandler } from "@/lib/backNavigation";
import { useApp } from "@/context/AppContext";
import {
  EASE_OUT,
  getOriginExit,
  getOriginInitial,
  ORIGIN_CLASS,
  SPRING_MODAL,
  TAP_ICON,
  type MotionOrigin,
} from "@/lib/motion";
import { playSound } from "@/lib/sound";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  badge?: string;
  origin?: Extract<MotionOrigin, "center" | "top-right" | "bottom">;
  children: React.ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  badge,
  origin = "center",
  children,
}: BottomSheetProps) {
  const handleClose = () => {
    playSound("soft");
    onClose();
  };

  useBackHandler(open, handleClose, 100);
  const { language } = useApp();
  const [viewportStyle, setViewportStyle] = useState<{
    top: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  // Keep floating modal centered cleanly within the visible area above mobile virtual keyboards
  useEffect(() => {
    if (!open || typeof window === "undefined") {
      setViewportStyle(null);
      return;
    }
    const vv = window.visualViewport;
    if (!vv) return;

    const syncViewport = () => {
      setViewportStyle({
        top: Math.max(0, Math.round(vv.offsetTop)),
        height: Math.round(vv.height),
      });
    };

    syncViewport();
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, [open]);

  const cardMaxHeight = viewportStyle
    ? `${Math.max(220, Math.min(viewportStyle.height - 28, Math.round(viewportStyle.height * 0.88)))}px`
    : undefined;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          style={
            viewportStyle
              ? {
                  top: `${viewportStyle.top}px`,
                  height: `${viewportStyle.height}px`,
                  bottom: "auto",
                }
              : undefined
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px]"
          onClick={handleClose}
        >
          <motion.div
            initial={getOriginInitial(origin)}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={getOriginExit(origin)}
            transition={SPRING_MODAL}
            style={cardMaxHeight ? { maxHeight: cardMaxHeight } : undefined}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-[392px] max-h-[84dvh] flex flex-col rounded-[24px] bg-white dark:bg-[#18181B] p-5 shadow-2xl border border-slate-200/80 dark:border-white/[0.08] ${ORIGIN_CLASS[origin]}`}
          >
            <div className="flex items-start justify-between gap-2 mb-3.5 shrink-0">
              <div className="min-w-0 [overflow-wrap:anywhere]">
                {badge && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F766E] dark:text-[#14B8A6] mb-0.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#14B8A6]" />
                    {badge}
                  </span>
                )}
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
                  {title}
                </h2>
              </div>
              <motion.button
                whileTap={TAP_ICON}
                type="button"
                onClick={handleClose}
                aria-label={language === "en" ? "Close" : "Tutup"}
                className="press-icon h-8 w-8 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </motion.button>
            </div>
            <div className="overflow-y-auto no-scrollbar -mx-2 px-2 py-1">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
