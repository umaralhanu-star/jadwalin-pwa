"use client";

import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Copy,
  FileCheck2,
  ImagePlus,
  Layers,
  LayoutGrid,
  Mail,
  MessageCircle,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { JadwalinJMark, JadwalinStar } from "@/components/brand/JadwalinLogo";
import { tr } from "@/lib/i18n";
import { EASE_OUT } from "@/lib/motion";
import { playSound } from "@/lib/sound";
import { FeedbackCategory, Language } from "@/types/jadwalin";

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";
const backBtn =
  "press-icon grid size-11 shrink-0 -ml-2 cursor-pointer place-items-center rounded-full text-slate-700 hover:bg-slate-100 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors";

function SubPageHeader({
  title,
  onBack,
  language,
}: {
  title: string;
  onBack: () => void;
  language: Language;
}) {
  return (
    <header className="flex items-center gap-2">
      <button
        type="button"
        onClick={onBack}
        aria-label={tr(language, "Kembali ke Pengaturan", "Back to Settings")}
        className={backBtn}
      >
        <ChevronLeft size={22} />
      </button>
      <h1 className="text-[22px] font-bold leading-tight tracking-tight text-slate-900 dark:text-zinc-50">
        {title}
      </h1>
    </header>
  );
}

/* ============================================================================
 * 1. PUSAT BANTUAN (FAQ) — Minimal 10 Pertanyaan (12 Pertanyaan Lengkap)
 * ============================================================================ */

