"use client";

import React, { useState } from "react";
import { useApp } from "@/context/AppContext";
import { WEEKDAYS } from "@/lib/dateUtils";
import { getDayLabel, getScheduleTypeLabel, tr } from "@/lib/i18n";
import { agendaId, clashes, dayName, isDate } from "@/lib/schedule";
import type { AcademicEvent, DayName, ExamType, ScheduleItem } from "@/types/jadwalin";

export type ScheduleDraft = {
  day?: DayName;
  date?: string;
  endDate?: string;
  exam?: ExamType;
  course: string;
  startTime?: string;
  endTime?: string;
  room?: string;
  type: ScheduleItem["type"] | "Akademik";
  classCode?: string;
};
const kinds = ["Kuliah", "Praktikum", "Kegiatan", "UTS", "UAS", "Susulan", "Akademik"] as const;
const exams = ["UTS", "UAS", "Susulan"];
const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
const clean = (s?: string) => (typeof s === "string" ? s.trim() : "");

export function ScheduleReview({ rows, done }: { rows: ScheduleDraft[]; done: (n: number) => void }) {
  const { language, academicData, updateAcademicData } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const [drafts, setDrafts] = useState(() =>
    rows.filter(Boolean).map((r, i) => {
      const kind = r.exam || r.type;
      return {
        id: i,
        kind: kinds.includes(kind) ? kind : ("Kuliah" as const),
        course: clean(r.course),
        day: r.day,
        once: !!r.date || !!r.exam || !r.day,
        date: clean(r.date),
        endDate: clean(r.endDate) || clean(r.date),
        startTime: clean(r.startTime),
        endTime: clean(r.endTime),
        room: clean(r.room),
        classCode: clean(r.classCode),
      };
    }),
  );
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  function update(list: typeof drafts) {
    setDrafts(list);
    setError("");
    setConfirmed(false);
  }
  function save(e: React.FormEvent) {
    e.preventDefault();
    const schedules: ScheduleItem[] = [];
    const events: AcademicEvent[] = [];
    let overlap = false;
    for (const [i, d] of drafts.entries()) {
      const invalid = () => setError(t("Periksa baris ", "Check row ") + (i + 1));
      const course = d.course.trim();
      if (!course) return invalid();
      const id = agendaId();
      if (d.kind === "Akademik") {
        if (!isDate(d.date) || !isDate(d.endDate) || d.endDate < d.date) return invalid();
        if (
          [...academicData.events, ...events].some(
            (v) => v.title === course && v.startDate === d.date && v.endDate === d.endDate,
          )
        )
          continue;
        events.push({ id, title: course, startDate: d.date, endDate: d.endDate, category: "academic" });
        continue;
      }
      const exam = exams.includes(d.kind) ? (d.kind as ExamType) : undefined;
      const single = !!exam || d.once;
      if (single ? !isDate(d.date) : !d.day || !WEEKDAYS.includes(d.day)) return invalid();
      if (!clock.test(d.startTime) || !clock.test(d.endTime) || d.startTime >= d.endTime) return invalid();
      const item: ScheduleItem = {
        id,
        course,
        exam,
        type: exam ? "Kegiatan" : (d.kind as ScheduleItem["type"]),
        day: single ? dayName(d.date) : d.day!,
        date: single ? d.date : undefined,
        startTime: d.startTime,
        endTime: d.endTime,
        room: d.room,
        classCode: d.classCode,
      };
      const known = [...academicData.schedules, ...schedules];
      if (
        known.some(
          (v) =>
            v.course === course &&
            v.date === item.date &&
            v.day === item.day &&
            v.exam === exam &&
            v.startTime === item.startTime &&
            v.endTime === item.endTime,
        )
      )
        continue;
      if (known.some((v) => clashes(item, v))) overlap = true;
      schedules.push(item);
    }
    if (!schedules.length && !events.length)
      return setError(t("Semua agenda sudah ada.", "All entries already exist."));
    if (overlap && !confirmed) {
      setConfirmed(true);
      return setError(
        t(
          "Ada jam yang bentrok. Periksa jadwal sebelum melanjutkan.",
          "Some times overlap. Check the schedule before continuing.",
        ),
      );
    }
    updateAcademicData((prev) => ({
      ...prev,
      schedules: [...prev.schedules, ...schedules],
      events: [...prev.events, ...events],
    }));
    done(schedules.length + events.length);
  }
  return (
    <form
      onSubmit={save}
      className="space-y-3 rounded-2xl bg-white p-3 text-xs dark:bg-zinc-900 [&_input]:w-full [&_input]:min-w-0 [&_input]:rounded-lg [&_input]:bg-slate-100 [&_input]:p-2 dark:[&_input]:bg-zinc-800 [&_select]:min-w-0 [&_select]:rounded-lg [&_select]:bg-slate-100 [&_select]:p-2 dark:[&_select]:bg-zinc-800"
    >
      <h3 className="font-bold">
        {t("Periksa jadwal", "Review schedule")} ({drafts.length})
      </h3>
      {drafts.map((d, i) => {
        const patch = (fields: Partial<typeof d>) =>
          update(drafts.map((v) => (v.id === d.id ? { ...v, ...fields } : v)));
        const academic = d.kind === "Akademik",
          exam = exams.includes(d.kind);
        return (
          <fieldset
            key={d.id}
            className="min-w-0 space-y-2 border-t border-slate-200 pt-2 dark:border-zinc-700"
          >
            <div className="flex items-center justify-between">
              <strong>#{i + 1}</strong>
              <button
                type="button"
                className="p-2 text-red-600 dark:text-red-400"
                onClick={() => update(drafts.filter((v) => v.id !== d.id))}
              >
                {t("Hapus", "Remove")}
              </button>
            </div>
            <input
              required
              aria-label={t("Nama", "Name")}
              placeholder={t("Nama", "Name")}
              value={d.course}
              onChange={(e) => patch({ course: e.target.value })}
            />
            <div className="flex gap-2">
              <select
                aria-label={t("Jenis", "Type")}
                value={d.kind}
                onChange={(e) => patch({ kind: e.target.value as typeof d.kind })}
              >
                {kinds.map((v) => (
                  <option key={v} value={v}>
                    {v === "Akademik"
                      ? t(v, "Academic")
                      : exams.includes(v)
                        ? v
                        : getScheduleTypeLabel(v as ScheduleItem["type"], language)}
                  </option>
                ))}
              </select>
              {!academic && !exam && (
                <select
                  aria-label={t("Ulangi", "Repeat")}
                  value={d.once ? "once" : "weekly"}
                  onChange={(e) => patch({ once: e.target.value === "once" })}
                >
                  <option value="weekly">{t("Mingguan", "Weekly")}</option>
                  <option value="once">{t("Sekali", "Once")}</option>
                </select>
              )}
            </div>
            {academic || exam || d.once ? (
              <input
                aria-label={t("Tanggal", "Date")}
                type="date"
                required
                value={d.date}
                onChange={(e) => patch({ date: e.target.value })}
              />
            ) : (
              <select
                required
                aria-label={t("Hari", "Weekday")}
                value={d.day || ""}
                onChange={(e) => patch({ day: e.target.value as DayName })}
              >
                <option value="">{t("Hari", "Weekday")}</option>
                {WEEKDAYS.map((v) => (
                  <option key={v} value={v}>
                    {getDayLabel(v, language)}
                  </option>
                ))}
              </select>
            )}
            {academic ? (
              <label className="block">
                {t("Sampai dengan", "Through")}
                <input
                  required
                  type="date"
                  min={d.date}
                  value={d.endDate}
                  onChange={(e) => patch({ endDate: e.target.value })}
                />
              </label>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    aria-label={t("Mulai", "Start")}
                    type="time"
                    required
                    value={d.startTime}
                    onChange={(e) => patch({ startTime: e.target.value })}
                  />
                  <input
                    aria-label={t("Selesai", "End")}
                    type="time"
                    required
                    value={d.endTime}
                    onChange={(e) => patch({ endTime: e.target.value })}
                  />
                </div>
                <input
                  aria-label={t("Ruang", "Room")}
                  placeholder={t("Ruang", "Room")}
                  value={d.room}
                  onChange={(e) => patch({ room: e.target.value })}
                />
                <input
                  aria-label={t("Kode kelas", "Class code")}
                  placeholder={t("Kode kelas", "Class code")}
                  value={d.classCode}
                  onChange={(e) => patch({ classCode: e.target.value })}
                />
              </>
            )}
          </fieldset>
        );
      })}
      {error && (
        <p role="alert" className="text-amber-800 dark:text-amber-300">
          {error}
        </p>
      )}
      {!!drafts.length && (
        <button className="w-full rounded-lg bg-teal-brand py-3 font-bold text-white">
          {confirmed ? t("Tetap simpan", "Save anyway") : t("Simpan ke Jadwal", "Save to Schedule")}
        </button>
      )}
      <button type="button" className="w-full py-2" onClick={() => done(0)}>
        {t("Batalkan", "Discard")}
      </button>
    </form>
  );
}
