"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useBackHandler } from "@/lib/backNavigation";
import { useApp } from "@/context/AppContext";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  badge?: string;
  children: React.ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  badge,
  children,
}: BottomSheetProps) {
  useBackHandler(open, onClose, 100);
  const { language } = useApp();

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[430px] max-h-[86dvh] flex flex-col rounded-t-[24px] bg-white dark:bg-[#18181B] p-5 pb-safe shadow-2xl border-t border-slate-200/80 dark:border-white/[0.08]"
          >
            <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-slate-200 dark:bg-zinc-700 shrink-0" />
            <div className="flex items-start justify-between gap-2 mb-4 shrink-0">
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
              <button
                type="button"
                onClick={onClose}
                aria-label={language === "en" ? "Close" : "Tutup"}
                className="h-8 w-8 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto no-scrollbar">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
