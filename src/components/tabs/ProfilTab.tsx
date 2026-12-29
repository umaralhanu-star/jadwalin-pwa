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
  Download,
  FileText,
  Globe,
  HelpCircle,
  Info,
  KeyRound,
  LogOut,
  MessageSquare,
  Moon,
  Pencil,
  RotateCcw,
  Settings,
  Shield,
  Snowflake,
  Sun,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useBackHandler } from "@/lib/backNavigation";
import { daily, localDate } from "@/lib/schedule";
import { downloadIcsFile } from "@/lib/icsParser";
import { DEMO_USER_ID } from "@/lib/storage";
import { getWaLeadTimeShort, tr } from "@/lib/i18n";
import { Language } from "@/types/jadwalin";

interface ProfilTabProps {
  onOpenWaModal: () => void;
  onOpenNotifs: () => void;
}

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";
const iconBtn =
  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors";
const listRow =
  "flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left transition-colors cursor-pointer";
const inputCls =
  "h-11 w-full rounded-xl bg-slate-100 px-4 text-sm text-slate-900 placeholder:text-slate-500 outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-400 dark:ring-teal-400";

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
    hasUnreadNotifs,
    feedbacks,
    submitFeedback,
    updateCurrentUserProfile,
    changePassword,
    resetCurrentUserData,
    deleteCurrentAccount,
    logout,
    replaySplash,
  } = useApp();

  const t = (id: string, en: string) => tr(language, id, en);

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
  const [showDeleteAccModal, setShowDeleteAccModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [icsExportNotice, setIcsExportNotice] = useState<string | null>(null);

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
    const done = academicData.tasks.filter((item) => item.status === "selesai").length;
    const active = academicData.tasks.filter(
      (item) => item.status !== "selesai"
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
      setPassMsg({
        type: "err",
        text: res.error || t("Gagal mengubah sandi.", "Failed to update password."),
      });
    } else {
      setPassMsg({
        type: "ok",
        text: t("Kata sandi berhasil diperbarui.", "Password updated successfully."),
      });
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
      ? t("Google (Simulasi)", "Google (Demo)")
      : currentUser?.authProvider === "whatsapp_sim"
      ? t("WhatsApp (Simulasi)", "WhatsApp (Demo)")
      : t("Email & Sandi", "Email & Password");

  const waStatusShort = currentUser?.waReminderEnabled
    ? t(
        `${getWaLeadTimeShort(currentUser.waReminderLeadTime, "id")} aktif`,
        `${getWaLeadTimeShort(currentUser.waReminderLeadTime, "en")} on`
      )
    : t("Belum aktif", "Off");

  /* ---------- Sub-screen 1: Akun Saya ---------- */
  if (subView === "account") {
    return (
      <div className="px-5 min-[375px]:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] space-y-6">
        <header className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubView("main")}
            aria-label={t("Kembali ke Profil", "Back to Profile")}
            className={`${iconBtn} -ml-2 text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-zinc-800`}
          >
            <ChevronLeft size={22} />
          </button>
          <div className="mr-auto min-w-0">
            <h1 className="text-[22px] font-bold leading-tight tracking-tight">
              {t("Akun Saya", "My Account")}
            </h1>
          </div>
          <button
            type="button"
            onClick={openEdit}
            className={`min-h-11 px-2 text-[13px] font-semibold hover:underline cursor-pointer ${accent}`}
          >
            {t("Edit", "Edit")}
          </button>
        </header>

        {/* Identity Strip */}
        <section className="flex items-center gap-3.5 pb-1">
          {currentUser?.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              className="size-14 rounded-full object-cover ring-1 ring-slate-200 dark:ring-zinc-800 shrink-0"
            />
          ) : (
            <div className="size-14 rounded-full bg-amber-brand text-zinc-950 font-bold text-xl grid place-items-center shrink-0">
              {initial}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-[17px] font-bold tracking-tight truncate">
              {currentUser?.name}
            </p>
            <p className={`text-[13px] truncate ${muted}`}>{currentUser?.email}</p>
          </div>
        </section>

        {/* Academic Info List */}
        <section>
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
            {t("Informasi Akademik", "Academic Info")}
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800 text-sm">
            <div className="flex min-h-12 items-center justify-between gap-3 py-2.5">
              <span className={muted}>{t("Program Studi", "Major")}</span>
              <span className="font-semibold text-right">{currentUser?.major}</span>
            </div>
            <div className="flex min-h-12 items-center justify-between gap-3 py-2.5">
              <span className={muted}>Semester</span>
              <span className="font-semibold">
                Semester {currentUser?.semester}
              </span>
            </div>
            <div className="flex min-h-12 items-center justify-between gap-3 py-2.5">
              <span className={muted}>WhatsApp Reminder</span>
              <span className={`font-semibold ${accent}`}>
                {currentUser?.waNumber || t("Belum dihubungkan", "Not connected")}
              </span>
            </div>
            <div className="flex min-h-12 items-center justify-between gap-3 py-2.5">
              <span className={muted}>{t("Metode Masuk", "Sign-In Method")}</span>
              <span className="font-semibold">{providerLabel}</span>
            </div>
          </div>
        </section>

        {/* Sandi & Keamanan */}
        <section className="border-t border-slate-200 pt-5 dark:border-zinc-800 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound size={17} className={accent} />
            <h2 className="text-[16px] font-bold tracking-tight">
              {t("Sandi & Keamanan", "Password & Security")}
            </h2>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-2.5">
            {currentUser?.authProvider === "email" && (
              <input
                type="password"
                required
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
                placeholder={t("Kata sandi saat ini", "Current password")}
                className={inputCls}
              />
            )}
            <input
              type="password"
              required
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder={t(
                "Kata sandi baru (min. 6 karakter)",
                "New password (min. 6 chars)"
              )}
              className={inputCls}
            />
            {passMsg && (
              <p
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  passMsg.type === "ok"
                    ? accent
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {passMsg.type === "ok" && <CheckCircle2 className="size-3.5" />}
                {passMsg.text}
              </p>
            )}
            <button
              type="submit"
              className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              {t("Perbarui Kata Sandi", "Update Password")}
            </button>
          </form>

          <p className={`text-xs leading-relaxed ${muted}`}>
            {t(
              "Data tersimpan lokal di perangkatmu sesuai prinsip pelindungan data UU PDP No. 27/2022.",
              "Data is stored locally on your device following data protection principles (UU PDP No. 27/2022)."
            )}
          </p>
        </section>

        {/* Kelas & Kode Kelas */}
        <section className="border-t border-slate-200 pt-5 dark:border-zinc-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold tracking-tight">
              {t("Kelas & Kode Kelas", "Classes & Codes")} ({academicData.classes.length})
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab("kelas")}
              className={`py-1 text-[13px] font-semibold hover:underline cursor-pointer ${accent}`}
            >
              {t("Kelola", "Manage")}
            </button>
          </div>

          {academicData.classes.length === 0 ? (
            <p className={`py-3 text-sm ${muted}`}>
              {t(
                "Kamu belum bergabung di kelas mana pun.",
                "You haven't joined any class yet."
              )}
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-zinc-800">
              {academicData.classes.map((cls) => (
                <div
                  key={cls.id}
                  className="flex min-h-14 items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold truncate">{cls.name}</p>
                    <p className={`text-xs ${muted}`}>
                      {cls.role === "admin"
                        ? t("Admin Kelas", "Class Admin")
                        : t("Anggota", "Member")}{" "}
                      ·{" "}
                      <span className={`font-mono font-semibold ${accent}`}>
                        {cls.code}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(cls.code)}
                    className="h-9 px-3 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedCode === cls.code ? (
                      <>
                        <Check size={13} className={accent} /> {t("Tersalin", "Copied")}
                      </>
                    ) : (
                      <>
                        <Copy size={13} /> {t("Salin", "Copy")}
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Penghapusan Akun (Hak Subjek Data UU PDP) */}
        <section className="border-t border-slate-200 pt-5 pb-2 dark:border-zinc-800 space-y-2.5">
          <h2 className="text-[16px] font-bold tracking-tight text-red-600 dark:text-red-400">
            {t("Penghapusan Akun", "Account Deletion")}
          </h2>
          <p className={`text-xs leading-relaxed ${muted}`}>
            {t(
              "Sesuai hak penghapusan data pribadi (UU PDP No. 27/2022), kamu dapat menghapus akun beserta seluruh jadwal, tugas, dan riwayat chat Alin dari perangkat ini.",
              "Under personal data erasure rights (UU PDP No. 27/2022), you can permanently delete your account along with all schedules, tasks, and Alin chat history from this device."
            )}
          </p>
          <button
            type="button"
            onClick={() => setShowDeleteAccModal(true)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 hover:bg-red-500/15 text-sm font-semibold text-red-600 dark:text-red-400 transition-colors cursor-pointer"
          >
            <Trash2 size={16} />
            {t("Hapus Akun Saya", "Delete My Account")}
          </button>
        </section>

        <BottomSheet
          open={showDeleteAccModal}
          onClose={() => setShowDeleteAccModal(false)}
          title={t("Hapus Akun Permanen?", "Permanently Delete Account?")}
          badge={currentUser?.email}
        >
          {currentUser?.id === DEMO_USER_ID ? (
            <div className="space-y-4">
              <p className={`text-sm leading-relaxed ${muted}`}>
                {t(
                  "Akun Demo Pameran (Zidan) dilindungi agar tetap dapat dicoba oleh pengunjung berikutnya. Kamu dapat mengembalikan seluruh data akun ini ke kondisi awal lewat tombol Reset Data di bawah.",
                  "The Exhibition Demo Account (Zidan) is protected so future visitors can try it. You can reset all demo data back to its clean initial state below."
                )}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteAccModal(false)}
                  className="h-11 flex-1 rounded-xl bg-slate-100 dark:bg-zinc-900 text-sm font-semibold cursor-pointer"
                >
                  {t("Tutup", "Close")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetCurrentUserData();
                    setShowDeleteAccModal(false);
                  }}
                  className="h-11 flex-1 rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer"
                >
                  {t("Reset Data Demo", "Reset Demo Data")}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className={`text-sm leading-relaxed ${muted}`}>
                {t(
                  `Tindakan ini permanen dan tidak dapat dibatalkan. Akun "${currentUser?.name}" beserta seluruh tugas, jadwal, keanggotaan kelas/kelompok, dan chat Alin di perangkat ini akan dihapus sepenuhnya.`,
                  `This action is permanent and cannot be undone. Account "${currentUser?.name}" and all of its tasks, schedules, class/group memberships, and Alin chats on this device will be completely erased.`
                )}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteAccModal(false)}
                  className="h-11 flex-1 rounded-xl bg-slate-100 dark:bg-zinc-900 text-sm font-semibold cursor-pointer"
                >
                  {t("Batal", "Cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteAccModal(false);
                    deleteCurrentAccount();
                  }}
                  className="h-11 flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold cursor-pointer"
                >
                  {t("Ya, Hapus Akun", "Yes, Delete Account")}
                </button>
              </div>
            </div>
          )}
        </BottomSheet>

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
      <div className="px-5 min-[375px]:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] space-y-6">
        <header className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubView("main")}
            aria-label={t("Kembali ke Profil", "Back to Profile")}
            className={`${iconBtn} -ml-2 text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-zinc-800`}
          >
            <ChevronLeft size={22} />
          </button>
          <h1 className="text-[22px] font-bold leading-tight tracking-tight">
            {t("Pengaturan", "Settings")}
          </h1>
        </header>

        {/* Section 1: Tampilan & Bahasa */}
        <section>
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
            {t("Tampilan & Bahasa", "Appearance & Language")}
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            <div className="flex min-h-14 items-center justify-between gap-3 py-3">
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                {theme === "dark" ? (
                  <Moon size={18} className={accent} />
                ) : (
                  <Sun size={18} className={accent} />
                )}
                {t("Tema Aplikasi", "App Theme")}
              </span>
              <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setThemeMode("light")}
                  className={`min-h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    theme === "light"
                      ? "bg-teal-brand text-white"
                      : "text-slate-600 dark:text-zinc-300"
                  }`}
                >
                  {t("Terang", "Light")}
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode("dark")}
                  className={`min-h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    theme === "dark"
                      ? "bg-teal-brand text-white"
                      : "text-slate-600 dark:text-zinc-300"
                  }`}
                >
                  {t("Gelap", "Dark")}
                </button>
              </div>
            </div>

            <div className="py-3.5">
              <div className="flex items-center gap-3 text-[15px] font-semibold">
                <Snowflake size={18} className={accent} />
                {t("Efek salju di Beranda", "Home snowfall")}
              </div>
              <div
                className="mt-3 flex rounded-xl bg-slate-100 p-1 dark:bg-zinc-900"
                role="group"
                aria-label={t("Efek salju", "Snowfall")}
              >
                {(["auto", "always", "off"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={snowMode === mode}
                    onClick={() => setSnowMode(mode)}
                    className={`min-h-10 flex-1 cursor-pointer rounded-lg px-1 text-xs font-semibold transition-colors ${
                      snowMode === mode
                        ? "bg-teal-brand text-white"
                        : "text-slate-600 dark:text-zinc-300"
                    }`}
                  >
                    {mode === "auto"
                      ? t("Otomatis", "Auto")
                      : mode === "always"
                      ? t("Selalu aktif", "Always on")
                      : t("Nonaktif", "Off")}
                  </button>
                ))}
              </div>
              <p className={`mt-2 text-xs leading-relaxed ${muted}`}>
                {t(
                  "Otomatis setiap 1 Desember–10 Januari. Animasi mengikuti pengaturan kurangi gerakan di perangkat.",
                  "Automatic from December 1 to January 10. Respects your device’s reduced motion setting."
                )}
              </p>
            </div>

            <div className="flex min-h-14 items-center justify-between gap-3 py-3">
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <Globe size={18} className={accent} />
                {t("Bahasa", "Language")}
              </span>
              <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setLanguage("id")}
                  className={`min-h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    language === "id"
                      ? "bg-teal-brand text-white"
                      : "text-slate-600 dark:text-zinc-300"
                  }`}
                >
                  Indonesia
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={`min-h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    language === "en"
                      ? "bg-teal-brand text-white"
                      : "text-slate-600 dark:text-zinc-300"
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
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <Clock size={18} className={accent} />
                {t("Format Waktu", "Time Format")}
              </span>
              <span className={`inline-flex items-center gap-1 text-[13px] font-semibold ${muted}`}>
                {timeFormat === "24h"
                  ? t("24 Jam", "24-Hour")
                  : t("12 Jam (AM/PM)", "12-Hour (AM/PM)")}
                <ChevronRight size={17} />
              </span>
            </button>
          </div>
        </section>

        {/* Section 2: Data & Privasi */}
        <section>
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
            {t("Data & Privasi", "Data & Privacy")}
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            <button
              type="button"
              onClick={() => {
                const count = downloadIcsFile(
                  academicData,
                  currentUser?.name || "Mahasiswa"
                );
                setIcsExportNotice(
                  count > 0
                    ? t(
                        `Berhasil mengekspor ${count} jadwal & tugas ke file .ics.`,
                        `Exported ${count} schedule & task entries to .ics.`
                      )
                    : t(
                        "Belum ada jadwal atau tugas untuk diekspor.",
                        "No schedules or tasks to export yet."
                      )
                );
              }}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <Download size={18} className={accent} />
                {t("Ekspor Kalender (.ics)", "Export Calendar (.ics)")}
              </span>
              <span className={`inline-flex items-center gap-1 text-[13px] font-semibold ${muted}`}>
                .ics
                <ChevronRight size={17} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <Shield size={18} className={accent} />
                {t("Privasi & Izin Aplikasi", "Privacy & Permissions")}
              </span>
              <ChevronRight size={17} className={muted} />
            </button>

            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <Trash2 size={18} className={accent} />
                {t("Hapus Cache / Reset Data", "Clear Cache / Reset Data")}
              </span>
              <span className={`inline-flex items-center gap-1 text-[13px] font-semibold ${muted}`}>
                {t("Lokal", "Local")}
                <ChevronRight size={17} />
              </span>
            </button>
          </div>
          {icsExportNotice && (
            <p role="status" className={`mt-2 text-xs font-semibold ${accent}`}>
              {icsExportNotice}
            </p>
          )}
        </section>

        {/* Section 3: Bantuan & Informasi */}
        <section>
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
            {t("Bantuan & Informasi", "Help & Information")}
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            <button
              type="button"
              onClick={() => setShowFaqModal(true)}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <HelpCircle size={18} className={accent} />
                {t("Pusat Bantuan (FAQ)", "Help Center (FAQ)")}
              </span>
              <ChevronRight size={17} className={muted} />
            </button>

            <button
              type="button"
              onClick={() => {
                setFeedbackSent(false);
                setFeedbackText("");
                setShowFeedbackModal(true);
              }}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <MessageSquare size={18} className={accent} />
                {t("Beri Masukan", "Send Feedback")}
              </span>
              <ChevronRight size={17} className={muted} />
            </button>

            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <FileText size={18} className={accent} />
                {t("Syarat & Kebijakan Privasi", "Terms & Privacy Policy")}
              </span>
              <ChevronRight size={17} className={muted} />
            </button>

            <button
              type="button"
              onClick={() => setShowAboutModal(true)}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <Info size={18} className={accent} />
                {t("Tentang Jadwalin", "About Jadwalin")}
              </span>
              <span className={`inline-flex items-center gap-1 text-[13px] font-semibold ${muted}`}>
                v1.0.0
                <ChevronRight size={17} />
              </span>
            </button>

            <button type="button" onClick={replaySplash} className={listRow}>
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <RotateCcw size={18} className={accent} />
                {t("Putar Ulang Animasi Splash", "Replay Splash Animation")}
              </span>
              <ChevronRight size={17} className={muted} />
            </button>
          </div>
        </section>

        <p className={`text-center text-xs pb-2 ${muted}`}>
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
          title={t("Pusat Bantuan (FAQ)", "Help Center (FAQ)")}
          badge={t("Panduan Cepat", "Quick Guide")}
        >
          <div className="space-y-4 text-sm leading-relaxed text-slate-700 dark:text-zinc-300">
            <div>
              <p className="font-semibold text-slate-900 dark:text-zinc-50">
                {t(
                  "Apakah Jadwalin perlu login akun LMS Elena?",
                  "Does Jadwalin require my LMS (Elena) password?"
                )}
              </p>
              <p className={`mt-1 text-xs ${muted}`}>
                {t(
                  "Tidak. Demi keamanan privasi, Jadwalin menggunakan tautan langsung ke Elena, impor kalender .ics, Kode Kelas, dan Alin AI.",
                  "No. For privacy and security, Jadwalin uses direct Elena links, .ics calendar import, Class Codes, and Alin AI."
                )}
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-900 dark:text-zinc-50">
                {t("Di mana data saya disimpan?", "Where is my data stored?")}
              </p>
              <p className={`mt-1 text-xs ${muted}`}>
                {t(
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
          title={t("Beri Masukan", "Send Feedback")}
          badge={t("Pameran Jadwalin", "Jadwalin Exhibition")}
        >
          {feedbackSent ? (
            <div className="py-4 text-center space-y-2">
              <p className={`text-sm font-bold ${accent}`}>
                {t("Terima kasih atas masukanmu!", "Thank you for your feedback!")}
              </p>
              <p className={`text-xs ${muted}`}>
                {t(
                  `Masukanmu sudah tersimpan (${feedbacks.length} masukan tercatat di perangkat ini).`,
                  `Your feedback has been saved (${feedbacks.length} feedback item(s) recorded on this device).`
                )}
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (feedbackText.trim()) {
                  submitFeedback(feedbackText);
                  setFeedbackSent(true);
                }
              }}
              className="space-y-3"
            >
              <textarea
                rows={4}
                required
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder={t(
                  "Tulis kesan atau saran fitur untuk Jadwalin...",
                  "Write your feedback or feature suggestions for Jadwalin..."
                )}
                className="w-full rounded-xl bg-slate-100 p-3.5 text-sm outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:ring-teal-400"
              />
              <button
                type="submit"
                className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
              >
                {t("Kirim Masukan", "Submit Feedback")}
              </button>
            </form>
          )}
        </BottomSheet>

        <BottomSheet
          open={showResetModal}
          onClose={() => setShowResetModal(false)}
          title={t("Hapus Cache / Reset Data", "Clear Cache / Reset Data")}
          badge={t("Penyimpanan Lokal", "Local Storage")}
        >
          <p className={`text-sm leading-relaxed mb-4 ${muted}`}>
            {t(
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
            className="h-11 w-full rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm cursor-pointer"
          >
            {t("Ya, Reset Data Akun Ini", "Yes, Reset Account Data")}
          </button>
        </BottomSheet>
      </div>
    );
  }

  /* ---------- Main Profil View (aligned with Home / Tugas / Jadwal editorial style) ---------- */
  return (
    <div className="px-5 min-[375px]:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] space-y-6">
      {/* Left-aligned large header matching Tugas & Jadwal */}
      <header className="flex items-center gap-2">
        <div className="mr-auto min-w-0">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">
            {t("Profil", "Profile")}
          </h1>
          <p className={`mt-1 text-[13px] truncate ${muted}`}>
            {currentUser?.major} · Semester {currentUser?.semester}
          </p>
        </div>
        <button
          type="button"
          onClick={openEdit}
          aria-label={t("Edit profil", "Edit profile")}
          className={`${iconBtn} bg-teal-50 text-teal-brand hover:bg-teal-100 dark:bg-teal-400/10 dark:text-teal-400 dark:hover:bg-teal-400/20`}
        >
          <Pencil size={18} />
        </button>
      </header>

      {/* Clean Identity Row */}
      <section className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={openEdit}
          className="relative shrink-0 cursor-pointer"
          title={t("Ganti foto profil", "Change profile photo")}
        >
          {currentUser?.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              className="size-15 rounded-full object-cover ring-1 ring-slate-200 dark:ring-zinc-800"
            />
          ) : (
            <div className="size-15 rounded-full bg-amber-brand text-zinc-950 font-bold text-xl grid place-items-center">
              {initial}
            </div>
          )}
          <span className="absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full bg-teal-brand text-white ring-2 ring-white dark:ring-[#09090B]">
            <Camera size={11} />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[18px] font-bold leading-snug tracking-tight truncate">
            {currentUser?.name}
          </p>
          <p className={`text-[13px] truncate ${muted}`}>
            {currentUser?.email}
          </p>
        </div>
      </section>

      {/* Framed White Academic Summary Box */}
      <section
        aria-label={t("Ringkasan akademik", "Academic summary")}
        className="grid grid-cols-3 divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white py-4 shadow-xs dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#18181B]"
      >
        <button
          type="button"
          onClick={() => setActiveTab("tugas")}
          className="flex flex-col items-center px-2 text-center cursor-pointer group"
        >
          <span className={`text-[22px] font-bold leading-none tabular-nums ${accent}`}>
            {stats.done}
          </span>
          <span className={`mt-1.5 text-xs font-medium group-hover:underline ${muted}`}>
            {t("Selesai", "Done")}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("tugas")}
          className="flex flex-col items-center px-2 text-center cursor-pointer group"
        >
          <span className="text-[22px] font-bold leading-none tabular-nums text-slate-900 dark:text-zinc-50">
            {stats.active}
          </span>
          <span className={`mt-1.5 text-xs font-medium group-hover:underline ${muted}`}>
            {t("Tugas aktif", "Active")}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("jadwal")}
          className="flex flex-col items-center px-2 text-center cursor-pointer group"
        >
          <span className="text-[22px] font-bold leading-none tabular-nums text-slate-900 dark:text-zinc-50">
            {stats.todayClasses}
          </span>
          <span className={`mt-1.5 text-xs font-medium group-hover:underline ${muted}`}>
            {t("Kelas hari ini", "Today")}
          </span>
        </button>
      </section>

      {/* Clean Editorial Menu List */}
      <section>
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
          {t("Menu", "Menu")}
        </h2>
        <div className="divide-y divide-slate-200 dark:divide-zinc-800">
          <button
            type="button"
            onClick={() => {
              setPassMsg(null);
              setSubView("account");
            }}
            className={listRow}
          >
            <span className="inline-flex items-center gap-3.5 text-[15px] font-semibold">
              <User size={19} className={accent} />
              {t("Akun saya", "My account")}
            </span>
            <ChevronRight size={17} className={muted} />
          </button>

          <button type="button" onClick={onOpenNotifs} className={listRow}>
            <span className="inline-flex items-center gap-3.5 text-[15px] font-semibold">
              <Bell size={19} className={accent} />
              {t("Notifikasi", "Notifications")}
            </span>
            <span className="inline-flex items-center gap-2">
              {hasUnreadNotifs && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-[11px] font-bold text-red-600 dark:text-red-400">
                  <span className="size-1.5 rounded-full bg-red-500" />
                  {t("Baru", "New")}
                </span>
              )}
              <ChevronRight size={17} className={muted} />
            </span>
          </button>

          <button type="button" onClick={onOpenWaModal} className={listRow}>
            <span className="inline-flex items-center gap-3.5 text-[15px] font-semibold">
              <MessageSquare size={19} className={accent} />
              {t("Integrasi WhatsApp", "WhatsApp Integration")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`text-xs font-semibold ${
                  currentUser?.waReminderEnabled ? accent : muted
                }`}
              >
                {waStatusShort}
              </span>
              <ChevronRight size={17} className={muted} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("kelas")}
            className={listRow}
          >
            <span className="inline-flex items-center gap-3.5 text-[15px] font-semibold">
              <Users size={19} className={accent} />
              {t("Kelas & Grup saya", "My Classes & Groups")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`text-xs font-semibold tabular-nums ${muted}`}>
                {academicData.classes.length}
              </span>
              <ChevronRight size={17} className={muted} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubView("settings")}
            className={listRow}
          >
            <span className="inline-flex items-center gap-3.5 text-[15px] font-semibold">
              <Settings size={19} className={accent} />
              {t("Pengaturan", "Settings")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`text-xs font-semibold ${muted}`}>
                {theme === "dark" ? t("Gelap", "Dark") : t("Terang", "Light")} ·{" "}
                {language.toUpperCase()}
              </span>
              <ChevronRight size={17} className={muted} />
            </span>
          </button>
        </div>
      </section>

      {/* Keluar Button (with confirmation warning sheet) */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setShowLogoutModal(true)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 text-sm font-semibold text-red-600 hover:bg-red-500/15 dark:text-red-400 transition-colors cursor-pointer"
        >
          <LogOut size={17} />
          {t("Keluar", "Log Out")}
        </button>
      </div>

      {/* Logout Confirmation BottomSheet */}
      <BottomSheet
        open={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        title={t("Konfirmasi Keluar", "Confirm Log Out")}
        badge={currentUser?.email}
      >
        <div className="space-y-4">
          <p className={`text-sm leading-relaxed ${muted}`}>
            {t(
              "Apakah Anda yakin ingin logout dari akun ini? Anda perlu masuk kembali untuk mengakses jadwal dan tugas Anda.",
              "Are you sure you want to log out of this account? You will need to sign in again to access your schedule and tasks."
            )}
          </p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setShowLogoutModal(false)}
              className="h-11 flex-1 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200/80 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 font-semibold text-sm cursor-pointer"
            >
              {t("Batal", "Cancel")}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLogoutModal(false);
                logout();
              }}
              className="h-11 flex-1 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm cursor-pointer"
            >
              {t("Ya, Keluar", "Yes, Log Out")}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Edit Profile Modal */}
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
              className="size-20 rounded-full object-cover ring-2 ring-teal-brand/30"
            />
          ) : (
            <div className="size-20 rounded-full bg-amber-brand text-zinc-950 font-bold text-2xl grid place-items-center">
              {initial}
            </div>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className={`h-9 px-3.5 rounded-full bg-teal-50 dark:bg-teal-400/10 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${accent}`}
            >
              <Camera size={14} />
              {editAvatar
                ? tr(language, "Ganti Foto", "Change Photo")
                : tr(language, "Unggah Foto", "Upload Photo")}
            </button>
            {editAvatar && (
              <button
                type="button"
                onClick={() => setEditAvatar(null)}
                className="h-9 px-3.5 rounded-full bg-red-500/10 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
              >
                {tr(language, "Hapus", "Remove")}
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">
            {tr(language, "Nama Lengkap", "Full Name")}
          </label>
          <input
            type="text"
            required
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="col-span-2">
            <label className="block text-xs font-semibold mb-1.5">
              {tr(language, "Program Studi", "Major")}
            </label>
            <input
              type="text"
              value={editMajor}
              onChange={(e) => setEditMajor(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Semester
            </label>
            <select
              value={editSemester}
              onChange={(e) => setEditSemester(e.target.value)}
              className={inputCls}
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
          className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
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
        className="mt-4 h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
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
        className="mt-4 h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white font-semibold text-sm cursor-pointer"
      >
        {tr(language, "Tutup", "Close")}
      </button>
    </BottomSheet>
  );
}