type FaqCategory = "all" | "akun" | "whatsapp" | "jadwal" | "kelas_ai";

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, "all">;
  qId: string;
  qEn: string;
  aId: string;
  aEn: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-wa",
    category: "whatsapp",
    qId: "Bagaimana cara mengaktifkan dan mengubah waktu pengingat WhatsApp?",
    qEn: "How do I enable and customize WhatsApp deadline reminders?",
    aId: "Buka menu Profil → Integrasi WhatsApp (atau ketuk ikon chat di pojok kanan atas tab Tugas), masukkan nomor WhatsApp aktif Anda, pilih waktu pengingat yang diinginkan (2 Hari, 1 Hari, atau 12 Jam sebelum deadline), aktifkan toggle pengingat, lalu tekan Simpan Pengaturan WA.",
    aEn: "Open Profile → WhatsApp Integration (or tap the chat icon in the top-right of Tasks), enter your active WhatsApp number, choose your preferred lead time (2 Days, 1 Day, or 12 Hours before deadline), turn on the reminder toggle, then tap Save WhatsApp Settings.",
  },
  {
    id: "faq-lms",
    category: "jadwal",
    qId: "Apakah Jadwalin menggantikan LMS Elena atau SIAKAD kampus?",
    qEn: "Does Jadwalin replace my campus LMS (Elena) or SIAKAD portal?",
    aId: "Tidak. Jadwalin dirancang sebagai Personal Academic Management System untuk melengkapi platform kampus, bukan menggantikannya. Jadwalin tidak pernah meminta kata sandi akun LMS kampus Anda — pengumpulan tugas tetap dilakukan lewat tombol tautan langsung 'Buka di Elena' dan sinkronisasi kalender .ics.",
    aEn: "No. Jadwalin is built as a Personal Academic Management System to complement your campus platforms, not replace them. Jadwalin never asks for your campus LMS password — submissions stay on your official portal via the 'Open in Elena' direct link and .ics calendar sync.",
  },
  {
    id: "faq-alin",
    category: "kelas_ai",
    qId: "Bagaimana cara mencatat tugas atau memindai jadwal KRS dengan Alin AI?",
    qEn: "How do I record assignments or scan a KRS/schedule photo with Alin AI?",
    aId: "Ketuk banner 'Tanya Alin AI' di Beranda (atau lewat menu '+' di Tugas/Jadwal). Anda bisa mengetik kalimat natural seperti 'Kumpulin makalah UI/UX besok jam 20.00' atau melampirkan foto screenshot tugas, tabel KRS, maupun jadwal ujian. Alin akan menampilkan kartu draf yang bisa Anda periksa dan edit sebelum disimpan.",
    aEn: "Tap the 'Ask Alin AI' banner on Home (or via '+' in Tasks/Schedule). Type natural requests like 'Submit UI/UX paper tomorrow at 20:00' or attach a screenshot of an assignment, KRS table, or exam schedule. Alin shows an editable review card before saving.",
  },
  {
    id: "faq-kode-kelas",
    category: "kelas_ai",
    qId: "Bagaimana cara bergabung atau membuat kelas dengan Kode Kelas?",
    qEn: "How do I join or create a class using a Class Code?",
    aId: "Buka tab Kelas, lalu ketuk ikon kunci di pojok kanan atas untuk memasukkan Kode Kelas dari pengurus kelas atau prodimu. Semua jadwal kuliah, tugas kelas, dan pengumuman Admin langsung tersinkron otomatis secara real-time. Untuk menjadi Admin Kelas, tekan tombol '+' → Buat Kelas Baru.",
    aEn: "Open the Classes tab and tap the key icon at the top-right to enter a Class Code from your class admin or study program. Class schedules, tasks, and admin announcements sync automatically in real time. To become a Class Admin, tap '+' → Create New Class.",
  },
  {
    id: "faq-privasi-status",
    category: "kelas_ai",
    qId: "Apakah status pengerjaan tugas kelas dan catatan pribadi terlihat oleh teman lain?",
    qEn: "Can classmates see my personal task progress or private notes?",
    aId: "Tidak. Meski tugas berasal dari Admin Kelas, status pengerjaan (Belum mulai, Dikerjakan, Selesai) serta kolom Catatan Pribadi sepenuhnya bersifat privat untuk akun Anda sendiri.",
    aEn: "No. Even when an assignment comes from a Class Admin, your completion status (Not started, In progress, Done) and Private Notes remain completely private to your own account.",
  },
  {
    id: "faq-kelompok",
    category: "kelas_ai",
    qId: "Bagaimana cara menambahkan anggota dan membagi tugas di Kelompok Tugas?",
    qEn: "How do I share a Study Group and assign member subtasks?",
    aId: "Di tab Kelas → sub-tab Kelompok Tugas, tekan '+' → Buat Kelompok Tugas untuk mendapatkan Kode Kelompok unik (atau Gabung via Kode Kelompok). Di dalam detail kelompok, Anda bisa menambahkan tautan kerja (Google Docs/Figma/Canva) serta daftar Pembagian Tugas (sub-tugas + nama PIC) yang otomatis menghitung persentase progres.",
    aEn: "In Classes → Study Groups, tap '+' → Create Study Group to get a unique Group Code (or Join by Group Code). Inside group details, you can attach a workspace link (Google Docs/Figma/Canva) and add Subtasks with assignees that automatically calculate progress percentage.",
  },
  {
    id: "faq-ics",
    category: "jadwal",
    qId: "Bagaimana cara impor dan ekspor file kalender (.ics)?",
    qEn: "How do I import and export .ics calendar files?",
    aId: "Untuk impor, tekan tombol '+' di tab Tugas atau Jadwal lalu pilih 'Impor kalender .ics' dan unggah file .ics dari Elena atau Google Calendar. Untuk ekspor jadwal kuliah, ujian, tugas, dan agenda akademik ke kalender HP Anda, buka menu '+' di Jadwal → 'Ekspor kalender .ics' atau lewat Profil → Pengaturan → Ekspor Kalender (.ics).",
    aEn: "To import, tap '+' in Tasks or Schedule, select 'Import .ics calendar', and pick an .ics file from Elena or Google Calendar. To export your schedules, exams, tasks, and academic events, open '+' in Schedule → 'Export .ics calendar' or Profile → Settings → Export Calendar (.ics).",
  },
  {
    id: "faq-ujian-akademik",
    category: "jadwal",
    qId: "Di mana saya bisa melihat jadwal Ujian (UTS/UAS) dan Kalender Akademik?",
    qEn: "Where can I see Exam schedules (Midterms/Finals) and the Academic Calendar?",
    aId: "Buka tab Jadwal lalu pilih sub-tab 'Ujian' untuk melihat hitung mundur UTS, UAS, dan Susulan, atau pilih sub-tab 'Akademik' untuk melihat kalender akademik kampus beserta deteksi otomatis periode perkuliahan ditiadakan.",
    aEn: "Open the Schedule tab and switch to 'Exams' for UTS, UAS, and Make-up exam countdowns, or switch to 'Academic' to view the campus academic calendar including automatic class-suspension periods.",
  },
  {
    id: "faq-notif",
    category: "whatsapp",
    qId: "Kenapa notifikasi deadline atau titik merah tidak muncul di perangkat saya?",
    qEn: "Why aren't deadline notifications or the unread badge showing up?",
    aId: "Titik merah notifikasi muncul otomatis untuk pengumuman Admin Kelas terbaru, ujian/agenda akademik 7 hari ke depan, serta tugas aktif yang masuk fase mendesak (H-2 hingga Terlewat). Pastikan tugas belum berstatus 'Selesai' dan untuk pengingat WA pastikan nomor WhatsApp Anda sudah disimpan dengan toggle aktif.",
    aEn: "The unread badge appears automatically for new Class Admin announcements, upcoming 7-day exams/academic events, and active tasks entering the urgent window (within 2 days or overdue). Ensure the task isn't marked 'Done' and your WhatsApp number is saved with reminders enabled.",
  },
  {
    id: "faq-pwa",
    category: "jadwal",
    qId: "Bagaimana cara memasang Jadwalin sebagai aplikasi layar penuh di HP?",
    qEn: "How do I install Jadwalin as a full-screen app on my phone?",
    aId: "Di Android (Chrome), ketuk banner 'Pasang Jadwalin' atau buka menu titik tiga browser → 'Tambahkan ke layar utama / Instal aplikasi'. Di iOS (Safari), ketuk ikon Share di bawah layar → pilih 'Add to Home Screen'. Jadwalin akan tampil layar penuh tanpa bilah alamat browser.",
    aEn: "On Android (Chrome), tap the 'Install Jadwalin' banner or open the browser menu → 'Install app / Add to Home Screen'. On iOS (Safari), tap the Share icon → 'Add to Home Screen'. Jadwalin will launch full-screen without browser bars.",
  },
  {
    id: "faq-email-sandi",
    category: "akun",
    qId: "Bagaimana cara mengubah alamat email, foto profil, atau kata sandi akun?",
    qEn: "How do I change my email address, profile photo, or password?",
    aId: "Buka tab Profil → Akun Saya. Anda dapat mengganti foto profil, nama, program studi, dan semester lewat tombol 'Edit', mengganti alamat email pada bagian 'Ubah Alamat Email', serta memperbarui kata sandi pada bagian 'Sandi & Keamanan'.",
    aEn: "Open Profile → My Account. You can update your avatar, name, major, and semester via 'Edit', change your email under 'Change Email Address', and update your password under 'Password & Security'.",
  },
  {
    id: "faq-hapus-akun",
    category: "akun",
    qId: "Bagaimana cara mereset data atau menghapus akun dan data pribadi saya?",
    qEn: "How do I reset my data or permanently delete my account and personal data?",
    aId: "Untuk mengosongkan tugas, jadwal, dan cache lokal tanpa menghapus akun, buka Profil → Pengaturan → Hapus Cache / Reset Data. Untuk menghapus akun beserta seluruh data pribadi secara permanen sesuai hak UU PDP No. 27/2022, buka Profil → Akun Saya → gulir ke bawah lalu pilih 'Hapus Akun Saya'.",
    aEn: "To clear tasks, schedules, and local cache while keeping your account, go to Profile → Settings → Clear Cache / Reset Data. To permanently erase your account and personal data under UU PDP No. 27/2022, go to Profile → My Account → scroll down and tap 'Delete My Account'.",
  },
];

