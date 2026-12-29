"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

interface BackEntry {
  id: number;
  priority: number;
  seq: number;
  getCallback: () => () => void;
}

const GUARD_MARKER = "jadwalin_guard";
const ROOT_MARKER = "jadwalin_root";

let nextEntryId = 1;
let nextSeq = 1;
const backStack: BackEntry[] = [];

function pushGuardState() {
  if (typeof window === "undefined") return;
  try {
    if (window.history.state?.__jadwalin !== GUARD_MARKER) {
      window.history.pushState({ __jadwalin: GUARD_MARKER }, "");
    }
  } catch {
    // Ignore history quota / sandbox errors
  }
}

/**
 * Registers a smartphone Back button / gesture handler while `enabled` is true.
 * Higher `priority` handlers run first; ties break in LIFO order.
 * Priority guidelines:
 *  - 120: nested sub-mode inside an open sheet/modal
 *  - 100: BottomSheet / full-screen modal / overlay
 *  - 50:  in-tab sub-view or onboarding slide step
 *  - 10:  bottom tab history or auth screen switch
 */
export function useBackHandler(
  enabled: boolean,
  onBack: () => void,
  priority = 50
) {
  const callbackRef = useRef(onBack);
  callbackRef.current = onBack;

  useEffect(() => {
    if (!enabled) return;

    pushGuardState();

    const entry: BackEntry = {
      id: nextEntryId++,
      priority,
      seq: nextSeq++,
      getCallback: () => callbackRef.current,
    };
    backStack.push(entry);

    return () => {
      const idx = backStack.findIndex((e) => e.id === entry.id);
      if (idx !== -1) backStack.splice(idx, 1);
    };
  }, [enabled, priority]);
}

/**
 * Single global bridge listening to browser/Android `popstate` events.
 * Intercepts Back presses to close overlays, step back through sub-views/tabs,
 * and asks for a double-back confirmation before exiting the PWA from root.
 */
export function BackNavigationManager({
  exitHintText = "Tekan kembali sekali lagi untuk keluar",
}: {
  exitHintText?: string;
}) {
  const [showExitHint, setShowExitHint] = useState(false);
  const exitArmedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Seed root + guard history entries on initial mount
    try {
      if (window.history.state?.__jadwalin !== GUARD_MARKER) {
        window.history.replaceState({ __jadwalin: ROOT_MARKER }, "");
        window.history.pushState({ __jadwalin: GUARD_MARKER }, "");
      }
    } catch {
      // Ignore
    }

    // Re-arm guard on user gesture (satisfies Chrome Android History Intervention)
    const handleUserGesture = () => {
      if (!exitArmedRef.current) {
        pushGuardState();
      }
    };

    const handlePopState = () => {
      if (backStack.length > 0) {
        // Pick highest priority, then most recently registered (LIFO)
        let topIdx = 0;
        for (let i = 1; i < backStack.length; i++) {
          const curr = backStack[i];
          const best = backStack[topIdx];
          if (
            curr.priority > best.priority ||
            (curr.priority === best.priority && curr.seq > best.seq)
          ) {
            topIdx = i;
          }
        }

        const top = backStack[topIdx];
        // Re-push guard immediately so subsequent Back presses stay intercepted
        pushGuardState();
        top.getCallback()();
        return;
      }

      // Already at root: arm double-back exit confirmation
      if (!exitArmedRef.current) {
        exitArmedRef.current = true;
        setShowExitHint(true);
        if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = window.setTimeout(() => {
          exitArmedRef.current = false;
          setShowExitHint(false);
          pushGuardState();
        }, 2200);
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("pointerdown", handleUserGesture, { passive: true });
    window.addEventListener("keydown", handleUserGesture, { passive: true });

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("pointerdown", handleUserGesture);
      window.removeEventListener("keydown", handleUserGesture);
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
    };
  }, []);

  return (
    <AnimatePresence>
      {showExitHint && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[70] pointer-events-none"
        >
          <div className="px-4 py-2 rounded-full bg-zinc-900/90 dark:bg-zinc-100/95 text-white dark:text-zinc-900 text-xs font-semibold shadow-lg backdrop-blur-md whitespace-nowrap">
            {exitHintText}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
