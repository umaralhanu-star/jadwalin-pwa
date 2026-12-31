"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Check, Clock3, ExternalLink, LockKeyhole, Pencil, Plus, Trash2, X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useBackHandler } from "@/lib/backNavigation";
import { formatDeadlineRelative, getStatusLabel } from "@/lib/dateUtils";
import { tr } from "@/lib/i18n";
import { SPRING_MODAL } from "@/lib/motion";
import { playSound } from "@/lib/sound";
import type { Language, TaskItem, TaskStatus } from "@/types/jadwalin";
import { TaskForm } from "../tabs/TaskForm";
import styles from "./TaskDetails.module.css";

type Undo = { id: string; previous: TaskStatus };
type Props = {
  taskId: string | null;
  onClose: () => void;
  externalUndo?: Undo | null;
  onClearExternalUndo?: () => void;
};
const muted = "text-slate-600 dark:text-zinc-400";
const accent = "text-teal-brand dark:text-teal-400";
const iconButton = "press-icon grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-slate-100 dark:bg-zinc-800";

function countdown(delta: number, language: Language) {
  const duration = Math.ceil(Math.abs(delta) / 60000);
  const days = Math.floor(duration / 1440);
  const hours = Math.floor(duration / 60) % 24;
  const mins = duration % 60;
  const units = [
    days && tr(language, `${days} hari`, `${days}d`),
    days < 3 && hours && tr(language, `${hours} jam`, `${hours}h`),
    !days && mins && tr(language, `${mins} menit`, `${mins}m`),
  ].filter(Boolean).join(" ");
  if (!duration) return tr(language, "Jatuh tempo sekarang", "Due now");
  return delta < 0
    ? tr(language, `Terlambat ${units}`, `${units} overdue`)
    : tr(language, `Tersisa ${units}`, `${units} left`);
}

function DueTime({ task }: { task: TaskItem }) {
  const { language, timeFormat } = useApp();
  const [now, setNow] = useState(Date.now);
  const due = new Date(task.deadline);
  const delta = due.getTime() - now;
  const done = task.status === "selesai";
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  if (!Number.isFinite(delta)) return <p>{tr(language, "Tenggat tidak valid", "Invalid deadline")}</p>;
  const date = due.toLocaleDateString(language === "en" ? "en-US" : "id-ID", {
    day: "numeric", month: "long", year: "numeric",
  });
  const { timeText } = formatDeadlineRelative(task.deadline, timeFormat, language);
  return (
    <div className="flex items-start gap-2.5">
      <Clock3 size={17} className={`mt-0.5 shrink-0 ${muted}`} />
      <div>
        <time dateTime={task.deadline} className="text-sm font-semibold">{date} · {timeText}</time>
        <p className={`mt-1 text-[13px] font-semibold ${done ? accent : delta < 86400000 ? "text-red-700 dark:text-red-400" : accent}`}>
          {done ? tr(language, "Tugas telah diselesaikan", "Task completed") : countdown(delta, language)}
        </p>
      </div>
    </div>
  );
}

