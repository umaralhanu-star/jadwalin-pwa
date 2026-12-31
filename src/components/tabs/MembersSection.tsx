"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Crown,
  Loader2,
  Shield,
  ShieldOff,
  UserMinus,
  Users,
} from "lucide-react";
import { tr } from "@/lib/i18n";
import { EASE_OUT, TAP_ICON } from "@/lib/motion";
import { playSound } from "@/lib/sound";
import type { Language, MemberProfile } from "@/types/jadwalin";

interface MembersSectionProps {
  variant: "class" | "group";
  members: MemberProfile[];
  loading: boolean;
  totalCount: number;
  currentUserId?: string;
  canManage: boolean;
  language: Language;
  onToggleRole: (
    member: MemberProfile
  ) => Promise<{ ok: boolean; error?: string }>;
  onRemoveMember: (
    member: MemberProfile
  ) => Promise<{ ok: boolean; error?: string }>;
}

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";

export function MembersSection({
  variant,
  members,
  loading,
  totalCount,
  currentUserId,
  canManage,
  language,
  onToggleRole,
  onRemoveMember,
}: MembersSectionProps) {
  const t = (id: string, en: string) => tr(language, id, en);
  const [expanded, setExpanded] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmKickId, setConfirmKickId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const sortedMembers = useMemo(() => {
    const rank = (m: MemberProfile) => {
      if (m.role === "admin" || m.role === "leader") return 0;
      if (m.userId === currentUserId) return 1;
      return 2;
    };
    return [...members].sort(
      (a, b) => rank(a) - rank(b) || a.fullName.localeCompare(b.fullName)
    );
  }, [members, currentUserId]);

  const countLabel = Math.max(totalCount, members.length);
  const isLeaderRole = (role: MemberProfile["role"]) =>
    role === "admin" || role === "leader";

  const leaderLabel =
    variant === "class" ? "Admin" : t("Ketua", "Leader");

  const formatJoined = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(language === "en" ? "en-US" : "id-ID", {
      day: "numeric",
      month: "short",
    });
  };

  const handleRoleAction = async (member: MemberProfile) => {
    if (busyUserId) return;
    setActionError(null);
    setConfirmKickId(null);
    setBusyUserId(member.userId);
    try {
      const res = await onToggleRole(member);
      if (res.ok) {
        playSound("check");
      } else {
        playSound("soft");
        setActionError(
          res.error ||
            t("Gagal mengubah peran anggota.", "Failed to update member role.")
        );
      }
    } finally {
      setBusyUserId(null);
    }
  };

  const handleKickConfirm = async (member: MemberProfile) => {
    if (busyUserId) return;
    setActionError(null);
    setBusyUserId(member.userId);
    try {
      const res = await onRemoveMember(member);
      if (res.ok) {
        playSound("soft");
        setConfirmKickId(null);
      } else {
        playSound("soft");
        setActionError(
          res.error ||
            t("Gagal mengeluarkan anggota.", "Failed to remove member.")
        );
      }
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => {
          playSound("tap");
          setExpanded((v) => !v);
          setConfirmKickId(null);
          setActionError(null);
        }}
        className="press-card flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left cursor-pointer bg-slate-50/70 dark:bg-zinc-900/60"
      >
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-zinc-100">
          <Users size={14} className={accent} />
          {variant === "class"
            ? t("Anggota Kelas", "Class Members")
            : t("Anggota Kelompok", "Group Members")}{" "}
          <span className={muted}>({countLabel})</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
          {canManage && (
            <span className={`hidden min-[360px]:inline ${accent}`}>
              {t("Kelola", "Manage")}
            </span>
          )}
          <ChevronDown
            size={15}
            className={`transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, scaleY: 0.95, y: -4 }}
            animate={{ opacity: 1, scaleY: 1, y: 0 }}
            exit={{ opacity: 0, scaleY: 0.95, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="origin-top border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#18181B]"
          >
            {actionError && (
              <p className="mx-3 mt-2.5 rounded-lg bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-600 dark:text-red-400">
                {actionError}
              </p>
            )}

            {loading && members.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-5 text-xs text-slate-500 dark:text-zinc-400">
                <Loader2 size={14} className="animate-spin" />
                {t("Memuat daftar anggota...", "Loading members...")}
              </div>
            ) : sortedMembers.length === 0 ? (
              <p className={`px-3.5 py-4 text-xs ${muted}`}>
                {t("Belum ada data anggota.", "No members found yet.")}
              </p>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-zinc-800/80 px-3">
                {sortedMembers.map((member) => {
                  const isSelf = member.userId === currentUserId;
                  const isBoss = isLeaderRole(member.role);
                  const isBusy = busyUserId === member.userId;
                  const isConfirmingKick = confirmKickId === member.userId;
                  const joinedLabel = formatJoined(member.joinedAt);

                  return (
                    <div key={member.userId} className="py-2.5 space-y-2">
                      <div className="flex items-center gap-2.5">
                        {member.avatarUrl ? (
                          <img
                            src={member.avatarUrl}
                            alt={member.fullName}
                            className="size-8 shrink-0 rounded-full object-cover border border-slate-200 dark:border-zinc-700"
                          />
                        ) : (
                          <span
                            className={`grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
                              isBoss
                                ? "bg-teal-50 text-teal-brand dark:bg-teal-400/15 dark:text-teal-400"
                                : "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-300"
                            }`}
                          >
                            {member.fullName.charAt(0).toUpperCase()}
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                              {member.fullName}
                            </p>
                            {isSelf && (
                              <span className="shrink-0 text-[10px] font-semibold text-slate-400 dark:text-zinc-500">
                                ({t("Kamu", "You")})
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                            <span
                              className={`inline-flex items-center gap-0.5 font-bold ${
                                isBoss ? accent : muted
                              }`}
                            >
                              {isBoss &&
                                (variant === "class" ? (
                                  <Shield size={10} />
                                ) : (
                                  <Crown size={10} />
                                ))}
                              {isBoss ? leaderLabel : t("Anggota", "Member")}
                            </span>
                            {joinedLabel && (
                              <span className="text-slate-400 dark:text-zinc-500">
                                · {joinedLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        {canManage && !isSelf && (
                          <div className="flex items-center gap-1 shrink-0">
                            <motion.button
                              whileTap={TAP_ICON}
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRoleAction(member)}
                              title={
                                isBoss
                                  ? t(
                                      `Turunkan ke Anggota`,
                                      `Demote to Member`
                                    )
                                  : t(
                                      `Jadikan ${leaderLabel}`,
                                      `Promote to ${leaderLabel}`
                                    )
                              }
                              aria-label={
                                isBoss
                                  ? t(
                                      `Turunkan ${member.fullName} ke Anggota`,
                                      `Demote ${member.fullName} to Member`
                                    )
                                  : t(
                                      `Jadikan ${member.fullName} sebagai ${leaderLabel}`,
                                      `Promote ${member.fullName} to ${leaderLabel}`
                                    )
                              }
                              className={`grid size-8 place-items-center rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                                isBoss
                                  ? "bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
                                  : "bg-teal-50 text-teal-brand hover:bg-teal-100 dark:bg-teal-400/10 dark:text-teal-400"
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : isBoss ? (
                                <ShieldOff size={13} />
                              ) : variant === "class" ? (
                                <Shield size={13} />
                              ) : (
                                <Crown size={13} />
                              )}
                            </motion.button>

                            <motion.button
                              whileTap={TAP_ICON}
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                playSound("tap");
                                setActionError(null);
                                setConfirmKickId(
                                  isConfirmingKick ? null : member.userId
                                );
                              }}
                              title={t("Keluarkan anggota", "Remove member")}
                              aria-label={t(
                                `Keluarkan ${member.fullName}`,
                                `Remove ${member.fullName}`
                              )}
                              className="grid size-8 place-items-center rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400 cursor-pointer disabled:opacity-50"
                            >
                              <UserMinus size={13} />
                            </motion.button>
                          </div>
                        )}
                      </div>

                      {isConfirmingKick && (
                        <div className="rounded-lg bg-red-500/10 border border-red-500/25 p-2.5 flex items-center justify-between gap-2">
                          <p className="text-[11px] font-semibold text-red-700 dark:text-red-300 leading-snug">
                            {t(
                              `Keluarkan ${member.fullName}?`,
                              `Remove ${member.fullName}?`
                            )}
                          </p>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                playSound("soft");
                                setConfirmKickId(null);
                              }}
                              className="press-btn h-7 px-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[11px] font-semibold cursor-pointer"
                            >
                              {t("Batal", "Cancel")}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleKickConfirm(member)}
                              className="press-btn h-7 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                            >
                              {t("Keluarkan", "Remove")}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
