"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { JadwalinLogo } from "@/components/brand/JadwalinLogo";
import { useBackHandler } from "@/lib/backNavigation";
import { tr } from "@/lib/i18n";

function AuthHeader({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`bg-gradient-to-b from-[#E5F7F4] to-[#EEFAF7] dark:from-[#0F1115] dark:to-[#09090B] rounded-b-[32px] flex flex-col items-center justify-center ${
        compact ? "pt-6 pb-5 px-6" : "pt-10 pb-8 px-6"
      }`}
    >
      {!compact && (
        <div className="flex items-center justify-center gap-4 mb-4">
          <div className="relative h-12 w-12 rounded-full bg-white dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] shadow-sm flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6]">
            <FileText className="w-5 h-5" />
            <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
          </div>
          <div className="relative h-16 w-16 rounded-full bg-white dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] shadow-md flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6]">
            <Calendar className="w-7 h-7" />
            <span className="absolute top-1.5 right-1.5 h-3 w-3 rounded-full bg-[#F5A623]" />
          </div>
          <div className="relative h-12 w-12 rounded-full bg-white dark:bg-[#18181B] border border-transparent dark:border-white/[0.08] shadow-sm flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6]">
            <MessageSquare className="w-5 h-5" />
            <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
          </div>
        </div>
      )}
      <JadwalinLogo variant="brand" size={compact ? "sm" : "md"} />
    </div>
  );
}

