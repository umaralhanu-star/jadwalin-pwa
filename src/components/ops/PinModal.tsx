"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, KeyRound, Loader2, ShieldAlert, X } from "lucide-react";

export interface PinChallengeConfig {
  title: string;
  subtitle: string;
  confirmLabel: string;
  tone?: "danger" | "cyan" | "amber";
  requireReason?: boolean;
  defaultReason?: string;
  requireEmailMatch?: string;
  onConfirm: (payload: {
    pin: string;
    reason?: string;
    confirmEmail?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function PinModal({
  challenge,
  onClose,
}: {
  challenge: PinChallengeConfig | null;
  onClose: () => void;
}) {
  const [pin, setPin] = useState("");
  const [reason, setReason] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (challenge) {
      setPin("");
      setReason(challenge.defaultReason || "");
      setConfirmEmail("");
      setError(null);
      setBusy(false);
    }
  }, [challenge]);

  if (!challenge) return null;

  const tone = challenge.tone || "danger";
  const borderCls =
    tone === "danger"
      ? "border-red-500/50 shadow-[0_0_40px_rgba(239,68,68,0.18)]"
      : tone === "amber"
        ? "border-amber-500/50 shadow-[0_0_40px_rgba(245,158,11,0.18)]"
        : "border-cyan-500/50 shadow-[0_0_40px_rgba(6,182,212,0.18)]";

  const accentText =
    tone === "danger"
      ? "text-red-400"
      : tone === "amber"
        ? "text-amber-400"
        : "text-cyan-400";

  const btnCls =
    tone === "danger"
      ? "bg-red-600 hover:bg-red-500 text-white border-red-400/50"
      : tone === "amber"
        ? "bg-amber-500 hover:bg-amber-400 text-black border-amber-300/60"
        : "bg-cyan-500 hover:bg-cyan-400 text-black border-cyan-300/60";

  const emailMismatch =
    Boolean(challenge.requireEmailMatch) &&
    confirmEmail.trim().toLowerCase() !==
      (challenge.requireEmailMatch || "").trim().toLowerCase();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError("Masukkan Admin PIN terlebih dahulu.");
      return;
    }
    if (emailMismatch) {
      setError("Ketik ulang email target secara persis untuk konfirmasi.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await challenge.onConfirm({
        pin: pin.trim(),
        reason: challenge.requireReason ? reason.trim() : undefined,
        confirmEmail: challenge.requireEmailMatch
          ? confirmEmail.trim()
          : undefined,
      });
      if (res.ok) {
        onClose();
      } else {
        setError(res.error || "Eksekusi ditolak server.");
      }
    } catch {
      setError("Koneksi ke server gagal.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`relative w-full max-w-md border bg-[#060A10] p-5 font-mono text-slate-100 ${borderCls}`}
      >
        {/* Corner tactical brackets */}
        <span className="pointer-events-none absolute -top-px -left-px h-3 w-3 border-t-2 border-l-2 border-cyan-400" />
        <span className="pointer-events-none absolute -top-px -right-px h-3 w-3 border-t-2 border-r-2 border-cyan-400" />
        <span className="pointer-events-none absolute -bottom-px -left-px h-3 w-3 border-b-2 border-l-2 border-cyan-400" />
        <span className="pointer-events-none absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2 border-cyan-400" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert size={18} className={`mt-0.5 shrink-0 ${accentText}`} />
            <div>
              <p className={`text-[10px] tracking-[0.2em] uppercase ${accentText}`}>
                SECURITY CLEARANCE REQUIRED
              </p>
              <h3 className="mt-0.5 text-sm font-bold tracking-wide text-white">
                {challenge.title}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="grid size-7 place-items-center border border-slate-800 text-slate-400 hover:border-cyan-500/50 hover:text-white cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-300 font-sans">
          {challenge.subtitle}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {challenge.requireReason && (
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                ALASAN PENANGGUHAN (TAMPIL KE USER)
              </label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Aktivitas spam / penyalahgunaan fitur..."
                className="w-full border border-slate-800 bg-[#020408] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none font-sans"
              />
            </div>
          )}

          {challenge.requireEmailMatch && (
            <div>
              <label className="block text-[10px] uppercase tracking-[0.16em] text-red-400 mb-1.5">
                KETIK EMAIL TARGET: {challenge.requireEmailMatch}
              </label>
              <input
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={challenge.requireEmailMatch}
                className="h-10 w-full border border-red-500/40 bg-[#020408] px-3 text-xs text-white placeholder:text-slate-600 focus:border-red-400 focus:outline-none"
                autoComplete="off"
              />
            </div>
          )}

          <div>
            <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-cyan-400 mb-1.5">
              <KeyRound size={12} />
              ADMIN ACTION PIN
            </label>
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••••"
              autoFocus
              autoComplete="off"
              className="h-11 w-full border border-cyan-500/40 bg-[#020408] px-3 text-center text-base tracking-[0.4em] text-cyan-300 placeholder:text-slate-700 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 border border-red-500/50 bg-red-950/40 px-3 py-2 text-xs text-red-300">
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-red-400" />
              <span className="font-sans">{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-9 border border-slate-800 px-3.5 text-xs uppercase tracking-wider text-slate-400 hover:border-slate-600 hover:text-white cursor-pointer"
            >
              ABORT
            </button>
            <button
              type="submit"
              disabled={busy || !pin.trim() || emailMismatch}
              className={`inline-flex h-9 items-center gap-2 border px-4 text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-40 cursor-pointer ${btnCls}`}
            >
              {busy && <Loader2 size={13} className="animate-spin" />}
              {challenge.confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
