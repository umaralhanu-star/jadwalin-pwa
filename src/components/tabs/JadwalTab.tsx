"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  formatClockTime,
  getCurrentWeekDates,
  getRealTodayDayName,
  getTodayDayName,
  WEEKDAYS,
} from "@/lib/dateUtils";
import { getSampleDemoIcs, parseIcsContent } from "@/lib/icsParser";
import { getDayLabel, getScheduleTypeLabel, tr } from "@/lib/i18n";
import { DayName, ScheduleItem } from "@/types/jadwalin";

export function JadwalTab() {
  const {
    academicData,
    timeFormat,
    language,
    addSchedule,
    deleteSchedule,
    importFromIcs,
  } = useApp();

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const weekDates = useMemo(() => getCurrentWeekDates(now, language), [now, language]);
  const realTodayName = getRealTodayDayName(now);
  const [selectedDay, setSelectedDay] = useState<DayName>(() =>
    getTodayDayName()
  );
  const [query, setQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showIcsModal, setShowIcsModal] = useState(false);
  const [icsFeedback, setIcsFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [selectedItem, setSelectedItem] = useState<ScheduleItem | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(false);

  // Add schedule form
  const [course, setCourse] = useState("");
  const [day, setDay] = useState<DayName>(selectedDay);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:40");
  const [room, setRoom] = useState("Ruang B-101");
  const [type, setType] = useState<ScheduleItem["type"]>("Kuliah");
  const [formErr, setFormErr] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;

  const daySchedules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return academicData.schedules
      .filter((s) => s.day === selectedDay)
      .filter(
        (s) =>
          !q ||
          s.course.toLowerCase().includes(q) ||
          s.room.toLowerCase().includes(q)
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [academicData.schedules, selectedDay, query]);

  const nextScheduleId = useMemo(() => {
    if (!realTodayName || selectedDay !== realTodayName) return null;
    const upcoming = daySchedules.find((s) => s.startTime > currentHHMM);
    return upcoming?.id ?? null;
  }, [daySchedules, realTodayName, selectedDay, currentHHMM]);

  const selectedDateInfo = weekDates.find((w) => w.day === selectedDay);

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    if (!course.trim()) return;
    if (endTime <= startTime) {
      setFormErr(
        tr(
          language,
          "Jam selesai harus lebih akhir dari jam mulai.",
          "End time must be later than start time."
        )
      );
      return;
    }
    addSchedule({
      day,
      course: course.trim(),
      startTime,
      endTime,
      room: room.trim() || "Ruang Kuliah",
      type,
    });
    setSelectedDay(day);
    setCourse("");
    setShowAddModal(false);
  };

  const handleIcsText = (text: string) => {
    const parsed = parseIcsContent(text);
    if (parsed.tasks.length === 0 && parsed.schedules.length === 0) {
      setIcsFeedback({
        type: "err",
        text: tr(
          language,
          "Tidak ditemukan acara VEVENT yang valid di file .ics.",
          "No valid VEVENT entries found in the .ics file."
        ),
      });
      return;
    }
    const res = importFromIcs(parsed);
    setIcsFeedback({
      type: "ok",
      text: tr(
        language,
        `Berhasil mengimpor ${res.addedSchedules} jadwal dan ${res.addedTasks} tugas.`,
        `Imported ${res.addedSchedules} schedule(s) and ${res.addedTasks} task(s).`
      ),
    });
  };

  return (
    <div className="px-5 pt-[max(1.5rem,env(safe-area-inset-top))] space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowIcsModal(true)}
          className="h-9 px-3 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] text-[11px] font-bold text-[#0F766E] dark:text-[#14B8A6] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" /> .ics
        </button>
        <h1 className="text-base font-bold text-slate-900 dark:text-zinc-50 tracking-tight">
          {tr(language, "Jadwal", "Schedule")}
        </h1>
        <button
          type="button"
          onClick={() => {
            setDay(selectedDay);
            setShowAddModal(true);
          }}
          aria-label="Tambah jadwal"
          className="h-9 w-9 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white flex items-center justify-center cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(
              language,
              "Cari mata kuliah atau kegiatan",
              "Search courses or activities"
            )}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#0F766E] dark:focus:border-[#14B8A6]"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowIcsModal(true)}
          aria-label="Impor .ics"
          className="h-10 w-10 rounded-xl bg-white dark:bg-[#18181B] border border-slate-200/80 dark:border-white/[0.08] text-[#0F766E] dark:text-[#14B8A6] flex items-center justify-center shrink-0 cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" />
        </button>
      </div>

      {/* Senin - Jumat Day Selector */}
      <div className="grid grid-cols-5 gap-2">
        {weekDates.map((item) => {
          const active = selectedDay === item.day;
          const hasClasses = academicData.schedules.some(
            (s) => s.day === item.day
          );
          return (
            <button
              key={item.day}
              type="button"
              onClick={() => setSelectedDay(item.day)}
              className={`flex flex-col items-center py-2.5 rounded-xl border transition-all cursor-pointer ${
                active
                  ? "bg-[#0F766E] text-white border-[#0F766E]"
                  : "bg-white dark:bg-[#18181B] text-slate-800 dark:text-zinc-200 border-slate-200/70 dark:border-white/[0.08]"
              }`}
            >
              <span
                className={`text-[10px] font-semibold ${
                  active ? "text-white/80" : "text-slate-400 dark:text-zinc-500"
                }`}
              >
                {item.short}
              </span>
              <span className="mt-1 text-sm font-extrabold tabular-nums">
                {item.dateNum}
              </span>
              <span
                className={`mt-1 h-1 w-1 rounded-full ${
                  hasClasses
                    ? active
                      ? "bg-white"
                      : "bg-[#0F766E] dark:bg-[#14B8A6]"
                    : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Selected Day Header */}
      <div className="flex items-center justify-between pt-1">
        <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-50">
          {getDayLabel(selectedDay, language)}, {selectedDateInfo?.dateNum}{" "}
          {selectedDateInfo?.monthLabel}
        </h2>
        <span className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
          {tr(language, "Pekan ini", "This week")}
        </span>
      </div>

      {/* Schedule List or Empty State (No repetitive "Kuliah" pills!) */}
      {daySchedules.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-7 text-center">
          <div className="mx-auto h-11 w-11 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] mb-3">
            <Calendar className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            {tr(
              language,
              `Tidak ada jadwal di hari ${selectedDay}`,
              `No classes on ${getDayLabel(selectedDay, "en")}`
            )}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            {tr(
              language,
              "Tambahkan jadwal kuliah manual, impor file .ics, atau gabung Kode Kelas.",
              "Add a class manually, import an .ics file, or join a Class Code."
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setDay(selectedDay);
              setShowAddModal(true);
            }}
            className="mt-4 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold cursor-pointer"
          >
            {tr(
              language,
              `+ Tambah Jadwal ${selectedDay}`,
              `+ Add ${getDayLabel(selectedDay, "en")} Schedule`
            )}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {daySchedules.map((sch) => {
            const isTodaySelected = Boolean(
              realTodayName && selectedDay === realTodayName
            );
            const isOngoing =
              isTodaySelected &&
              sch.startTime <= currentHHMM &&
              sch.endTime > currentHHMM;
            const isPast = isTodaySelected && sch.endTime <= currentHHMM;
            const isNext = !isOngoing && sch.id === nextScheduleId;
            const statusLabel = isOngoing
              ? tr(language, "Berlangsung", "Ongoing")
              : isNext
              ? tr(language, "Berikutnya", "Up next")
              : null;
            const startLabel = formatClockTime(sch.startTime, timeFormat);
            const endLabel = formatClockTime(sch.endTime, timeFormat);

            return (
              <div
                key={sch.id}
                onClick={() => {
                  setSelectedItem(sch);
                  setConfirmDeleteItem(false);
                }}
                className={`rounded-xl bg-white dark:bg-[#18181B] p-3.5 border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  statusLabel
                    ? "border-[#0F766E]/40 dark:border-[#14B8A6]/40"
                    : "border-slate-200/70 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20"
                } ${isPast ? "opacity-60" : ""}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-11 min-w-14 px-2 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                      statusLabel
                        ? "bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]"
                        : "bg-slate-100 dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-300"
                    }`}
                  >
                    {startLabel}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 truncate">
                        {sch.course}
                      </p>
                      {sch.sourceClassCode && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-[9px] font-bold text-[#0F766E] dark:text-[#14B8A6] shrink-0">
                          {sch.sourceClassCode}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                      {sch.room} · {startLabel} – {endLabel}
                    </p>
                  </div>
                </div>
                {statusLabel && (
                  <span className="px-2 py-0.5 rounded-md bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] text-[10px] font-bold shrink-0">
                    {statusLabel}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Detail / Delete Schedule Sheet */}
      <BottomSheet
        open={Boolean(selectedItem)}
        onClose={() => {
          setSelectedItem(null);
          setConfirmDeleteItem(false);
        }}
        title={selectedItem?.course || tr(language, "Detail Jadwal", "Schedule Detail")}
        badge={selectedItem ? getDayLabel(selectedItem.day, language) : undefined}
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 dark:bg-zinc-900 p-3.5 border border-slate-200/70 dark:border-white/[0.08] text-xs space-y-1">
              <p>
                <span className="text-slate-400 dark:text-zinc-500">
                  {tr(language, "Waktu:", "Time:")}
                </span>{" "}
                <strong>
                  {formatClockTime(selectedItem.startTime, timeFormat)} –{" "}
                  {formatClockTime(selectedItem.endTime, timeFormat)}
                  {timeFormat === "24h" ? " WIB" : ""}
                </strong>
              </p>
              <p>
                <span className="text-slate-400 dark:text-zinc-500">
                  {tr(language, "Ruang:", "Room:")}
                </span>{" "}
                <strong>{selectedItem.room}</strong>
              </p>
              <p>
                <span className="text-slate-400 dark:text-zinc-500">
                  {tr(language, "Jenis:", "Type:")}
                </span>{" "}
                <strong>{getScheduleTypeLabel(selectedItem.type, language)}</strong>
              </p>
            </div>
            {confirmDeleteItem ? (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 space-y-2.5">
                <p className="text-xs font-semibold text-red-700 dark:text-red-300">
                  {tr(
                    language,
                    `Yakin ingin menghapus jadwal "${selectedItem.course}"?`,
                    `Are you sure you want to delete "${selectedItem.course}"?`
                  )}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteItem(false)}
                    className="flex-1 py-2 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-white/[0.08] text-xs font-bold cursor-pointer"
                  >
                    {tr(language, "Batal", "Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteSchedule(selectedItem.id);
                      setSelectedItem(null);
                      setConfirmDeleteItem(false);
                    }}
                    className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                  >
                    {tr(language, "Ya, Hapus", "Yes, Delete")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteItem(true)}
                className="w-full py-3 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />{" "}
                {tr(language, "Hapus Jadwal Ini", "Delete This Schedule")}
              </button>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Add Schedule Modal */}
      <BottomSheet
        open={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setFormErr(null);
        }}
        title={tr(language, "Tambah Jadwal Kuliah", "Add Class Schedule")}
        badge={tr(language, "Input Manual", "Manual Input")}
      >
        <form onSubmit={handleAddSchedule} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Nama Mata Kuliah / Kegiatan", "Course / Activity Name")}
            </label>
            <input
              type="text"
              required
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder={tr(
                language,
                "Mis. Literasi Teknologi Digital",
                "e.g. Digital Technology Literacy"
              )}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">
                {tr(language, "Hari", "Day")}
              </label>
              <select
                value={day}
                onChange={(e) => setDay(e.target.value as DayName)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {getDayLabel(d, language)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {tr(language, "Jenis", "Type")}
              </label>
              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as ScheduleItem["type"])
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              >
                <option value="Kuliah">{getScheduleTypeLabel("Kuliah", language)}</option>
                <option value="Praktikum">{getScheduleTypeLabel("Praktikum", language)}</option>
                <option value="Kegiatan">{getScheduleTypeLabel("Kegiatan", language)}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">
                {tr(language, "Mulai", "Start")}
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setFormErr(null);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                {tr(language, "Selesai", "End")}
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setFormErr(null);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              />
            </div>
          </div>
          {formErr && (
            <p className="text-xs font-semibold text-red-500 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {formErr}
            </p>
          )}
          <div>
            <label className="block text-xs font-bold mb-1">
              {tr(language, "Ruangan", "Room")}
            </label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Ruang B-101"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm cursor-pointer"
          >
            {tr(language, "Simpan Jadwal", "Save Schedule")}
          </button>
        </form>
      </BottomSheet>

      {/* Import .ics Modal */}
      <BottomSheet
        open={showIcsModal}
        onClose={() => {
          setShowIcsModal(false);
          setIcsFeedback(null);
        }}
        title={tr(language, "Impor Jadwal (.ics)", "Import Schedule (.ics)")}
        badge={tr(language, "Kalender Kampus / Google", "Campus / Google Calendar")}
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-500 dark:text-zinc-400">
            {tr(
              language,
              "Unggah file .ics untuk langsung mengisi jadwal kuliah & deadline tugasmu.",
              "Upload an .ics file to automatically populate your class schedules and deadlines."
            )}
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".ics,text/calendar"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === "string") {
                  handleIcsText(reader.result);
                }
              };
              reader.readAsText(file);
              e.target.value = "";
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3.5 rounded-xl border border-dashed border-[#0F766E]/50 dark:border-[#14B8A6]/40 bg-slate-50 dark:bg-zinc-900 text-[#0F766E] dark:text-[#14B8A6] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />{" "}
            {tr(language, "Pilih File .ics", "Choose .ics File")}
          </button>
          <button
            type="button"
            onClick={() => handleIcsText(getSampleDemoIcs())}
            className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold cursor-pointer"
          >
            {tr(language, "Coba Impor File .ics Contoh", "Try Sample .ics Import")}
          </button>
          {icsFeedback && (
            <div
              className={`rounded-xl p-3 font-bold flex items-center gap-2 ${
                icsFeedback.type === "ok"
                  ? "bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]"
                  : "bg-red-500/10 text-red-600 dark:text-red-400"
              }`}
            >
              {icsFeedback.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{icsFeedback.text}</span>
            </div>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
