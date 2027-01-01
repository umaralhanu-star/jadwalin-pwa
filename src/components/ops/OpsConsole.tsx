"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Eraser,
  Flame,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Play,
  Power,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Skull,
  SlidersHorizontal,
  Star,
  Terminal,
  Trash2,
  Users,
  X,
  Zap,
} from "lucide-react";
import { PinModal, type PinChallengeConfig } from "./PinModal";
import type {
  OpsAdminLogItem,
  OpsAppSettings,
  OpsClassItem,
  OpsFeedbackItem,
  OpsOverviewResponse,
  OpsUserItem,
} from "./types";

type OpsTab =
  | "telemetry"
  | "users"
  | "broadcast"
  | "killswitch"
  | "classes"
  | "logs";

type UserFilter = "all" | "active" | "banned" | "limited" | "wa" | "push";

const PANEL =
  "relative border border-cyan-500/20 bg-[#060B12]/90 backdrop-blur-xs";
const LABEL = "font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-400/80";

function formatTs(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function shortId(id: string): string {
  return id.length > 12 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
}

export function OpsConsole({
  operatorId,
  operatorEmail,
  initialUnlocked,
}: {
  operatorId: string;
  operatorEmail: string;
  initialUnlocked: boolean;
}) {
  const [unlocked, setUnlocked] = useState(initialUnlocked);
  const [gatePin, setGatePin] = useState("");
  const [gateBusy, setGateBusy] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const [locking, setLocking] = useState(false);

  const [tab, setTab] = useState<OpsTab>("telemetry");
  const [loading, setLoading] = useState(initialUnlocked);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ tone: "ok" | "err"; text: string } | null>(
    null
  );

  const [overview, setOverview] = useState<OpsOverviewResponse | null>(null);
  const [users, setUsers] = useState<OpsUserItem[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [classes, setClasses] = useState<OpsClassItem[]>([]);
  const [feedback, setFeedback] = useState<OpsFeedbackItem[]>([]);
  const [logs, setLogs] = useState<OpsAdminLogItem[]>([]);

  // Search & Filters
  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState<UserFilter>("all");
  const [logSearch, setLogSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [classesSubTab, setClassesSubTab] = useState<"classes" | "feedback">(
    "classes"
  );

  // PIN Challenge Modal
  const [pinChallenge, setPinChallenge] = useState<PinChallengeConfig | null>(
    null
  );

  // User Limits Editor Modal
  const [editingLimitUser, setEditingLimitUser] = useState<OpsUserItem | null>(
    null
  );
  const [limitAiInput, setLimitAiInput] = useState("");
  const [limitWaDisabled, setLimitWaDisabled] = useState(false);
  const [limitPushDisabled, setLimitPushDisabled] = useState(false);
  const [limitNotes, setLimitNotes] = useState("");
  const [savingLimits, setSavingLimits] = useState(false);

  // Broadcast Form
  const [bcScope, setBcScope] = useState<"all" | "class" | "user">("all");
  const [bcTargetId, setBcTargetId] = useState("");
  const [bcTitle, setBcTitle] = useState("");
  const [bcBody, setBcBody] = useState("");
  const [bcUrl, setBcUrl] = useState("/");
  const [bcResult, setBcResult] = useState<Record<string, unknown> | null>(null);

  // Kill-Switch Draft
  const [draftSettings, setDraftSettings] = useState<OpsAppSettings>({
    maintenance_mode: false,
    maintenance_message: "",
    ai_global_enabled: true,
    wa_global_enabled: true,
    push_global_enabled: true,
  });

  // Cron Runner Output
  const [cronBusy, setCronBusy] = useState(false);
  const [cronOutput, setCronOutput] = useState<Record<string, unknown> | null>(
    null
  );

  const showToast = useCallback((tone: "ok" | "err", text: string) => {
    setToast({ tone, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const loadAll = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const [ovRes, usrRes, clsRes, fbRes, logRes] = await Promise.all([
          fetch("/api/ops/overview", { cache: "no-store" }),
          fetch("/api/ops/users", { cache: "no-store" }),
          fetch("/api/ops/classes", { cache: "no-store" }),
          fetch("/api/ops/feedback", { cache: "no-store" }),
          fetch("/api/ops/logs", { cache: "no-store" }),
        ]);

        if (
          ovRes.status === 423 ||
          usrRes.status === 423 ||
          clsRes.status === 423
        ) {
          setUnlocked(false);
          return;
        }

        if (ovRes.ok) {
          const data = (await ovRes.json()) as OpsOverviewResponse;
          setOverview(data);
          setDraftSettings(data.settings);
        }
        if (usrRes.ok) {
          const data = (await usrRes.json()) as { users?: OpsUserItem[] };
          setUsers(data.users || []);
        }
        if (clsRes.ok) {
          const data = (await clsRes.json()) as { classes?: OpsClassItem[] };
          setClasses(data.classes || []);
        }
        if (fbRes.ok) {
          const data = (await fbRes.json()) as { items?: OpsFeedbackItem[] };
          setFeedback(data.items || []);
        }
        if (logRes.ok) {
          const data = (await logRes.json()) as { logs?: OpsAdminLogItem[] };
          setLogs(data.logs || []);
        }
      } catch {
        showToast("err", "Gagal memuat data telemetri dari server.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (unlocked) {
      void loadAll(false);
    }
  }, [unlocked, loadAll]);

  const handleGateUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (gateBusy || !gatePin.trim()) return;
    setGateBusy(true);
    setGateError(null);
    try {
      const res = await fetch("/api/ops/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: gatePin.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setGatePin("");
        setUnlocked(true);
      } else {
        setGateError(data.error || "Admin PIN ditolak.");
      }
    } catch {
      setGateError("Koneksi ke server gagal.");
    } finally {
      setGateBusy(false);
    }
  };

  const handleLockConsole = async () => {
    if (locking) return;
    setLocking(true);
    try {
      await fetch("/api/ops/lock", { method: "POST" });
    } finally {
      setLocking(false);
      setOverview(null);
      setUsers([]);
      setSelectedUserIds([]);
      setClasses([]);
      setFeedback([]);
      setLogs([]);
      setUnlocked(false);
    }
  };

  const toggleSelectUser = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const triggerWipeUser = (u: OpsUserItem) => {
    setPinChallenge({
      title: `WIPE DATA // ${u.email}`,
      subtitle: `Menghapus bersih seluruh tugas pribadi, jadwal pribadi, kalender, keanggotaan kelas/kelompok, chat Alin, notifikasi, WA & Push milik ${u.fullName}. Akun dan password TETAP AKTIF agar siap dipakai ulang.`,
      confirmLabel: "EXECUTE WIPE DATA",
      tone: "amber",
      onConfirm: async ({ pin }) => {
        const res = await fetch("/api/ops/users/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "wipe_data",
            targetUserId: u.id,
            pin,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
        };
        if (res.ok && data.ok) {
          showToast("ok", data.message || "Data user berhasil dibersihkan.");
          void loadAll(true);
          return { ok: true };
        }
        return { ok: false, error: data.error || "Wipe data gagal." };
      },
    });
  };

  const triggerBulkWipe = () => {
    if (selectedUserIds.length === 0) return;
    const pickedEmails = users
      .filter((u) => selectedUserIds.includes(u.id))
      .map((u) => u.email)
      .join(", ");
    setPinChallenge({
      title: `BULK WIPE // ${selectedUserIds.length} ACCOUNTS`,
      subtitle: `Membersihkan seluruh data aktivitas (tugas, jadwal, kelas, chat Alin, WA & Push) untuk ${selectedUserIds.length} akun terpilih (${pickedEmails}) tanpa menghapus akunnya. Ideal untuk reset akun pameran.`,
      confirmLabel: `WIPE ${selectedUserIds.length} ACCOUNTS`,
      tone: "amber",
      onConfirm: async ({ pin }) => {
        const res = await fetch("/api/ops/users/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "wipe_bulk",
            targetUserIds: selectedUserIds,
            pin,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
        };
        if (res.ok && data.ok) {
          setSelectedUserIds([]);
          showToast("ok", data.message || "Bulk wipe selesai.");
          void loadAll(true);
          return { ok: true };
        }
        return { ok: false, error: data.error || "Bulk wipe gagal." };
      },
    });
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === "banned" && !u.controls.isBanned) return false;
      if (userFilter === "active" && u.controls.isBanned) return false;
      if (
        userFilter === "limited" &&
        u.controls.alinDailyLimit === null &&
        !u.controls.waDisabled &&
        !u.controls.pushDisabled
      ) {
        return false;
      }
      if (userFilter === "wa" && !u.waReminderEnabled) return false;
      if (userFilter === "push" && u.stats.pushDevices === 0) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        (u.major || "").toLowerCase().includes(q) ||
        (u.whatsappNumber || "").toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        (l.target_id || "").toLowerCase().includes(q) ||
        (l.target_type || "").toLowerCase().includes(q) ||
        JSON.stringify(l.details || {})
          .toLowerCase()
          .includes(q)
    );
  }, [logs, logSearch]);

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(text);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  /* ---------- User Actions ---------- */
  const openLimitsModal = (u: OpsUserItem) => {
    setEditingLimitUser(u);
    setLimitAiInput(
      u.controls.alinDailyLimit === null ? "" : String(u.controls.alinDailyLimit)
    );
    setLimitWaDisabled(u.controls.waDisabled);
    setLimitPushDisabled(u.controls.pushDisabled);
    setLimitNotes(u.controls.devNotes || "");
  };

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLimitUser) return;
    setSavingLimits(true);
    try {
      const res = await fetch("/api/ops/users/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_limits",
          targetUserId: editingLimitUser.id,
          alinDailyLimit:
            limitAiInput.trim() === "" ? null : Number(limitAiInput.trim()),
          waDisabled: limitWaDisabled,
          pushDisabled: limitPushDisabled,
          devNotes: limitNotes.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (res.ok && data.ok) {
        showToast("ok", data.message || "Limit user diperbarui.");
        setEditingLimitUser(null);
        void loadAll(true);
      } else {
        showToast("err", data.error || "Gagal menyimpan limit user.");
      }
    } catch {
      showToast("err", "Kesalahan jaringan saat menyimpan limit.");
    } finally {
      setSavingLimits(false);
    }
  };

  const triggerBanOrUnban = (u: OpsUserItem) => {
    const isUnban = u.controls.isBanned;
    setPinChallenge({
      title: isUnban ? `UNBAN USER // ${u.email}` : `BAN USER // ${u.email}`,
      subtitle: isUnban
        ? `Cabut status penangguhan untuk ${u.fullName} (${u.email}) sehingga dapat masuk kembali ke Jadwalin.`
        : `Tangguhkan ${u.fullName} (${u.email}) di Supabase Auth & database. Sesi aktif langsung diputus dan akses API diblokir.`,
      confirmLabel: isUnban ? "EXECUTE UNBAN" : "EXECUTE BAN",
      tone: isUnban ? "cyan" : "danger",
      requireReason: !isUnban,
      defaultReason: u.controls.bannedReason || "",
      onConfirm: async ({ pin, reason }) => {
        const res = await fetch("/api/ops/users/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: isUnban ? "unban" : "ban",
            targetUserId: u.id,
            pin,
            reason,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
        };
        if (res.ok && data.ok) {
          showToast("ok", data.message || "Status ban diperbarui.");
          void loadAll(true);
          return { ok: true };
        }
        return { ok: false, error: data.error || "Operasi gagal." };
      },
    });
  };

  const triggerKillSession = (u: OpsUserItem) => {
    setPinChallenge({
      title: `KILL SESSION // ${u.email}`,
      subtitle: `Memaksa ${u.fullName} keluar dari aplikasi dan menghapus langganan Web Push perangkatnya hingga login ulang.`,
      confirmLabel: "TERMINATE SESSION",
      tone: "amber",
      onConfirm: async ({ pin }) => {
        const res = await fetch("/api/ops/users/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "kill_session",
            targetUserId: u.id,
            pin,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
        };
        if (res.ok && data.ok) {
          showToast("ok", data.message || "Sesi user diputus.");
          void loadAll(true);
          return { ok: true };
        }
        return { ok: false, error: data.error || "Operasi gagal." };
      },
    });
  };

  const triggerKillUser = (u: OpsUserItem) => {
    setPinChallenge({
      title: `PERMANENT KILL // ${u.email}`,
      subtitle: `PERINGATAN: Tindakan ini menghapus akun ${u.fullName}, avatar Storage, serta seluruh data pribadi secara permanen dan TIDAK DAPAT DIURUNGKAN.`,
      confirmLabel: "PURGE ACCOUNT",
      tone: "danger",
      requireEmailMatch: u.email,
      onConfirm: async ({ pin, confirmEmail }) => {
        const res = await fetch("/api/ops/users/action", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "kill_user",
            targetUserId: u.id,
            pin,
            confirmEmail,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
        };
        if (res.ok && data.ok) {
          showToast("ok", data.message || "User dihapus permanen.");
          void loadAll(true);
          return { ok: true };
        }
        return { ok: false, error: data.error || "Operasi gagal." };
      },
    });
  };

  /* ---------- Broadcast Push ---------- */
  const handleInitiateBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcTitle.trim() || !bcBody.trim()) {
      showToast("err", "Judul dan isi pesan broadcast wajib diisi.");
      return;
    }
    if ((bcScope === "class" || bcScope === "user") && !bcTargetId) {
      showToast("err", "Pilih target terlebih dahulu.");
      return;
    }

    const scopeLabel =
      bcScope === "all"
        ? "SELURUH PERANGKAT TERDAFTAR"
        : bcScope === "class"
          ? `KELAS ${classes.find((c) => c.id === bcTargetId)?.code || bcTargetId}`
          : `USER ${users.find((u) => u.id === bcTargetId)?.email || bcTargetId}`;

    setPinChallenge({
      title: `PUSH BLAST // ${scopeLabel}`,
      subtitle: `Kirim Web Push nyata dengan judul "${bcTitle.trim()}" ke ${scopeLabel}.`,
      confirmLabel: "LAUNCH BROADCAST",
      tone: "cyan",
      onConfirm: async ({ pin }) => {
        const res = await fetch("/api/ops/broadcast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            scope: bcScope,
            targetId: bcScope === "all" ? undefined : bcTargetId,
            title: bcTitle.trim(),
            body: bcBody.trim(),
            url: bcUrl.trim() || "/",
            pin,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          targetedUsers?: number;
          summary?: Record<string, unknown>;
          error?: string;
        };
        if (res.ok) {
          setBcResult(data);
          showToast(
            "ok",
            `Broadcast selesai: ${String(data.summary?.delivered ?? 0)} terkirim.`
          );
          void loadAll(true);
          return { ok: true };
        }
        return { ok: false, error: data.error || "Broadcast gagal." };
      },
    });
  };

  /* ---------- Kill-Switch Save ---------- */
  const handleSaveSettings = () => {
    setPinChallenge({
      title: "COMMIT GLOBAL KILL-SWITCH",
      subtitle: `Menerapkan status sistem global: Maintenance=${draftSettings.maintenance_mode ? "ON" : "OFF"}, AI=${draftSettings.ai_global_enabled ? "ON" : "OFF"}, WA=${draftSettings.wa_global_enabled ? "ON" : "OFF"}, Push=${draftSettings.push_global_enabled ? "ON" : "OFF"}.`,
      confirmLabel: "APPLY SYSTEM STATE",
      tone: draftSettings.maintenance_mode ? "danger" : "amber",
      onConfirm: async ({ pin }) => {
        const res = await fetch("/api/ops/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...draftSettings, pin }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          settings?: OpsAppSettings;
          error?: string;
        };
        if (res.ok && data.ok) {
          if (data.settings) setDraftSettings(data.settings);
          showToast("ok", "Pengaturan global sistem berhasil diperbarui.");
          void loadAll(true);
          return { ok: true };
        }
        return { ok: false, error: data.error || "Gagal memperbarui sistem." };
      },
    });
  };

  /* ---------- Cron Trigger ---------- */
  const runCronDry = async () => {
    setCronBusy(true);
    setCronOutput(null);
    try {
      const res = await fetch("/api/ops/cron", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun: true }),
      });
      const data = (await res.json()) as Record<string, unknown>;
      setCronOutput(data);
      if (res.ok) {
        showToast("ok", "Cron Dry Run selesai (tidak ada pesan asli dikirim).");
        void loadAll(true);
      } else {
        showToast("err", String(data.error || "Dry Run gagal."));
      }
    } catch {
      showToast("err", "Gagal menjalankan Cron Dry Run.");
    } finally {
      setCronBusy(false);
    }
  };

  const runCronLive = () => {
    setPinChallenge({
      title: "EXECUTE LIVE CRON // WA + PUSH",
      subtitle:
        "Menjalankan penjadwal pengingat WhatsApp & Web Push secara NYATA sekarang juga untuk seluruh deadline yang memenuhi syarat.",
      confirmLabel: "RUN LIVE CRON",
      tone: "amber",
      onConfirm: async ({ pin }) => {
        setCronBusy(true);
        try {
          const res = await fetch("/api/ops/cron", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dryRun: false, pin }),
          });
          const data = (await res.json()) as Record<string, unknown>;
          if (res.ok) {
            setCronOutput(data);
            showToast("ok", "Live Cron berhasil dieksekusi.");
            void loadAll(true);
            return { ok: true };
          }
          return { ok: false, error: String(data.error || "Live Cron gagal.") };
        } finally {
          setCronBusy(false);
        }
      },
    });
  };

  /* ---------- Classes & Feedback Actions ---------- */
  const triggerDeleteClass = (cls: OpsClassItem) => {
    setPinChallenge({
      title: `PURGE CLASS // ${cls.code}`,
      subtitle: `Menghapus kelas "${cls.name}" (${cls.memberCount} anggota, ${cls.taskCount} tugas kelas) secara permanen dari Supabase.`,
      confirmLabel: "DELETE CLASS",
      tone: "danger",
      onConfirm: async ({ pin }) => {
        const res = await fetch("/api/ops/classes", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ classId: cls.id, pin }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
        };
        if (res.ok && data.ok) {
          showToast("ok", data.message || "Kelas dihapus.");
          void loadAll(true);
          return { ok: true };
        }
        return { ok: false, error: data.error || "Gagal menghapus kelas." };
      },
    });
  };

  const handleDeleteFeedback = async (id: string) => {
    try {
      const res = await fetch(`/api/ops/feedback?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setFeedback((prev) => prev.filter((f) => f.id !== id));
        showToast("ok", "Feedback dihapus.");
        void loadAll(true);
      } else {
        showToast("err", "Gagal menghapus feedback.");
      }
    } catch {
      showToast("err", "Kesalahan jaringan.");
    }
  };

  const navItems: {
    id: OpsTab;
    code: string;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
    danger?: boolean;
  }[] = [
    {
      id: "telemetry",
      code: "01",
      label: "TELEMETRY",
      icon: <Activity size={15} />,
    },
    {
      id: "users",
      code: "02",
      label: "USER CONTROL",
      icon: <Users size={15} />,
      badge: overview?.metrics.totalUsers ?? users.length,
    },
    {
      id: "broadcast",
      code: "03",
      label: "PUSH BLAST",
      icon: <Radio size={15} />,
      badge: overview?.metrics.totalPushDevices ?? 0,
    },
    {
      id: "killswitch",
      code: "04",
      label: "KILL-SWITCH",
      icon: <Power size={15} />,
      danger: overview?.settings.maintenance_mode,
    },
    {
      id: "classes",
      code: "05",
      label: "CLASSES & INBOX",
      icon: <Layers size={15} />,
      badge: feedback.length,
    },
    {
      id: "logs",
      code: "06",
      label: "AUDIT LOG",
      icon: <Terminal size={15} />,
      badge: logs.length,
    },
  ];

  if (!unlocked) {
    return (
      <div className="min-h-dvh w-full flex items-center justify-center p-4">
        <div className="relative w-full max-w-md border border-cyan-500/40 bg-[#060B12]/95 p-6 font-mono text-slate-100 shadow-[0_0_50px_rgba(6,182,212,0.16)]">
          <span className="pointer-events-none absolute -top-px -left-px h-3.5 w-3.5 border-t-2 border-l-2 border-cyan-400" />
          <span className="pointer-events-none absolute -top-px -right-px h-3.5 w-3.5 border-t-2 border-r-2 border-cyan-400" />
          <span className="pointer-events-none absolute -bottom-px -left-px h-3.5 w-3.5 border-b-2 border-l-2 border-cyan-400" />
          <span className="pointer-events-none absolute -bottom-px -right-px h-3.5 w-3.5 border-b-2 border-r-2 border-cyan-400" />

          <div className="flex items-center gap-3 border-b border-cyan-500/20 pb-4">
            <div className="grid size-10 place-items-center border border-cyan-400/50 bg-cyan-500/10 text-cyan-300">
              <Lock size={18} />
            </div>
            <div>
              <p className="text-[10px] tracking-[0.2em] text-cyan-400">
                TERMINAL LOCKED // CLEARANCE GATE
              </p>
              <h1 className="mt-0.5 text-sm font-bold tracking-wider text-white">
                JADWALIN // OPS TERMINAL
              </h1>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-400 font-sans leading-relaxed">
            Operator terverifikasi:{" "}
            <span className="font-mono text-cyan-300">{operatorEmail}</span>.
            Masukkan <strong className="text-white">Admin PIN</strong> untuk
            membuka sesi konsol (otomatis terkunci kembali setelah 30 menit).
          </p>

          <form onSubmit={handleGateUnlock} className="mt-4 space-y-3.5">
            <div>
              <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-cyan-400 mb-1.5">
                <KeyRound size={12} />
                ADMIN ACTION PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={gatePin}
                onChange={(e) => setGatePin(e.target.value)}
                placeholder="••••••"
                autoFocus
                autoComplete="off"
                className="h-11 w-full border border-cyan-500/40 bg-[#020408] px-3 text-center text-base tracking-[0.4em] text-cyan-300 placeholder:text-slate-700 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            {gateError && (
              <div className="flex items-start gap-2 border border-red-500/50 bg-red-950/40 px-3 py-2 text-xs text-red-300 font-sans">
                <AlertTriangle
                  size={14}
                  className="mt-0.5 shrink-0 text-red-400"
                />
                <span>{gateError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={gateBusy || !gatePin.trim()}
              className="inline-flex h-10 w-full items-center justify-center gap-2 border border-cyan-400/70 bg-cyan-500/20 text-xs font-bold uppercase tracking-[0.16em] text-cyan-200 hover:bg-cyan-500 hover:text-black transition-colors disabled:opacity-40 cursor-pointer"
            >
              {gateBusy && <Loader2 size={14} className="animate-spin" />}
              UNLOCK OPS TERMINAL
            </button>
          </form>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex justify-between items-center text-[11px]">
            <span className="text-slate-500">{shortId(operatorId)}</span>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-slate-400 hover:text-cyan-300"
            >
              <ArrowLeft size={12} />
              KEMBALI KE APP
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full flex flex-col">
      {/* Top Tactical Command Bar */}
      <header className="sticky top-0 z-30 border-b border-cyan-500/25 bg-[#02050A]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
          <div className="flex items-center gap-3">
            <div className="grid size-9 place-items-center border border-cyan-400/50 bg-cyan-500/10 text-cyan-300 shadow-[0_0_16px_rgba(6,182,212,0.2)]">
              <Terminal size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold tracking-[0.14em] text-white">
                  JADWALIN // OPS TERMINAL
                </span>
                <span className="inline-flex items-center gap-1.5 border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-widest text-emerald-400">
                  <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  ONLINE
                </span>
              </div>
              <p className="font-mono text-[11px] text-slate-400">
                OPERATOR: <span className="text-cyan-300">{operatorEmail}</span> ·{" "}
                <span className="text-slate-500">{shortId(operatorId)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAll(true)}
              disabled={refreshing}
              className="inline-flex h-9 items-center gap-1.5 border border-cyan-500/30 bg-cyan-500/5 px-3 font-mono text-[11px] uppercase tracking-wider text-cyan-300 hover:bg-cyan-500/15 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                size={13}
                className={refreshing ? "animate-spin" : ""}
              />
              SYNC
            </button>
            <button
              type="button"
              onClick={() => void handleLockConsole()}
              disabled={locking}
              className="inline-flex h-9 items-center gap-1.5 border border-amber-500/40 bg-amber-500/10 px-3 font-mono text-[11px] uppercase tracking-wider text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer disabled:opacity-50"
              title="Kunci konsol kembali"
            >
              <Lock size={13} />
              LOCK
            </button>
            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 border border-slate-700 bg-slate-900/80 px-3 font-mono text-[11px] uppercase tracking-wider text-slate-200 hover:border-cyan-400/50 hover:text-cyan-300 transition-colors"
            >
              <ArrowLeft size={13} />
              EXIT TO APP
            </Link>
          </div>
        </div>

        {/* Critical Warning Banners */}
        {overview?.settings.maintenance_mode && (
          <div className="border-t border-red-500/50 bg-red-950/70 px-4 py-1.5 text-center font-mono text-xs font-bold tracking-wider text-red-200">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle size={14} className="text-red-400 animate-pulse" />
              MAINTENANCE MODE ACTIVE — NON-OPERATOR USERS ARE CURRENTLY LOCKED OUT
            </span>
          </div>
        )}
        {overview && !overview.health.adminPinConfigured && (
          <div className="border-t border-amber-500/40 bg-amber-950/60 px-4 py-1.5 text-center font-mono text-[11px] text-amber-200">
            WARNING: ADMIN_ACTION_PIN belum disetel di server (.env.local / Vercel). Aksi berbahaya terkunci sampai PIN dikonfigurasi.
          </div>
        )}
      </header>

      {/* Main Split Workspace */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
        {/* Left Tactical Rail (Desktop) / Scrollable Bar (Mobile) */}
        <aside className="shrink-0 border-b border-cyan-500/20 bg-[#04070D]/90 lg:w-64 lg:border-r lg:border-b-0">
          <nav className="flex gap-1 overflow-x-auto p-2.5 lg:flex-col lg:gap-1.5 lg:p-4">
            <p className="hidden lg:block px-2 pb-2 font-mono text-[10px] tracking-[0.2em] text-slate-500">
              COMMAND MODULES
            </p>
            {navItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex shrink-0 items-center justify-between gap-2.5 border px-3 py-2.5 font-mono text-xs tracking-wider transition-all cursor-pointer ${
                    active
                      ? "border-cyan-400/70 bg-cyan-500/15 text-cyan-200 shadow-[inset_3px_0_0_#22D3EE]"
                      : "border-transparent text-slate-400 hover:border-cyan-500/20 hover:bg-white/[0.02] hover:text-slate-200"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <span
                      className={
                        item.danger
                          ? "text-red-400 animate-pulse"
                          : active
                            ? "text-cyan-300"
                            : "text-slate-500"
                      }
                    >
                      {item.icon}
                    </span>
                    <span className="text-[10px] text-slate-500 hidden lg:inline">
                      {item.code}
                    </span>
                    <span className="font-semibold">{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] tabular-nums ${
                        active
                          ? "bg-cyan-400/20 text-cyan-200"
                          : "bg-slate-800/80 text-slate-400"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Operator Security Card (Desktop) */}
          <div className="hidden lg:block m-4 mt-2 border border-slate-800/90 bg-black/50 p-3 font-mono text-[10px] text-slate-400 space-y-1.5">
            <div className="flex items-center gap-1.5 text-cyan-400 font-bold tracking-widest">
              <ShieldCheck size={13} />
              STEALTH LOCK ACTIVE
            </div>
            <p className="leading-relaxed text-slate-500">
              Route guarded via <span className="text-slate-300">ADMIN_USER_ID</span> + Stealth 404 +{" "}
              <span className="text-slate-300">noindex</span> + PIN verification.
            </p>
          </div>
        </aside>

        {/* Active Module Content */}
        <main className="flex-1 p-4 lg:p-6 space-y-5 min-w-0">
          {/* Live Toast */}
          {toast && (
            <div
              role="status"
              className={`flex items-center justify-between gap-3 border px-4 py-2.5 font-mono text-xs ${
                toast.tone === "ok"
                  ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-200"
                  : "border-red-500/50 bg-red-950/60 text-red-200"
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {toast.tone === "ok" ? (
                  <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle size={15} className="text-red-400 shrink-0" />
                )}
                {toast.text}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid place-items-center py-24 font-mono text-xs text-cyan-400">
              <div className="flex flex-col items-center gap-3">
                <Loader2 size={24} className="animate-spin" />
                <span className="tracking-[0.2em]">
                  INITIALIZING TELEMETRY LINK...
                </span>
              </div>
            </div>
          ) : (
            <>
              {/* ==================== 01. TELEMETRY ==================== */}
              {tab === "telemetry" && overview && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className={LABEL}>MODULE 01 // REALTIME TELEMETRY</p>
                      <h1 className="mt-1 font-mono text-xl font-bold tracking-wide text-white">
                        SYSTEM OVERVIEW &amp; HEALTH
                      </h1>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">
                      SERVER SYNC: {formatTs(overview.serverTime)}
                    </span>
                  </div>

                  {/* 10 HUD Metric Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
                    {[
                      {
                        label: "TOTAL USERS",
                        value: overview.metrics.totalUsers,
                        tone: "text-cyan-300",
                      },
                      {
                        label: "BANNED USERS",
                        value: overview.metrics.bannedUsers,
                        tone:
                          overview.metrics.bannedUsers > 0
                            ? "text-red-400"
                            : "text-slate-300",
                      },
                      {
                        label: "LIMITED USERS",
                        value: overview.metrics.limitedUsers,
                        tone:
                          overview.metrics.limitedUsers > 0
                            ? "text-amber-400"
                            : "text-slate-300",
                      },
                      {
                        label: "ACTIVE CLASSES",
                        value: overview.metrics.totalClasses,
                        tone: "text-white",
                      },
                      {
                        label: "STUDY GROUPS",
                        value: overview.metrics.totalStudyGroups,
                        tone: "text-white",
                      },
                      {
                        label: "TOTAL TASKS",
                        value: overview.metrics.totalTasks,
                        tone: "text-white",
                      },
                      {
                        label: "ALIN AI MSGS",
                        value: overview.metrics.totalAlinMessages,
                        tone: "text-cyan-300",
                      },
                      {
                        label: "PUSH DEVICES",
                        value: overview.metrics.totalPushDevices,
                        tone: "text-emerald-400",
                      },
                      {
                        label: "WA LOGS",
                        value: overview.metrics.totalWaLogs,
                        tone: "text-emerald-300",
                      },
                      {
                        label: "FEEDBACK INBOX",
                        value: overview.metrics.totalFeedback,
                        tone: "text-amber-300",
                      },
                    ].map((card) => (
                      <div key={card.label} className={`${PANEL} p-3.5`}>
                        <p className="font-mono text-[10px] tracking-[0.16em] text-slate-400">
                          {card.label}
                        </p>
                        <p
                          className={`mt-2 font-mono text-2xl font-bold tabular-nums ${card.tone}`}
                        >
                          {card.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Health Matrix + Cron Runner */}
                  <div className="grid gap-4 lg:grid-cols-2">
                    {/* Subsystem Health LED Matrix */}
                    <section className={`${PANEL} p-4 space-y-3`}>
                      <div className="flex items-center justify-between border-b border-cyan-500/15 pb-2.5">
                        <span className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-wider text-white">
                          <Cpu size={14} className="text-cyan-400" />
                          SUBSYSTEM HEALTH MATRIX
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          ENV DIAGNOSTICS
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {[
                          {
                            name: "SUPABASE ADMIN",
                            ok: overview.health.supabaseAdmin,
                          },
                          {
                            name: "GEMINI AI KEY",
                            ok: overview.health.geminiConfigured,
                          },
                          {
                            name: "FONNTE WA TOKEN",
                            ok: overview.health.fonnteConfigured,
                          },
                          {
                            name: "VAPID WEB PUSH",
                            ok: overview.health.webPushConfigured,
                          },
                          {
                            name: "CRON SECRET",
                            ok: overview.health.cronSecretConfigured,
                          },
                          {
                            name: "ADMIN ACTION PIN",
                            ok: overview.health.adminPinConfigured,
                          },
                        ].map((svc) => (
                          <div
                            key={svc.name}
                            className="flex items-center justify-between border border-slate-800/90 bg-black/50 px-3 py-2 font-mono text-[11px]"
                          >
                            <span className="text-slate-300">{svc.name}</span>
                            <span
                              className={`inline-flex items-center gap-1.5 font-bold ${
                                svc.ok ? "text-emerald-400" : "text-red-400"
                              }`}
                            >
                              <span
                                className={`size-2 rounded-full ${
                                  svc.ok
                                    ? "bg-emerald-400 shadow-[0_0_8px_#10B981]"
                                    : "bg-red-500 shadow-[0_0_8px_#EF4444]"
                                }`}
                              />
                              {svc.ok ? "READY" : "MISSING"}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Manual Cron Dispatcher */}
                    <section className={`${PANEL} p-4 space-y-3`}>
                      <div className="flex items-center justify-between border-b border-cyan-500/15 pb-2.5">
                        <span className="inline-flex items-center gap-2 font-mono text-xs font-bold tracking-wider text-white">
                          <Zap size={14} className="text-amber-400" />
                          MANUAL CRON DISPATCHER (WA + PUSH)
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          */30 SCHEDULE
                        </span>
                      </div>

                      <p className="text-xs text-slate-400 leading-relaxed">
                        Uji pengecekan pengingat deadline WhatsApp &amp; Web Push
                        secara manual. Gunakan{" "}
                        <strong className="text-cyan-300">DRY RUN</strong> untuk
                        simulasi aman tanpa mengirim pesan.
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={runCronDry}
                          disabled={cronBusy}
                          className="inline-flex h-9 items-center gap-2 border border-cyan-500/40 bg-cyan-500/10 px-3.5 font-mono text-xs font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50 cursor-pointer"
                        >
                          {cronBusy ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Play size={13} />
                          )}
                          SIMULATE (DRY RUN)
                        </button>
                        <button
                          type="button"
                          onClick={runCronLive}
                          disabled={cronBusy}
                          className="inline-flex h-9 items-center gap-2 border border-amber-500/50 bg-amber-500/15 px-3.5 font-mono text-xs font-bold uppercase tracking-wider text-amber-300 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
                        >
                          <Flame size={13} />
                          EXECUTE LIVE CRON (PIN)
                        </button>
                      </div>

                      {cronOutput && (
                        <pre className="max-h-48 overflow-auto border border-slate-800 bg-black/80 p-3 font-mono text-[11px] text-emerald-300">
                          {JSON.stringify(cronOutput, null, 2)}
                        </pre>
                      )}
                    </section>
                  </div>
                </div>
              )}

              {/* ==================== 02. USER CONTROL ==================== */}
              {tab === "users" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className={LABEL}>MODULE 02 // IDENTITY &amp; MODERATION</p>
                      <h1 className="mt-1 font-mono text-xl font-bold tracking-wide text-white">
                        USER CONTROL CENTER
                      </h1>
                    </div>
                    <span className="font-mono text-xs text-slate-400">
                      SHOWING{" "}
                      <span className="text-cyan-300 font-bold">
                        {filteredUsers.length}
                      </span>{" "}
                      / {users.length} ACCOUNTS
                    </span>
                  </div>

                  {/* Search & Filter Bar */}
                  <div className={`${PANEL} p-3 flex flex-col gap-3 md:flex-row md:items-center`}>
                    <div className="relative flex-1">
                      <Search
                        size={14}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Cari nama, email, UUID, prodi, atau nomor WA..."
                        className="h-9 w-full border border-slate-800 bg-black/70 pl-9 pr-3 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["all", "ALL"],
                          ["active", "ACTIVE"],
                          ["banned", "BANNED"],
                          ["limited", "LIMITED"],
                          ["wa", "WA ON"],
                          ["push", "PUSH ON"],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setUserFilter(key)}
                          className={`h-8 border px-2.5 font-mono text-[10px] font-bold tracking-wider cursor-pointer transition-colors ${
                            userFilter === key
                              ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                              : "border-slate-800 bg-black/40 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Bulk Selection Action Bar (ideal for resetting 3 exhibition demo accounts at once) */}
                  {selectedUserIds.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-500/60 bg-amber-950/35 px-4 py-2.5 font-mono text-xs">
                      <span className="text-amber-200">
                        <strong className="text-amber-400">
                          {selectedUserIds.length}
                        </strong>{" "}
                        AKUN DIPILIH UNTUK RESET DATA PAMERAN
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedUserIds([])}
                          className="h-8 border border-slate-700 px-3 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                        >
                          BATAL
                        </button>
                        <button
                          type="button"
                          onClick={triggerBulkWipe}
                          className="inline-flex h-8 items-center gap-1.5 border border-amber-400 bg-amber-500 px-3.5 text-[11px] font-bold text-black hover:bg-amber-400 cursor-pointer"
                        >
                          <Eraser size={13} />
                          WIPE SELECTED ({selectedUserIds.length})
                        </button>
                      </div>
                    </div>
                  )}

                  {/* User Rows */}
                  <div className="space-y-2.5">
                    {filteredUsers.length === 0 ? (
                      <div
                        className={`${PANEL} p-8 text-center font-mono text-xs text-slate-500`}
                      >
                        NO MATCHING USER RECORDS FOUND.
                      </div>
                    ) : (
                      filteredUsers.map((u) => (
                        <div
                          key={u.id}
                          className={`border p-3.5 transition-colors ${
                            u.controls.isBanned
                              ? "border-red-500/50 bg-red-950/20"
                              : "border-cyan-500/20 bg-[#060B12]/90 hover:border-cyan-500/40"
                          }`}
                        >
                          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                            {/* Left: Identity */}
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                {!u.isSelfAdmin && (
                                  <input
                                    type="checkbox"
                                    checked={selectedUserIds.includes(u.id)}
                                    onChange={() => toggleSelectUser(u.id)}
                                    aria-label={`Pilih ${u.email}`}
                                    className="size-4 accent-amber-400 cursor-pointer"
                                  />
                                )}
                                <span className="font-semibold text-sm text-white truncate">
                                  {u.fullName || "(Tanpa Nama)"}
                                </span>
                                {u.isSelfAdmin && (
                                  <span className="border border-cyan-400/50 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                                    OPERATOR
                                  </span>
                                )}
                                {u.controls.isBanned && (
                                  <span className="border border-red-500/60 bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-300">
                                    BANNED
                                  </span>
                                )}
                                {u.controls.alinDailyLimit !== null && (
                                  <span className="border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                    AI LIMIT: {u.controls.alinDailyLimit}/DAY
                                  </span>
                                )}
                                {u.controls.waDisabled && (
                                  <span className="border border-amber-500/50 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                                    WA MUTED
                                  </span>
                                )}
                                {u.controls.pushDisabled && (
                                  <span className="border border-amber-500/50 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                                    PUSH MUTED
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400">
                                <span className="text-cyan-300/90">{u.email}</span>
                                <button
                                  type="button"
                                  onClick={() => copyText(u.id)}
                                  className="inline-flex items-center gap-1 text-slate-500 hover:text-cyan-300 cursor-pointer"
                                  title="Salin UUID"
                                >
                                  {shortId(u.id)}
                                  {copiedId === u.id ? (
                                    <Check size={11} className="text-emerald-400" />
                                  ) : (
                                    <Copy size={11} />
                                  )}
                                </button>
                                <span>
                                  {u.major || "—"} · S{u.semester}
                                </span>
                                {u.whatsappNumber && (
                                  <span
                                    className={
                                      u.waReminderEnabled
                                        ? "text-emerald-400"
                                        : "text-slate-500"
                                    }
                                  >
                                    WA:{u.whatsappNumber}
                                  </span>
                                )}
                              </div>

                              {/* Telemetry mini-strip */}
                              <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[10px] text-slate-400">
                                <span className="border border-slate-800 bg-black/50 px-2 py-0.5">
                                  CLS: <b className="text-white">{u.stats.classes}</b>
                                </span>
                                <span className="border border-slate-800 bg-black/50 px-2 py-0.5">
                                  TSK: <b className="text-white">{u.stats.tasks}</b>
                                </span>
                                <span className="border border-slate-800 bg-black/50 px-2 py-0.5">
                                  ALIN:{" "}
                                  <b className="text-cyan-300">
                                    {u.stats.alinToday} today
                                  </b>{" "}
                                  / {u.stats.alinTotal}
                                </span>
                                <span className="border border-slate-800 bg-black/50 px-2 py-0.5">
                                  PUSH:{" "}
                                  <b
                                    className={
                                      u.stats.pushDevices > 0
                                        ? "text-emerald-400"
                                        : "text-slate-500"
                                    }
                                  >
                                    {u.stats.pushDevices} dev
                                  </b>
                                </span>
                                <span className="text-slate-600">
                                  JOINED {formatTs(u.createdAt)}
                                </span>
                              </div>

                              {u.controls.isBanned && u.controls.bannedReason && (
                                <p className="font-mono text-[11px] text-red-300">
                                  BAN REASON: {u.controls.bannedReason}
                                </p>
                              )}
                              {u.controls.devNotes && (
                                <p className="font-mono text-[11px] text-slate-400">
                                  NOTE: {u.controls.devNotes}
                                </p>
                              )}
                            </div>

                            {/* Right: Tactical Action Buttons */}
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openLimitsModal(u)}
                                className="inline-flex h-8 items-center gap-1.5 border border-cyan-500/40 bg-cyan-500/10 px-2.5 font-mono text-[11px] font-bold text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
                              >
                                <SlidersHorizontal size={12} />
                                LIMIT
                              </button>

                              {!u.isSelfAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => triggerWipeUser(u)}
                                    className="inline-flex h-8 items-center gap-1.5 border border-amber-400/50 bg-amber-500/15 px-2.5 font-mono text-[11px] font-bold text-amber-200 hover:bg-amber-500 hover:text-black cursor-pointer"
                                    title="Hapus semua data aktivitas user tanpa menghapus akun"
                                  >
                                    <Eraser size={12} />
                                    WIPE
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => triggerKillSession(u)}
                                    className="inline-flex h-8 items-center gap-1.5 border border-amber-500/40 bg-amber-500/10 px-2.5 font-mono text-[11px] font-bold text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                                    title="Paksa logout user"
                                  >
                                    <LogOut size={12} />
                                    KICK
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => triggerBanOrUnban(u)}
                                    className={`inline-flex h-8 items-center gap-1.5 border px-2.5 font-mono text-[11px] font-bold cursor-pointer ${
                                      u.controls.isBanned
                                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                                        : "border-red-500/40 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                                    }`}
                                  >
                                    <Ban size={12} />
                                    {u.controls.isBanned ? "UNBAN" : "BAN"}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => triggerKillUser(u)}
                                    className="inline-flex h-8 items-center gap-1.5 border border-red-500/60 bg-red-600/20 px-2.5 font-mono text-[11px] font-bold text-red-200 hover:bg-red-600 hover:text-white cursor-pointer"
                                    title="Hapus akun permanen"
                                  >
                                    <Skull size={12} />
                                    KILL
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ==================== 03. PUSH BLAST ==================== */}
              {tab === "broadcast" && (
                <div className="space-y-4">
                  <div>
                    <p className={LABEL}>MODULE 03 // MASS NOTIFICATION ENGINE</p>
                    <h1 className="mt-1 font-mono text-xl font-bold tracking-wide text-white">
                      PUSH NOTIFICATION BROADCAST
                    </h1>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-5">
                    <form
                      onSubmit={handleInitiateBroadcast}
                      className={`${PANEL} p-4 space-y-4 lg:col-span-3`}
                    >
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                          TARGET SCOPE
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              ["all", "ALL USERS"],
                              ["class", "BY CLASS"],
                              ["user", "SINGLE USER"],
                            ] as const
                          ).map(([scope, label]) => (
                            <button
                              key={scope}
                              type="button"
                              onClick={() => {
                                setBcScope(scope);
                                setBcTargetId("");
                              }}
                              className={`h-9 border font-mono text-[11px] font-bold tracking-wider cursor-pointer ${
                                bcScope === scope
                                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                                  : "border-slate-800 bg-black/50 text-slate-400 hover:text-white"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {bcScope === "class" && (
                        <div>
                          <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                            SELECT TARGET CLASS
                          </label>
                          <select
                            value={bcTargetId}
                            onChange={(e) => setBcTargetId(e.target.value)}
                            className="h-10 w-full border border-slate-800 bg-black px-3 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                          >
                            <option value="">-- Pilih Kelas --</option>
                            {classes.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} · {c.name} ({c.memberCount} anggota)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {bcScope === "user" && (
                        <div>
                          <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                            SELECT TARGET USER
                          </label>
                          <select
                            value={bcTargetId}
                            onChange={(e) => setBcTargetId(e.target.value)}
                            className="h-10 w-full border border-slate-800 bg-black px-3 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                          >
                            <option value="">-- Pilih User --</option>
                            {users.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.fullName} ({u.email}) · {u.stats.pushDevices}{" "}
                                device
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                          NOTIFICATION TITLE (MAX 120)
                        </label>
                        <input
                          type="text"
                          maxLength={120}
                          value={bcTitle}
                          onChange={(e) => setBcTitle(e.target.value)}
                          placeholder="Contoh: Update Jadwalin v1.5 · Pengumuman Pameran"
                          className="h-10 w-full border border-slate-800 bg-black/70 px-3 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                          MESSAGE BODY (MAX 260)
                        </label>
                        <textarea
                          rows={3}
                          maxLength={260}
                          value={bcBody}
                          onChange={(e) => setBcBody(e.target.value)}
                          placeholder="Tulis isi pesan notifikasi yang akan muncul di HP mahasiswa..."
                          className="w-full border border-slate-800 bg-black/70 px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                          CLICK TARGET PATH
                        </label>
                        <input
                          type="text"
                          value={bcUrl}
                          onChange={(e) => setBcUrl(e.target.value)}
                          placeholder="/"
                          className="h-9 w-full border border-slate-800 bg-black/70 px-3 font-mono text-xs text-cyan-300 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        className="inline-flex h-10 w-full items-center justify-center gap-2 border border-cyan-400/70 bg-cyan-500/20 font-mono text-xs font-bold uppercase tracking-[0.16em] text-cyan-200 hover:bg-cyan-500 hover:text-black transition-colors cursor-pointer"
                      >
                        <Send size={14} />
                        INITIATE PUSH BLAST (REQUIRES ADMIN PIN)
                      </button>
                    </form>

                    {/* Live Preview & Delivery Telemetry */}
                    <div className="space-y-4 lg:col-span-2">
                      <div className={`${PANEL} p-4 space-y-3`}>
                        <p className={LABEL}>DEVICE NOTIFICATION PREVIEW</p>
                        <div className="rounded-xl border border-slate-700/80 bg-[#11161F] p-3.5 shadow-lg">
                          <div className="flex items-start gap-3">
                            <img
                              src="/icon-192.png?v=3"
                              alt="Jadwalin"
                              className="size-10 rounded-lg shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-white truncate">
                                  {bcTitle.trim() || "Judul Notifikasi Jadwalin"}
                                </span>
                                <span className="font-mono text-[10px] text-slate-500">
                                  now
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-slate-300 leading-relaxed break-words">
                                {bcBody.trim() ||
                                  "Isi pesan notifikasi akan tampil di layar kunci HP mahasiswa seperti ini."}
                              </p>
                            </div>
                          </div>
                        </div>
                        <p className="font-mono text-[11px] text-slate-500">
                          ACTIVE DEVICES ONLINE:{" "}
                          <span className="text-emerald-400 font-bold">
                            {overview?.metrics.totalPushDevices ?? 0}
                          </span>
                        </p>
                      </div>

                      {bcResult && (
                        <div className={`${PANEL} p-4 space-y-2`}>
                          <p className={LABEL}>LAST DISPATCH TELEMETRY</p>
                          <pre className="max-h-56 overflow-auto border border-slate-800 bg-black/80 p-3 font-mono text-[11px] text-cyan-300">
                            {JSON.stringify(bcResult, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== 04. KILL-SWITCH ==================== */}
              {tab === "killswitch" && (
                <div className="space-y-4">
                  <div>
                    <p className={LABEL}>MODULE 04 // EMERGENCY CONTROLS</p>
                    <h1 className="mt-1 font-mono text-xl font-bold tracking-wide text-white">
                      GLOBAL SYSTEM KILL-SWITCHES
                    </h1>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {/* Maintenance Mode */}
                    <div
                      className={`border p-4 space-y-3 ${
                        draftSettings.maintenance_mode
                          ? "border-red-500/60 bg-red-950/25"
                          : "border-cyan-500/20 bg-[#060B12]/90"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-xs font-bold tracking-wider text-red-300">
                            MAINTENANCE MODE
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            Mengunci layar utama aplikasi mahasiswa dengan pesan
                            pemeliharaan. Akun Operator tetap bisa masuk.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSettings((s) => ({
                              ...s,
                              maintenance_mode: !s.maintenance_mode,
                            }))
                          }
                          className={`h-8 min-w-20 border font-mono text-[11px] font-bold cursor-pointer ${
                            draftSettings.maintenance_mode
                              ? "border-red-400 bg-red-600 text-white"
                              : "border-slate-700 bg-black text-slate-400"
                          }`}
                        >
                          {draftSettings.maintenance_mode ? "LOCKED" : "OFF"}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={draftSettings.maintenance_message}
                        onChange={(e) =>
                          setDraftSettings((s) => ({
                            ...s,
                            maintenance_message: e.target.value,
                          }))
                        }
                        placeholder="Pesan kustom saat maintenance (opsional)..."
                        className="h-9 w-full border border-slate-800 bg-black/70 px-3 text-xs text-white placeholder:text-slate-600 focus:border-red-400 focus:outline-none"
                      />
                    </div>

                    {/* Global Switches */}
                    {(
                      [
                        {
                          key: "ai_global_enabled" as const,
                          title: "ALIN AI ENGINE (GEMINI)",
                          desc: "Menonaktifkan seluruh permintaan /api/alin dan balasan AI WhatsApp jika kuota menipis atau terjadi lonjakan.",
                        },
                        {
                          key: "wa_global_enabled" as const,
                          title: "WHATSAPP BOT & REMINDER (FONNTE)",
                          desc: "Mematikan uji kirim WA, webhook 2-arah Alin WA, dan cron pengingat WhatsApp secara global.",
                        },
                        {
                          key: "push_global_enabled" as const,
                          title: "SCHEDULED WEB PUSH CRON",
                          desc: "Mematikan pengiriman otomatis notifikasi deadline & ujian Web Push dari cron 30 menit.",
                        },
                      ] as const
                    ).map((sw) => {
                      const active = draftSettings[sw.key];
                      return (
                        <div
                          key={sw.key}
                          className={`border p-4 flex items-start justify-between gap-3 ${
                            active
                              ? "border-cyan-500/20 bg-[#060B12]/90"
                              : "border-amber-500/50 bg-amber-950/20"
                          }`}
                        >
                          <div>
                            <p className="font-mono text-xs font-bold tracking-wider text-white">
                              {sw.title}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {sw.desc}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftSettings((s) => ({
                                ...s,
                                [sw.key]: !s[sw.key],
                              }))
                            }
                            className={`h-8 min-w-20 shrink-0 border font-mono text-[11px] font-bold cursor-pointer ${
                              active
                                ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                                : "border-red-500/60 bg-red-600/25 text-red-300"
                            }`}
                          >
                            {active ? "ONLINE" : "KILLED"}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      className="inline-flex h-10 items-center gap-2 border border-amber-400/70 bg-amber-500/20 px-5 font-mono text-xs font-bold uppercase tracking-[0.16em] text-amber-200 hover:bg-amber-400 hover:text-black transition-colors cursor-pointer"
                    >
                      <KeyRound size={14} />
                      COMMIT SYSTEM CONTROLS (REQUIRES PIN)
                    </button>
                  </div>
                </div>
              )}

              {/* ==================== 05. CLASSES & FEEDBACK ==================== */}
              {tab === "classes" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className={LABEL}>MODULE 05 // DATA &amp; USER FEEDBACK</p>
                      <h1 className="mt-1 font-mono text-xl font-bold tracking-wide text-white">
                        CLASSES REGISTRY &amp; FEEDBACK INBOX
                      </h1>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setClassesSubTab("classes")}
                        className={`h-8 border px-3 font-mono text-xs font-bold cursor-pointer ${
                          classesSubTab === "classes"
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                            : "border-slate-800 bg-black text-slate-400"
                        }`}
                      >
                        CLASSES ({classes.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setClassesSubTab("feedback")}
                        className={`h-8 border px-3 font-mono text-xs font-bold cursor-pointer ${
                          classesSubTab === "feedback"
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                            : "border-slate-800 bg-black text-slate-400"
                        }`}
                      >
                        FEEDBACK ({feedback.length})
                      </button>
                    </div>
                  </div>

                  {classesSubTab === "classes" ? (
                    <div className="space-y-2.5">
                      {classes.length === 0 ? (
                        <div
                          className={`${PANEL} p-8 text-center font-mono text-xs text-slate-500`}
                        >
                          NO CLASSES REGISTERED YET.
                        </div>
                      ) : (
                        classes.map((cls) => (
                          <div
                            key={cls.id}
                            className={`${PANEL} p-3.5 flex flex-wrap items-center justify-between gap-3`}
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 font-mono text-xs font-bold text-cyan-300">
                                  {cls.code}
                                </span>
                                <span className="font-semibold text-sm text-white">
                                  {cls.name}
                                </span>
                              </div>
                              <p className="font-mono text-[11px] text-slate-400">
                                CREATOR: {cls.creatorName} · MEMBERS:{" "}
                                <b className="text-white">{cls.memberCount}</b> (
                                {cls.adminCount} admin) · TASKS:{" "}
                                <b className="text-white">{cls.taskCount}</b> ·
                                ANNOUNCE:{" "}
                                <b className="text-white">
                                  {cls.announcementCount}
                                </b>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => triggerDeleteClass(cls)}
                              className="inline-flex h-8 items-center gap-1.5 border border-red-500/50 bg-red-500/10 px-3 font-mono text-[11px] font-bold text-red-300 hover:bg-red-600 hover:text-white cursor-pointer"
                            >
                              <Trash2 size={12} />
                              PURGE
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {feedback.length === 0 ? (
                        <div
                          className={`${PANEL} p-8 text-center font-mono text-xs text-slate-500`}
                        >
                          FEEDBACK INBOX IS EMPTY.
                        </div>
                      ) : (
                        feedback.map((fb) => (
                          <div key={fb.id} className={`${PANEL} p-4 space-y-2`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-0.5 text-amber-400">
                                  {Array.from({ length: 5 }).map((_, i) => (
                                    <Star
                                      key={i}
                                      size={12}
                                      className={
                                        i < fb.rating
                                          ? "fill-amber-400 text-amber-400"
                                          : "text-slate-700"
                                      }
                                    />
                                  ))}
                                </span>
                                <span className="border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-cyan-300">
                                  {fb.category}
                                </span>
                                <span className="font-mono text-[11px] text-slate-400">
                                  {fb.userName} ({fb.userEmail})
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] text-slate-500">
                                  {formatTs(fb.createdAt)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteFeedback(fb.id)}
                                  className="grid size-7 place-items-center border border-slate-800 text-slate-400 hover:border-red-500/50 hover:text-red-400 cursor-pointer"
                                  title="Hapus feedback"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                            <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                              {fb.message}
                            </p>
                            {fb.attachmentName && (
                              <p className="font-mono text-[10px] text-slate-500">
                                ATTACHMENT: {fb.attachmentName}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ==================== 06. AUDIT LOG ==================== */}
              {tab === "logs" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className={LABEL}>MODULE 06 // IMMUTABLE TRACE</p>
                      <h1 className="mt-1 font-mono text-xl font-bold tracking-wide text-white">
                        LIVE ADMIN AUDIT TERMINAL
                      </h1>
                    </div>
                    <div className="relative w-full sm:w-72">
                      <Search
                        size={13}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        type="text"
                        value={logSearch}
                        onChange={(e) => setLogSearch(e.target.value)}
                        placeholder="Filter action / target / payload..."
                        className="h-9 w-full border border-slate-800 bg-black pl-8 pr-3 font-mono text-xs text-cyan-200 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="border border-cyan-500/25 bg-black/85 p-3 font-mono text-xs">
                    <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2 text-[10px] text-slate-500">
                      <span>root@jadwalin-ops:~# tail -n 120 /var/log/admin_logs</span>
                      <span>{filteredLogs.length} EVENTS</span>
                    </div>

                    {filteredLogs.length === 0 ? (
                      <p className="py-8 text-center text-slate-600">
                        [ EMPTY STREAM — NO AUDIT EVENTS RECORDED YET ]
                      </p>
                    ) : (
                      <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-900">
                        {filteredLogs.map((entry) => {
                          const isDanger =
                            entry.action.includes("kill") ||
                            entry.action.includes("ban") ||
                            entry.action.includes("delete") ||
                            entry.action.includes("failed");
                          return (
                            <div
                              key={entry.id}
                              className="py-2.5 flex flex-col gap-1 hover:bg-cyan-500/[0.03] px-1.5"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-slate-500 text-[11px]">
                                  [{formatTs(entry.created_at)}]
                                </span>
                                <span
                                  className={`font-bold uppercase ${
                                    isDanger ? "text-red-400" : "text-cyan-300"
                                  }`}
                                >
                                  {entry.action}
                                </span>
                                {entry.target_type && (
                                  <span className="text-slate-400">
                                    :: {entry.target_type}
                                    {entry.target_id
                                      ? `(${entry.target_id})`
                                      : ""}
                                  </span>
                                )}
                              </div>
                              {entry.details &&
                                Object.keys(entry.details).length > 0 && (
                                  <div className="pl-2 text-[11px] text-emerald-300/80 break-all">
                                    &gt; {JSON.stringify(entry.details)}
                                  </div>
                                )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* User Limits Modal */}
      {editingLimitUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md border border-cyan-500/50 bg-[#060A10] p-5 font-mono text-slate-100 shadow-[0_0_40px_rgba(6,182,212,0.18)]">
            <span className="pointer-events-none absolute -top-px -left-px h-3 w-3 border-t-2 border-l-2 border-cyan-400" />
            <span className="pointer-events-none absolute -bottom-px -right-px h-3 w-3 border-b-2 border-r-2 border-cyan-400" />

            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <p className="text-[10px] tracking-[0.18em] text-cyan-400">
                  QUOTA &amp; FEATURE RESTRICTIONS
                </p>
                <h3 className="mt-0.5 text-sm font-bold text-white">
                  {editingLimitUser.fullName} ({editingLimitUser.email})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingLimitUser(null)}
                className="grid size-7 place-items-center border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <form onSubmit={handleSaveLimits} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                  ALIN AI DAILY LIMIT (KOSONG = DEFAULT, 0 = BLOKIR AI)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={limitAiInput}
                  onChange={(e) => setLimitAiInput(e.target.value)}
                  placeholder="Default (tanpa batas harian khusus)"
                  className="h-10 w-full border border-slate-800 bg-black px-3 text-xs text-cyan-300 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <label className="flex items-center justify-between border border-slate-800 bg-black/50 px-3 py-2.5 cursor-pointer">
                <span className="text-xs text-slate-200">
                  MUTE WHATSAPP (BLOKIR WA REMINDER &amp; WEBHOOK)
                </span>
                <input
                  type="checkbox"
                  checked={limitWaDisabled}
                  onChange={(e) => setLimitWaDisabled(e.target.checked)}
                  className="size-4 accent-cyan-400"
                />
              </label>

              <label className="flex items-center justify-between border border-slate-800 bg-black/50 px-3 py-2.5 cursor-pointer">
                <span className="text-xs text-slate-200">
                  MUTE WEB PUSH (BLOKIR PUSH CRON &amp; BROADCAST)
                </span>
                <input
                  type="checkbox"
                  checked={limitPushDisabled}
                  onChange={(e) => setLimitPushDisabled(e.target.checked)}
                  className="size-4 accent-cyan-400"
                />
              </label>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.16em] text-slate-400 mb-1.5">
                  INTERNAL OPERATOR NOTES
                </label>
                <textarea
                  rows={2}
                  value={limitNotes}
                  onChange={(e) => setLimitNotes(e.target.value)}
                  placeholder="Catatan internal (tidak terlihat oleh user)..."
                  className="w-full border border-slate-800 bg-black px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none font-sans"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingLimitUser(null)}
                  className="h-9 border border-slate-800 px-3.5 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={savingLimits}
                  className="inline-flex h-9 items-center gap-2 border border-cyan-400/60 bg-cyan-500 px-4 text-xs font-bold text-black hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
                >
                  {savingLimits && <Loader2 size={13} className="animate-spin" />}
                  SAVE LIMITS
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin PIN Gate Modal */}
      <PinModal
        challenge={pinChallenge}
        onClose={() => setPinChallenge(null)}
      />
    </div>
  );
}
