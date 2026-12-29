"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Bell,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  Globe,
  HelpCircle,
  Info,
  KeyRound,
  LogOut,
  MessageSquare,
  Moon,
  RotateCcw,
  Settings,
  Shield,
  Sun,
  Snowflake,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useBackHandler } from "@/lib/backNavigation";
import { daily, localDate } from "@/lib/schedule";
import { getWaLeadTimeShort, tr } from "@/lib/i18n";
import { Language } from "@/types/jadwalin";

interface ProfilTabProps {
  onOpenWaModal: () => void;
  onOpenNotifs: () => void;
}

function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));

        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ProfilTab({ onOpenWaModal, onOpenNotifs }: ProfilTabProps) {
  const {
    currentUser,
    academicData,
    theme,
    setThemeMode,
    snowMode,
    setSnowMode,
    timeFormat,
    setTimeFormat,
    language,
    setLanguage,
    setActiveTab,
    updateCurrentUserProfile,
    changePassword,
    resetCurrentUserData,
    logout,
    replaySplash,
  } = useApp();

  const [subView, setSubView] = useState<"main" | "account" | "settings">(
    "main"
  );
  useBackHandler(subView !== "main", () => setSubView("main"), 50);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Edit profile state
  const [editName, setEditName] = useState(currentUser?.name || "");
  const [editMajor, setEditMajor] = useState(currentUser?.major || "");
  const [editSemester, setEditSemester] = useState(
    String(currentUser?.semester || 3)
  );
  const [editAvatar, setEditAvatar] = useState<string | null>(
    currentUser?.avatarUrl || null
  );
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Account security (change password)
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passMsg, setPassMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  const todayName = localDate();
  const initial = (currentUser?.name || "J").charAt(0).toUpperCase();

  const stats = useMemo(() => {
    const done = academicData.tasks.filter((t) => t.status === "selesai").length;
    const active = academicData.tasks.filter(
      (t) => t.status !== "selesai"
    ).length;
    const todayClasses = daily(academicData, todayName).classes.length;
    return { done, active, todayClasses };
  }, [academicData, todayName]);

  const openEdit = () => {
    setEditName(currentUser?.name || "");
    setEditMajor(currentUser?.major || "");
    setEditSemester(String(currentUser?.semester || 3));
    setEditAvatar(currentUser?.avatarUrl || null);
    setShowEditModal(true);
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressAvatarImage(file);
      setEditAvatar(compressed);
    } catch {
      // Ignore corrupt image
    }
    e.target.value = "";
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    updateCurrentUserProfile({
      name: editName.trim(),
      major: editMajor.trim() || "Bisnis Digital",
      semester: Number(editSemester) || 3,
      avatarUrl: editAvatar,
    });
    setShowEditModal(false);
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    const res = changePassword(oldPass, newPass);
    if (!res.ok) {
      setPassMsg({ type: "err", text: res.error || "Gagal mengubah sandi." });
    } else {
      setPassMsg({ type: "ok", text: "Kata sandi berhasil diperbarui." });
      setOldPass("");
      setNewPass("");
    }
  };

  const handleCopyCode = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1600);
  };

  const providerLabel =
    currentUser?.authProvider === "google_sim"
      ? tr(language, "Google (Simulasi Pameran)", "Google (Demo Simulation)")
      : currentUser?.authProvider === "whatsapp_sim"
      ? tr(language, "WhatsApp (Simulasi Pameran)", "WhatsApp (Demo Simulation)")
      : tr(language, "Email & Kata Sandi", "Email & Password");

  /* ---------- Sub-screen 1: Akun Saya (Lengkap) ---------- */
  if (subView === "account") {
    return (
      <div className="px-5 pt-[max(1.5rem,env(safe-area-inset-top))] space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSubView("main")}
            aria-label="Kembali ke Profil"
            className="h-9 w-9 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-zinc-200 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
            {tr(language, "Akun Saya", "My Account")}
          </h1>
          <button
            type="button"
            onClick={openEdit}
            className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] cursor-pointer"
          >
            {tr(language, "Edit", "Edit")}
          </button>
        </div>

        {/* 1. Identitas & Akademik */}
        <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-4 space-y-4">
          <div className="flex items-center gap-3.5">
            {currentUser?.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                className="h-14 w-14 rounded-full object-cover border border-slate-200 dark:border-white/10 shrink-0"
              />
            ) : (
              <div className="h-14 w-14 rounded-full bg-[#F5A623] text-zinc-950 font-extrabold text-xl flex items-center justify-center shrink-0">
                {initial}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-base font-extrabold text-slate-900 dark:text-zinc-50 truncate">
                {currentUser?.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                {currentUser?.email}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-white/[0.06] text-xs">
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-slate-400 dark:text-zinc-500">
                {tr(language, "Program Studi", "Major")}
              </span>
              <span className="font-semibold text-right">
                {currentUser?.major}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-slate-400 dark:text-zinc-500">Semester</span>
              <span className="font-semibold">
                Semester {currentUser?.semester}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-slate-400 dark:text-zinc-500">
                {tr(language, "WhatsApp Reminder", "WhatsApp Reminder")}
              </span>
              <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                {currentUser?.waNumber || tr(language, "Belum dihubungkan", "Not connected")}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-slate-400 dark:text-zinc-500">
                {tr(language, "Metode Masuk", "Sign-In Method")}
              </span>
              <span className="font-semibold">{providerLabel}</span>
            </div>
          </div>
        </div>

        {/* 2. Sandi & Keamanan */}
        <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <h2 className="text-sm font-bold">
              {tr(language, "Sandi & Keamanan", "Password & Security")}
            </h2>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-2.5">
            {currentUser?.authProvider === "email" && (
              <input
                type="password"
                required
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
                placeholder={tr(language, "Kata sandi saat ini", "Current password")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-zinc-900 text-xs"
              />
            )}
            <input
              type="password"
              required
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder={tr(
                language,
                "Kata sandi baru (min. 6 karakter)",
                "New password (min. 6 chars)"
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-zinc-900 text-xs"
            />
            {passMsg && (
              <p
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  passMsg.type === "ok"
                    ? "text-[#0F766E] dark:text-[#14B8A6]"
                    : "text-red-500"
                }`}
              >
                {passMsg.type === "ok" && <CheckCircle2 className="w-3.5 h-3.5" />}
                {passMsg.text}
              </p>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold cursor-pointer"
            >
              {tr(language, "Perbarui Kata Sandi", "Update Password")}
            </button>
          </form>

          <p className="text-[11px] text-slate-400 dark:text-zinc-500 leading-relaxed">
            {tr(
              language,
              "Data tersimpan lokal di perangkatmu sesuai prinsip pelindungan data UU PDP No. 27/2022.",
              "Data is stored locally on your device following data protection principles (UU PDP No. 27/2022)."
            )}
          </p>
        </div>

        {/* 3. Kelas & Kode Kelas yang Diikuti */}
        <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h2 className="text-sm font-bold">
                {tr(language, "Kelas & Kode Kelas", "Classes & Class Codes")} ({academicData.classes.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("kelas")}
              className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
            >
              {tr(language, "Kelola →", "Manage →")}
            </button>
          </div>

          {academicData.classes.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              {tr(
                language,
                "Kamu belum bergabung di kelas mana pun.",
                "You haven't joined any class yet."
              )}
            </p>
          ) : (
            <div className="space-y-2">
              {academicData.classes.map((cls) => (
                <div
                  key={cls.id}
                  className="rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/60 dark:border-white/[0.06] px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{cls.name}</p>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400">
                      {cls.role === "admin"
                        ? tr(language, "Admin Kelas", "Class Admin")
                        : tr(language, "Anggota", "Member")}{" "}
                      ·{" "}
                      <span className="font-mono font-bold text-[#0F766E] dark:text-[#14B8A6]">
                        {cls.code}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(cls.code)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-white/[0.08] text-[10px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedCode === cls.code ? (
                      <>
                        <Check className="w-3 h-3 text-[#14B8A6]" />{" "}
                        {tr(language, "Tersalin", "Copied")}
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> {tr(language, "Salin", "Copy")}
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Edit Profile Modal accessible from Account screen too */}
        <EditProfileModal
          open={showEditModal}
          onClose={() => setShowEditModal(false)}
          language={language}
          email={currentUser?.email}
          initial={initial}
          editName={editName}
          setEditName={setEditName}
          editMajor={editMajor}
          setEditMajor={setEditMajor}
          editSemester={editSemester}
          setEditSemester={setEditSemester}
          editAvatar={editAvatar}
          setEditAvatar={setEditAvatar}
          avatarInputRef={avatarInputRef}
          onAvatarFile={handleAvatarFile}
          onSubmit={handleSaveProfile}
        />
      </div>
    );
  }

  /* ---------- Sub-screen 2: Pengaturan ---------- */
  if (subView === "settings") {
    return (
      <div className="px-5 pt-[max(1.5rem,env(safe-area-inset-top))] space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setSubView("main")}
            aria-label="Kembali ke Profil"
            className="h-9 w-9 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] flex items-center justify-center text-slate-700 dark:text-zinc-200 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-base font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
            {tr(language, "Pengaturan", "Settings")}
          </h1>
          <div className="w-9" />
        </div>

        {/* Section 1: Tampilan & Bahasa */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2 px-1">
            {tr(language, "Tampilan & Bahasa", "Appearance & Language")}
          </p>
          <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            <div className="px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {theme === "dark" ? (
                  <Moon className="w-4 h-4 text-[#14B8A6]" />
                ) : (
                  <Sun className="w-4 h-4 text-[#0F766E]" />
                )}
                <span className="text-sm font-semibold">
                  {tr(language, "Tema Aplikasi", "App Theme")}
                </span>
              </div>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-900 p-1 rounded-lg border border-transparent dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setThemeMode("light")}
                  className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    theme === "light"
                      ? "bg-[#0F766E] text-white"
                      : "text-slate-500 dark:text-zinc-400"
                  }`}
                >
                  {tr(language, "Terang", "Light")}
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode("dark")}
                  className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    theme === "dark"
                      ? "bg-[#0F766E] text-white"
                      : "text-slate-500 dark:text-zinc-400"
                  }`}
                >
                  {tr(language, "Gelap", "Dark")}
                </button>
              </div>
            </div>

            <div className="px-4 py-3.5">
              <div className="flex items-center gap-3 text-sm font-semibold">
                <Snowflake className="size-4 text-teal-brand dark:text-teal-400" />
                {tr(language, "Efek salju di Beranda", "Home snowfall")}
              </div>
              <div className="mt-3 flex rounded-xl bg-slate-100 p-1 dark:bg-zinc-900" role="group"
                aria-label={tr(language, "Efek salju", "Snowfall")}>
                {(["auto", "always", "off"] as const).map(mode => (
                  <button key={mode} aria-pressed={snowMode === mode} onClick={() => setSnowMode(mode)}
                    className={`min-h-10 flex-1 cursor-pointer rounded-lg px-1 text-xs font-semibold ${snowMode === mode
                      ? "bg-teal-brand text-white" : "text-slate-600 dark:text-zinc-300"}`}>
                    {mode === "auto" ? tr(language, "Otomatis", "Auto")
                      : mode === "always" ? tr(language, "Selalu aktif", "Always on")
                      : tr(language, "Nonaktif", "Off")}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                {tr(language, "Otomatis setiap 1 Desember–10 Januari. Animasi mengikuti pengaturan kurangi gerakan di perangkat.", "Automatic from December 1 to January 10. Respects your device’s reduced motion setting.")}
              </p>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-3 font-semibold">
                <Globe className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Bahasa", "Language")}
              </span>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-900 p-1 rounded-lg border border-transparent dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setLanguage("id")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    language === "id"
                      ? "bg-[#0F766E] text-white"
                      : "text-slate-500 dark:text-zinc-400"
                  }`}
                >
                  Indonesia
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                    language === "en"
                      ? "bg-[#0F766E] text-white"
                      : "text-slate-500 dark:text-zinc-400"
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setTimeFormat(timeFormat === "24h" ? "12h" : "24h")
              }
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <Clock className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Format Waktu", "Time Format")}
              </span>
              <span className="text-xs text-slate-400 dark:text-zinc-500 font-semibold inline-flex items-center gap-1">
                {timeFormat === "24h"
                  ? tr(language, "24 Jam", "24-Hour")
                  : tr(language, "12 Jam (AM/PM)", "12-Hour (AM/PM)")}{" "}
                <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>

        {/* Section 2: Data & Privasi */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2 px-1">
            {tr(language, "Data & Privasi", "Data & Privacy")}
          </p>
          <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <Shield className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Privasi & Izin Aplikasi", "Privacy & Permissions")}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
            </button>

            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <Trash2 className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Hapus Cache / Reset Data", "Clear Cache / Reset Data")}
              </span>
              <span className="text-xs text-slate-400 dark:text-zinc-500 font-semibold inline-flex items-center gap-1">
                {tr(language, "Lokal", "Local")} <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>

        {/* Section 3: Bantuan & Informasi */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2 px-1">
            {tr(language, "Bantuan & Informasi", "Help & Information")}
          </p>
          <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFaqModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <HelpCircle className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Pusat Bantuan (FAQ)", "Help Center (FAQ)")}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
            </button>

            <button
              type="button"
              onClick={() => {
                setFeedbackSent(false);
                setFeedbackText("");
                setShowFeedbackModal(true);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <MessageSquare className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Beri Masukan", "Send Feedback")}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
            </button>

            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <FileText className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Syarat & Kebijakan Privasi", "Terms & Privacy Policy")}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
            </button>

            <button
              type="button"
              onClick={() => setShowAboutModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <Info className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Tentang Jadwalin", "About Jadwalin")}
              </span>
              <span className="text-xs text-slate-400 dark:text-zinc-500 font-semibold inline-flex items-center gap-1">
                v1.0.0 <ChevronRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={replaySplash}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <RotateCcw className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                {tr(language, "Putar Ulang Animasi Splash", "Replay Splash Animation")}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
            </button>
          </div>
        </div>

        <p className="text-center text-[11px] text-slate-400 dark:text-zinc-500 pt-2">
          Jadwalin — Your Academic Life, Organized.
        </p>

        {/* Modals */}
        <PrivacyPolicyModal
          open={showPrivacyModal}
          onClose={() => setShowPrivacyModal(false)}
          language={language}
        />
        <AboutModal
          open={showAboutModal}
          onClose={() => setShowAboutModal(false)}
          language={language}
        />
        <BottomSheet
          open={showFaqModal}
          onClose={() => setShowFaqModal(false)}
          title={tr(language, "Pusat Bantuan (FAQ)", "Help Center (FAQ)")}
          badge={tr(language, "Panduan Cepat", "Quick Guide")}
        >
          <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
            <div>
              <p className="font-bold text-slate-900 dark:text-zinc-50">
                {tr(
                  language,
                  "Apakah Jadwalin perlu login akun LMS Elena?",
                  "Does Jadwalin require my LMS (Elena) password?"
                )}
              </p>
              <p className="text-slate-500 dark:text-zinc-400 mt-0.5">
                {tr(
                  language,
                  "Tidak. Demi keamanan privasi, Jadwalin menggunakan tautan langsung ke Elena, impor kalender .ics, Kode Kelas, dan Alin AI.",
                  "No. For privacy and security, Jadwalin uses direct Elena links, .ics calendar import, Class Codes, and Alin AI."
                )}
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-zinc-50">
                {tr(language, "Di mana data saya disimpan?", "Where is my data stored?")}
              </p>
              <p className="text-slate-500 dark:text-zinc-400 mt-0.5">
                {tr(
                  language,
                  "Pada versi MVP Pameran ini, seluruh data tersimpan lokal di perangkat Anda (localStorage).",
                  "In this Exhibition MVP version, all data is stored locally on your device (localStorage)."
                )}
              </p>
            </div>
          </div>
        </BottomSheet>

        <BottomSheet
          open={showFeedbackModal}
          onClose={() => setShowFeedbackModal(false)}
          title={tr(language, "Beri Masukan", "Send Feedback")}
          badge={tr(language, "Pameran Jadwalin", "Jadwalin Exhibition")}
        >
          {feedbackSent ? (
            <div className="py-4 text-center space-y-2">
              <p className="text-sm font-bold text-[#0F766E] dark:text-[#14B8A6]">
                {tr(language, "Terima kasih atas masukanmu!", "Thank you for your feedback!")}
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                {tr(
                  language,
                  "Saranmu sangat membantu pengembangan Jadwalin selanjutnya.",
                  "Your suggestions help improve future versions of Jadwalin."
                )}
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (feedbackText.trim()) setFeedbackSent(true);
              }}
              className="space-y-3"
            >
              <textarea
                rows={4}
                required
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder={tr(
                  language,
                  "Tulis kesan atau saran fitur untuk Jadwalin...",
                  "Write your feedback or feature suggestions for Jadwalin..."
                )}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
              >
                {tr(language, "Kirim Masukan", "Submit Feedback")}
              </button>
            </form>
          )}
        </BottomSheet>

        <BottomSheet
          open={showResetModal}
          onClose={() => setShowResetModal(false)}
          title={tr(language, "Hapus Cache / Reset Data", "Clear Cache / Reset Data")}
          badge={tr(language, "Penyimpanan Lokal", "Local Storage")}
        >
          <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed mb-4">
            {tr(
              language,
              "Tindakan ini akan mengembalikan tugas, jadwal, dan kelas pada akun ini ke kondisi awal.",
              "This action will reset tasks, schedules, and classes on this account back to their initial state."
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              resetCurrentUserData();
              setShowResetModal(false);
            }}
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
          >
            {tr(language, "Ya, Reset Data Akun Ini", "Yes, Reset Account Data")}
          </button>
        </BottomSheet>
      </div>
    );
  }

  /* ---------- Main Profil View ---------- */
  return (
    <div className="px-5 pt-[max(1.5rem,env(safe-area-inset-top))] space-y-5">
      <h1 className="text-center text-base font-bold tracking-tight">
        {tr(language, "Profil", "Profile")}
      </h1>

      {/* Identity Row */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={openEdit}
            className="relative shrink-0 cursor-pointer group"
            title="Ganti foto profil"
          >
            {currentUser?.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.name}
                className="h-14 w-14 rounded-full object-cover border border-slate-200 dark:border-white/10"
              />
            ) : (
              <div className="h-14 w-14 rounded-full bg-[#F5A623] text-zinc-950 font-extrabold text-xl flex items-center justify-center">
                {initial}
              </div>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-[#0F766E] text-white flex items-center justify-center ring-2 ring-[#F8FAFC] dark:ring-[#09090B]">
              <Camera className="w-2.5 h-2.5" />
            </span>
          </button>
          <div className="min-w-0">
            <p className="text-lg font-extrabold text-slate-900 dark:text-zinc-50 truncate">
              {currentUser?.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400 truncate">
              {currentUser?.major} · Semester {currentUser?.semester}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openEdit}
          className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline shrink-0 cursor-pointer"
        >
          {tr(language, "Edit profil", "Edit profile")}
        </button>
      </div>

      {/* Ringkasan Akademik */}
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50 mb-3">
          {tr(language, "Ringkasan akademik", "Academic summary")}
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#E3F6F3] dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-2xl font-extrabold text-[#0F766E] dark:text-[#14B8A6]">
                {stats.done}
              </p>
              <span className="h-2 w-2 rounded-full bg-[#14B8A6]" />
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-zinc-400 mt-1">
              {tr(language, "Tugas selesai", "Completed tasks")}
            </p>
          </div>

          <div className="rounded-xl bg-[#FFEBEB] dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-2xl font-extrabold text-red-600 dark:text-red-400">
                {stats.active}
              </p>
              <span className="h-2 w-2 rounded-full bg-red-500" />
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-zinc-400 mt-1">
              {tr(language, "Belum selesai", "Remaining tasks")}
            </p>
          </div>

          <div className="rounded-xl bg-[#FEF4D1] dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-2xl font-extrabold text-amber-700 dark:text-amber-400">
                {stats.todayClasses}
              </p>
              <span className="h-2 w-2 rounded-full bg-amber-500" />
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-zinc-400 mt-1">
              {tr(language, "Kelas hari ini", "Classes today")}
            </p>
          </div>

          <div
            onClick={onOpenWaModal}
            className="rounded-xl bg-[#E6F7F4] dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] p-3.5 flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-zinc-400">
                {tr(language, "Pengingat WA", "WA Reminder")}
              </span>
              <span
                className={`h-5 w-9 rounded-full p-0.5 flex items-center transition-all ${
                  currentUser?.waReminderEnabled
                    ? "bg-[#0F766E] justify-end"
                    : "bg-slate-300 dark:bg-zinc-700 justify-start"
                }`}
              >
                <span className="h-4 w-4 rounded-full bg-white shadow-xs" />
              </span>
            </div>
            <p className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] mt-1">
              {currentUser?.waReminderEnabled
                ? tr(
                    language,
                    `${getWaLeadTimeShort(currentUser.waReminderLeadTime, "id")} aktif`,
                    `${getWaLeadTimeShort(currentUser.waReminderLeadTime, "en")} active`
                  )
                : tr(language, "Belum aktif", "Inactive")}
            </p>
          </div>
        </div>
      </div>

      {/* Menu List */}
      <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
        <button
          type="button"
          onClick={() => {
            setPassMsg(null);
            setSubView("account");
          }}
          className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="inline-flex items-center gap-3">
            <User className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            {tr(language, "Akun saya", "My account")}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
        </button>

        <button
          type="button"
          onClick={onOpenNotifs}
          className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="inline-flex items-center gap-3">
            <Bell className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            {tr(language, "Notifikasi", "Notifications")}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
        </button>

        <button
          type="button"
          onClick={onOpenWaModal}
          className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="inline-flex items-center gap-3">
            <MessageSquare className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            {tr(language, "Integrasi WhatsApp", "WhatsApp Integration")}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("kelas")}
          className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="inline-flex items-center gap-3">
            <Users className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            {tr(language, "Kelas & Grup saya", "My Classes & Groups")}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
        </button>

        <button
          type="button"
          onClick={() => setSubView("settings")}
          className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
        >
          <span className="inline-flex items-center gap-3">
            <Settings className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            {tr(language, "Pengaturan", "Settings")}
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
        </button>
      </div>

      {/* Keluar Button (opens confirmation warning first) */}
      <button
        type="button"
        onClick={() => setShowLogoutModal(true)}
        className="w-full py-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#18181B] text-slate-700 dark:text-zinc-200 hover:border-red-400/50 hover:text-red-600 dark:hover:text-red-400 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <LogOut className="w-4 h-4" /> {tr(language, "Keluar", "Log Out")}
      </button>

      {/* Logout Confirmation BottomSheet */}
      <BottomSheet
        open={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        title={tr(language, "Konfirmasi Keluar", "Confirm Log Out")}
        badge={currentUser?.email}
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
            {tr(
              language,
              "Apakah Anda yakin ingin logout dari akun ini? Anda perlu masuk kembali untuk mengakses jadwal dan tugas Anda.",
              "Are you sure you want to log out of this account? You will need to sign in again to access your schedule and tasks."
            )}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowLogoutModal(false)}
              className="flex-1 py-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 font-bold text-sm cursor-pointer"
            >
              {tr(language, "Batal", "Cancel")}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLogoutModal(false);
                logout();
              }}
              className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
            >
              {tr(language, "Ya, Keluar", "Yes, Log Out")}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Profile Modal (with Photo Upload) */}
      <EditProfileModal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        language={language}
        email={currentUser?.email}
        initial={initial}
        editName={editName}
        setEditName={setEditName}
        editMajor={editMajor}
        setEditMajor={setEditMajor}
        editSemester={editSemester}
        setEditSemester={setEditSemester}
        editAvatar={editAvatar}
        setEditAvatar={setEditAvatar}
        avatarInputRef={avatarInputRef}
        onAvatarFile={handleAvatarFile}
        onSubmit={handleSaveProfile}
      />
    </div>
  );
}

