"use client";

import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useBackHandler } from "@/lib/backNavigation";
import { formatClockTime, WEEKDAYS } from "@/lib/dateUtils";
import { getDayLabel, getScheduleTypeLabel, tr } from "@/lib/i18n";
import {
  agendaId,
  clashes,
  dayName,
  displayDate,
  localDate,
  revise,
  type Occurrence,
  type Scope,
} from "@/lib/schedule";
import type { AcademicEvent, AgendaCategory, Language, ScheduleItem } from "@/types/jadwalin";

export const accent = "text-teal-brand dark:text-teal-400";
export const muted = "text-slate-600 dark:text-zinc-400";
const primary = "min-h-11 flex-1 rounded-xl bg-teal-brand px-3 font-semibold text-white";
const secondary = "min-h-11 flex-1 rounded-xl bg-slate-100 px-3 font-semibold dark:bg-zinc-800";
const longDate = { weekday: "long", day: "numeric", month: "long", year: "numeric" } as const;
export function categories(lang: Language): Record<AgendaCategory, string> {
  return {
    academic: tr(lang, "Akademik", "Academic"),
    admin: tr(lang, "Administrasi", "Administration"),
    holiday: tr(lang, "Libur", "Holiday"),
    exam: tr(lang, "Ujian", "Exams"),
  };
}
function duration(s: ScheduleItem, lang: Language) {
  const minutes = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5));
  return minutes(s.endTime) - minutes(s.startTime) + tr(lang, " menit", " min");
}
export function Timeline({
  items,
  date,
  now,
  onOpen,
}: {
  items: ScheduleItem[];
  date: string;
  now: Date;
  onOpen: (o: Occurrence) => void;
}) {
  const { language, timeFormat } = useApp();
  const time = now.toTimeString().slice(0, 5);
  const today = localDate(now) === date;
  const nextId = today ? items.find((s) => s.startTime > time)?.id : undefined;
  return (
    <div>
      {items.map((s, i) => {
        const running = today && s.startTime <= time && s.endTime > time;
        const label = running
          ? tr(language, "Berlangsung", "In progress")
          : nextId === s.id
            ? tr(language, "Berikutnya", "Up next")
            : "";
        return (
          <button
            key={s.id}
            onClick={() => onOpen({ item: s, date })}
            className="group flex w-full cursor-pointer gap-3 py-3.5 text-left text-sm"
          >
            <span className={timeFormat === "12h" ? "w-[70px] shrink-0 text-xs" : "w-11 shrink-0"}>
              <span className="block font-semibold">{formatClockTime(s.startTime, timeFormat)}</span>
              <span className={"mt-1 block text-[12px] " + muted}>
                {formatClockTime(s.endTime, timeFormat)}
              </span>
            </span>
            <span aria-hidden className="relative w-2 shrink-0">
              {i < items.length - 1 && (
                <span className="absolute left-1 top-2 -bottom-9 w-px bg-slate-200 dark:bg-zinc-700" />
              )}
              <span
                className={
                  "absolute top-1.5 size-2 rounded-full " +
                  (label || s.exam ? "bg-teal-brand dark:bg-teal-400" : "bg-slate-300 dark:bg-zinc-600")
                }
              />
            </span>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <span className="block text-[15px] font-bold leading-5 group-hover:underline">
                {s.course}
              </span>
              <span className={"mt-1 block text-[13px] " + muted}>
                {[s.room, s.classCode, s.exam && duration(s, language)].filter(Boolean).join(" · ")}
              </span>
              {(s.exam || label) && (
                <span className={"mt-1 block text-xs font-semibold " + accent}>
                  {[s.exam, label].filter(Boolean).join(" · ")}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { language } = useApp();
  useBackHandler(true, onClose, 110);
  useEffect(() => {
    const dialog = ref.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-[400px] overflow-y-auto overscroll-contain rounded-3xl bg-white text-sm text-slate-900 shadow-xl backdrop:bg-black/50 dark:bg-zinc-900 dark:text-white"
    >
      <div className="space-y-4 p-5 [overflow-wrap:anywhere] [&_label]:block [&_label]:min-w-0 [&_label]:text-[13px] [&_label]:font-semibold [&_input:not([type=checkbox]),&_select,&_textarea]:mt-1.5 [&_input:not([type=checkbox]),&_select,&_textarea]:min-h-11 [&_input:not([type=checkbox]),&_select,&_textarea]:w-full [&_input:not([type=checkbox]),&_select,&_textarea]:min-w-0 [&_input:not([type=checkbox]),&_select,&_textarea]:rounded-xl [&_input:not([type=checkbox]),&_select,&_textarea]:bg-slate-100 [&_input:not([type=checkbox]),&_select]:px-3.5 [&_textarea]:px-3.5 [&_textarea]:py-2.5 [&_input:not([type=checkbox]),&_select,&_textarea]:font-normal dark:[&_input:not([type=checkbox]),&_select,&_textarea]:bg-zinc-800">
        <div className="flex items-start justify-between gap-2">
          <h2 className="pt-1 text-lg font-bold tracking-tight">{title}</h2>
          <button
            className="grid size-9 shrink-0 place-items-center rounded-full bg-slate-100 dark:bg-zinc-800"
            onClick={onClose}
            aria-label={tr(language, "Tutup", "Close")}
          >
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

type Mode = "view" | "edit" | "delete";
function Actions({
  mode,
  setMode,
  onClose,
  isNew,
}: {
  mode: Mode;
  setMode: (v: Mode) => void;
  onClose: () => void;
  isNew: boolean;
}) {
  const { language } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  if (mode === "view")
    return (
      <div className="flex gap-2">
        <button
          type="button"
          className={secondary + " text-red-600 dark:text-red-400"}
          onClick={() => setMode("delete")}
        >
          {t("Hapus", "Delete")}
        </button>
        <button type="button" className={primary} onClick={() => setMode("edit")}>
          {t("Ubah", "Edit")}
        </button>
      </div>
    );
  return (
    <div className="flex gap-2">
      <button type="button" className={secondary} onClick={() => (isNew ? onClose() : setMode("view"))}>
        {t("Batal", "Cancel")}
      </button>
      <button
        type="submit"
        className={
          mode === "delete"
            ? "min-h-11 flex-1 rounded-xl bg-red-700 px-2 font-semibold text-white"
            : primary
        }
      >
        {mode === "delete" ? t("Ya, hapus", "Delete") : t("Simpan", "Save")}
      </button>
    </div>
  );
}

export function ScheduleDialog({
  current,
  onClose,
  onSaved,
}: {
  current: Occurrence;
  onClose: () => void;
  onSaved?: (s: ScheduleItem) => void;
}) {
  const { language, timeFormat, academicData, updateAcademicData } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const { item, date } = current;
  const [mode, setMode] = useState<Mode>(item.id ? "view" : "edit");
  const [draft, setDraft] = useState(item);
  const [scope, setScope] = useState<Scope>("one");
  const [once, setOnce] = useState(Boolean(item.date));
  const [key, setKey] = useState(date);
  const [confirmed, setConfirmed] = useState(false);
  const single = item.id ? !!item.date || scope === "one" : once;
  const patch = (fields: Partial<ScheduleItem>) => {
    setDraft({ ...draft, ...fields });
    setConfirmed(false);
  };
  const candidate: ScheduleItem = {
    ...draft,
    course: draft.course.trim(),
    day: single ? dayName(key) : draft.day,
    date: single ? key : undefined,
    from: single ? undefined : scope === "future" && item.id ? date : item.from,
    until: single ? undefined : item.until,
  };
  const timeChanged =
    !item.id ||
    item.startTime !== draft.startTime ||
    item.endTime !== draft.endTime ||
    (single ? key !== date : draft.day !== item.day);
  const conflict =
    timeChanged &&
    (!single || key) &&
    academicData.schedules.find((s) => s.id !== item.id && clashes(candidate, s));
  const title =
    mode === "view"
      ? item.course
      : mode === "delete"
        ? t("Hapus jadwal ini?", "Delete this schedule?")
        : item.id
          ? t("Ubah jadwal", "Edit schedule")
          : item.exam
            ? t("Tambah ujian", "Add exam")
            : t("Tambah jadwal", "Add schedule");
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "view") return;
    if (
      mode === "edit" &&
      (!candidate.course || candidate.endTime <= candidate.startTime || (conflict && !confirmed))
    )
      return;
    const saved = { ...candidate, id: agendaId() };
    updateAcademicData((prev) => ({
      ...prev,
      schedules: item.id
        ? revise(prev.schedules, current, scope, mode === "delete" ? undefined : saved)
        : [...prev.schedules, saved],
    }));
    if (mode === "edit") onSaved?.(saved);
    onClose();
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <form key={mode} className="space-y-3.5" onSubmit={submit}>
        {mode === "view" && (
          <>
            <p className={"font-semibold " + accent}>
              {[
                item.exam || getScheduleTypeLabel(item.type, language),
                item.classCode,
                !item.date && t("Mingguan", "Weekly"),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p>
              {displayDate(date, language, longDate)}
              <br />
              {formatClockTime(item.startTime, timeFormat)} – {formatClockTime(item.endTime, timeFormat)} ·{" "}
              {duration(item, language)}
            </p>
            {(item.room || item.lecturer) && (
              <p>
                {item.room}
                {item.room && item.lecturer && <br />}
                {item.lecturer}
              </p>
            )}
            {item.notes && <p className="whitespace-pre-wrap">{item.notes}</p>}
            {item.link && /^https?:\/\//i.test(item.link) && (
              <a href={item.link} target="_blank" rel="noreferrer" className={accent + " underline"}>
                {t("Buka tautan", "Open link")}
              </a>
            )}
          </>
        )}
        {mode === "delete" && (
          <p>
            {item.course} · {displayDate(date, language, longDate)}
          </p>
        )}
        {mode !== "view" && item.id && !item.date && (
          <label>
            {t("Berlaku untuk", "Apply to")}
            <select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value as Scope);
                setConfirmed(false);
              }}
            >
              <option value="one">{t("Pertemuan ini", "This meeting")}</option>
              <option value="future">{t("Ini dan berikutnya", "This and future meetings")}</option>
              <option value="all">{t("Semua pertemuan", "All meetings")}</option>
            </select>
          </label>
        )}
        {mode === "edit" && (
          <>
            <label>
              {t("Nama mata kuliah atau kegiatan", "Course or activity")}
              <input
                required
                pattern=".*\S.*"
                value={draft.course}
                onChange={(e) => patch({ course: e.target.value })}
              />
            </label>
            <div
              className={
                !item.exam && (!item.id || Boolean(item.date))
                  ? "grid grid-cols-2 gap-3"
                  : ""
              }
            >
              <label>
                {t("Jenis", "Type")}
                <select
                  value={draft.exam || draft.type}
                  onChange={(e) =>
                    patch(
                      item.exam
                        ? { exam: e.target.value as ScheduleItem["exam"] }
                        : { type: e.target.value as ScheduleItem["type"] },
                    )
                  }
                >
                  {item.exam
                    ? ["UTS", "UAS", "Susulan"].map((v) => <option key={v}>{v}</option>)
                    : (["Kuliah", "Praktikum", "Kegiatan"] as const).map((v) => (
                        <option key={v} value={v}>
                          {getScheduleTypeLabel(v, language)}
                        </option>
                      ))}
                </select>
              </label>
              {!item.exam && (!item.id || Boolean(item.date)) && (
                <label>
                  {t("Ulangi", "Repeat")}
                  <select
                    value={once ? "once" : "weekly"}
                    onChange={(e) => setOnce(e.target.value === "once")}
                  >
                    <option value="weekly">{t("Mingguan", "Weekly")}</option>
                    <option value="once">{t("Sekali", "Once")}</option>
                  </select>
                </label>
              )}
            </div>
            {single ? (
              <label>
                {t("Tanggal", "Date")}
                <input
                  required
                  type="date"
                  value={key}
                  onChange={(e) => {
                    setKey(e.target.value);
                    setConfirmed(false);
                  }}
                />
              </label>
            ) : (
              <label>
                {t("Hari", "Day")}
                <select
                  value={draft.day}
                  onChange={(e) => patch({ day: e.target.value as ScheduleItem["day"] })}
                >
                  {WEEKDAYS.map((d) => (
                    <option key={d} value={d}>
                      {getDayLabel(d, language)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label>
                {t("Mulai", "Start")}
                <input
                  required
                  type="time"
                  value={draft.startTime}
                  onChange={(e) => patch({ startTime: e.target.value })}
                />
              </label>
              <label>
                {t("Selesai", "End")}
                <input
                  required
                  type="time"
                  value={draft.endTime}
                  onChange={(e) => patch({ endTime: e.target.value })}
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label>
                {t("Ruang", "Room")}
                <input
                  placeholder={t("Mis. Ruang B-101", "e.g. Room B-101")}
                  value={draft.room}
                  onChange={(e) => patch({ room: e.target.value })}
                />
              </label>
              <label>
                {t("Kode kelas", "Class code")}
                <input
                  placeholder={t("Opsional", "Optional")}
                  value={draft.classCode || ""}
                  onChange={(e) => patch({ classCode: e.target.value })}
                />
              </label>
            </div>
            <label>
              {t("Dosen", "Lecturer")}
              <input value={draft.lecturer || ""} onChange={(e) => patch({ lecturer: e.target.value })} />
            </label>
            <label>
              {t("Tautan", "Link")}
              <input
                type="url"
                pattern="https?://.+"
                placeholder="https://"
                value={draft.link || ""}
                onChange={(e) => patch({ link: e.target.value })}
              />
            </label>
            <label>
              {t("Catatan", "Notes")}
              <textarea value={draft.notes || ""} onChange={(e) => patch({ notes: e.target.value })} />
            </label>
            {candidate.endTime <= candidate.startTime ? (
              <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                {t("Jam selesai harus setelah jam mulai.", "End time must follow start time.")}
              </p>
            ) : (
              conflict && (
                <label className="!flex items-start gap-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0F766E]"
                  />
                  <span>
                    {t("Tetap simpan meski bentrok dengan ", "Save despite overlap with ")}
                    {conflict.course} ({conflict.startTime}–{conflict.endTime})
                  </span>
                </label>
              )
            )}
          </>
        )}
        <Actions
          mode={mode}
          setMode={(v) => {
            setDraft(item);
            setScope("one");
            setKey(date);
            setConfirmed(false);
            setMode(v);
          }}
          onClose={onClose}
          isNew={!item.id}
        />
      </form>
    </Dialog>
  );
}

export function EventDialog({
  event,
  onClose,
  onSaved,
}: {
  event: AcademicEvent;
  onClose: () => void;
  onSaved?: (e: AcademicEvent) => void;
}) {
  const { language, updateAcademicData } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const [mode, setMode] = useState<Mode>(event.id ? "view" : "edit");
  const [draft, setDraft] = useState(event);
  return (
    <Dialog
      title={
        mode === "view"
          ? event.title
          : mode === "delete"
            ? t("Hapus agenda ini?", "Delete this event?")
            : t("Agenda akademik", "Academic event")
      }
      onClose={onClose}
    >
      <form
        key={mode}
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (
            mode === "view" ||
            (mode === "edit" && (!draft.title.trim() || draft.startDate > draft.endDate))
          )
            return;
          const saved = { ...draft, id: event.id || agendaId() };
          updateAcademicData((prev) => ({
            ...prev,
            events: [
              ...prev.events.filter((x) => x.id !== event.id),
              ...(mode === "delete" ? [] : [saved]),
            ],
          }));
          if (mode === "edit") onSaved?.(saved);
          onClose();
        }}
      >
        {mode === "edit" ? (
          <>
            <label>
              {t("Nama agenda", "Title")}
              <input
                required
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              {t("Kategori", "Category")}
              <select
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value as AgendaCategory })}
              >
                {Object.entries(categories(language)).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Mulai", "Start")}
              <input
                required
                type="date"
                value={draft.startDate}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    startDate: e.target.value,
                    endDate: e.target.value > draft.endDate ? e.target.value : draft.endDate,
                  })
                }
              />
            </label>
            <label>
              {t("Sampai dengan", "Through")}
              <input
                required
                min={draft.startDate}
                type="date"
                value={draft.endDate}
                onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
              />
            </label>
            <label>
              {t("Catatan", "Notes")}
              <textarea
                value={draft.notes || ""}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              />
            </label>
            <label className="!flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!draft.suspendClasses}
                onChange={(e) => setDraft({ ...draft, suspendClasses: e.target.checked })}
                className="h-4 w-4 shrink-0 rounded accent-[#0F766E]"
              />
              <span>
                {t(
                  "Sembunyikan kuliah mingguan selama periode ini",
                  "Hide weekly classes during this period",
                )}
              </span>
            </label>
          </>
        ) : (
          <>
            {mode === "delete" && <p>{event.title}</p>}
            <p className={accent}>
              {categories(language)[event.category]}
              {event.id.startsWith("sttnf-") && " · SISKA STT NF 2026-1"}
            </p>
            <p>
              {displayDate(event.startDate, language, longDate)}
              {event.endDate !== event.startDate && " – " + displayDate(event.endDate, language, longDate)}
            </p>
            {event.suspendClasses && <p>{t("Kuliah mingguan disembunyikan.", "Weekly classes hidden.")}</p>}
            {event.notes && <p className="whitespace-pre-wrap">{event.notes}</p>}
          </>
        )}
        {event.reviewNote && (
          <p className="text-xs text-amber-800 dark:text-amber-300">
            SISKA · {event.originalRange}.{" "}
            {t(
              event.reviewNote,
              "Start year adjusted using the December 2026 monthly view. Confirm with campus.",
            )}
          </p>
        )}
        <Actions
          mode={mode}
          setMode={(v) => {
            setDraft(event);
            setMode(v);
          }}
          onClose={onClose}
          isNew={!event.id}
        />
      </form>
    </Dialog>
  );
}
