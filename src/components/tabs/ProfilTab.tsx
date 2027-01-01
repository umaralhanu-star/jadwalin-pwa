"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  BellRing,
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
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Moon,
  Pencil,
  RotateCcw,
  Send,
  Settings,
  Shield,
  Smartphone,
  Snowflake,
  Sun,
  Terminal,
  Trash2,
  User,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useBackHandler } from "@/lib/backNavigation";
import { daily, localDate } from "@/lib/schedule";
import { downloadIcsFile } from "@/lib/icsParser";
import { getWaLeadTimeShort, tr } from "@/lib/i18n";
import {
  getDevicePushState,
  sendTestDevicePush,
  subscribeDevicePush,
  unsubscribeDevicePush,
  type PushSupportState,
} from "@/lib/push/client";
import { playSound } from "@/lib/sound";
import { Language } from "@/types/jadwalin";
import {
  AboutJadwalinPage,
  FaqPage,
  FeedbackPage,
  PrivacyPolicyPage,
} from "./ProfilInfoPages";

interface ProfilTabProps {
  onOpenWaModal: () => void;
  onOpenNotifs: () => void;
  isOpsAuthorized?: boolean;
}

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";
const iconBtn =
  "press-icon grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors";
const listRow =
  "press-card flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left transition-colors cursor-pointer";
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

