"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Loader2,
  MessageCircle,
  Send,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { formatDeadlineRelative } from "@/lib/dateUtils";
import {
  getWaLeadTimeDesc,
  getWaLeadTimeShort,
  tr,
  WA_LEAD_TIME_OPTIONS,
} from "@/lib/i18n";
import { TAP_BUTTON } from "@/lib/motion";
import { playSound } from "@/lib/sound";
import { WaReminderLeadTime } from "@/types/jadwalin";

interface WhatsAppReminderModalProps {
  open: boolean;
  onClose: () => void;
}

type TestFeedback = {
  tone: "success" | "info" | "error";
  text: string;
} | null;

interface CountryOption {
  iso: string;
  dial: string; // digits without "+"
  name: string;
  placeholder: string;
}

const COUNTRY_OPTIONS: CountryOption[] = [
  { iso: "ID", dial: "62", name: "Indonesia", placeholder: "812 3456 7890" },
  { iso: "MY", dial: "60", name: "Malaysia", placeholder: "12 345 6789" },
  { iso: "SG", dial: "65", name: "Singapore", placeholder: "8123 4567" },
  { iso: "BN", dial: "673", name: "Brunei", placeholder: "712 3456" },
  { iso: "AU", dial: "61", name: "Australia", placeholder: "412 345 678" },
  { iso: "US", dial: "1", name: "United States", placeholder: "415 555 0199" },
  { iso: "GB", dial: "44", name: "United Kingdom", placeholder: "7700 900123" },
  { iso: "JP", dial: "81", name: "Japan", placeholder: "90 1234 5678" },
];

// Longest dial code first so +673 matches before +62/+60/+61/+65
const COUNTRY_BY_PREFIX = [...COUNTRY_OPTIONS].sort(
  (a, b) => b.dial.length - a.dial.length
);

function parseStoredPhone(raw?: string | null): {
  dial: string;
  local: string;
} {
  const trimmed = (raw || "").trim();
  if (!trimmed) return { dial: "62", local: "" };

  const digits = trimmed.replace(/[^0-9]/g, "");
  if (!digits) return { dial: "62", local: "" };

  // Legacy Indonesian format starting with 0 (e.g. 0812...)
  if (digits.startsWith("0")) {
    return { dial: "62", local: digits.replace(/^0+/, "") };
  }

  for (const country of COUNTRY_BY_PREFIX) {
    if (digits.startsWith(country.dial) && digits.length > country.dial.length) {
      return {
        dial: country.dial,
        local: digits.slice(country.dial.length).replace(/^0+/, ""),
      };
    }
  }

  return { dial: "62", local: digits };
}

function cleanLocalPhoneInput(raw: string, currentDial: string): {
  dial: string;
  local: string;
} {
  const trimmed = raw.trim();
  const digitsOnly = trimmed.replace(/[^0-9]/g, "");

  // If user pastes full international number starting with "+" (e.g. "+62 812...")
  if (trimmed.startsWith("+")) {
    for (const country of COUNTRY_BY_PREFIX) {
      if (digitsOnly.startsWith(country.dial)) {
        return {
          dial: country.dial,
          local: digitsOnly
            .slice(country.dial.length)
            .replace(/^0+/, "")
            .slice(0, 13),
        };
      }
    }
  }

  // Strip accidental leading 0 (e.g. typing 0812... right after +62)
  let local = digitsOnly.replace(/^0+/, "");

  // If user pastes 62812... while +62 is selected
  if (
    local.startsWith(currentDial) &&
    local.length >= currentDial.length + 8
  ) {
    local = local.slice(currentDial.length).replace(/^0+/, "");
  }

  return { dial: currentDial, local: local.slice(0, 13) };
}

