"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, PanInfo } from "framer-motion";
import { useApp } from "@/context/AppContext";
import { useBackHandler } from "@/lib/backNavigation";
import { tr } from "@/lib/i18n";
import { Language } from "@/types/jadwalin";
import {
  ArrowDown,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Folder,
  Layers,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";

interface IntroSlidesProps {
  onSkipToLogin: () => void;
  onStartRegister: () => void;
  onGoToLogin: () => void;
}

const SLIDE_META_ID = [
  {
    badge: "01 · Collect",
    title: "Semua Tugas & Jadwal dalam Satu Genggaman",
    desc: "Catat jadwal kuliah, deadline tugas, hingga materi pertemuan dari berbagai mata kuliah tanpa ada yang tercecer.",
  },
  {
    badge: "02 · Organize",
    title: "Catat Cepat dengan Alin AI & Kode Kelas",
    desc: "Cukup kirim teks atau screenshot ke Alin AI untuk mencatat tugas, atau masukkan Kode Kelas agar jadwal & tugas kuliah langsung tersinkron otomatis.",
  },
  {
    badge: "03 · Remind",
    title: "Anti Lupa Deadline dengan Pengingat WhatsApp",
    desc: "Terima pengingat otomatis langsung ke WhatsApp (2 hari, 1 hari, atau 12 jam sebelum deadline). Cicil sekarang, tenang kemudian.",
  },
];

const SLIDE_META_EN = [
  {
    badge: "01 · Collect",
    title: "All Tasks & Schedules in One Place",
    desc: "Keep your class schedules, assignment deadlines, and course materials neatly organized without missing a thing.",
  },
  {
    badge: "02 · Organize",
    title: "Capture Fast with Alin AI & Class Codes",
    desc: "Send text or screenshots to Alin AI to record assignments, or join a Class Code to sync schedules & class tasks automatically.",
  },
  {
    badge: "03 · Remind",
    title: "Never Miss Deadlines with WhatsApp Reminders",
    desc: "Get automatic reminders on WhatsApp (2 days, 1 day, or 12 hours before deadlines). Start early, stay calm.",
  },
];

export function IntroSlides({
  onSkipToLogin,
  onStartRegister,
  onGoToLogin,
}: IntroSlidesProps) {
  const { language } = useApp();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);

  const goNext = () => {
    if (step < 2) {
      setDirection(1);
      setStep((s) => s + 1);
    } else {
      onStartRegister();
    }
  };

  const goPrev = () => {
    if (step > 0) {
      setDirection(-1);
      setStep((s) => s - 1);
    }
  };

  useBackHandler(step > 0, goPrev, 50);

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x < -50 && step < 2) {
      goNext();
    } else if (info.offset.x > 50 && step > 0) {
      goPrev();
    }
  };

  const current = (language === "en" ? SLIDE_META_EN : SLIDE_META_ID)[step];

  return (
    <div className="flex flex-col min-h-dvh w-full bg-white dark:bg-[#09090B] text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Top Mint Illustration Container */}
      <div className="relative bg-gradient-to-b from-[#E5F7F4] to-[#EEFAF7] dark:from-[#0F1115] dark:to-[#09090B] rounded-b-[32px] px-5 pt-6 pb-7">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-zinc-800 text-xs font-bold text-[#0D7A6F] dark:text-[#2DD4BF] shadow-xs">
            <span className="h-2 w-2 rounded-full bg-[#F5A623]" />
            {current.badge}
          </span>

          {step < 2 ? (
            <button
              type="button"
              onClick={onSkipToLogin}
              className="text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-[#0D7A6F] dark:hover:text-[#2DD4BF] transition-colors cursor-pointer"
            >
              {tr(language, "Lewati", "Skip")}
            </button>
          ) : (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {tr(language, "3 dari 3", "3 of 3")}
            </span>
          )}
        </div>

        {/* Visual Mockup Area */}
        <div className="min-h-[305px] flex items-center justify-center">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={handleDragEnd}
              initial={{ opacity: 0, x: direction * 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -36 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="w-full"
            >
              {step === 0 && <SlideCollectVisual language={language} />}
              {step === 1 && <SlideOrganizeVisual language={language} />}
              {step === 2 && <SlideRemindVisual language={language} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Copy & Actions */}
      <div className="flex-1 flex flex-col justify-between px-6 pt-7 pb-safe">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.24 }}
            className="text-center"
          >
            <h1 className="text-[23px] leading-snug font-extrabold text-slate-900 dark:text-white tracking-tight">
              {current.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              {current.desc}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="pt-6 pb-4 flex flex-col items-center gap-4">
          {/* Pagination Dots */}
          <div className="flex items-center gap-2">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                aria-label={`Slide ${i + 1}`}
                onClick={() => {
                  setDirection(i > step ? 1 : -1);
                  setStep(i);
                }}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  i === step
                    ? "w-7 bg-[#0D7A6F] dark:bg-[#2DD4BF]"
                    : "w-2 bg-slate-200 dark:bg-slate-700"
                }`}
              />
            ))}
          </div>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={goNext}
            className="w-full py-3.5 px-6 rounded-full bg-[#0D7A6F] hover:bg-[#0A645B] active:scale-[0.99] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-[#0D7A6F]/20 transition-all cursor-pointer"
          >
            <span>
              {step < 2
                ? tr(language, "Lanjut", "Next")
                : tr(language, "Mulai Sekarang", "Get Started")}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {step === 2 && (
            <div className="text-center text-xs text-slate-500 dark:text-slate-400">
              <p>{tr(language, "Sudah punya akun?", "Already have an account?")}</p>
              <button
                type="button"
                onClick={onGoToLogin}
                className="mt-0.5 text-sm font-bold text-[#0D7A6F] dark:text-[#2DD4BF] hover:underline cursor-pointer"
              >
                {tr(language, "Masuk", "Log In")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SlideCollectVisual({ language }: { language: Language }) {
  return (
    <div className="flex flex-col items-center">
      {/* 3 Circular Icons with yellow dots */}
      <div className="flex items-center justify-center gap-4 mb-3">
        <div className="relative h-12 w-12 rounded-full bg-white dark:bg-zinc-800 shadow-sm flex items-center justify-center text-[#0D7A6F] dark:text-[#2DD4BF]">
          <FileText className="w-5 h-5" />
          <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
        </div>
        <div className="relative h-16 w-16 rounded-full bg-[#0D7A6F] shadow-md flex items-center justify-center text-white">
          <Calendar className="w-7 h-7" />
          <span className="absolute top-1.5 right-1.5 h-3 w-3 rounded-full bg-[#F5A623]" />
        </div>
        <div className="relative h-12 w-12 rounded-full bg-white dark:bg-zinc-800 shadow-sm flex items-center justify-center text-[#0D7A6F] dark:text-[#2DD4BF]">
          <Folder className="w-5 h-5" />
          <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
        </div>
      </div>

      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white dark:bg-zinc-800 text-[11px] font-semibold text-[#0D7A6F] dark:text-[#2DD4BF] shadow-xs mb-3.5">
        <ArrowDown className="w-3 h-3" />{" "}
        {tr(language, "Terkumpul otomatis", "Collected automatically")}
      </span>

      {/* Pusat Akademik Card */}
      <div className="w-full rounded-2xl bg-white dark:bg-[#18181B] p-3.5 shadow-sm border border-slate-100/80 dark:border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Layers className="w-3.5 h-3.5 text-[#0D7A6F] dark:text-[#2DD4BF]" />
            {tr(language, "Pusat Akademik", "Academic Hub")}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#E6F7F4] dark:bg-[#143536] text-[10px] font-bold text-[#0D7A6F] dark:text-[#2DD4BF]">
            {tr(language, "3 terkumpul", "3 collected")}
          </span>
        </div>

        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-zinc-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-[#E3F6F3] dark:bg-[#143536] flex items-center justify-center text-[#0D7A6F] dark:text-[#2DD4BF] shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">
                {tr(language, "Analisis Regresi Linear", "Linear Regression Analysis")}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {tr(language, "Statistika · Tugas Kuliah", "Statistics · Assignment")}
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#FFEBEB] dark:bg-red-950/60 text-[10px] font-bold text-[#DC2626] dark:text-red-400">
            {tr(language, "Tugas", "Task")}
          </span>
        </div>

        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-zinc-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-[#FEF4D1] dark:bg-amber-950/60 flex items-center justify-center text-[#B45309] dark:text-amber-400 shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">
                {tr(language, "Pengantar Bisnis", "Intro to Business")}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {tr(language, "Kamis, 13.00 · Ruang A1.12", "Thu, 13:00 · Room A1.12")}
              </p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#E6F7F4] dark:bg-[#143536] text-[10px] font-bold text-[#0D7A6F] dark:text-[#2DD4BF]">
            {tr(language, "Kuliah", "Class")}
          </span>
        </div>

        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-zinc-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-[#E3F6F3] dark:bg-[#143536] flex items-center justify-center text-[#0D7A6F] dark:text-[#2DD4BF] shrink-0">
              <Folder className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">Dataset regresi linear.csv</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {tr(language, "Materi Pertemuan 10 · 18 KB", "Week 10 Material · 18 KB")}
              </p>
            </div>
          </div>
          <CheckCircle2 className="w-4 h-4 text-[#0D7A6F] dark:text-[#2DD4BF] shrink-0" />
        </div>
      </div>
    </div>
  );
}

function SlideOrganizeVisual({ language }: { language: Language }) {
  return (
    <div className="space-y-3">
      {/* 1. Alin AI Quick Add Preview */}
      <div className="rounded-2xl bg-white dark:bg-[#18181B] p-3.5 shadow-sm border border-slate-100/80 dark:border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
            <span className="h-6 w-6 rounded-lg bg-[#0D7A6F] flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-[#F5A623]" />
            </span>
            {tr(language, "Alin · Asisten Akademik", "Alin · Academic Assistant")}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#E6F7F4] dark:bg-[#143536] text-[10px] font-bold text-[#0D7A6F] dark:text-[#2DD4BF]">
            {tr(language, "Ekstrak Otomatis", "Auto-Extract")}
          </span>
        </div>

        {/* User natural prompt bubble */}
        <div className="rounded-xl bg-slate-50 dark:bg-zinc-900 px-3 py-2 text-[11px] italic text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-700/60">
          &ldquo;
          {tr(
            language,
            "Kumpulin makalah UI/UX besok jam 20.00",
            "Submit UI/UX paper tomorrow at 20:00"
          )}
          &rdquo;
        </div>

        {/* Extracted task preview */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#E6F7F4]/70 dark:bg-[#143536]/60 px-3 py-2 border border-[#0D7A6F]/15">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {tr(language, "Makalah UI/UX", "UI/UX Paper")}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-300 truncate">
              {tr(
                language,
                "Perancangan UI/UX · Besok, 20.00",
                "UI/UX Design · Tomorrow, 20:00"
              )}
            </p>
          </div>
          <CheckCircle2 className="w-4 h-4 text-[#0D7A6F] dark:text-[#2DD4BF] shrink-0" />
        </div>
      </div>

      {/* 2. Gabung Kode Kelas Card */}
      <div className="rounded-2xl bg-white dark:bg-[#18181B] p-3.5 shadow-sm border border-slate-100/80 dark:border-white/[0.08]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative h-10 w-10 rounded-xl bg-[#E6F7F4] dark:bg-[#143536] flex items-center justify-center text-[#0D7A6F] dark:text-[#2DD4BF] shrink-0">
              <Users className="w-5 h-5" />
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">Bisnis Digital 2026 A</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {tr(language, "28 anggota · Sinkron otomatis", "28 members · Auto-synced")}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#0D7A6F] text-white text-[10px] font-extrabold tracking-wide shrink-0">
            BISDIG-26A
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E3F6F3] dark:bg-teal-950/60 text-[10px] font-bold text-[#0D7A6F] dark:text-[#2DD4BF]">
            <CheckCircle2 className="w-3 h-3" />{" "}
            {tr(language, "3 Jadwal masuk", "3 Classes synced")}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF4D1] dark:bg-amber-950/60 text-[10px] font-bold text-[#B45309] dark:text-amber-300">
            <CheckCircle2 className="w-3 h-3" />{" "}
            {tr(language, "2 Tugas tersinkron", "2 Tasks synced")}
          </span>
        </div>
      </div>

      {/* 3. Compact Personal Status Strip */}
      <div className="rounded-2xl bg-white dark:bg-[#18181B] px-3.5 py-2.5 shadow-sm border border-slate-100/80 dark:border-white/[0.08] flex items-center justify-between text-[10px] font-bold">
        <span className="text-slate-500 dark:text-slate-400">
          {tr(language, "Status personal:", "Personal status:")}
        </span>
        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-full bg-[#FFEBEB] dark:bg-red-950/50 text-[#B91C1C] dark:text-red-400">
            {tr(language, "Belum mulai", "Not started")}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#FEF4D1] dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300">
            {tr(language, "Dikerjakan", "In progress")}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#E3F6F3] dark:bg-teal-950/50 text-[#0D7A6F] dark:text-[#2DD4BF]">
            {tr(language, "Selesai", "Done")}
          </span>
        </div>
      </div>
    </div>
  );
}

function SlideRemindVisual({ language }: { language: Language }) {
  return (
    <div className="space-y-3">
      {/* Teal Countdown Card */}
      <div className="rounded-2xl bg-[#0D7A6F] text-white p-4 shadow-md">
        <div className="flex items-center justify-between mb-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90">
            <Clock className="w-3.5 h-3.5" />{" "}
            {tr(language, "Sisa waktu pengumpulan", "Time left until due")}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFEBEB] text-[10px] font-bold text-[#DC2626]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#DC2626]" />{" "}
            {tr(language, "H-1", "1d left")}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { num: "04", label: tr(language, "Hari", "Days") },
            { num: "14", label: tr(language, "Jam", "Hours") },
            { num: "18", label: tr(language, "Menit", "Mins") },
          ].map((b) => (
            <div
              key={b.label}
              className="rounded-xl bg-white text-center py-2.5 text-[#0D7A6F]"
            >
              <p className="text-xl font-extrabold leading-none">{b.num}</p>
              <p className="mt-1 text-[10px] font-medium text-slate-500">
                {b.label}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-white/90">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6BE3CF]" />
          {tr(
            language,
            "H-2 · Cicil sekarang, tenang kemudian.",
            "2 days early · Start now, stay calm later."
          )}
        </p>
      </div>

      {/* WA Reminder Preview Card */}
      <div className="rounded-2xl bg-white dark:bg-[#18181B] p-3.5 shadow-sm border border-slate-100/80 dark:border-white/[0.08]">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="relative h-9 w-9 rounded-xl bg-[#E6F7F4] dark:bg-[#143536] flex items-center justify-center text-[#0D7A6F] dark:text-[#2DD4BF]">
              <MessageCircle className="w-4 h-4" />
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
            </div>
            <div>
              <p className="text-xs font-bold">
                {tr(language, "Pengingat WhatsApp", "WhatsApp Reminder")}
              </p>
              <p className="text-[10px] font-semibold text-[#0D7A6F] dark:text-[#2DD4BF]">
                {tr(language, "2 Hari / 1 Hari / 12 Jam", "2 Days / 1 Day / 12 Hours")}
              </p>
            </div>
          </div>
          <div className="h-6 w-11 rounded-full bg-[#0D7A6F] p-0.5 flex justify-end items-center">
            <span className="h-5 w-5 rounded-full bg-white shadow-xs" />
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-zinc-900 p-2.5 border border-slate-100 dark:border-slate-700/60">
          <p className="text-[11px] leading-relaxed font-medium text-slate-800 dark:text-slate-200">
            &ldquo;
            {tr(
              language,
              "Halo Zidan! Analisis Regresi Linear deadline besok pukul 23.59 WIB.",
              "Hi Zidan! Linear Regression Analysis is due tomorrow at 23:59."
            )}
            &rdquo;
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            {tr(
              language,
              "Terkirim otomatis oleh Jadwalin · 08.00",
              "Sent automatically by Jadwalin · 08:00"
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
