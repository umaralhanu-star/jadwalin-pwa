"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle2, ExternalLink, MessageCircle, Send } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { formatDeadlineRelative } from "@/lib/dateUtils";

interface WhatsAppReminderModalProps {
  open: boolean;
  onClose: () => void;
}

export function WhatsAppReminderModal({
  open,
  onClose,
}: WhatsAppReminderModalProps) {
  const { currentUser, academicData, updateCurrentUserProfile } = useApp();
  const [waNumber, setWaNumber] = useState(currentUser?.waNumber || "");
  const [enabled, setEnabled] = useState(
    Boolean(currentUser?.waReminderEnabled)
  );
  const [simToast, setSimToast] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setWaNumber(currentUser?.waNumber || "");
      setEnabled(Boolean(currentUser?.waReminderEnabled));
      setSimToast(null);
    }
  }, [open, currentUser]);

  const activeTasks = academicData.tasks.filter((t) => t.status !== "selesai");
  const nextTask = activeTasks[0];

  const normalizedIntl = (() => {
    const digits = waNumber.replace(/[^0-9]/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) return `62${digits.slice(1)}`;
    if (digits.startsWith("62")) return digits;
    return `62${digits}`;
  })();

  const sampleMessage = nextTask
    ? `Halo ${currentUser?.name || "Mahasiswa"}! Pengingat Jadwalin H-2: "${
        nextTask.title
      }" (${nextTask.course}) deadline ${
        formatDeadlineRelative(nextTask.deadline).label
      } pukul ${
        formatDeadlineRelative(nextTask.deadline).timeText
      }. Yuk dicicil sekarang!`
    : `Halo ${
        currentUser?.name || "Mahasiswa"
      }! Pengingat WhatsApp H-2 Jadwalin sudah aktif. Kamu akan menerima pengingat otomatis sebelum deadline tugas.`;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentUserProfile({
      waNumber: waNumber.trim(),
      waReminderEnabled: enabled && waNumber.trim().length >= 9,
    });
    setSimToast("Pengaturan WhatsApp Reminder tersimpan!");
  };

  const handleSimulateTest = () => {
    if (waNumber.trim().length < 9) {
      setSimToast("Masukkan nomor WhatsApp yang valid terlebih dahulu.");
      return;
    }
    updateCurrentUserProfile({
      waNumber: waNumber.trim(),
      waReminderEnabled: true,
    });
    setEnabled(true);
    setSimToast(`Simulasi notifikasi WA terkirim ke ${waNumber.trim()}!`);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Integrasi WhatsApp Reminder"
      badge="Pengingat Otomatis H-2"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.08] p-3.5 text-xs text-slate-700 dark:text-zinc-300 space-y-1">
          <p className="font-bold text-[#0F766E] dark:text-[#14B8A6] inline-flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4" /> Preview Pesan Pengingat
          </p>
          <p className="leading-relaxed italic">&ldquo;{sampleMessage}&rdquo;</p>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">Nomor WhatsApp</label>
          <input
            type="tel"
            value={waNumber}
            onChange={(e) => setWaNumber(e.target.value)}
            placeholder="0812xxxxxxxx"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
          />
        </div>

        <label className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-white/[0.08] px-4 py-3 cursor-pointer">
          <div>
            <p className="text-xs font-bold">Aktifkan Pengingat H-2</p>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400">
              Kirim pengingat 2 hari sebelum deadline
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
            Simpan Pengaturan WA
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSimulateTest}
              className="py-2.5 px-3 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> Uji Simulasi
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
              <ExternalLink className="w-3.5 h-3.5" /> Buka wa.me
            </a>
          </div>
        </div>
      </form>
    </BottomSheet>
  );
}