export function LoginScreen() {
  const {
    prefilledEmail,
    setPrefilledEmail,
    setScreen,
    language,
    loginWithEmail,
    resetLocalPassword,
    loginWithGoogleSim,
    loginWithWhatsAppSim,
  } = useApp();

  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<{ msg: string; code?: string } | null>(null);

  const [activeModal, setActiveModal] = useState<
    null | "google" | "whatsapp" | "forgot"
  >(null);

  useEffect(() => {
    if (prefilledEmail) setEmail(prefilledEmail);
  }, [prefilledEmail]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginWithEmail(email, password);
    if (!res.ok) {
      setError({ msg: res.error || "Gagal masuk.", code: res.code });
    }
  };

  const goToRegister = (withEmail?: string) => {
    if (withEmail) setPrefilledEmail(withEmail);
    setScreen("register");
  };

  return (
    <div className="flex flex-col min-h-dvh w-full bg-white dark:bg-[#09090B] text-slate-900 dark:text-slate-100">
      <AuthHeader />

      <div className="flex-1 px-6 pt-6 pb-safe flex flex-col justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0D7A6F] dark:text-[#2DD4BF] tracking-tight">
            {tr(language, "Masuk", "Log In")}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tr(language, "Kelola tugas dan jadwal kuliahmu", "Manage your tasks and class schedules")}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                {tr(language, "Email atau username", "Email or username")}
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder={tr(language, "Masukkan email kampus atau username", "Enter campus email or username")}
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F] dark:focus:border-[#2DD4BF] transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                {tr(language, "Kata sandi", "Password")}
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  placeholder={tr(language, "Masukkan kata sandi", "Enter your password")}
                  className="w-full px-4 py-3 pr-11 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F] dark:focus:border-[#2DD4BF] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Tampilkan kata sandi"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              <div className="mt-1.5 text-right">
                <button
                  type="button"
                  onClick={() => setActiveModal("forgot")}
                  className="text-xs font-bold text-[#0D7A6F] dark:text-[#2DD4BF] hover:underline cursor-pointer"
                >
                  {tr(language, "Lupa kata sandi?", "Forgot password?")}
                </button>
              </div>
            </div>

            {/* Email Detection Feedback */}
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="rounded-2xl bg-[#FFEBEB] dark:bg-red-950/50 border border-red-200/70 dark:border-red-900/60 p-3 text-xs text-red-700 dark:text-red-300"
                >
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-semibold">{error.msg}</p>
                      {error.code === "EMAIL_NOT_FOUND" && (
                        <button
                          type="button"
                          onClick={() => goToRegister(email)}
                          className="mt-1.5 inline-flex items-center gap-1 font-bold text-[#0D7A6F] dark:text-[#2DD4BF] underline cursor-pointer"
                        >
                          Daftar pakai email ini <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#0D7A6F] hover:bg-[#0A645B] active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#0D7A6F]/20 transition-all cursor-pointer"
            >
              {tr(language, "Masuk", "Log In")}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 my-5">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-[11px] font-medium text-slate-400">
              {tr(language, "atau masuk dengan", "or sign in with")}
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          {/* Interactive Exhibition Simulation Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setActiveModal("google")}
              className="py-3 px-4 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] shadow-sm hover:border-[#0D7A6F]/40 font-bold text-sm text-slate-800 dark:text-slate-100 transition-all cursor-pointer"
            >
              Google
            </button>
            <button
              type="button"
              onClick={() => setActiveModal("whatsapp")}
              className="py-3 px-4 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] shadow-sm hover:border-[#0D7A6F]/40 font-bold text-sm text-slate-800 dark:text-slate-100 transition-all cursor-pointer"
            >
              WhatsApp
            </button>
          </div>
        </div>

        <div className="pt-6 pb-3 text-center text-xs text-slate-500 dark:text-slate-400">
          <p>{tr(language, "Belum punya akun?", "Don't have an account yet?")}</p>
          <button
            type="button"
            onClick={() => goToRegister(email)}
            className="mt-0.5 text-sm font-bold text-[#0D7A6F] dark:text-[#2DD4BF] hover:underline cursor-pointer"
          >
            {tr(language, "Daftar", "Sign Up")}
          </button>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {activeModal === "google" && (
          <GoogleSimModal
            onClose={() => setActiveModal(null)}
            onSuccess={loginWithGoogleSim}
          />
        )}
        {activeModal === "whatsapp" && (
          <WhatsAppSimModal
            onClose={() => setActiveModal(null)}
            onSuccess={loginWithWhatsAppSim}
          />
        )}
        {activeModal === "forgot" && (
          <ForgotPasswordModal
            initialEmail={email}
            onClose={() => setActiveModal(null)}
            onReset={resetLocalPassword}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export function RegisterScreen() {
  const {
    prefilledEmail,
    setPrefilledEmail,
    setScreen,
    language,
    checkEmailExists,
    registerWithEmail,
  } = useApp();

  const [name, setName] = useState("");
  const [email, setEmail] = useState(prefilledEmail);
  const [major, setMajor] = useState("");
  const [semester, setSemester] = useState("3");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [error, setError] = useState<{ msg: string; code?: string } | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const emailAlreadyUsed =
    email.trim().includes("@") && checkEmailExists(email);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!agreed) {
      setError({
        msg: "Harap setujui Syarat & Kebijakan Privasi terlebih dahulu.",
      });
      return;
    }
    const res = registerWithEmail({
      name,
      email,
      password,
      major: major || "Bisnis Digital",
      semester: Number(semester) || 3,
    });
    if (!res.ok) {
      setError({ msg: res.error || "Gagal mendaftar.", code: res.code });
    }
  };

  const goToLogin = (withEmail?: string) => {
    if (withEmail) setPrefilledEmail(withEmail);
    setScreen("login");
  };

  return (
    <div className="flex flex-col min-h-dvh w-full bg-white dark:bg-[#09090B] text-slate-900 dark:text-slate-100">
      <AuthHeader compact />

      <div className="flex-1 px-6 pt-5 pb-safe flex flex-col justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0D7A6F] dark:text-[#2DD4BF] tracking-tight">
            {tr(language, "Buat Akun", "Create Account")}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {tr(
              language,
              "Mulai rapikan jadwal & tugas kuliahmu dari nol",
              "Start organizing your classes & assignments from scratch"
            )}
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                {tr(language, "Nama lengkap / panggilan", "Full name / nickname")}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr(language, "Mis. Zidan atau Nabila", "e.g. Zidan or Nabila")}
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                {tr(language, "Email kampus / pribadi", "Campus / personal email")}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="nama@student.kampus.ac.id"
                className={`w-full px-4 py-2.5 rounded-2xl border bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  emailAlreadyUsed
                    ? "border-amber-400 focus:ring-amber-300/40"
                    : "border-slate-200 dark:border-white/[0.08] focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F]"
                }`}
              />
              {emailAlreadyUsed && (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl bg-[#FEF4D1] dark:bg-amber-950/50 px-3 py-2 text-[11px] text-[#92400E] dark:text-amber-300">
                  <span className="font-semibold">
                    Email ini sudah terdaftar!
                  </span>
                  <button
                    type="button"
                    onClick={() => goToLogin(email)}
                    className="font-bold text-[#0D7A6F] dark:text-[#2DD4BF] underline shrink-0 cursor-pointer"
                  >
                    Langsung Masuk →
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Program studi <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  type="text"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="Bisnis Digital"
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  Semester
                </label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F]"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                Kata sandi
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-4 py-2.5 pr-11 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Tampilkan kata sandi"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Privacy Agreement */}
            <label className="flex items-start gap-2.5 pt-0.5 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#0D7A6F]"
              />
              <span className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Saya menyetujui{" "}
                <button
                  type="button"
                  onClick={() => setShowPrivacyModal(true)}
                  className="font-bold text-[#0D7A6F] dark:text-[#2DD4BF] underline cursor-pointer"
                >
                  Syarat &amp; Kebijakan Privasi
                </button>{" "}
                Jadwalin (UU PDP No. 27/2022).
              </span>
            </label>

            {error && (
              <div className="rounded-2xl bg-[#FFEBEB] dark:bg-red-950/50 border border-red-200/70 dark:border-red-900/60 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{error.msg}</p>
                  {error.code === "EMAIL_EXISTS" && (
                    <button
                      type="button"
                      onClick={() => goToLogin(email)}
                      className="mt-1 inline-flex items-center gap-1 font-bold text-[#0D7A6F] dark:text-[#2DD4BF] underline cursor-pointer"
                    >
                      Masuk sekarang <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3.5 rounded-full bg-[#0D7A6F] hover:bg-[#0A645B] active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#0D7A6F]/20 transition-all cursor-pointer"
            >
              {tr(language, "Buat Akun", "Create Account")}
            </button>
          </form>
        </div>

        <div className="pt-5 pb-3 text-center text-xs text-slate-500 dark:text-slate-400">
          <p>{tr(language, "Sudah punya akun?", "Already have an account?")}</p>
          <button
            type="button"
            onClick={() => goToLogin(email)}
            className="mt-0.5 text-sm font-bold text-[#0D7A6F] dark:text-[#2DD4BF] hover:underline cursor-pointer"
          >
            {tr(language, "Masuk", "Log In")}
          </button>
        </div>
      </div>

      {/* Quick Privacy Modal */}
      <AnimatePresence>
        {showPrivacyModal && (
          <BottomSheetModal
            title="Syarat & Kebijakan Privasi"
            badge="UU PDP No. 27/2022"
            onClose={() => setShowPrivacyModal(false)}
          >
            <div className="max-h-60 overflow-y-auto pr-1 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <p>
                <strong>1. Penyimpanan Lokal Mandiri:</strong> Pada versi MVP
                Pameran ini, seluruh data akun, tugas, jadwal, dan kelas
                disimpan secara lokal di perangkat Anda (<code>localStorage</code>)
                sehingga Anda memiliki kendali penuh atas data pribadi Anda.
              </p>
              <p>
                <strong>2. Perlindungan Data Pribadi:</strong> Jadwalin
                berkomitmen mengikuti prinsip perlindungan data sesuai{" "}
                <strong>UU PDP No. 27 Tahun 2022</strong>,{" "}
                <strong>UU ITE</strong>, dan <strong>PP PSTE</strong>. Kami
                tidak meminta kata sandi akun LMS kampus (Elena) Anda.
              </p>
              <p>
                <strong>3. Hak Pengguna:</strong> Anda dapat mengubah profil
                atau menghapus seluruh data lokal kapan saja melalui menu{" "}
                <em>Profil &gt; Pengaturan &gt; Hapus Cache</em>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAgreed(true);
                setShowPrivacyModal(false);
              }}
              className="mt-4 w-full py-3 rounded-full bg-[#0D7A6F] text-white font-bold text-sm cursor-pointer"
            >
              Mengerti
            </button>
          </BottomSheetModal>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Interactive Exhibition Modals ---------- */

function BottomSheetModal({
  title,
  badge,
  onClose,
  children,
}: {
  title: string;
  badge?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useBackHandler(true, onClose, 100);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 28, stiffness: 320 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] rounded-t-[28px] bg-white dark:bg-[#18181B] p-5 pb-safe shadow-2xl border-t border-slate-100 dark:border-slate-800"
      >
        <div className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-slate-200 dark:bg-slate-700" />
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            {badge && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F7F4] dark:bg-[#143536] text-[10px] font-bold text-[#0D7A6F] dark:text-[#2DD4BF] mb-1">
                <Sparkles className="w-3 h-3 text-[#F5A623]" /> {badge}
              </span>
            )}
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

function GoogleSimModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (
    input: { mode: "demo" } | { mode: "custom"; name: string; email: string }
  ) => { ok: boolean; error?: string };
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [err, setErr] = useState("");

  const handleCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSuccess({ mode: "custom", name, email });
    if (!res.ok) setErr(res.error || "Gagal masuk.");
  };

  return (
    <BottomSheetModal
      title="Masuk dengan Google"
      badge="Simulasi Interaktif Pameran"
      onClose={onClose}
    >
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onSuccess({ mode: "demo" })}
          className="w-full p-3.5 rounded-2xl border border-[#0D7A6F]/30 bg-[#E6F7F4]/70 dark:bg-[#143536]/60 hover:bg-[#E6F7F4] flex items-center justify-between text-left transition-all cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#F5A623] text-slate-900 font-extrabold flex items-center justify-center">
              Z
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Zidan (Akun Demo)
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-300">
                zidan29940038@student.nurulfikri.ac.id · Data lengkap
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0D7A6F] dark:text-[#2DD4BF]" />
        </button>

        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          <span className="text-[11px] text-slate-400">atau akun Gmail baru (kosong)</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        </div>

        <form onSubmit={handleCustom} className="space-y-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama panggilan"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@gmail.com"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
          />
          {err && <p className="text-xs text-red-500 font-medium">{err}</p>}
          <button
            type="submit"
            className="w-full py-3 rounded-full bg-[#0D7A6F] text-white font-bold text-sm cursor-pointer"
          >
            Lanjutkan dengan Google
          </button>
        </form>
      </div>
    </BottomSheetModal>
  );
}

function WhatsAppSimModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (input: { name: string; waNumber: string }) => {
    ok: boolean;
    error?: string;
  };
}) {
  const [step, setStep] = useState<"input" | "otp">("input");
  const [name, setName] = useState("");
  const [waNumber, setWaNumber] = useState("");
  const [generatedOtp, setGeneratedOtp] = useState("4821");
  const [otpInput, setOtpInput] = useState("");
  const [err, setErr] = useState("");

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const cleaned = waNumber.replace(/[^0-9+]/g, "");
    if (!name.trim() || cleaned.length < 9) {
      setErr("Masukkan nama dan nomor WhatsApp aktif (min. 9 digit).");
      return;
    }
    const code = String(Math.floor(1000 + Math.random() * 9000));
    setGeneratedOtp(code);
    setOtpInput("");
    setStep("otp");
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (otpInput.trim() !== generatedOtp) {
      setErr("Kode verifikasi belum cocok. Cek kode simulasi di atas ya.");
      return;
    }
    const res = onSuccess({ name, waNumber });
    if (!res.ok) setErr(res.error || "Gagal masuk.");
  };

  return (
    <BottomSheetModal
      title="Masuk dengan WhatsApp"
      badge="Simulasi Interaktif + Auto Pengingat H-2"
      onClose={onClose}
    >
      {step === "input" ? (
        <form onSubmit={handleRequestOtp} className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Nomor WhatsApp yang terverifikasi akan langsung terhubung ke fitur{" "}
            <strong className="text-[#0D7A6F] dark:text-[#2DD4BF]">
              Pengingat Deadline H-2
            </strong>
            .
          </p>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama panggilanmu"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
          />
          <input
            type="tel"
            value={waNumber}
            onChange={(e) => setWaNumber(e.target.value)}
            placeholder="0812xxxxxxxx"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
          />
          {err && <p className="text-xs text-red-500 font-medium">{err}</p>}
          <button
            type="submit"
            className="w-full py-3 rounded-full bg-[#0D7A6F] text-white font-bold text-sm cursor-pointer"
          >
            Kirim Kode Verifikasi
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-3">
          <div className="rounded-2xl bg-[#E6F7F4] dark:bg-[#143536] p-3 text-xs text-[#0D7A6F] dark:text-[#2DD4BF] flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-4 h-4" /> Kode OTP Simulasi:
            </span>
            <span className="text-base font-extrabold tracking-widest">
              {generatedOtp}
            </span>
          </div>
          <input
            type="text"
            maxLength={4}
            value={otpInput}
            onChange={(e) => setOtpInput(e.target.value)}
            placeholder="Masukkan 4 digit kode"
            className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-center text-lg font-extrabold tracking-[0.4em]"
          />
          {err && <p className="text-xs text-red-500 font-medium">{err}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep("input")}
              className="px-4 py-3 rounded-full border border-slate-200 dark:border-white/[0.08] text-xs font-bold cursor-pointer"
            >
              Ganti No
            </button>
            <button
              type="submit"
              className="flex-1 py-3 rounded-full bg-[#0D7A6F] text-white font-bold text-sm cursor-pointer"
            >
              Verifikasi &amp; Masuk
            </button>
          </div>
        </form>
      )}
    </BottomSheetModal>
  );
}

function ForgotPasswordModal({
  initialEmail,
  onClose,
  onReset,
}: {
  initialEmail: string;
  onClose: () => void;
  onReset: (email: string, newPass: string) => { ok: boolean; error?: string };
}) {
  const [email, setEmail] = useState(initialEmail);
  const [newPass, setNewPass] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onReset(email, newPass);
    if (!res.ok) {
      setMsg({ type: "err", text: res.error || "Gagal reset sandi." });
    } else {
      setMsg({
        type: "ok",
        text: "Kata sandi berhasil diperbarui! Silakan masuk dengan sandi barumu.",
      });
    }
  };

  return (
    <BottomSheetModal
      title="Reset Kata Sandi Lokal"
      badge="Penyimpanan Perangkat"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <KeyRound className="w-4 h-4 text-[#0D7A6F] shrink-0" />
          <span>Masukkan email yang sudah terdaftar di perangkat ini.</span>
        </div>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email terdaftar"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
        />
        <input
          type="password"
          value={newPass}
          onChange={(e) => setNewPass(e.target.value)}
          placeholder="Kata sandi baru (min. 6 karakter)"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
        />
        {msg && (
          <div
            className={`rounded-xl p-2.5 text-xs font-semibold flex items-center gap-2 ${
              msg.type === "ok"
                ? "bg-[#E6F7F4] text-[#0D7A6F]"
                : "bg-[#FFEBEB] text-red-600"
            }`}
          >
            {msg.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
        )}
        <button
          type="submit"
          className="w-full py-3 rounded-full bg-[#0D7A6F] text-white font-bold text-sm cursor-pointer"
        >
          Simpan Kata Sandi Baru
        </button>
      </form>
    </BottomSheetModal>
  );
}
