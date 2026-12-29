"use client";

import React, { useEffect, useState } from "react";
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
  Loader2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AuthResult, useApp } from "@/context/AppContext";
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
    authErrorNotice,
    clearAuthErrorNotice,
    recoveryMode,
    dismissRecoveryMode,
    completePasswordRecovery,
    loginWithEmail,
    requestPasswordReset,
    loginWithDemoAccount,
    loginWithGoogleOAuth,
    loginWithWhatsAppSim,
  } = useApp();

  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<{ msg: string; code?: string } | null>(
    null
  );

  const [activeModal, setActiveModal] = useState<null | "whatsapp" | "forgot">(
    null
  );

  useEffect(() => {
    if (prefilledEmail) setEmail(prefilledEmail);
  }, [prefilledEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    clearAuthErrorNotice();
    setSubmitting(true);
    try {
      const res = await loginWithEmail(email, password);
      if (!res.ok) {
        setError({
          msg: res.error || tr(language, "Gagal masuk.", "Sign in failed."),
          code: res.code,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleOAuth = async () => {
    if (googleLoading) return;
    setError(null);
    clearAuthErrorNotice();
    setGoogleLoading(true);
    const res = await loginWithGoogleOAuth();
    if (!res.ok) {
      setGoogleLoading(false);
      setError({
        msg:
          res.error ||
          tr(
            language,
            "Gagal menghubungkan ke Google OAuth.",
            "Failed to start Google sign-in."
          ),
      });
    }
  };

  const goToRegister = (withEmail?: string) => {
    if (withEmail) setPrefilledEmail(withEmail);
    clearAuthErrorNotice();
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
            {tr(
              language,
              "Kelola tugas dan jadwal kuliahmu lintas perangkat",
              "Manage your tasks and class schedules across devices"
            )}
          </p>

          {authErrorNotice && (
            <div className="mt-3.5 rounded-2xl bg-[#FFEBEB] dark:bg-red-950/50 border border-red-200/70 dark:border-red-900/60 p-3 text-xs text-red-700 dark:text-red-300 flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="font-semibold">{authErrorNotice}</p>
              </div>
              <button
                type="button"
                onClick={clearAuthErrorNotice}
                aria-label={tr(language, "Tutup", "Dismiss")}
                className="text-red-500 hover:text-red-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5">
                {tr(language, "Email kampus atau pribadi", "Campus or personal email")}
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder={tr(
                  language,
                  "Masukkan alamat emailmu",
                  "Enter your email address"
                )}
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
                  placeholder={tr(
                    language,
                    "Masukkan kata sandi",
                    "Enter your password"
                  )}
                  className="w-full px-4 py-3 pr-11 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F] dark:focus:border-[#2DD4BF] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={tr(
                    language,
                    "Tampilkan kata sandi",
                    "Toggle password visibility"
                  )}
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
                      {(error.code === "EMAIL_NOT_FOUND" ||
                        error.code === "WRONG_PASSWORD") &&
                        email.includes("@") && (
                          <button
                            type="button"
                            onClick={() => goToRegister(email)}
                            className="mt-1.5 inline-flex items-center gap-1 font-bold text-[#0D7A6F] dark:text-[#2DD4BF] underline cursor-pointer"
                          >
                            {tr(
                              language,
                              "Belum punya akun? Daftar pakai email ini",
                              "No account yet? Sign up with this email"
                            )}{" "}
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
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[#0D7A6F] hover:bg-[#0A645B] disabled:opacity-60 active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#0D7A6F]/20 transition-all cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting
                ? tr(language, "Memproses...", "Signing in...")
                : tr(language, "Masuk", "Log In")}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-3 my-4">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-[11px] font-medium text-slate-400">
              {tr(language, "atau masuk dengan", "or sign in with")}
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>

          {/* Google OAuth + WhatsApp Quick Preview */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={googleLoading}
              onClick={handleGoogleOAuth}
              className="py-3 px-4 rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] shadow-sm hover:border-[#0D7A6F]/40 disabled:opacity-60 font-bold text-sm text-slate-800 dark:text-slate-100 transition-all cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {googleLoading && <Loader2 className="w-4 h-4 animate-spin" />}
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

          {/* 1-Click Exhibition Demo Sandbox Card */}
          <button
            type="button"
            onClick={() => loginWithDemoAccount()}
            className="mt-3.5 w-full p-3 rounded-2xl border border-[#0D7A6F]/25 bg-[#E6F7F4]/65 dark:bg-[#143536]/45 hover:bg-[#E6F7F4] dark:hover:bg-[#143536]/70 flex items-center justify-between text-left transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-9 w-9 shrink-0 rounded-full bg-[#F5A623] text-slate-900 font-extrabold text-sm flex items-center justify-center">
                Z
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  {tr(
                    language,
                    "Coba Akun Demo Pameran (Zidan)",
                    "Try Exhibition Demo Account (Zidan)"
                  )}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                  {tr(
                    language,
                    "1-klik sandbox lokal · Jadwal, tugas & ujian lengkap",
                    "1-click local sandbox · Sample classes, tasks & exams"
                  )}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 text-[#0D7A6F] dark:text-[#2DD4BF]" />
          </button>
        </div>

        <div className="pt-5 pb-3 text-center text-xs text-slate-500 dark:text-slate-400">
          <p>
            {tr(language, "Belum punya akun?", "Don't have an account yet?")}
          </p>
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
            onRequestReset={requestPasswordReset}
          />
        )}
        {recoveryMode && (
          <PasswordRecoveryModal
            language={language}
            onClose={dismissRecoveryMode}
            onComplete={completePasswordRecovery}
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ msg: string; code?: string } | null>(
    null
  );
  const [confirmNotice, setConfirmNotice] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const emailIsDemo =
    email.trim().includes("@") && checkEmailExists(email);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setConfirmNotice(null);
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

    setSubmitting(true);
    try {
      const res = await registerWithEmail({
        name,
        email,
        password,
        major: major || "Bisnis Digital",
        semester: Number(semester) || 3,
      });
      if (!res.ok) {
        if (res.code === "EMAIL_CONFIRM_REQUIRED" && res.notice) {
          setConfirmNotice(res.notice);
        } else {
          setError({
            msg:
              res.error ||
              tr(language, "Gagal mendaftar.", "Registration failed."),
            code: res.code,
          });
        }
      }
    } finally {
      setSubmitting(false);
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
              "Mulai rapikan jadwal & tugas kuliahmu di Supabase Cloud",
              "Start organizing your classes & assignments in Supabase Cloud"
            )}
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                {tr(
                  language,
                  "Nama lengkap / panggilan",
                  "Full name / nickname"
                )}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr(
                  language,
                  "Mis. Zidan atau Nabila",
                  "e.g. Zidan or Nabila"
                )}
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
                  setConfirmNotice(null);
                }}
                placeholder="nama@student.kampus.ac.id"
                className={`w-full px-4 py-2.5 rounded-2xl border bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  emailIsDemo
                    ? "border-amber-400 focus:ring-amber-300/40"
                    : "border-slate-200 dark:border-white/[0.08] focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F]"
                }`}
              />
              {emailIsDemo && (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl bg-[#FEF4D1] dark:bg-amber-950/50 px-3 py-2 text-[11px] text-[#92400E] dark:text-amber-300">
                  <span className="font-semibold">
                    {tr(
                      language,
                      "Ini email Akun Demo Pameran!",
                      "This is the Exhibition Demo email!"
                    )}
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
                  placeholder={tr(
                    language,
                    "Minimal 6 karakter",
                    "At least 6 characters"
                  )}
                  className="w-full px-4 py-2.5 pr-11 rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#18181B] text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]/30 focus:border-[#0D7A6F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={tr(
                    language,
                    "Tampilkan kata sandi",
                    "Toggle password visibility"
                  )}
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
                  {tr(
                    language,
                    "Syarat & Kebijakan Privasi",
                    "Terms & Privacy Policy"
                  )}
                </button>{" "}
                {tr(
                  language,
                  "Jadwalin (UU PDP No. 27/2022).",
                  "(UU PDP No. 27/2022)."
                )}
              </span>
            </label>

            {confirmNotice && (
              <div className="rounded-2xl bg-[#E6F7F4] dark:bg-[#143536]/80 border border-[#0D7A6F]/30 p-3 text-xs text-[#0D7A6F] dark:text-[#2DD4BF] space-y-2">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="font-semibold">{confirmNotice}</p>
                </div>
                <button
                  type="button"
                  onClick={() => goToLogin(email)}
                  className="inline-flex items-center gap-1 font-bold underline cursor-pointer"
                >
                  {tr(language, "Ke Halaman Masuk", "Go to Log In")}{" "}
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            )}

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
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[#0D7A6F] hover:bg-[#0A645B] disabled:opacity-60 active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#0D7A6F]/20 transition-all cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting
                ? tr(language, "Membuat Akun...", "Creating Account...")
                : tr(language, "Buat Akun", "Create Account")}
            </button>
          </form>
        </div>

        <div className="pt-5 pb-3 text-center text-xs text-slate-500 dark:text-slate-400">
          <p>
            {tr(language, "Sudah punya akun?", "Already have an account?")}
          </p>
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
            title={tr(
              language,
              "Syarat & Kebijakan Privasi",
              "Terms & Privacy Policy"
            )}
            badge="UU PDP No. 27/2022"
            onClose={() => setShowPrivacyModal(false)}
          >
            <div className="max-h-60 overflow-y-auto pr-1 space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {language === "en" ? (
                <>
                  <p>
                    <strong>1. Encrypted Cloud &amp; Row-Level Security:</strong>{" "}
                    Cloud accounts store tasks, schedules, and classes securely
                    on Supabase Cloud (<code>ap-southeast-1</code>) protected by
                    strict Row Level Security (RLS), while the Demo Account runs
                    in a local device sandbox.
                  </p>
                  <p>
                    <strong>2. Personal Data Protection:</strong> Jadwalin
                    follows data protection principles under{" "}
                    <strong>UU PDP No. 27/2022</strong>, <strong>UU ITE</strong>,
                    and <strong>PP PSTE</strong>. We never ask for your campus
                    LMS (Elena) password.
                  </p>
                  <p>
                    <strong>3. User Rights:</strong> You can export your data
                    (<code>.ics</code>), reset account data, or permanently
                    erase your account anytime via <em>Profile &gt; My Account</em>.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong>1. Penyimpanan Cloud Terenkripsi &amp; RLS:</strong>{" "}
                    Akun cloud menyimpan data tugas, jadwal, dan kelas secara
                    aman di Supabase Cloud (<code>ap-southeast-1</code>) dengan
                    proteksi Row Level Security (RLS), sedangkan Akun Demo
                    berjalan terisolasi di perangkat lokal.
                  </p>
                  <p>
                    <strong>2. Perlindungan Data Pribadi:</strong> Jadwalin
                    mengikuti prinsip perlindungan data sesuai{" "}
                    <strong>UU PDP No. 27 Tahun 2022</strong>,{" "}
                    <strong>UU ITE</strong>, dan <strong>PP PSTE</strong>. Kami
                    tidak pernah meminta kata sandi akun LMS kampus (Elena) Anda.
                  </p>
                  <p>
                    <strong>3. Hak Subjek Data:</strong> Anda dapat mengekspor
                    kalender (<code>.ics</code>), mereset data, atau menghapus
                    akun secara permanen kapan saja melalui menu{" "}
                    <em>Profil &gt; Akun Saya</em>.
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

/* ---------- Floating Modals ---------- */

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
    if (!res.ok)
      setErr(res.error || tr(language, "Gagal masuk.", "Sign in failed."));
  };

  return (
    <BottomSheetModal
      language={language}
      title={tr(language, "Masuk Cepat WhatsApp", "WhatsApp Quick Preview")}
      badge={tr(
        language,
        "Sandbox Pameran + Auto Pengingat WA",
        "Exhibition Sandbox + Auto WA Reminder"
      )}
      onClose={onClose}
    >
      {step === "input" ? (
        <form onSubmit={handleRequestOtp} className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr(
              language,
              "Mode pratinjau cepat lokal yang otomatis menghubungkan nomor WA ke ",
              "Quick local preview mode that automatically connects your WA number to "
            )}
            <strong className="text-[#0D7A6F] dark:text-[#2DD4BF]">
              {tr(
                language,
                "Pengingat Deadline",
                "Deadline Reminders"
              )}
            </strong>
            {tr(
              language,
              " (untuk sinkronisasi lintas HP, gunakan Masuk Email atau Google).",
              " (for cross-device cloud sync, sign in with Email or Google)."
            )}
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
            placeholder={tr(
              language,
              "Masukkan 4 digit kode",
              "Enter 4-digit code"
            )}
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
  onRequestReset,
}: {
  language: Language;
  initialEmail: string;
  onClose: () => void;
  onRequestReset: (email: string) => Promise<AuthResult>;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setMsg(null);
    setBusy(true);
    try {
      const res = await onRequestReset(email);
      if (!res.ok) {
        setMsg({
          type: "err",
          text:
            res.error ||
            tr(
              language,
              "Gagal mengirim tautan reset sandi.",
              "Failed to send password reset link."
            ),
        });
      } else {
        setMsg({
          type: "ok",
          text:
            res.notice ||
            tr(
              language,
              "Tautan reset kata sandi telah dikirim ke emailmu.",
              "Password reset link has been sent to your email."
            ),
        });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheetModal
      language={language}
      title={tr(language, "Atur Ulang Kata Sandi", "Reset Password")}
      badge="Supabase Auth"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
          <KeyRound className="w-4 h-4 text-[#0D7A6F] shrink-0 mt-0.5" />
          <span>
            {tr(
              language,
              "Masukkan email akunmu. Kami akan mengirimkan tautan aman untuk mengatur kata sandi baru.",
              "Enter your account email. We will send a secure link to set a new password."
            )}
          </span>
        </div>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={tr(language, "Email terdaftar", "Registered email")}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
        />
        {msg && (
          <div
            className={`rounded-xl p-2.5 text-xs font-semibold flex items-start gap-2 ${
              msg.type === "ok"
                ? "bg-[#E6F7F4] text-[#0D7A6F] dark:bg-[#143536] dark:text-[#2DD4BF]"
                : "bg-[#FFEBEB] text-red-600 dark:bg-red-950/60 dark:text-red-300"
            }`}
          >
            {msg.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{msg.text}</span>
          </div>
        )}
        <button
          type="submit"
          disabled={busy}
          className="w-full py-3 rounded-full bg-[#0D7A6F] disabled:opacity-60 text-white font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-2"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {tr(language, "Kirim Tautan Reset", "Send Reset Link")}
        </button>
      </form>
    </BottomSheetModal>
  );
}

function PasswordRecoveryModal({
  language,
  onClose,
  onComplete,
}: {
  language: Language;
  onClose: () => void;
  onComplete: (newPass: string) => Promise<AuthResult>;
}) {
  const [newPass, setNewPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErr(null);
    setBusy(true);
    try {
      const res = await onComplete(newPass);
      if (!res.ok) {
        setErr(
          res.error ||
            tr(
              language,
              "Gagal memperbarui kata sandi.",
              "Failed to update password."
            )
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheetModal
      language={language}
      title={tr(language, "Buat Kata Sandi Baru", "Set New Password")}
      badge={tr(language, "Pemulihan Akun", "Account Recovery")}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {tr(
            language,
            "Masukkan kata sandi baru (minimal 6 karakter) untuk akun Jadwalin-mu.",
            "Enter a new password (at least 6 characters) for your Jadwalin account."
          )}
        </p>
        <input
          type="password"
          required
          minLength={6}
          value={newPass}
          onChange={(e) => setNewPass(e.target.value)}
          placeholder={tr(
            language,
            "Kata sandi baru (min. 6 karakter)",
            "New password (min. 6 chars)"
          )}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
        />
        {err && (
          <div className="rounded-xl p-2.5 text-xs font-semibold bg-[#FFEBEB] text-red-600 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{err}</span>
          </div>
        )}
        <button
          type="submit"
          disabled={busy}
          className="w-full py-3 rounded-full bg-[#0D7A6F] disabled:opacity-60 text-white font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-2"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}
          {tr(language, "Simpan & Masuk", "Save & Sign In")}
        </button>
      </form>
    </BottomSheetModal>
  );
}