export function ProfilTab({
  onOpenWaModal,
  onOpenNotifs,
  isOpsAuthorized = false,
}: ProfilTabProps) {
  const {
    currentUser,
    isCloudAccount,
    academicData,
    theme,
    setThemeMode,
    snowMode,
    setSnowMode,
    timeFormat,
    setTimeFormat,
    language,
    setLanguage,
    soundEnabled,
    setSoundEnabled,
    setActiveTab,
    hasUnreadNotifs,
    updateCurrentUserProfile,
    changePassword,
    changeEmail,
    resetCurrentUserData,
    deleteCurrentAccount,
    logout,
    replaySplash,
  } = useApp();

  const t = (id: string, en: string) => tr(language, id, en);
  const router = useRouter();

  const [subView, setSubView] = useState<
    "main" | "account" | "settings" | "faq" | "feedback" | "privacy" | "about"
  >("main");
  const isSettingsChild =
    subView === "faq" ||
    subView === "feedback" ||
    subView === "privacy" ||
    subView === "about";
  useBackHandler(
    subView !== "main",
    () => setSubView(isSettingsChild ? "settings" : "main"),
    50
  );

  const [showEditModal, setShowEditModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showDeleteAccModal, setShowDeleteAccModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showOpsPinModal, setShowOpsPinModal] = useState(false);
  const [opsPinInput, setOpsPinInput] = useState("");
  const [opsPinBusy, setOpsPinBusy] = useState(false);
  const [opsPinError, setOpsPinError] = useState<string | null>(null);

  const handleUnlockOpsConsole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (opsPinBusy || !opsPinInput.trim()) return;
    setOpsPinBusy(true);
    setOpsPinError(null);
    try {
      const res = await fetch("/api/ops/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: opsPinInput.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        playSound("check");
        setShowOpsPinModal(false);
        setOpsPinInput("");
        router.push("/ops-jadwalin");
      } else {
        playSound("soft");
        setOpsPinError(
          data.error ||
            t("Admin PIN salah atau tidak valid.", "Invalid Admin PIN.")
        );
      }
    } catch {
      playSound("soft");
      setOpsPinError(
        t("Gagal menghubungi server.", "Failed to connect to server.")
      );
    } finally {
      setOpsPinBusy(false);
    }
  };
  const [icsExportNotice, setIcsExportNotice] = useState<string | null>(null);
  const [deleteAccErr, setDeleteAccErr] = useState<string | null>(null);
  const [deletingAcc, setDeletingAcc] = useState(false);

  // Mobile Web Push state
  const [pushState, setPushState] = useState<PushSupportState>("prompt");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushTesting, setPushTesting] = useState(false);
  const [pushNotice, setPushNotice] = useState<{
    tone: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (subView === "settings") {
      setPushNotice(null);
      void getDevicePushState().then(setPushState);
    }
  }, [subView]);

  const handleTogglePush = async (wantEnable: boolean) => {
    if (pushBusy) return;
    setPushBusy(true);
    setPushNotice(null);
    try {
      if (wantEnable) {
        const res = await subscribeDevicePush();
        setPushState(res.state);
        if (res.ok) {
          playSound("check");
          setPushNotice({
            tone: "ok",
            text: t(
              "Notifikasi HP berhasil diaktifkan di perangkat ini!",
              "Mobile push notifications enabled on this device!"
            ),
          });
        } else {
          playSound("soft");
          setPushNotice({
            tone: "err",
            text:
              (language === "en" ? res.errorEn || res.error : res.error) ||
              t("Gagal mengaktifkan notifikasi HP.", "Failed to enable push notifications."),
          });
        }
      } else {
        await unsubscribeDevicePush();
        playSound("soft");
        const next = await getDevicePushState();
        setPushState(next);
        setPushNotice({
          tone: "ok",
          text: t(
            "Notifikasi HP dinonaktifkan untuk perangkat ini.",
            "Mobile push notifications disabled on this device."
          ),
        });
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    if (pushTesting) return;
    playSound("tap");
    setPushTesting(true);
    setPushNotice(null);
    try {
      const res = await sendTestDevicePush(language);
      if (res.ok) {
        playSound("check");
        setPushNotice({
          tone: "ok",
          text:
            res.message ||
            t("Notifikasi uji terkirim ke HP-mu!", "Test notification sent!"),
        });
      } else {
        playSound("soft");
        setPushNotice({
          tone: "err",
          text:
            res.error ||
            t("Gagal mengirim uji notifikasi.", "Failed to send test notification."),
        });
      }
    } finally {
      setPushTesting(false);
    }
  };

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

  // Account security (change email & password)
  const [newEmail, setNewEmail] = useState("");
  const [emailPass, setEmailPass] = useState("");
  const [emailMsg, setEmailMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passMsg, setPassMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    await updateCurrentUserProfile({
      name: editName.trim(),
      major: editMajor.trim() || "Bisnis Digital",
      semester: Number(editSemester) || 3,
      avatarUrl: editAvatar,
    });
    setShowEditModal(false);
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailMsg(null);
    const res = await changeEmail(newEmail, emailPass);
    if (!res.ok) {
      setEmailMsg({
        type: "err",
        text: res.error || t("Gagal mengubah email.", "Failed to update email."),
      });
    } else {
      setEmailMsg({
        type: "ok",
        text:
          res.notice ||
          t(
            "Alamat email berhasil diperbarui.",
            "Email address updated successfully."
          ),
      });
      setNewEmail("");
      setEmailPass("");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    const res = await changePassword(oldPass, newPass);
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
    currentUser?.authProvider === "google"
      ? "Google"
      : t("Email & Sandi", "Email & Password");

  const waStatusShort = currentUser?.waReminderEnabled
    ? t(
        `${getWaLeadTimeShort(currentUser.waReminderLeadTime, "id")} aktif`,
        `${getWaLeadTimeShort(currentUser.waReminderLeadTime, "en")} on`
      )
    : t("Belum aktif", "Off");

  /* ---------- Dedicated Full Info Sub-Pages ---------- */
  if (subView === "faq") {
    return (
      <FaqPage
        onBack={() => setSubView("settings")}
        onOpenFeedback={() => setSubView("feedback")}
      />
    );
  }
  if (subView === "feedback") {
    return <FeedbackPage onBack={() => setSubView("settings")} />;
  }
  if (subView === "privacy") {
    return <PrivacyPolicyPage onBack={() => setSubView("settings")} />;
  }
  if (subView === "about") {
    return <AboutJadwalinPage onBack={() => setSubView("settings")} />;
  }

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

        {/* Ubah Alamat Email */}
        <section className="border-t border-slate-200 pt-5 dark:border-zinc-800 space-y-3">
          <div className="flex items-center gap-2">
            <Mail size={17} className={accent} />
            <h2 className="text-[16px] font-bold tracking-tight">
              {t("Ubah Alamat Email", "Change Email Address")}
            </h2>
          </div>

          <form onSubmit={handleChangeEmail} className="space-y-2.5">
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => {
                setNewEmail(e.target.value);
                setEmailMsg(null);
              }}
              placeholder={t(
                "Alamat email baru (mis. nama@kampus.ac.id)",
                "New email address (e.g. name@campus.edu)"
              )}
              className={inputCls}
            />
            {currentUser?.authProvider === "email" && (
              <input
                type="password"
                required
                value={emailPass}
                onChange={(e) => {
                  setEmailPass(e.target.value);
                  setEmailMsg(null);
                }}
                placeholder={t(
                  "Konfirmasi kata sandi saat ini",
                  "Confirm current password"
                )}
                className={inputCls}
              />
            )}
            {emailMsg && (
              <p
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  emailMsg.type === "ok"
                    ? accent
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {emailMsg.type === "ok" && <CheckCircle2 className="size-3.5 shrink-0" />}
                <span>{emailMsg.text}</span>
              </p>
            )}
            <button
              type="submit"
              className="h-11 w-full rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              {t("Perbarui Alamat Email", "Update Email Address")}
            </button>
          </form>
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
            {isCloudAccount
              ? t(
                  "Data tersimpan aman di Supabase Cloud (RLS aktif) sesuai prinsip pelindungan data UU PDP No. 27/2022.",
                  "Data is stored securely in Supabase Cloud (RLS enabled) under UU PDP No. 27/2022 data protection principles."
                )
              : t(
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
            onClick={() => {
              setDeleteAccErr(null);
              setShowDeleteAccModal(true);
            }}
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
          <div className="space-y-4">
            <p className={`text-sm leading-relaxed ${muted}`}>
              {t(
                `Tindakan ini permanen dan tidak dapat dibatalkan. Akun "${currentUser?.name}" beserta seluruh tugas, jadwal, foto profil, keanggotaan kelas/kelompok, dan chat Alin akan dihapus sepenuhnya.`,
                `This action is permanent and cannot be undone. Account "${currentUser?.name}" and all of its tasks, schedules, avatar, class/group memberships, and Alin chats will be completely erased.`
              )}
            </p>
            {deleteAccErr && (
              <p className="rounded-xl bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
                {deleteAccErr}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={deletingAcc}
                onClick={() => setShowDeleteAccModal(false)}
                className="h-11 flex-1 rounded-xl bg-slate-100 dark:bg-zinc-900 text-sm font-semibold cursor-pointer"
              >
                {t("Batal", "Cancel")}
              </button>
              <button
                type="button"
                disabled={deletingAcc}
                onClick={async () => {
                  setDeleteAccErr(null);
                  setDeletingAcc(true);
                  try {
                    const res = await deleteCurrentAccount();
                    if (!res.ok) {
                      setDeleteAccErr(
                        res.error ||
                          t("Gagal menghapus akun.", "Failed to delete account.")
                      );
                    } else {
                      setShowDeleteAccModal(false);
                    }
                  } finally {
                    setDeletingAcc(false);
                  }
                }}
                className="h-11 flex-1 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {deletingAcc
                  ? t("Menghapus...", "Deleting...")
                  : t("Ya, Hapus Akun", "Yes, Delete Account")}
              </button>
            </div>
          </div>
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
              onClick={() => {
                playSound("tap");
                setTimeFormat(timeFormat === "24h" ? "12h" : "24h");
              }}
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

            {/* Efek Suara Mikro Toggle */}
            <div className="flex min-h-14 items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                  {soundEnabled ? (
                    <Volume2 size={18} className={accent} />
                  ) : (
                    <VolumeX size={18} className={muted} />
                  )}
                  {t("Efek Suara", "Sound Effects")}
                </span>
                <p className={`mt-0.5 pl-[30px] text-xs ${muted}`}>
                  {t(
                    "Bunyi sentuhan mikro saat menekan tombol & ceklis",
                    "Subtle tactile clicks on taps & checkmarks"
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center rounded-xl bg-slate-100 p-1 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => {
                    setSoundEnabled(true);
                    playSound("check");
                  }}
                  className={`press-btn min-h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    soundEnabled
                      ? "bg-teal-brand text-white"
                      : "text-slate-600 dark:text-zinc-300"
                  }`}
                >
                  {t("Aktif", "On")}
                </button>
                <button
                  type="button"
                  onClick={() => setSoundEnabled(false)}
                  className={`press-btn min-h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    !soundEnabled
                      ? "bg-teal-brand text-white"
                      : "text-slate-600 dark:text-zinc-300"
                  }`}
                >
                  {t("Nonaktif", "Off")}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Section 1.5: Notifikasi HP (Web Push) */}
        <section>
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1">
            {t("Notifikasi HP", "Mobile Push")}
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-zinc-800">
            <div className="py-3 space-y-2.5">
              <div className="flex min-h-12 items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                    {pushState === "subscribed" ? (
                      <BellRing size={18} className={accent} />
                    ) : (
                      <Smartphone size={18} className={accent} />
                    )}
                    {t("Notifikasi HP (Push)", "Push Notifications")}
                  </span>
                  <p className={`mt-0.5 pl-[30px] text-xs ${muted}`}>
                    {pushState === "subscribed"
                      ? t(
                          "Aktif · Muncul di layar HP untuk deadline & pengumuman kelas",
                          "Active · Appears on your phone for deadlines & class updates"
                        )
                      : pushState === "ios_install_required"
                      ? t(
                          "Di iPhone, tekan Bagikan → Tambah ke Layar Utama dulu",
                          "On iPhone, tap Share → Add to Home Screen first"
                        )
                      : pushState === "denied"
                      ? t(
                          "Izin diblokir di browser. Aktifkan di Pengaturan Situs.",
                          "Permission blocked in browser. Enable it in Site Settings."
                        )
                      : pushState === "unsupported"
                      ? t(
                          "Browser ini belum mendukung Web Push.",
                          "This browser does not support Web Push."
                        )
                      : t(
                          "Muncul di bar notifikasi HP walau aplikasi ditutup",
                          "Appears in your phone notification bar even when closed"
                        )}
                  </p>
                </div>

                {pushState !== "unsupported" && (
                  <div className="flex shrink-0 items-center rounded-xl bg-slate-100 p-1 dark:bg-zinc-900">
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleTogglePush(true)}
                      className={`press-btn min-h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center gap-1 ${
                        pushState === "subscribed"
                          ? "bg-teal-brand text-white"
                          : "text-slate-600 dark:text-zinc-300"
                      }`}
                    >
                      {pushBusy && pushState !== "subscribed" && (
                        <Loader2 size={12} className="animate-spin" />
                      )}
                      {t("Aktif", "On")}
                    </button>
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleTogglePush(false)}
                      className={`press-btn min-h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                        pushState !== "subscribed"
                          ? "bg-teal-brand text-white"
                          : "text-slate-600 dark:text-zinc-300"
                      }`}
                    >
                      {t("Nonaktif", "Off")}
                    </button>
                  </div>
                )}
              </div>

              {pushState === "subscribed" && (
                <div className="pl-[30px]">
                  <button
                    type="button"
                    disabled={pushTesting}
                    onClick={() => void handleSendTestPush()}
                    className="press-btn inline-flex items-center gap-1.5 rounded-xl bg-teal-50 dark:bg-teal-400/10 px-3.5 py-2 text-xs font-bold text-teal-brand dark:text-teal-400 hover:bg-teal-100 dark:hover:bg-teal-400/20 disabled:opacity-60 cursor-pointer"
                  >
                    {pushTesting ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Send size={13} />
                    )}
                    {pushTesting
                      ? t("Mengirim uji notifikasi...", "Sending test...")
                      : t("Kirim Uji Notifikasi HP", "Send Test Push Notification")}
                  </button>
                </div>
              )}

              {pushNotice && (
                <p
                  role="status"
                  className={`pl-[30px] text-xs font-semibold ${
                    pushNotice.tone === "err"
                      ? "text-red-600 dark:text-red-400"
                      : accent
                  }`}
                >
                  {pushNotice.text}
                </p>
              )}
            </div>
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
              onClick={() => setSubView("privacy")}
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
                {isCloudAccount ? "Cloud" : t("Lokal", "Local")}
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
              onClick={() => setSubView("faq")}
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
              onClick={() => setSubView("feedback")}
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
              onClick={() => setSubView("privacy")}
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
              onClick={() => setSubView("about")}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3 text-[15px] font-semibold">
                <Info size={18} className={accent} />
                {t("Tentang Jadwalin", "About Jadwalin")}
              </span>
              <span className={`inline-flex items-center gap-1 text-[13px] font-semibold ${muted}`}>
                v1.5.0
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

        <BottomSheet
          open={showResetModal}
          onClose={() => setShowResetModal(false)}
          title={t("Hapus Cache / Reset Data", "Clear Cache / Reset Data")}
          badge={
            isCloudAccount
              ? "Supabase Cloud"
              : t("Penyimpanan Lokal", "Local Storage")
          }
        >
          <p className={`text-sm leading-relaxed mb-4 ${muted}`}>
            {t(
              "Tindakan ini akan mengembalikan tugas, jadwal, dan kelas pada akun ini ke kondisi awal.",
              "This action will reset tasks, schedules, and classes on this account back to their initial state."
            )}
          </p>
          <button
            type="button"
            onClick={async () => {
              await resetCurrentUserData();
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
              setEmailMsg(null);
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

          {isOpsAuthorized && (
            <button
              type="button"
              onClick={() => {
                playSound("tap");
                setOpsPinInput("");
                setOpsPinError(null);
                setShowOpsPinModal(true);
              }}
              className={listRow}
            >
              <span className="inline-flex items-center gap-3.5 text-[15px] font-semibold">
                <Terminal size={19} className={accent} />
                {t("Konsol Developer", "Developer Console")}
              </span>
              <ChevronRight size={17} className={muted} />
            </button>
          )}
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

      {/* Developer Console PIN Gate Sheet */}
      {isOpsAuthorized && (
        <BottomSheet
          open={showOpsPinModal}
          onClose={() => {
            if (!opsPinBusy) setShowOpsPinModal(false);
          }}
          title={t("Verifikasi PIN Developer", "Developer PIN Verification")}
          badge={t("Akses Terbatas", "Restricted")}
        >
          <form onSubmit={handleUnlockOpsConsole} className="space-y-4">
            <p className={`text-sm leading-relaxed ${muted}`}>
              {t(
                "Masukkan Admin PIN untuk membuka Konsol Developer.",
                "Enter your Admin PIN to unlock the Developer Console."
              )}
            </p>
            <div>
              <input
                type="password"
                inputMode="numeric"
                value={opsPinInput}
                onChange={(e) => setOpsPinInput(e.target.value)}
                placeholder="••••••"
                autoFocus
                autoComplete="off"
                className={`${inputCls} text-center text-base font-mono tracking-[0.4em]`}
              />
            </div>
            {opsPinError && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                {opsPinError}
              </p>
            )}
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={opsPinBusy}
                onClick={() => setShowOpsPinModal(false)}
                className="h-11 flex-1 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200/80 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 font-semibold text-sm cursor-pointer"
              >
                {t("Batal", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={opsPinBusy || !opsPinInput.trim()}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-brand hover:bg-teal-dark text-white font-semibold text-sm disabled:opacity-50 cursor-pointer"
              >
                {opsPinBusy && <Loader2 size={15} className="animate-spin" />}
                {t("Buka Konsol", "Unlock")}
              </button>
            </div>
          </form>
        </BottomSheet>
      )}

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
                void logout();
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
