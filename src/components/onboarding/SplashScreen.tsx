"use client";

import React, { useEffect } from "react";
import { motion } from "framer-motion";
import { JadwalinJMark, JadwalinStar } from "@/components/brand/JadwalinLogo";

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 3900);
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.4, ease: "easeOut" } }}
      onClick={onComplete}
      className="fixed inset-0 z-40 mx-auto flex flex-col items-center justify-between w-full max-w-[430px] min-h-dvh overflow-hidden px-6 pt-[max(4rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))] bg-gradient-to-b from-[#0F766E] via-[#0C6E66] to-[#085A51] text-white cursor-pointer select-none"
    >
      {/* Subtle ambient glow */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#6BE3CF]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#F5A623]/10 blur-3xl" />

      <div />

      {/* Center Animated Logo Sequence (slowly, 3 gravity bounces) */}
      <div className="flex flex-col items-center">
        <div className="relative flex items-center justify-center">
          {/* 1. Huruf "j" jatuh dari atas & memantul 3 kali secara lembut */}
          <motion.div
            initial={{ y: -280, opacity: 0, scaleY: 1.16, scaleX: 0.92 }}
            animate={{
              y: [-280, 0, -56, 0, -26, 0, -10, 0],
              opacity: [0, 1, 1, 1, 1, 1, 1, 1],
              scaleY: [1.16, 0.84, 1.06, 0.9, 1.04, 0.95, 1.02, 1],
              scaleX: [0.92, 1.14, 0.96, 1.08, 0.97, 1.04, 0.99, 1],
            }}
            transition={{
              duration: 1.45,
              times: [0, 0.3, 0.46, 0.6, 0.72, 0.83, 0.92, 1],
              ease: "easeInOut",
            }}
            className="relative z-10 inline-flex items-center"
          >
            {/* 3. Bintang kuning pop & sparkle pelan di atas huruf "j" */}
            <motion.div
              initial={{ scale: 0, opacity: 0, rotate: -45 }}
              animate={{
                scale: [0, 1.35, 0.94, 1],
                opacity: [0, 1, 1, 1],
                rotate: [-45, 14, -4, 0],
              }}
              transition={{
                delay: 2.2,
                duration: 0.55,
                ease: "easeOut",
              }}
              className="absolute -top-2.5 left-[20px] drop-shadow-[0_0_12px_rgba(245,166,35,0.8)]"
            >
              <JadwalinStar size={20} />
            </motion.div>

            <JadwalinJMark color="#FFFFFF" size={44} />
          </motion.div>

          {/* 2. Teks "adwalin" muncul bergeser perlahan di samping huruf "j" */}
          <motion.div
            initial={{ maxWidth: 0, opacity: 0 }}
            animate={{ maxWidth: 210, opacity: 1 }}
            transition={{
              delay: 1.5,
              duration: 0.75,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="overflow-hidden -ml-1.5"
          >
            <motion.span
              initial={{ x: -28 }}
              animate={{ x: 0 }}
              transition={{
                delay: 1.5,
                duration: 0.75,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="block text-[42px] font-extrabold tracking-[-0.03em] leading-none pr-1"
            >
              adwalin
            </motion.span>
          </motion.div>
        </div>

        {/* 4. Tagline fade-up pelan */}
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 0.92, y: 0 }}
          transition={{ delay: 2.65, duration: 0.55, ease: "easeOut" }}
          className="mt-3 text-sm font-medium tracking-wide text-white/90"
        >
          Your Academic Life, Organized.
        </motion.p>
      </div>

      {/* 4b. 3 Pills: Collect, Organize, Remind */}
      <div className="flex items-center justify-center gap-2.5">
        {[
          {
            label: "Collect",
            cls: "bg-[#6BE3CF] text-[#083B35]",
            delay: 2.85,
          },
          {
            label: "Organize",
            cls: "bg-white text-[#0D2B27]",
            delay: 3.0,
          },
          {
            label: "Remind",
            cls: "bg-[#F5A623] text-[#1A1A1A]",
            delay: 3.15,
          },
        ].map((pill) => (
          <motion.span
            key={pill.label}
            initial={{ opacity: 0, y: 14, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: pill.delay, duration: 0.45, ease: "easeOut" }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold shadow-sm ${pill.cls}`}
          >
            {pill.label}
          </motion.span>
        ))}
      </div>
    </motion.div>
  );
}