export function TaskDetails({
  taskId,
  onClose,
  externalUndo,
  onClearExternalUndo,
}: Props) {
  const { academicData, language, updateTaskStatus } = useApp();
  const [undo, setUndo] = useState<Undo | null>(null);
  const activeUndo = undo || externalUndo || null;
  const task = academicData.tasks.find(item => item.id === taskId);

  useEffect(() => {
    if (!activeUndo) return;
    const timer = window.setTimeout(() => {
      setUndo(null);
      onClearExternalUndo?.();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [activeUndo, onClearExternalUndo]);

  if (task) return (
    <TaskDialog key={task.id} task={task} onClose={onClose}
      onComplete={previous => {
        onClearExternalUndo?.();
        setUndo({ id: task.id, previous });
        onClose();
      }} />
  );
  if (!activeUndo || !academicData.tasks.some(item => item.id === activeUndo.id && item.status === "selesai")) return null;

  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={SPRING_MODAL}
      className="origin-bottom fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-[65] flex w-[calc(100%-40px)] max-w-[390px] -translate-x-1/2 items-center gap-2 rounded-2xl bg-zinc-900 px-4 py-1 text-sm font-semibold text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-950"
    >
      <Check size={18} className="text-teal-400 dark:text-teal-700" />
      {tr(language, "Tugas selesai!", "Task completed!")}
      <button
        type="button"
        className="press-btn ml-auto min-h-11 cursor-pointer text-teal-300 dark:text-teal-800"
        onClick={() => {
          playSound("soft");
          updateTaskStatus(activeUndo.id, activeUndo.previous);
          setUndo(null);
          onClearExternalUndo?.();
        }}
      >
        {tr(language, "Urungkan", "Undo")}
      </button>
    </motion.div>
  );
}

type EditMode = "all" | "description" | "notes";

function TaskDialog({ task, onClose, onComplete }: {
  task: TaskItem; onClose: () => void; onComplete: (previous: TaskStatus) => void;
}) {
  const { language, updateTask, deleteTask, updateTaskStatus } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<EditMode | null>(null);
  const [confirmation, setConfirmation] = useState<"discard" | "delete" | null>(null);
  const [previous, setPrevious] = useState<TaskStatus | null>(null);
  const completing = previous !== null;

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const old = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      el.close();
      document.documentElement.style.overflow = old;
    };
  }, []);

  useEffect(() => {
    if (previous === null) return;
    const timer = window.setTimeout(() => onComplete(previous), 500);
    return () => window.clearTimeout(timer);
  }, [previous, onComplete]);

  function dismiss() {
    if (previous !== null) return onComplete(previous);
    if (confirmation) return setConfirmation(null);
    if (!editing) return onClose();
    const fields = dialog.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("form input, form textarea");
    if (fields && Array.from(fields).some(field => field.value !== field.defaultValue)) {
      setConfirmation("discard");
    } else {
      setEditing(null);
    }
  }
  useBackHandler(true, dismiss, 150);

  function changeStatus(status: TaskStatus) {
    if (completing || status === task.status) return;
    if (status === "selesai") setPrevious(task.status);
    updateTaskStatus(task.id, status);
  }

  return (
    <dialog ref={dialog} aria-labelledby="task-heading"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
      className={`${styles.dialog} m-auto max-h-[80dvh] w-[calc(100%-40px)] max-w-[390px] overflow-hidden rounded-3xl bg-white p-0 text-slate-900 shadow-2xl dark:bg-[#18181B] dark:text-zinc-50`}>
      <div className="flex max-h-[80dvh] flex-col overflow-y-auto overscroll-contain p-5 [overflow-wrap:anywhere]">
        <div className="mb-4 flex shrink-0 items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`text-xs font-bold ${accent}`}>{task.sourceClassCode || t("Tugas pribadi", "Personal task")}</p>
            <h2 id="task-heading" className="mt-2 text-[21px] font-bold leading-tight tracking-tight">
              {editing ? t("Edit tugas", "Edit task") : task.title}
            </h2>
            {!editing && <p className={`mt-1 text-[13px] ${muted}`}>{task.course}</p>}
          </div>
          <button onClick={dismiss} aria-label={t("Tutup", "Close")}
            className={`-mr-2 -mt-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-zinc-500/10 ${muted}`}>
            <X size={19} />
          </button>
        </div>
        {confirmation && (
          <div role="alert" className="space-y-4">
            <p className="text-sm">{confirmation === "delete"
              ? t("Hapus tugas ini dari daftar pribadimu?", "Delete this task from your own list?")
              : t("Buang perubahan yang belum disimpan?", "Discard unsaved changes?")}</p>
            <div className="flex gap-2 text-sm font-semibold">
              <button className="min-h-11 flex-1 cursor-pointer rounded-xl bg-slate-100 px-2 dark:bg-zinc-800"
                onClick={() => setConfirmation(null)}>
                {confirmation === "delete" ? t("Batal", "Cancel") : t("Lanjut edit", "Keep editing")}
              </button>
              <button className="min-h-11 flex-1 cursor-pointer rounded-xl bg-red-700 px-2 text-white"
                onClick={() => {
                  if (confirmation === "delete") { deleteTask(task.id); onClose(); }
                  else { setConfirmation(null); setEditing(null); }
                }}>
                {confirmation === "delete" ? t("Ya, hapus", "Delete") : t("Buang", "Discard")}
              </button>
            </div>
          </div>
        )}
        {editing ? (
          <div hidden={!!confirmation} className={`shrink-0 ${styles.content}`}>
            {task.sourceClassCode && <p className={`mb-3 text-xs ${muted}`}>{t("Perubahan ini hanya untuk akunmu.", "Edits apply only to your account.")}</p>}
            <TaskForm task={task} onCancel={dismiss} focusField={editing === "all" ? undefined : editing}
              onSave={fields => { updateTask(task.id, fields); setEditing(null); }} />
          </div>
        ) : !confirmation && (
          <div className={`${styles.content} flex min-h-0 flex-col gap-4`}>
            <div className="min-h-20 overflow-y-auto overscroll-contain border-b border-slate-200 pb-4 dark:border-white/10">
              <DueTime task={task} />
              <h3 className="mb-1.5 mt-4 text-sm font-bold">{t("Deskripsi tugas", "Task description")}</h3>
              {task.description ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-zinc-300">{task.description}</p>
              ) : (
                <button className={`cursor-pointer py-1 text-left text-sm font-medium ${accent}`}
                  onClick={() => setEditing("description")}>{t("Tambahkan deskripsi tugas", "Add task description")}</button>
              )}
              {task.notes ? (
                <div className="mt-4">
                  <h3 className="mb-1.5 flex items-center gap-1.5 text-sm font-bold">
                    <LockKeyhole size={14} /> {t("Catatan pribadi", "Private notes")}
                  </h3>
                  <p className={`whitespace-pre-wrap text-sm leading-relaxed ${muted}`}>{task.notes}</p>
                </div>
              ) : (
                <button onClick={() => setEditing("notes")}
                  className={`mt-2 flex min-h-9 cursor-pointer items-center gap-1 text-[13px] font-semibold ${accent}`}>
                  <Plus size={15} /> {t("Tambah catatan pribadi", "Add private note")}
                </button>
              )}
            </div>
            <div className="shrink-0">
              <h3 className="mb-2 text-sm font-bold">{t("Status pengerjaan", "Progress")}</h3>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-zinc-800">
                {(["belum_mulai", "dikerjakan", "selesai"] as const).map(status => (
                  <button key={status} disabled={completing} aria-pressed={task.status === status}
                    onClick={() => changeStatus(status)}
                    className={`flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-semibold transition-colors min-[375px]:text-xs ${task.status === status
                      ? "bg-teal-brand text-white" : muted}`}>
                    {status === "selesai" && task.status === status && <Check size={15} className={styles.check} />}
                    {getStatusLabel(status, language)}
                  </button>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <a href={task.elenaUrl || "https://elena.nurulfikri.ac.id"} target="_blank" rel="noopener noreferrer"
                  className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-brand px-2 text-center text-sm font-semibold text-white hover:bg-teal-dark">
                  <ExternalLink size={16} /> {t("Buka di Elena", "Open in Elena")}
                </a>
                <button disabled={completing} onClick={() => setEditing("all")} aria-label={t("Edit tugas", "Edit task")} className={iconButton}><Pencil size={17} /></button>
                <button disabled={completing} onClick={() => setConfirmation("delete")} aria-label={t("Hapus tugas", "Delete task")}
                  className={`${iconButton} text-red-700 dark:text-red-400`}><Trash2 size={17} /></button>
              </div>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
