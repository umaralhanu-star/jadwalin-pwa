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
import { Language } from "@/types/jadwalin";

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
      setError({
        msg: res.error || tr(language, "Gagal masuk.", "Sign in failed."),
        code: res.code,
      });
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
                  aria-label={tr(language, "Tampilkan kata sandi", "Toggle password visibility")}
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
                          {tr(language, "Daftar pakai email ini", "Sign up with this email")}{" "}
                          <ArrowRight className="w-3 h-3" />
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
            language={language}
            onClose={() => setActiveModal(null)}
            onSuccess={loginWithGoogleSim}
          />
        )}
        {activeModal === "whatsapp" && (
          <WhatsAppSimModal
            language={language}
            onClose={() => setActiveModal(null)}
            onSuccess={loginWithWhatsAppSim}
          />
        )}
        {activeModal === "forgot" && (
          <ForgotPasswordModal
            language={language}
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
        msg: tr(
          language,
          "Harap setujui Syarat & Kebijakan Privasi terlebih dahulu.",
          "Please accept the Terms & Privacy Policy first."
        ),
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
      setError({
        msg: res.error || tr(language, "Gagal mendaftar.", "Registration failed."),
        code: res.code,
      });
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
                    {tr(language, "Email ini sudah terdaftar!", "This email is already registered!")}
                  </span>
                  <button
                    type="button"
                    onClick={() => goToLogin(email)}
                    className="font-bold text-[#0D7A6F] dark:text-[#2DD4BF] underline shrink-0 cursor-pointer"
                  >
                    {tr(language, "Langsung Masuk →", "Log In Now →")}
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  {tr(language, "Program studi", "Major")}{" "}
                  <span className="font-normal text-slate-400">
                    {tr(language, "(opsional)", "(optional)")}
                  </span>
                </label>
                <input
                  type="text"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder={tr(language, "Bisnis Digital", "Digital Business")}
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
                {tr(language, "Kata sandi", "Password")}
              </label>
              <div className="relative">
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tr(language, "Minimal 6 karakter", "At least 6 characters")}
                  className="w-full px-4 py-2.5 pr-11 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={tr(language, "Tampilkan kata sandi", "Toggle password visibility")}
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
                {tr(language, "Saya menyetujui ", "I agree to Jadwalin's ")}
                <button
                  type="button"
                  onClick={() => setShowPrivacyModal(true)}
                  className="font-bold text-[#0D7A6F] dark:text-[#2DD4BF] underline cursor-pointer"
                >
                  {tr(language, "Syarat & Kebijakan Privasi", "Terms & Privacy Policy")}
                </button>{" "}
                {tr(language, "Jadwalin (UU PDP No. 27/2022).", "(UU PDP No. 27/2022).")}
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
                      {tr(language, "Masuk sekarang", "Log in now")}{" "}
                      <ArrowRight className="w-3 h-3" />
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
            language={language}
            title={tr(language, "Syarat & Kebijakan Privasi", "Terms & Privacy Policy")}
            badge="UU PDP No. 27/2022"
            onClose={() => setShowPrivacyModal(false)}
          >
            <div className="max-h-60 overflow-y-auto pr-1 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {language === "en" ? (
                <>
                  <p>
                    <strong>1. Self-Managed Local Storage:</strong> In this
                    Exhibition MVP, all account, task, schedule, and class data
                    are stored locally on your device (<code>localStorage</code>),
                    giving you full control over your personal data.
                  </p>
                  <p>
                    <strong>2. Personal Data Protection:</strong> Jadwalin
                    follows data protection principles under{" "}
                    <strong>UU PDP No. 27/2022</strong>, <strong>UU ITE</strong>,
                    and <strong>PP PSTE</strong>. We never ask for your campus
                    LMS (Elena) password.
                  </p>
                  <p>
                    <strong>3. User Rights:</strong> You can update your profile
                    or clear all local data anytime via{" "}
                    <em>Profile &gt; Settings &gt; Clear Cache</em>.
                  </p>
                </>
              ) : (
                <>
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
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setAgreed(true);
                setShowPrivacyModal(false);
              }}
              className="mt-4 w-full py-3 rounded-full bg-[#0D7A6F] text-white font-bold text-sm cursor-pointer"
            >
              {tr(language, "Mengerti", "Got it")}
            </button>
          </BottomSheetModal>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Interactive Exhibition Modals ---------- */

function BottomSheetModal({
  language,
  title,
  badge,
  onClose,
  children,
}: {
  language: Language;
  title: string;
  badge?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useBackHandler(true, onClose, 100);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px]"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ type: "spring", damping: 28, stiffness: 360 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[392px] max-h-[84dvh] flex flex-col rounded-[24px] bg-white dark:bg-[#18181B] p-5 shadow-2xl border border-slate-200/80 dark:border-white/[0.08]"
      >
        <div className="flex items-start justify-between gap-2 mb-4 shrink-0">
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
            aria-label={tr(language, "Tutup", "Close")}
            className="h-8 w-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto no-scrollbar">{children}</div>
      </motion.div>
    </motion.div>
  );
}