export function FaqPage({
  onBack,
  onOpenFeedback,
}: {
  onBack: () => void;
  onOpenFeedback: () => void;
}) {
  const { language } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<FaqCategory>("all");
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  const categories: { id: FaqCategory; label: string }[] = [
    { id: "all", label: t("Semua", "All") },
    { id: "akun", label: t("Akun", "Account") },
    { id: "whatsapp", label: "WhatsApp" },
    { id: "jadwal", label: t("Jadwal", "Schedule") },
    { id: "kelas_ai", label: t("Kelas & AI", "Classes & AI") },
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      const hay = `${item.qId} ${item.aId} ${item.qEn} ${item.aEn}`.toLowerCase();
      return hay.includes(q);
    });
  }, [category, query]);

  return (
    <div className="px-5 min-[375px]:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6 space-y-5">
      <SubPageHeader
        title={t("Pusat Bantuan", "Help Center")}
        onBack={onBack}
        language={language}
      />

      {/* Search Bar */}
      <label className="flex h-11 items-center gap-3 rounded-xl bg-slate-100 px-4 ring-teal-brand focus-within:ring-2 dark:bg-zinc-900 dark:ring-teal-400">
        <Search size={18} className="shrink-0 text-slate-500 dark:text-zinc-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            "Cari pertanyaan atau topik...",
            "Search questions or topics..."
          )}
          className="h-full w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-slate-500 dark:placeholder:text-zinc-400"
        />
      </label>

      {/* Category Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {categories.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                if (!active) playSound("tap");
                setCategory(cat.id);
              }}
              className={`press-btn h-9 px-3.5 rounded-full text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                active
                  ? "bg-teal-brand text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Questions List */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {query.trim()
              ? t("Hasil Pencarian", "Search Results")
              : t("Pertanyaan Populer", "Popular Questions")}
          </h2>
          <span className={`text-xs font-medium tabular-nums ${muted}`}>
            {filtered.length} {t("topik", "topics")}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 text-center space-y-2">
            <p className="text-sm font-bold">
              {t("Pertanyaan tidak ditemukan", "No matching questions")}
            </p>
            <p className={`text-xs ${muted}`}>
              {t(
                "Coba kata kunci lain atau kirim pertanyaan langsung lewat menu Beri Masukan.",
                "Try another keyword or reach out directly via Send Feedback."
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => {
              const isOpen = openId === item.id;
              const qText = language === "en" ? item.qEn : item.qId;
              const aText = language === "en" ? item.aEn : item.aId;
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border transition-colors ${
                    isOpen
                      ? "border-teal-brand/60 bg-white dark:border-teal-400/50 dark:bg-[#18181B]"
                      : "border-slate-200 bg-white dark:border-zinc-800 dark:bg-[#18181B]"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => {
                      playSound("tap");
                      setOpenId(isOpen ? null : item.id);
                    }}
                    className="press-card flex w-full items-start justify-between gap-3 p-4 text-left cursor-pointer"
                  >
                    <span
                      className={`text-sm font-bold leading-snug ${
                        isOpen
                          ? accent
                          : "text-slate-900 dark:text-zinc-100"
                      }`}
                    >
                      {qText}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`mt-0.5 shrink-0 transition-transform duration-200 ${
                        isOpen
                          ? `rotate-180 ${accent}`
                          : "text-slate-400 dark:text-zinc-500"
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, scaleY: 0.94, y: -4 }}
                        animate={{ opacity: 1, scaleY: 1, y: 0 }}
                        exit={{ opacity: 0, scaleY: 0.94, y: -4 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className="origin-top px-4 pb-4 pt-0"
                      >
                        <div className="border-t border-slate-100 dark:border-zinc-800 pt-3 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                          {aText}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Still need help CTA card */}
      <div className="rounded-2xl bg-teal-50/90 dark:bg-teal-400/10 border border-teal-brand/15 dark:border-teal-400/20 p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-brand text-white">
            <MessageCircle size={18} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-zinc-50">
              {t("Masih butuh bantuan?", "Still need help?")}
            </p>
            <p className={`text-[11px] truncate ${muted}`}>
              {t("Hubungi tim Jadwalin", "Contact the Jadwalin team")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenFeedback}
          className="h-9 px-4 shrink-0 rounded-full bg-teal-brand hover:bg-[#0D655E] text-white text-xs font-bold cursor-pointer transition-colors"
        >
          {t("Hubungi", "Contact")}
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. BERI MASUKAN — Rating Bintang, Kategori, Ulasan, Screenshot & Email
 * ============================================================================ */

const FEEDBACK_EMAIL = "feedback@jadwalin.com";

export function FeedbackPage({ onBack }: { onBack: () => void }) {
  const { language, feedbacks, submitFeedback } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);

  const [rating, setRating] = useState<number>(5);
  const [category, setCategory] = useState<FeedbackCategory>("feature");
  const [message, setMessage] = useState("");
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<string | null>(
    null
  );
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const ratingLabels: Record<number, { id: string; en: string }> = {
    1: { id: "Perlu banyak perbaikan", en: "Needs major improvement" },
    2: { id: "Kurang puas", en: "Not satisfied" },
    3: { id: "Cukup membantu", en: "Helpful enough" },
    4: { id: "Bagus & nyaman dipakai", en: "Great & easy to use" },
    5: { id: "Sangat puas!", en: "Love it!" },
  };

  const categoryOptions: { id: FeedbackCategory; label: string }[] = [
    { id: "feature", label: t("Saran Fitur", "Feature Idea") },
    { id: "bug", label: t("Laporan Bug", "Bug Report") },
    { id: "ui", label: t("Tampilan UI", "UI Design") },
    { id: "other", label: t("Lainnya", "Other") },
  ];

  const handlePickScreenshot = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachmentName(file.name);
    const reader = new FileReader();
    reader.onload = () => setAttachmentPreview(String(reader.result || ""));
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCopyEmail = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(FEEDBACK_EMAIL).catch(() => {});
    }
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    submitFeedback({
      message: message.trim(),
      rating,
      category,
      attachmentName: attachmentName || undefined,
    });
    setSubmitted(true);
  };

  return (
    <div className="px-5 min-[375px]:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6 space-y-5">
      <SubPageHeader
        title={t("Beri Masukan", "Send Feedback")}
        onBack={onBack}
        language={language}
      />

      {submitted ? (
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181B] p-6 text-center space-y-4">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-teal-50 dark:bg-teal-400/15 text-teal-brand dark:text-teal-400">
            <CheckCircle2 size={28} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold">
              {t("Terima kasih atas masukanmu!", "Thank you for your feedback!")}
            </h2>
            <p className={`text-xs leading-relaxed ${muted}`}>
              {t(
                `Ulasanmu (${rating}/5 bintang) sudah tersimpan dengan baik (${feedbacks.length} masukan tercatat di perangkat ini). Saranmu membantu membuat Jadwalin semakin baik.`,
                `Your review (${rating}/5 stars) has been saved (${feedbacks.length} feedback item(s) recorded on this device). Your input helps make Jadwalin better.`
              )}
            </p>
          </div>
          <div className="flex items-center justify-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={20}
                className={
                  star <= rating
                    ? "fill-[#F5A623] text-[#F5A623]"
                    : "text-slate-300 dark:text-zinc-700"
                }
              />
            ))}
          </div>
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setMessage("");
                setAttachmentName(null);
                setAttachmentPreview(null);
                setSubmitted(false);
              }}
              className="h-11 flex-1 rounded-xl bg-slate-100 dark:bg-zinc-900 text-xs font-semibold cursor-pointer"
            >
              {t("Kirim Lagi", "Send Another")}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="h-11 flex-1 rounded-xl bg-teal-brand hover:bg-[#0D655E] text-white text-xs font-semibold cursor-pointer"
            >
              {t("Kembali", "Done")}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Star Rating Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-[#18181B] p-4 text-center space-y-3">
            <p className="text-sm font-bold text-slate-900 dark:text-zinc-50">
              {t(
                "Seberapa puas kamu menggunakan Jadwalin?",
                "How satisfied are you with Jadwalin?"
              )}
            </p>
            <div
              className="flex items-center justify-center gap-2"
              role="radiogroup"
              aria-label={t("Penilaian bintang", "Star rating")}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= rating;
                return (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} ${t("bintang", "stars")}`}
                    onClick={() => setRating(star)}
                    className="p-1 transition-transform active:scale-90 cursor-pointer"
                  >
                    <Star
                      size={30}
                      className={
                        filled
                          ? "fill-[#F5A623] text-[#F5A623]"
                          : "text-slate-300 dark:text-zinc-700"
                      }
                    />
                  </button>
                );
              })}
            </div>
            <p className={`text-xs font-semibold ${accent}`}>
              {rating}/5 ·{" "}
              {language === "en"
                ? ratingLabels[rating].en
                : ratingLabels[rating].id}
            </p>
          </div>

          {/* Category Chips */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800 dark:text-zinc-200">
              {t("Kategori Masukan", "Feedback Category")}
            </label>
            <div className="flex flex-wrap gap-2">
              {categoryOptions.map((opt) => {
                const active = category === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCategory(opt.id)}
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? "border-teal-brand bg-teal-50 text-teal-brand dark:border-teal-400 dark:bg-teal-400/15 dark:text-teal-400"
                        : "border-slate-200 bg-white text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Review Textarea with 0/500 Counter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="feedback-message"
                className="text-xs font-bold text-slate-800 dark:text-zinc-200"
              >
                {t("Ceritakan masukanmu", "Tell us your feedback")}
              </label>
              <span className={`text-[11px] tabular-nums ${muted}`}>
                {message.length}/500
              </span>
            </div>
            <textarea
              id="feedback-message"
              rows={5}
              required
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t(
                "Tulis saran fitur, kendala, atau ide perbaikan untuk membantu kami membuat Jadwalin lebih baik...",
                "Share feature ideas, bugs, or improvements to help us make Jadwalin even better..."
              )}
              className="w-full rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 text-sm leading-relaxed outline-none ring-teal-brand focus:border-teal-brand focus:ring-2 dark:ring-teal-400"
            />
          </div>

          {/* Optional Screenshot Attachment */}
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePickScreenshot}
              className="hidden"
            />
            {attachmentPreview ? (
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 p-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={attachmentPreview}
                    alt="Screenshot"
                    className="size-11 rounded-lg object-cover border border-slate-200 dark:border-zinc-700 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {attachmentName}
                    </p>
                    <p className={`text-[11px] ${muted}`}>
                      {t("Screenshot terlampir", "Screenshot attached")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAttachmentName(null);
                    setAttachmentPreview(null);
                  }}
                  aria-label={t("Hapus lampiran", "Remove attachment")}
                  className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex h-12 w-full items-center justify-between rounded-xl border border-dashed border-slate-300 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-900/60 px-3.5 text-xs cursor-pointer hover:border-teal-brand/60 transition-colors"
              >
                <span className={`inline-flex items-center gap-2 ${muted}`}>
                  <ImagePlus size={16} />
                  {t(
                    "Lampirkan screenshot (opsional)",
                    "Attach screenshot (optional)"
                  )}
                </span>
                <span className={`font-bold ${accent}`}>
                  + {t("Pilih", "Pick")}
                </span>
              </button>
            )}
          </div>

          {/* Direct Email Copy Box */}
          <div className="rounded-2xl bg-teal-50/90 dark:bg-teal-400/10 border border-teal-brand/15 dark:border-teal-400/20 px-3.5 py-3 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white dark:bg-zinc-900 text-teal-brand dark:text-teal-400 shadow-2xs">
                <Mail size={16} />
              </span>
              <div className="min-w-0">
                <p className={`text-[11px] ${muted}`}>
                  {t(
                    "Atau kirim langsung melalui email",
                    "Or send directly via email"
                  )}
                </p>
                <p className={`text-xs font-bold truncate ${accent}`}>
                  {FEEDBACK_EMAIL}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyEmail}
              aria-label={t("Salin email", "Copy email")}
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-white dark:bg-zinc-900 text-teal-brand dark:text-teal-400 shadow-2xs cursor-pointer"
            >
              {copiedEmail ? <Check size={16} /> : <Copy size={15} />}
            </button>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={!message.trim()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-teal-brand hover:bg-[#0D655E] disabled:opacity-45 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Send size={16} />
            {t("Kirim Masukan", "Submit Feedback")}
          </button>
        </form>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. SYARAT & KEBIJAKAN PRIVASI — Rinci, Lengkap UU Terkait + Tombol Mengerti
 * ============================================================================ */

export function PrivacyPolicyPage({ onBack }: { onBack: () => void }) {
  const { language } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);

  const sections =
    language === "en"
      ? [
          {
            title: "1. Governing Laws & Legal Framework",
            body: [
              "Jadwalin is designed and operated in accordance with Indonesian digital and personal data protection legislation:",
              "• Law No. 27 of 2022 on Personal Data Protection (UU PDP): Governs lawful processing based on explicit user consent (Article 20), data minimization, security obligations of data controllers (Articles 35–39), and the rights of personal data subjects (Articles 5–15).",
              "• Law No. 11 of 2008 as amended by Law No. 1 of 2024 on Electronic Information and Transactions (UU ITE): Governs reliable electronic systems, protection against unauthorized access (Article 30), and lawful electronic data handling.",
              "• Government Regulation No. 71 of 2019 on Electronic Systems and Transactions (PP PSTE): Mandates confidentiality, integrity, availability, and transparent lifecycle management of user data.",
            ],
          },
          {
            title: "2. Scope of Data Collected & Minimization Principle",
            body: [
              "Jadwalin only collects data directly needed to organize your academic life: account profile (name, email, major, semester, optional avatar), schedules, exams, tasks, class/group memberships, optional WhatsApp number & reminder timing preferences, and feedback you choose to submit.",
              "Zero Campus Credentials Policy: Jadwalin NEVER requests, stores, or transmits your campus LMS (Elena) or SIAKAD password and NEVER performs unauthorized scraping of campus portals.",
            ],
          },
          {
            title: "3. Alin AI Processing & Third-Party Services",
            body: [
              "Messages, task descriptions, or schedule screenshots are sent to Alin AI only when you explicitly submit them in the Alin chat screen to assist with Q&A or schedule/task extraction. Every extracted entry requires your review and confirmation before being saved.",
              "External links such as 'Open in Elena', group workspace links (Google Docs, Figma, Canva), and 'wa.me' open the respective official services under their own privacy policies.",
            ],
          },
          {
            title: "4. User Responsibilities & Limitation of Liability",
            body: [
              "Users are responsible for keeping their account password and Class/Group Codes secure, verifying the accuracy of schedules or tasks imported from screenshots or .ics files, and posting appropriate academic content when acting as a Class Admin.",
              "Jadwalin functions as a personal academic companion and reminder aid. Official academic schedules, exam rooms, grades, and assignment submission deadlines remain governed by your university's official LMS/SIAKAD announcements.",
            ],
          },
          {
            title: "5. Jadwalin's Security & Protection Commitments",
            body: [
              "• Strict Data Isolation: Server-side API keys are encrypted and never exposed to browsers. Personal task statuses and private notes remain isolated to each user's account.",
              "• No Commercial Data Selling: Jadwalin will never sell, rent, or trade your personal or academic data to advertisers or unrelated third parties.",
              "• Transparent Storage: In the current local/exhibition mode, data stays under your device's control (localStorage); when cloud sync is enabled, data is protected by PostgreSQL Row Level Security (RLS).",
            ],
          },
          {
            title: "6. Your Rights as a Personal Data Subject",
            body: [
              "Under Articles 5–15 of UU PDP No. 27/2022, you have full rights to:",
              "• Access & Rectify: Update your profile, email address, and password anytime via Profile → My Account.",
              "• Data Portability: Export your schedules, exams, tasks, and academic calendar into standard RFC 5545 .ics files anytime.",
              "• Erasure: Reset account data via Settings → Clear Cache / Reset Data, or permanently delete your account via Profile → My Account → Delete My Account.",
            ],
          },
        ]
      : [
          {
            title: "1. Dasar Hukum & Landasan Regulasi",
            body: [
              "Pengelolaan sistem elektronik dan pemrosesan data pribadi pada aplikasi Jadwalin berpedoman pada peraturan perundang-undangan Republik Indonesia:",
              "• Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP): Mengatur pemrosesan data berdasarkan persetujuan sah dan eksplisit (Pasal 20), asas pembatasan tujuan & minimisasi data, kewajiban keamanan pengendali data (Pasal 35–39), serta hak-hak Subjek Data Pribadi (Pasal 5–15).",
              "• Undang-Undang Nomor 11 Tahun 2008 jo. Undang-Undang Nomor 1 Tahun 2024 tentang Informasi dan Transaksi Elektronik (UU ITE): Mengatur keandalan sistem elektronik, perlindungan informasi elektronik, serta larangan akses tanpa hak (Pasal 30).",
              "• Peraturan Pemerintah Nomor 71 Tahun 2019 tentang Penyelenggaraan Sistem dan Transaksi Elektronik (PP PSTE): Mewajibkan jaminan kerahasiaan, keutuhan, ketersediaan, serta transparansi siklus penyimpanan data pengguna.",
            ],
          },
          {
            title: "2. Jenis Data yang Diproses & Prinsip Minimisasi",
            body: [
              "Jadwalin hanya memproses data yang benar-benar diperlukan untuk fungsi akademik Anda: identitas profil (nama, email, program studi, semester, foto profil opsional), jadwal kuliah/ujian/akademik, daftar tugas & catatan pribadi, keanggotaan Kelas/Kelompok, nomor WhatsApp & pilihan waktu pengingat (opsional), serta masukan yang Anda kirimkan.",
              "Larangan Pengambilan Kredensial Kampus: Jadwalin TIDAK PERNAH meminta, menyimpan, atau mengakses kata sandi akun LMS Elena maupun SIAKAD kampus Anda, dan tidak melakukan pengambilan data otomatis (scraping) tanpa izin.",
            ],
          },
          {
            title: "3. Pemrosesan Alin AI & Tautan Pihak Ketiga",
            body: [
              "Teks pertanyaan maupun lampiran gambar/screenshot jadwal hanya dikirim ke layanan Alin AI ketika Anda menekannya secara sadar di layar chat Alin. Seluruh hasil ekstraksi tugas maupun jadwal selalu melalui kartu konfirmasi agar Anda dapat memeriksa dan menyunting sebelum disimpan.",
              "Tautan eksternal seperti 'Buka di Elena', tautan dokumen kelompok (Google Docs, Figma, Canva), serta 'wa.me' mengarahkan langsung ke layanan resmi masing-masing penyedia.",
            ],
          },
          {
            title: "4. Tanggung Jawab Pengguna & Batasan Tanggung Jawab Jadwalin",
            body: [
              "Pengguna bertanggung jawab menjaga kerahasiaan kata sandi akun serta kode kelas/kelompok yang dibagikan, memeriksa kembali kesesuaian tanggal/jam hasil impor .ics atau ekstraksi AI, serta menggunakan fitur Admin Kelas secara etis dan bertanggung jawab.",
              "Jadwalin berperan sebagai pendamping dan pengingat akademik pribadi. Keputusan resmi mengenai jadwal kuliah, ruang ujian, tenggat pengumpulan, dan penilaian tetap mengacu pada pengumuman resmi LMS Elena, SIAKAD, dan dosen pengampu di kampus Anda.",
            ],
          },
          {
            title: "5. Komitmen Keamanan & Pelindungan Jadwalin",
            body: [
              "• Isolasi & Keamanan Teknis: Seluruh API Key penting disimpan terenkripsi hanya di sisi server dan tidak pernah terekspos ke browser. Status pengerjaan tugas serta catatan pribadi tetap terisolasi per akun.",
              "• Tanpa Monetisasi Data Pribadi: Jadwalin berkomitmen tidak pernah menjual, menyewakan, atau memperdagangkan data pribadi maupun data akademik mahasiswa kepada pihak ketiga mana pun.",
              "• Transparansi Penyimpanan: Pada mode lokal perangkat, data berada penuh dalam kendali browser Anda; dan pada integrasi cloud, setiap tabel dilindungi kontrol akses ketat (Row Level Security).",
            ],
          },
          {
            title: "6. Hak Anda Sebagai Subjek Data Pribadi",
            body: [
              "Sesuai Pasal 5–15 UU PDP No. 27 Tahun 2022, Anda berhak penuh untuk:",
              "• Mengakses & Memperbarui Data: Mengubah profil, alamat email, dan kata sandi kapan saja melalui menu Profil → Akun Saya.",
              "• Portabilitas Data: Mengekspor seluruh jadwal, ujian, tugas, dan agenda akademik ke format standar .ics kapan saja.",
              "• Penghapusan Data: Mengosongkan data lokal lewat Pengaturan → Hapus Cache / Reset Data, atau menghapus akun beserta seluruh data pribadi secara permanen melalui Profil → Akun Saya → Hapus Akun Saya.",
            ],
          },
        ];

  return (
    <div className="px-5 min-[375px]:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6 space-y-5">
      <SubPageHeader
        title={t("Syarat & Kebijakan Privasi", "Terms & Privacy Policy")}
        onBack={onBack}
        language={language}
      />

      {/* Regulatory Compliance Summary Card */}
      <div className="rounded-2xl bg-teal-50/90 dark:bg-teal-400/10 border border-teal-brand/15 dark:border-teal-400/20 p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-teal-brand dark:text-teal-400">
          <Scale size={18} />
          <p className="text-xs font-bold uppercase tracking-wider">
            {t("Kepatuhan Hukum & Privasi", "Legal & Privacy Compliance")}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["UU PDP No. 27/2022", "UU ITE (UU No. 1/2024)", "PP PSTE No. 71/2019"].map(
            (badge) => (
              <span
                key={badge}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-zinc-900 text-[11px] font-bold text-teal-brand dark:text-teal-400 shadow-2xs"
              >
                {badge}
              </span>
            )
          )}
        </div>
        <p className={`text-[11px] leading-relaxed ${muted}`}>
          {t(
            "Berlaku efektif · Pembaruan terakhir: Desember 2026. Harap baca ketentuan berikut untuk memahami bagaimana Jadwalin melindungi data akademik Anda.",
            "Effective · Last updated: December 2026. Please review these terms to understand how Jadwalin protects your academic data."
          )}
        </p>
      </div>

      {/* Detailed Legal Clauses */}
      <div className="space-y-3">
        {sections.map((sec) => (
          <section
            key={sec.title}
            className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 space-y-2"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50 flex items-center gap-2">
              <ShieldCheck size={16} className={`shrink-0 ${accent}`} />
              <span>{sec.title}</span>
            </h2>
            <div className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
              {sec.body.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Bottom Acknowledge Button */}
      <div className="pt-1">
        <button
          type="button"
          onClick={onBack}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-teal-brand hover:bg-[#0D655E] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
        >
          <FileCheck2 size={17} />
          {t("Mengerti", "I Understand")}
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. TENTANG JADWALIN — Detail Produk, 3 Pilar, Fitur Utama & Info Proyek
 * ============================================================================ */

export function AboutJadwalinPage({ onBack }: { onBack: () => void }) {
  const { language } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);

  const pillars = [
    {
      icon: Layers,
      title: "Collect",
      desc: t(
        "Kumpulkan jadwal kuliah, ujian, kalender akademik, dan tugas dari berbagai platform (manual, impor .ics, Kode Kelas, hingga scan foto KRS via Alin AI).",
        "Gather class schedules, exams, academic calendars, and assignments from any source (manual entry, .ics import, Class Codes, or photo scanning via Alin AI)."
      ),
    },
    {
      icon: LayoutGrid,
      title: "Organize",
      desc: t(
        "Susun tugas berdasarkan tenggat, pantau jadwal Kuliah/Ujian/Akademik dalam 3 tampilan terstruktur, serta kelola kelas dan checklist kelompok secara rapi.",
        "Organize tasks by urgency, track Lecture/Exam/Academic views in one calendar, and manage classes and group subtask checklists effortlessly."
      ),
    },
    {
      icon: Bell,
      title: "Remind",
      desc: t(
        "Pengingat proaktif melalui notifikasi aplikasi dan jadwal pengingat WhatsApp fleksibel (2 Hari, 1 Hari, atau 12 Jam sebelum deadline) agar tidak pernah telat.",
        "Proactive alerts through in-app notifications and flexible WhatsApp reminder timing (2 Days, 1 Day, or 12 Hours before deadlines) so nothing slips by."
      ),
    },
  ];

  const highlights = [
    t(
      "Alin AI Asisten Akademik — chat cerdas dengan konteks jadwal, tugas, dan kalender akademik serta ekstraksi otomatis dari screenshot.",
      "Alin AI Academic Assistant — context-aware chat over your tasks, schedules, and academic calendar plus automatic screenshot extraction."
    ),
    t(
      "Kolaborasi Kode Kelas & Kelompok Tugas — sinkronisasi jadwal, tugas kelas, pengumuman Admin, kode kelompok, dan checklist pembagian tugas.",
      "Class Codes & Study Groups — instant sync of schedules, class tasks, admin notices, group codes, and member subtask checklists."
    ),
    t(
      "Privasi Tanpa Login LMS — tautan langsung ke Elena serta impor & ekspor kalender standar .ics tanpa meminta sandi akun kampus.",
      "Privacy Without LMS Login — direct Elena links plus standard .ics calendar import/export without ever asking for campus passwords."
    ),
    t(
      "Pengalaman PWA Modern — layar penuh di Android & iOS, Mode Gelap Zinc minimalis, Dwi-Bahasa (Indonesia & English), serta navigasi geser interaktif.",
      "Modern PWA Experience — full-screen Android & iOS install, minimalist Zinc Dark Mode, Bilingual (Indonesian & English), and interactive gesture navigation."
    ),
  ];

  return (
    <div className="px-5 min-[375px]:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6 space-y-5">
      <SubPageHeader
        title={t("Tentang Jadwalin", "About Jadwalin")}
        onBack={onBack}
        language={language}
      />

      {/* Brand Hero */}
      <div className="flex flex-col items-center text-center pt-1 pb-2">
        <div className="relative grid size-20 place-items-center rounded-[22px] bg-teal-brand text-white shadow-md shadow-teal-brand/20">
          <JadwalinStar
            size={18}
            className="absolute top-2.5 right-3.5 drop-shadow-[0_0_8px_rgba(245,166,35,0.75)]"
          />
          <JadwalinJMark color="#FFFFFF" size={38} />
        </div>
        <h2 className="mt-3.5 text-[24px] font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
          Jadwalin
        </h2>
        <p className={`mt-0.5 text-sm font-semibold ${accent}`}>
          Your Academic Life, Organized.
        </p>
        <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-teal-50 dark:bg-teal-400/15 px-3.5 py-1 text-xs font-bold text-teal-brand dark:text-teal-400">
          {t("Versi 1.5.0 · Mobile PWA", "Version 1.5.0 · Mobile PWA")}
        </span>
      </div>

      {/* Overview Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 space-y-2">
        <h3 className="text-[15px] font-bold text-slate-900 dark:text-zinc-50">
          Personal Academic Management System
        </h3>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
          {t(
            "Jadwalin adalah aplikasi manajemen akademik pribadi berbasis Progressive Web App (PWA) yang membantu mahasiswa mengumpulkan, mengatur, dan mengingat jadwal kuliah, ujian, tugas, serta aktivitas kelompok dalam satu tempat. Jadwalin dirancang untuk melengkapi platform kampus yang sudah ada (seperti LMS Elena dan SIAKAD), bukan menggantikannya.",
            "Jadwalin is a mobile-first Personal Academic Management System Progressive Web App (PWA) that helps university students collect, organize, and stay ahead of class schedules, exams, assignments, and group projects in one place. Jadwalin is designed to complement existing campus platforms (like LMS Elena and SIAKAD), not replace them."
          )}
        </p>
      </section>

      {/* 3 Core Pillars */}
      <section className="space-y-2.5">
        <h3 className="text-[13px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
          {t("3 Prinsip Inti", "3 Core Principles")}
        </h3>
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181B] p-3.5 flex items-start gap-3.5"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal-50 dark:bg-teal-400/15 text-teal-brand dark:text-teal-400">
                <Icon size={20} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-zinc-50">
                  {pillar.title}
                </p>
                <p className={`mt-1 text-xs leading-relaxed ${muted}`}>
                  {pillar.desc}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Key Capabilities Detail */}
      <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className={accent} />
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
            {t("Kemampuan Utama", "Key Capabilities")}
          </h3>
        </div>
        <ul className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
          {highlights.map((text, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1.5 size-1.5 rounded-full bg-teal-brand dark:bg-teal-400 shrink-0" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Footer Credits */}
      <footer className="pt-2 text-center space-y-1 text-xs text-slate-400 dark:text-zinc-500">
        <p>
          {t(
            "Dikembangkan sebagai Proyek Desain & Pengembangan UI/UX",
            "Developed as a UI/UX Design & Engineering Project"
          )}
        </p>
        <p className="font-semibold">© 2026 Jadwalin</p>
      </footer>
    </div>
  );
}
