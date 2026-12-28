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
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { getTodayDayName } from "@/lib/dateUtils";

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
    toggleTheme,
    setThemeMode,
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
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showFaqModal, setShowFaqModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [timeFormat, setTimeFormat] = useState<"24 Jam" | "12 Jam">("24 Jam");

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

  const todayName = getTodayDayName();
  const initial = (currentUser?.name || "J").charAt(0).toUpperCase();

  const stats = useMemo(() => {
    const done = academicData.tasks.filter((t) => t.status === "selesai").length;
    const active = academicData.tasks.filter(
      (t) => t.status !== "selesai"
    ).length;
    const todayClasses = academicData.schedules.filter(
      (s) => s.day === todayName
    ).length;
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
      ? "Google (Simulasi Pameran)"
      : currentUser?.authProvider === "whatsapp_sim"
      ? "WhatsApp (Simulasi Pameran)"
      : "Email & Kata Sandi";

  /* ---------- Sub-screen 1: Akun Saya (Lengkap) ---------- */
  if (subView === "account") {
    return (
      <div className="px-5 pt-6 space-y-5">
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
            Akun Saya
          </h1>
          <button
            type="button"
            onClick={openEdit}
            className="text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] cursor-pointer"
          >
            Edit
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
                Program Studi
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
                WhatsApp Reminder
              </span>
              <span className="font-semibold text-[#0F766E] dark:text-[#14B8A6]">
                {currentUser?.waNumber || "Belum dihubungkan"}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2">
              <span className="text-slate-400 dark:text-zinc-500">
                Metode Masuk
              </span>
              <span className="font-semibold">{providerLabel}</span>
            </div>
          </div>
        </div>

        {/* 2. Sandi & Keamanan */}
        <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
            <h2 className="text-sm font-bold">Sandi &amp; Keamanan</h2>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-2.5">
            {currentUser?.authProvider === "email" && (
              <input
                type="password"
                required
                value={oldPass}
                onChange={(e) => setOldPass(e.target.value)}
                placeholder="Kata sandi saat ini"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-zinc-900 text-xs"
              />
            )}
            <input
              type="password"
              required
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Kata sandi baru (min. 6 karakter)"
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
              Perbarui Kata Sandi
            </button>
          </form>

          <p className="text-[11px] text-slate-400 dark:text-zinc-500 leading-relaxed">
            Data tersimpan lokal di perangkatmu sesuai prinsip pelindungan data
            UU PDP No. 27/2022.
          </p>
        </div>

        {/* 3. Kelas & Kode Kelas yang Diikuti */}
        <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
              <h2 className="text-sm font-bold">
                Kelas &amp; Kode Kelas ({academicData.classes.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("kelas")}
              className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6] hover:underline cursor-pointer"
            >
              Kelola →
            </button>
          </div>

          {academicData.classes.length === 0 ? (
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              Kamu belum bergabung di kelas mana pun.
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
                      {cls.role === "admin" ? "Admin Kelas" : "Anggota"} ·{" "}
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
                        <Check className="w-3 h-3 text-[#14B8A6]" /> Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Salin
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
      <div className="px-5 pt-6 space-y-6">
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
            Pengaturan
          </h1>
          <div className="w-9" />
        </div>

        {/* Section 1: Tampilan & Bahasa */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2 px-1">
            Tampilan &amp; Bahasa
          </p>
          <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            <div className="px-4 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {theme === "dark" ? (
                  <Moon className="w-4 h-4 text-[#14B8A6]" />
                ) : (
                  <Sun className="w-4 h-4 text-[#0F766E]" />
                )}
                <span className="text-sm font-semibold">Tema Aplikasi</span>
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
                  Terang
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
                  Gelap
                </button>
              </div>
            </div>

            <div className="px-4 py-3.5 flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-3 font-semibold">
                <Globe className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                Bahasa
              </span>
              <span className="text-xs text-slate-400 dark:text-zinc-500 font-semibold">
                Indonesia
              </span>
            </div>

            <button
              type="button"
              onClick={() =>
                setTimeFormat((t) => (t === "24 Jam" ? "12 Jam" : "24 Jam"))
              }
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <Clock className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                Format Waktu
              </span>
              <span className="text-xs text-slate-400 dark:text-zinc-500 font-semibold inline-flex items-center gap-1">
                {timeFormat} <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>

        {/* Section 2: Data & Privasi */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2 px-1">
            Data &amp; Privasi
          </p>
          <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <Shield className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                Privasi &amp; Izin Aplikasi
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
                Hapus Cache / Reset Data
              </span>
              <span className="text-xs text-slate-400 dark:text-zinc-500 font-semibold inline-flex items-center gap-1">
                Lokal <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>

        {/* Section 3: Bantuan & Informasi */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2 px-1">
            Bantuan &amp; Informasi
          </p>
          <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFaqModal(true)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
            >
              <span className="inline-flex items-center gap-3 font-semibold">
                <HelpCircle className="w-4 h-4 text-[#0F766E] dark:text-[#14B8A6]" />
                Pusat Bantuan (FAQ)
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
                Beri Masukan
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
                Syarat &amp; Kebijakan Privasi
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
                Tentang Jadwalin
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
                Putar Ulang Animasi Splash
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
        />
        <AboutModal
          open={showAboutModal}
          onClose={() => setShowAboutModal(false)}
        />
        <BottomSheet
          open={showFaqModal}
          onClose={() => setShowFaqModal(false)}
          title="Pusat Bantuan (FAQ)"
          badge="Panduan Cepat"
        >
          <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
            <div>
              <p className="font-bold text-slate-900 dark:text-zinc-50">
                Apakah Jadwalin perlu login akun LMS Elena?
              </p>
              <p className="text-slate-500 dark:text-zinc-400 mt-0.5">
                Tidak. Demi keamanan privasi, Jadwalin menggunakan tautan
                langsung ke Elena, impor kalender <code>.ics</code>, Kode Kelas,
                dan Alin AI.
              </p>
            </div>
            <div>
              <p className="font-bold text-slate-900 dark:text-zinc-50">
                Di mana data saya disimpan?
              </p>
              <p className="text-slate-500 dark:text-zinc-400 mt-0.5">
                Pada versi MVP Pameran ini, seluruh data tersimpan lokal di
                perangkat Anda (<code>localStorage</code>).
              </p>
            </div>
          </div>
        </BottomSheet>

        <BottomSheet
          open={showFeedbackModal}
          onClose={() => setShowFeedbackModal(false)}
          title="Beri Masukan"
          badge="Pameran Jadwalin"
        >
          {feedbackSent ? (
            <div className="py-4 text-center space-y-2">
              <p className="text-sm font-bold text-[#0F766E] dark:text-[#14B8A6]">
                Terima kasih atas masukanmu!
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Saranmu sangat membantu pengembangan Jadwalin selanjutnya.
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
                placeholder="Tulis kesan atau saran fitur untuk Jadwalin..."
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              />
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
              >
                Kirim Masukan
              </button>
            </form>
          )}
        </BottomSheet>

        <BottomSheet
          open={showResetModal}
          onClose={() => setShowResetModal(false)}
          title="Hapus Cache / Reset Data"
          badge="Penyimpanan Lokal"
        >
          <p className="text-xs text-slate-500 dark:text-zinc-400 leading-relaxed mb-4">
            Tindakan ini akan mengembalikan tugas, jadwal, dan kelas pada akun
            ini ke kondisi awal.
          </p>
          <button
            type="button"
            onClick={() => {
              resetCurrentUserData();
              setShowResetModal(false);
            }}
            className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm cursor-pointer"
          >
            Ya, Reset Data Akun Ini
          </button>
        </BottomSheet>
      </div>
    );
  }

  /* ---------- Main Profil View ---------- */
  return (
    <div className="px-5 pt-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="w-9" />
        <h1 className="text-base font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
          Profil
        </h1>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Ubah tema"
          className="h-9 w-9 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] flex items-center justify-center text-slate-600 dark:text-zinc-300 cursor-pointer"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>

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
          Edit profil
        </button>
      </div>

      {/* Ringkasan Akademik */}
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50 mb-3">
          Ringkasan akademik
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
              Tugas selesai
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
              Belum selesai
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
              Kelas hari ini
            </p>
          </div>

          <div
            onClick={onOpenWaModal}
            className="rounded-xl bg-[#E6F7F4] dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] p-3.5 flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-zinc-400">
                Pengingat WA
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
              {currentUser?.waReminderEnabled ? "H-2 aktif" : "Belum aktif"}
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
            Akun saya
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
            Notifikasi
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
            Integrasi WhatsApp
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
            Kelas &amp; Grup saya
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
            Pengaturan
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500" />
        </button>
      </div>

      {/* Keluar Button */}
      <button
        type="button"
        onClick={logout}
        className="w-full py-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#18181B] text-slate-700 dark:text-zinc-200 hover:border-red-400/50 hover:text-red-600 dark:hover:text-red-400 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <LogOut className="w-4 h-4" /> Keluar
      </button>

      {/* Edit Profile Modal (with Photo Upload) */}
      <EditProfileModal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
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
    <BottomSheet open={open} onClose={onClose} title="Edit Profil" badge={email}>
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
              {editAvatar ? "Ganti Foto" : "Unggah Foto"}
            </button>
            {editAvatar && (
              <button
                type="button"
                onClick={() => setEditAvatar(null)}
                className="px-3 py-1.5 rounded-lg bg-red-500/10 text-xs font-bold text-red-600 dark:text-red-400 cursor-pointer"
              >
                Hapus
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">Nama Lengkap</label>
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
            <label className="block text-xs font-bold mb-1">Program Studi</label>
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
          Simpan Perubahan
        </button>
      </form>
    </BottomSheet>
  );
}

function PrivacyPolicyModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Syarat & Kebijakan Privasi"
      badge="UU PDP No. 27/2022 · UU ITE · PP PSTE"
    >
      <div className="max-h-72 overflow-y-auto pr-1 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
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
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mt-4 w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
      >
        Mengerti
      </button>
    </BottomSheet>
  );
}

function AboutModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Tentang Jadwalin"
      badge="v1.0.0 · Exhibition PWA MVP"
    >
      <div className="space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
        <p>
          <strong>Jadwalin</strong> adalah{" "}
          <em>Personal Academic Management System</em> berbasis Progressive Web
          App (PWA) dengan prinsip inti{" "}
          <strong>Collect, Organize, Remind</strong>.
        </p>
        <p>
          Membantu mahasiswa menyatukan jadwal kuliah, deadline tugas, sinkronisasi
          Kode Kelas, pengingat WhatsApp H-2, serta pencatatan instan bersama{" "}
          <strong>Alin AI</strong>.
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="mt-4 w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
      >
        Tutup
      </button>
    </BottomSheet>
  );
}
