"use client";

import React, { useState } from "react";
import { useApp } from "@/context/AppContext";
import { toLocalDatetimeInput } from "@/lib/dateUtils";
import { tr } from "@/lib/i18n";
import type { TaskItem } from "@/types/jadwalin";

type TaskFields = Pick<TaskItem, "title" | "course" | "deadline" | "elenaUrl" | "description" | "notes">;

interface TaskFormProps {
  task?: TaskItem;
  onSave: (fields: TaskFields) => void;
  focusField?: "description" | "notes";
  onCancel?: () => void;
}

function defaultDeadline() {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  date.setHours(23, 59, 0, 0);
  return toLocalDatetimeInput(date);
}

const field = "mt-1.5 block w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-normal focus:border-teal-brand focus:outline-none dark:border-white/15 dark:bg-zinc-900 dark:[color-scheme:dark]";

export function TaskForm({ task, onSave, onCancel, focusField }: TaskFormProps) {
  const { language } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const [deadline] = useState(() => task ? toLocalDatetimeInput(task.deadline) : defaultDeadline());

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (key: string) => String(data.get(key) || "").trim();
    onSave({
      title: read("title"),
      course: read("course"),
      deadline: new Date(read("deadline")).toISOString(),
      elenaUrl: read("url") || "https://elena.nurulfikri.ac.id",
      description: read("description") || undefined,
      notes: read("notes") || undefined,
    });
  }

  return (
    <form onSubmit={submit} className="space-y-3.5 text-[13px] font-semibold">
      <label className="block">
        {t("Judul Tugas", "Task Title")}
        <input name="title" type="text" required pattern=".*\S.*" defaultValue={task?.title}
          placeholder={t("Mis. Makalah Analisis Regresi", "e.g. Regression Analysis Paper")} className={field} />
      </label>
      <label className="block">
        {t("Mata Kuliah", "Course")}
        <input name="course" type="text" required pattern=".*\S.*" defaultValue={task?.course}
          placeholder={t("Mis. Statistika", "e.g. Statistics")} className={field} />
      </label>
      <label className="block">
        {t("Deadline", "Due Date")}
        <input name="deadline" type="datetime-local" required defaultValue={deadline} className={field} />
      </label>
      <label className="block">
        {t("Deskripsi tugas", "Task description")}
        <textarea name="description" rows={4} defaultValue={task?.description} autoFocus={focusField === "description"}
          placeholder={t("Instruksi dan ketentuan pengumpulan", "Instructions and submission requirements")} className={field} />
      </label>
      <label className="block">
        {t("Tautan Elena / LMS (opsional)", "Elena / LMS Link (optional)")}
        <input name="url" type="url" defaultValue={task?.elenaUrl}
          placeholder="https://elena.nurulfikri.ac.id" className={field} />
      </label>
      <label className="block">
        {t("Catatan pribadi", "Private notes")}
        <textarea name="notes" rows={2} autoFocus={focusField === "notes"} defaultValue={task?.notes}
          placeholder={t("Hanya untukmu", "Only for you")} className={field} />
      </label>
      <div className="flex gap-2 pt-1">
        {onCancel && (
          <button type="button" onClick={onCancel}
            className="cursor-pointer rounded-xl border border-slate-200 px-4 py-3 dark:border-white/15">
            {t("Batal", "Cancel")}
          </button>
        )}
        <button type="submit" className="flex-1 cursor-pointer rounded-xl bg-teal-brand py-3 text-sm font-bold text-white hover:bg-teal-dark">
          {task ? t("Simpan Perubahan", "Save Changes") : t("Simpan Tugas", "Save Task")}
        </button>
      </div>
    </form>
  );
}