function EditProfileModal({
  open,
  onClose,
  language,
  email,
  initial,
  editName,
  setEditName,
  editMajor,
  setEditMajor,
  editSemester,
  setEditSemester,
  editAvatar,
  setEditAvatar,
  avatarInputRef,
  onAvatarFile,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  language: Language;
  email?: string;
  initial: string;
  editName: string;
  setEditName: (v: string) => void;
  editMajor: string;
  setEditMajor: (v: string) => void;
  editSemester: string;
  setEditSemester: (v: string) => void;
  editAvatar: string | null;
  setEditAvatar: (v: string | null) => void;
  avatarInputRef: React.RefObject<HTMLInputElement | null>;
  onAvatarFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={tr(language, "Edit Profil", "Edit Profile")}
      badge={email}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {/* Avatar Uploader */}
        <div className="flex flex-col items-center gap-2.5">
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={onAvatarFile}
            className="hidden"
          />
          {editAvatar ? (
            <img
              src={editAvatar}
              alt="Foto profil"
              className="h-20 w-20 rounded-full object-cover border-2 border-[#0F766E]/40"
            />
          ) : (
            <div className="h-20 w-20 rounded-full bg-[#F5A623] text-zinc-950 font-extrabold text-2xl flex items-center justify-center">
              {initial}
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="px-3.5 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />{" "}
              {editAvatar
                ? tr(language, "Ganti Foto", "Change Photo")
                : tr(language, "Unggah Foto", "Upload Photo")}
            </button>
            {editAvatar && (
              <button
                type="button"
                onClick={() => setEditAvatar(null)}
                className="px-3 py-1.5 rounded-lg bg-red-500/10 text-xs font-bold text-red-600 dark:text-red-400 cursor-pointer"
              >
                {tr(language, "Hapus", "Remove")}
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">
            {tr(language, "Nama Lengkap", "Full Name")}
          </label>
          <input
            type="text"
            required
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Program Studi", "Major")}
            </label>
            <input
              type="text"
              value={editMajor}
              onChange={(e) => setEditMajor(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Semester</label>
            <select
              value={editSemester}
              onChange={(e) => setEditSemester(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Sem {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
        >
          {tr(language, "Simpan Perubahan", "Save Changes")}
        </button>
      </form>
    </BottomSheet>
  );
}

function PrivacyPolicyModal({
  open,
  onClose,
  language,
}: {
  open: boolean;
  onClose: () => void;
  language: Language;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={tr(language, "Syarat & Kebijakan Privasi", "Terms & Privacy Policy")}
      badge="UU PDP No. 27/2022 · UU ITE · PP PSTE"
    >
      <div className="max-h-72 overflow-y-auto pr-1 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
        {language === "en" ? (
          <>
            <p>
              <strong>1. Legal Compliance:</strong> Jadwalin is designed with
              reference to Indonesian Personal Data Protection Law (
              <strong>UU PDP No. 27/2022</strong>), Electronic Information Law (
              <strong>UU ITE</strong>), and <strong>PP No. 71/2019</strong>.
            </p>
            <p>
              <strong>2. Data Minimization &amp; Local Storage:</strong> In this
              Exhibition PWA version, profile, schedule, task, and class data are
              stored locally in your browser (<code>localStorage</code>). Jadwalin
              never asks for your campus LMS password.
            </p>
            <p>
              <strong>3. Third-Party Links &amp; AI:</strong> &ldquo;Open in
              Elena&rdquo; links directly to your official LMS. Alin AI only
              processes messages or images you explicitly send.
            </p>
            <p>
              <strong>4. User Rights:</strong> You can update or delete all local
              data at any time via <em>Edit Profile</em> and{" "}
              <em>Settings &gt; Clear Cache</em>.
            </p>
          </>
        ) : (
          <>
            <p>
              <strong>1. Dasar Hukum &amp; Kepatuhan:</strong> Jadwalin dirancang
              dengan mengacu pada ketentuan{" "}
              <strong>
                UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)
              </strong>
              ,{" "}
              <strong>UU Informasi dan Transaksi Elektronik (UU ITE)</strong>, serta{" "}
              <strong>PP No. 71 Tahun 2019 (PP PSTE)</strong>.
            </p>
            <p>
              <strong>2. Minimisasi Data &amp; Penyimpanan Lokal:</strong> Pada
              versi PWA Pameran ini, data profil, jadwal kuliah, tugas, dan kode
              kelas disimpan secara lokal di browser perangkat Anda (
              <code>localStorage</code>). Jadwalin tidak menyimpan kredensial akun
              LMS kampus (Elena) Anda dan tidak melakukan <em>scraping</em> ilegal.
            </p>
            <p>
              <strong>3. Integrasi Pihak Ketiga:</strong> Tautan &ldquo;Buka di
              Elena&rdquo; mengarahkan langsung ke situs resmi LMS kampus. Fitur
              Alin AI hanya memproses teks/gambar yang Anda kirimkan secara eksplisit
              untuk membantu ekstraksi jadwal dan tugas.
            </p>
            <p>
              <strong>4. Hak Subjek Data:</strong> Anda berhak mengakses,
              memperbarui, dan menghapus seluruh data lokal Anda kapan saja melalui
              menu <em>Edit Profil</em> dan <em>Pengaturan &gt; Hapus Cache</em>.
            </p>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mt-4 w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
      >
        {tr(language, "Mengerti", "Got it")}
      </button>
    </BottomSheet>
  );
}

function AboutModal({
  open,
  onClose,
  language,
}: {
  open: boolean;
  onClose: () => void;
  language: Language;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={tr(language, "Tentang Jadwalin", "About Jadwalin")}
      badge="v1.0.0 · Exhibition PWA MVP"
    >
      <div className="space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
        {language === "en" ? (
          <>
            <p>
              <strong>Jadwalin</strong> is a{" "}
              <em>Personal Academic Management System</em> Progressive Web App
              built around <strong>Collect, Organize, Remind</strong>.
            </p>
            <p>
              It helps students unify class schedules, task deadlines, Class Code
              sync, customizable WhatsApp reminders, and instant AI note-taking
              with <strong>Alin AI</strong>.
            </p>
          </>
        ) : (
          <>
            <p>
              <strong>Jadwalin</strong> adalah{" "}
              <em>Personal Academic Management System</em> berbasis Progressive Web
              App (PWA) dengan prinsip inti{" "}
              <strong>Collect, Organize, Remind</strong>.
            </p>
            <p>
              Membantu mahasiswa menyatukan jadwal kuliah, deadline tugas, sinkronisasi
              Kode Kelas, pengingat WhatsApp, serta pencatatan instan bersama{" "}
              <strong>Alin AI</strong>.
            </p>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mt-4 w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
      >
        {tr(language, "Tutup", "Close")}
      </button>
    </BottomSheet>
  );
}
