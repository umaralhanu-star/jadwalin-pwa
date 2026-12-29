"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle2, Clock, ExternalLink, MessageCircle, Send } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { formatDeadlineRelative } from "@/lib/dateUtils";
import {
  getWaLeadTimeDesc,
  getWaLeadTimeShort,
  tr,
  WA_LEAD_TIME_OPTIONS,
} from "@/lib/i18n";
import { WaReminderLeadTime } from "@/types/jadwalin";

interface WhatsAppReminderModalProps {
  open: boolean;
  onClose: () => void;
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
  const [waNumber, setWaNumber] = useState(currentUser?.waNumber || "");
  const [enabled, setEnabled] = useState(
    Boolean(currentUser?.waReminderEnabled)
  );
  const [leadTime, setLeadTime] = useState<WaReminderLeadTime>(
    currentUser?.waReminderLeadTime || "48h"
  );
  const [simToast, setSimToast] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setWaNumber(currentUser?.waNumber || "");
      setEnabled(Boolean(currentUser?.waReminderEnabled));
      setLeadTime(currentUser?.waReminderLeadTime || "48h");
      setSimToast(null);
    }
  }, [open, currentUser]);

  const activeTasks = academicData.tasks
    .filter((t) => t.status !== "selesai")
    .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  const nextTask = activeTasks[0];
  const leadShort = getWaLeadTimeShort(leadTime, language);
  const leadDesc = getWaLeadTimeDesc(leadTime, language);

  const normalizedIntl = (() => {
    const digits = waNumber.replace(/[^0-9]/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) return `62${digits.slice(1)}`;
    if (digits.startsWith("62")) return digits;
    return `62${digits}`;
  })();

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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentUserProfile({
      waNumber: waNumber.trim(),
      waReminderEnabled: enabled && waNumber.trim().length >= 9,
      waReminderLeadTime: leadTime,
    });
    setSimToast(
      tr(
        language,
        `Pengaturan WhatsApp Reminder (${leadShort}) tersimpan!`,
        `WhatsApp Reminder settings (${leadDesc}) saved!`
      )
    );
  };

  const handleSimulateTest = () => {
    if (waNumber.trim().length < 9) {
      setSimToast(
        tr(
          language,
          "Masukkan nomor WhatsApp yang valid terlebih dahulu.",
          "Please enter a valid WhatsApp number first."
        )
      );
      return;
    }
    updateCurrentUserProfile({
      waNumber: waNumber.trim(),
      waReminderEnabled: true,
      waReminderLeadTime: leadTime,
    });
    setEnabled(true);
    setSimToast(
      tr(
        language,
        `Simulasi notifikasi WA (${leadShort}) terkirim ke ${waNumber.trim()}!`,
        `Simulated WA notification (${leadShort}) sent to ${waNumber.trim()}!`
      )
    );
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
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

        <div>
          <label className="block text-xs font-bold mb-1">
            {tr(language, "Nomor WhatsApp", "WhatsApp Number")}
          </label>
          <input
            type="tel"
            value={waNumber}
            onChange={(e) => setWaNumber(e.target.value)}
            placeholder="0812xxxxxxxx"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
          />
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
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLeadTime(opt.id);
                    setSimToast(null);
                  }}
                  className={`py-2.5 px-2 rounded-xl border text-center transition-all cursor-pointer ${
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
                </button>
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
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-5 w-5 accent-[#0F766E]"
          />
        </label>

        {simToast && (
          <div className="rounded-xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 p-3 text-xs font-bold text-[#0F766E] dark:text-[#14B8A6] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{simToast}</span>
          </div>
        )}

        <div className="space-y-2">
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
          >
            {tr(language, "Simpan Pengaturan WA", "Save WhatsApp Settings")}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSimulateTest}
              className="py-2.5 px-3 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />{" "}
              {tr(language, "Uji Simulasi", "Test Simulation")}
            </button>

            <a
              href={
                normalizedIntl
                  ? `https://wa.me/${normalizedIntl}?text=${encodeURIComponent(
                      sampleMessage
                    )}`
                  : `https://wa.me/?text=${encodeURIComponent(sampleMessage)}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />{" "}
              {tr(language, "Buka wa.me", "Open wa.me")}
            </a>
          </div>
        </div>
      </form>
    </BottomSheet>
  );
}