export function WhatsAppReminderModal({
  open,
  onClose,
}: WhatsAppReminderModalProps) {
  const {
    currentUser,
    academicData,
    timeFormat,
    language,
    updateCurrentUserProfile,
  } = useApp();

  const initialParsed = parseStoredPhone(currentUser?.waNumber);
  const [countryDial, setCountryDial] = useState(initialParsed.dial);
  const [localNumber, setLocalNumber] = useState(initialParsed.local);
  const [enabled, setEnabled] = useState(
    Boolean(currentUser?.waReminderEnabled)
  );
  const [leadTime, setLeadTime] = useState<WaReminderLeadTime>(
    currentUser?.waReminderLeadTime || "48h"
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [feedback, setFeedback] = useState<TestFeedback>(null);

  useEffect(() => {
    if (open) {
      const parsed = parseStoredPhone(currentUser?.waNumber);
      setCountryDial(parsed.dial);
      setLocalNumber(parsed.local);
      setEnabled(Boolean(currentUser?.waReminderEnabled));
      setLeadTime(currentUser?.waReminderLeadTime || "48h");
      setFeedback(null);
      setSendingTest(false);
    }
  }, [open, currentUser]);

  const activeCountry =
    COUNTRY_OPTIONS.find((c) => c.dial === countryDial) || COUNTRY_OPTIONS[0];
  const normalizedIntl = localNumber ? `${countryDial}${localNumber}` : "";
  const formattedFullNumber = normalizedIntl ? `+${normalizedIntl}` : "";
  const isPhoneValid =
    normalizedIntl.length >= 10 && normalizedIntl.length <= 15;

  const activeTasks = academicData.tasks
    .filter((t) => t.status !== "selesai")
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  const nextTask = activeTasks[0];
  const leadShort = getWaLeadTimeShort(leadTime, language);
  const leadDesc = getWaLeadTimeDesc(leadTime, language);

  const sampleMessage = nextTask
    ? language === "en"
      ? `Hi ${currentUser?.name || "Student"}! Jadwalin Reminder (${leadDesc}): "${
          nextTask.title
        }" (${nextTask.course}) is due ${
          formatDeadlineRelative(nextTask.deadline, timeFormat, "en").label
        } at ${
          formatDeadlineRelative(nextTask.deadline, timeFormat, "en").timeText
        }. Let's get started!`
      : `Halo ${currentUser?.name || "Mahasiswa"}! Pengingat Jadwalin (${leadDesc}): "${
          nextTask.title
        }" (${nextTask.course}) deadline ${
          formatDeadlineRelative(nextTask.deadline, timeFormat, "id").label
        } pukul ${
          formatDeadlineRelative(nextTask.deadline, timeFormat, "id").timeText
        }. Yuk dicicil sekarang!`
    : language === "en"
    ? `Hi ${
        currentUser?.name || "Student"
      }! Your Jadwalin WhatsApp reminder (${leadDesc}) is active. You will receive automatic deadline reminders.`
    : `Halo ${
        currentUser?.name || "Mahasiswa"
      }! Pengingat WhatsApp Jadwalin (${leadDesc}) sudah aktif. Kamu akan menerima pengingat otomatis sebelum deadline tugas.`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const saveRes = await updateCurrentUserProfile({
      waNumber: formattedFullNumber,
      waReminderEnabled: enabled && isPhoneValid,
      waReminderLeadTime: leadTime,
    });
    if (!saveRes.ok) {
      playSound("soft");
      setFeedback({
        tone: "error",
        text:
          saveRes.error ||
          tr(
            language,
            "Gagal menyimpan nomor WhatsApp.",
            "Failed to save WhatsApp number."
          ),
      });
      return;
    }
    playSound("check");
    onClose();
  };

  const handleSendTest = async () => {
    if (!isPhoneValid) {
      playSound("soft");
      setFeedback({
        tone: "error",
        text: tr(
          language,
          `Masukkan nomor WhatsApp yang valid setelah +${countryDial} terlebih dahulu.`,
          `Please enter a valid WhatsApp number after +${countryDial} first.`
        ),
      });
      return;
    }

    playSound("tap");
    setSendingTest(true);
    setFeedback(null);

    const saveRes = await updateCurrentUserProfile({
      waNumber: formattedFullNumber,
      waReminderEnabled: true,
      waReminderLeadTime: leadTime,
    });
    if (!saveRes.ok) {
      setSendingTest(false);
      playSound("soft");
      setFeedback({
        tone: "error",
        text:
          saveRes.error ||
          tr(
            language,
            "Gagal menyimpan nomor WhatsApp.",
            "Failed to save WhatsApp number."
          ),
      });
      return;
    }
    setEnabled(true);

    try {
      const res = await fetch("/api/whatsapp/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          waNumber: formattedFullNumber,
          leadTime,
          userName: currentUser?.name,
          language,
          timeFormat,
          nextTask: nextTask
            ? {
                id: nextTask.id,
                title: nextTask.title,
                course: nextTask.course,
                deadline: nextTask.deadline,
                elenaUrl: nextTask.elenaUrl,
              }
            : null,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        mode?: "fonnte" | "simulation";
        message?: string;
        messageEn?: string;
        error?: string;
        errorEn?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        playSound("soft");
        setFeedback({
          tone: "error",
          text:
            (language === "en" ? data?.errorEn || data?.error : data?.error) ||
            tr(
              language,
              "Gagal mengirim pesan uji WhatsApp. Coba lagi sebentar.",
              "Failed to send test WhatsApp message. Please try again."
            ),
        });
        return;
      }

      playSound("check");
      const text =
        language === "en"
          ? data.messageEn ||
            data.message ||
            `Test message sent to ${formattedFullNumber}!`
          : data.message || `Pesan uji WA terkirim ke ${formattedFullNumber}!`;

      setFeedback({
        tone: data.mode === "fonnte" ? "success" : "info",
        text,
      });
    } catch {
      playSound("soft");
      setFeedback({
        tone: "error",
        text: tr(
          language,
          "Koneksi terputus saat menghubungi server WhatsApp.",
          "Network error while contacting the WhatsApp server."
        ),
      });
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      origin="bottom"
      title={tr(
        language,
        "Integrasi WhatsApp Reminder",
        "WhatsApp Reminder Integration"
      )}
      badge={tr(
        language,
        `Pengingat Otomatis · ${leadShort}`,
        `Automatic Reminder · ${leadDesc}`
      )}
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.08] p-3.5 text-xs text-slate-700 dark:text-zinc-300 space-y-1">
          <p className="font-bold text-[#0F766E] dark:text-[#14B8A6] inline-flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4" />{" "}
            {tr(language, "Preview Pesan Pengingat", "Reminder Message Preview")}
          </p>
          <p className="leading-relaxed italic">&ldquo;{sampleMessage}&rdquo;</p>
        </div>

        {/* Country Code Template + Local Number Input */}
        <div>
          <label className="block text-xs font-bold mb-1.5">
            {tr(language, "Nomor WhatsApp", "WhatsApp Number")}
          </label>
          <div className="flex items-stretch rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 focus-within:ring-2 focus-within:ring-[#0F766E]/30 focus-within:border-[#0F766E] transition-all overflow-hidden">
            <div className="relative flex items-center shrink-0 border-r border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-zinc-800/70">
              <select
                aria-label={tr(language, "Kode negara", "Country code")}
                value={countryDial}
                onChange={(e) => {
                  playSound("tap");
                  setCountryDial(e.target.value);
                  setFeedback(null);
                }}
                className="appearance-none bg-transparent pl-3 pr-7 py-2.5 text-xs font-bold text-slate-800 dark:text-zinc-100 outline-none cursor-pointer"
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option
                    key={c.iso}
                    value={c.dial}
                    className="bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100"
                  >
                    {c.iso} +{c.dial}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                className="pointer-events-none absolute right-2 text-slate-500 dark:text-zinc-400"
              />
            </div>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              value={localNumber}
              onChange={(e) => {
                const cleaned = cleanLocalPhoneInput(
                  e.target.value,
                  countryDial
                );
                setCountryDial(cleaned.dial);
                setLocalNumber(cleaned.local);
                setFeedback(null);
              }}
              placeholder={activeCountry.placeholder}
              className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 outline-none tabular-nums"
            />
          </div>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
            {tr(
              language,
              `Masukkan nomor tanpa angka 0 di depan (contoh: +${activeCountry.dial} ${activeCountry.placeholder}).`,
              `Enter your number without a leading 0 (e.g. +${activeCountry.dial} ${activeCountry.placeholder}).`
            )}
          </p>
        </div>

        {/* Jadwal Notifikasi: 2 Hari / 1 Hari / 12 Jam sebelum deadline */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold mb-2">
            <Clock className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#14B8A6]" />
            {tr(
              language,
              "Jadwal Notifikasi Sebelum Deadline",
              "Notification Timing Before Deadline"
            )}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {WA_LEAD_TIME_OPTIONS.map((opt) => {
              const active = leadTime === opt.id;
              return (
                <motion.button
                  key={opt.id}
                  whileTap={TAP_BUTTON}
                  type="button"
                  onClick={() => {
                    playSound("tap");
                    setLeadTime(opt.id);
                    setFeedback(null);
                  }}
                  className={`py-2.5 px-2 rounded-xl border text-center transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0F766E] text-white border-[#0F766E] shadow-xs"
                      : "bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-zinc-300 hover:border-[#0F766E]/40"
                  }`}
                >
                  <span className="block text-xs font-extrabold">
                    {language === "en" ? opt.labelEn : opt.labelId}
                  </span>
                  <span
                    className={`block text-[10px] mt-0.5 ${
                      active
                        ? "text-white/85"
                        : "text-slate-400 dark:text-zinc-500"
                    }`}
                  >
                    {tr(language, "sebelumnya", "before")}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.08] px-4 py-3 cursor-pointer">
          <div>
            <p className="text-xs font-bold">
              {tr(language, "Aktifkan Pengingat WA", "Enable WhatsApp Reminder")}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              {tr(
                language,
                `Kirim pengingat ${leadDesc}`,
                `Send reminder ${leadDesc}`
              )}
            </p>
          </div>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => {
              playSound("tap");
              setEnabled(e.target.checked);
            }}
            className="h-5 w-5 accent-[#0F766E]"
          />
        </label>

        {feedback && (
          <div
            className={`rounded-xl p-3 text-xs font-bold flex items-start gap-2 ${
              feedback.tone === "error"
                ? "bg-red-500/10 text-red-600 dark:text-red-400"
                : feedback.tone === "info"
                ? "bg-amber-500/12 text-amber-800 dark:text-amber-300"
                : "bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]"
            }`}
          >
            {feedback.tone === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{feedback.text}</span>
          </div>
        )}

        <div className="space-y-2">
          <motion.button
            whileTap={TAP_BUTTON}
            type="submit"
            className="press-btn w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
          >
            {tr(language, "Simpan Pengaturan WA", "Save WhatsApp Settings")}
          </motion.button>

          <div className="grid grid-cols-2 gap-2">
            <motion.button
              whileTap={TAP_BUTTON}
              type="button"
              disabled={sendingTest}
              onClick={handleSendTest}
              className="press-btn py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/20 disabled:opacity-60 text-amber-700 dark:text-amber-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {sendingTest ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              {sendingTest
                ? tr(language, "Mengirim...", "Sending...")
                : tr(language, "Kirim Uji WA", "Send Test WA")}
            </motion.button>

            <a
              href={
                normalizedIntl
                  ? `https://wa.me/${normalizedIntl}?text=${encodeURIComponent(
                      sampleMessage
                    )}`
                  : `https://wa.me/?text=${encodeURIComponent(sampleMessage)}`
              }
              onClick={() => playSound("tap")}
              target="_blank"
              rel="noopener noreferrer"
              className="press-btn py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />{" "}
              {tr(language, "Buka wa.me", "Open wa.me")}
            </a>
          </div>
        </div>

        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400 text-center">
          {tr(
            language,
            'Tips: Chat dengan awalan "alin ..." ke nomor bot WA untuk tanya tugas atau jadwal langsung dari WhatsApp.',
            'Tip: Start a WhatsApp message with "alin ..." to ask about your tasks or schedule directly from WhatsApp.'
          )}
        </p>
      </form>
    </BottomSheet>
  );
}