function GoogleSimModal({
  language,
  onClose,
  onSuccess,
}: {
  language: Language;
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
    if (!res.ok) setErr(res.error || tr(language, "Gagal masuk.", "Sign in failed."));
  };

  return (
    <BottomSheetModal
      language={language}
      title={tr(language, "Masuk dengan Google", "Sign in with Google")}
      badge={tr(language, "Simulasi Interaktif Pameran", "Interactive Exhibition Demo")}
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
                {tr(language, "Zidan (Akun Demo)", "Zidan (Demo Account)")}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-300">
                zidan29940038@student.nurulfikri.ac.id ·{" "}
                {tr(language, "Data lengkap", "Sample data")}
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0D7A6F] dark:text-[#2DD4BF]" />
        </button>

        <div className="flex items-center gap-2">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          <span className="text-[11px] text-slate-400">
            {tr(language, "atau akun Gmail baru (kosong)", "or new Gmail account (clean)")}
          </span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
        </div>

        <form onSubmit={handleCustom} className="space-y-2.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tr(language, "Nama panggilan", "Nickname")}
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
            {tr(language, "Lanjutkan dengan Google", "Continue with Google")}
          </button>
        </form>
      </div>
    </BottomSheetModal>
  );
}

function WhatsAppSimModal({
  language,
  onClose,
  onSuccess,
}: {
  language: Language;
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
      setErr(
        tr(
          language,
          "Masukkan nama dan nomor WhatsApp aktif (min. 9 digit).",
          "Enter your name and a valid WhatsApp number (min. 9 digits)."
        )
      );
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
      setErr(
        tr(
          language,
          "Kode verifikasi belum cocok. Cek kode simulasi di atas ya.",
          "Verification code doesn't match. Check the simulated OTP code above."
        )
      );
      return;
    }
    const res = onSuccess({ name, waNumber });
    if (!res.ok) setErr(res.error || tr(language, "Gagal masuk.", "Sign in failed."));
  };

  return (
    <BottomSheetModal
      language={language}
      title={tr(language, "Masuk dengan WhatsApp", "Sign in with WhatsApp")}
      badge={tr(
        language,
        "Simulasi Interaktif + Auto Pengingat WA",
        "Interactive Demo + Auto WA Reminder"
      )}
      onClose={onClose}
    >
      {step === "input" ? (
        <form onSubmit={handleRequestOtp} className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(
              language,
              "Nomor WhatsApp yang terverifikasi akan langsung terhubung ke fitur ",
              "Your verified WhatsApp number will automatically connect to "
            )}
            <strong className="text-[#0D7A6F] dark:text-[#2DD4BF]">
              {tr(language, "Pengingat Deadline Otomatis", "Automatic Deadline Reminders")}
            </strong>
            .
          </p>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={tr(language, "Nama panggilanmu", "Your nickname")}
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
            {tr(language, "Kirim Kode Verifikasi", "Send Verification Code")}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-3">
          <div className="rounded-2xl bg-[#E6F7F4] dark:bg-[#143536] p-3 text-xs text-[#0D7A6F] dark:text-[#2DD4BF] flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="w-4 h-4" />{" "}
              {tr(language, "Kode OTP Simulasi:", "Simulated OTP Code:")}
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
            placeholder={tr(language, "Masukkan 4 digit kode", "Enter 4-digit code")}
            className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-center text-lg font-extrabold tracking-[0.4em]"
          />
          {err && <p className="text-xs text-red-500 font-medium">{err}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep("input")}
              className="px-4 py-3 rounded-full border border-slate-200 dark:border-white/[0.08] text-xs font-bold cursor-pointer"
            >
              {tr(language, "Ganti No", "Change")}
            </button>
            <button
              type="submit"
              className="flex-1 py-3 rounded-full bg-[#0D7A6F] text-white font-bold text-sm cursor-pointer"
            >
              {tr(language, "Verifikasi & Masuk", "Verify & Log In")}
            </button>
          </div>
        </form>
      )}
    </BottomSheetModal>
  );
}

function ForgotPasswordModal({
  language,
  initialEmail,
  onClose,
  onReset,
}: {
  language: Language;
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
      setMsg({
        type: "err",
        text: res.error || tr(language, "Gagal reset sandi.", "Failed to reset password."),
      });
    } else {
      setMsg({
        type: "ok",
        text: tr(
          language,
          "Kata sandi berhasil diperbarui! Silakan masuk dengan sandi barumu.",
          "Password updated! Please log in with your new password."
        ),
      });
    }
  };

  return (
    <BottomSheetModal
      language={language}
      title={tr(language, "Reset Kata Sandi Lokal", "Reset Local Password")}
      badge={tr(language, "Penyimpanan Perangkat", "Device Storage")}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <KeyRound className="w-4 h-4 text-[#0D7A6F] shrink-0" />
          <span>
            {tr(
              language,
              "Masukkan email yang sudah terdaftar di perangkat ini.",
              "Enter an email already registered on this device."
            )}
          </span>
        </div>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={tr(language, "Email terdaftar", "Registered email")}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
        />
        <input
          type="password"
          value={newPass}
          onChange={(e) => setNewPass(e.target.value)}
          placeholder={tr(
            language,
            "Kata sandi baru (min. 6 karakter)",
            "New password (min. 6 chars)"
          )}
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
          {tr(language, "Simpan Kata Sandi Baru", "Save New Password")}
        </button>
      </form>
    </BottomSheetModal>
  );
}
