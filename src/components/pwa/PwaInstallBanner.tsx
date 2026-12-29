"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { tr } from "@/lib/i18n";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "jadwalin_pwa_banner_dismissed";

export function PwaInstallBanner() {
  const { language } = useApp();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    if (standalone || window.sessionStorage.getItem(DISMISS_KEY) === "1") {
      setDismissed(true);
      return;
    }

    const ua = window.navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (isIos && isSafari) {
      setIsIosSafari(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (isStandalone || dismissed || (!deferredPrompt && !isIosSafari)) {
    return null;
  }

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    }
  };

  return (
    <div className="px-4 pt-3">
      <div className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-xs">
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-900 dark:text-zinc-50">
            {tr(language, "Pasang Jadwalin (Layar Penuh)", "Install Jadwalin (Full Screen)")}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-snug mt-0.5">
            {isIosSafari
              ? tr(
                  language,
                  "Ketuk tombol Share lalu pilih Add to Home Screen.",
                  "Tap the Share button then select Add to Home Screen."
                )
              : tr(
                  language,
                  "Instal sebagai aplikasi penuh tanpa taskbar Chrome.",
                  "Install as a full-screen app without browser chrome."
                )}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {deferredPrompt ? (
            <button
              type="button"
              onClick={handleInstall}
              className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> {tr(language, "Instal", "Install")}
            </button>
          ) : (
            <span className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-zinc-800 text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center">
              <Share className="w-4 h-4" />
            </span>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={tr(language, "Tutup banner instalasi", "Dismiss install banner")}
            className="h-7 w-7 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
