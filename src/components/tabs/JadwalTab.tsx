"use client";

import React, { useMemo, useRef, useState } from "react";
import {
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
  getCurrentWeekDates,
  getTodayDayName,
  WEEKDAYS,
} from "@/lib/dateUtils";
import { parseIcsContent, SAMPLE_DEMO_ICS } from "@/lib/icsParser";
import { DayName, ScheduleItem } from "@/types/jadwalin";

export function JadwalTab() {
  const { academicData, addSchedule, deleteSchedule, importFromIcs } = useApp();

  const weekDates = useMemo(() => getCurrentWeekDates(), []);
  const todayName = getTodayDayName();
  const [selectedDay, setSelectedDay] = useState<DayName>(todayName);
  const [query, setQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showIcsModal, setShowIcsModal] = useState(false);
  const [icsFeedback, setIcsFeedback] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<ScheduleItem | null>(null);

  // Add schedule form
  const [course, setCourse] = useState("");
  const [day, setDay] = useState<DayName>(selectedDay);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:40");
  const [room, setRoom] = useState("Ruang B-101");
  const [type, setType] = useState<ScheduleItem["type"]>("Kuliah");

  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const selectedDateInfo = weekDates.find((w) => w.day === selectedDay);

  const handleAddSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!course.trim()) return;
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
    const res = importFromIcs(parsed);
    setIcsFeedback(
      `Berhasil mengimpor ${res.addedSchedules} jadwal dan ${res.addedTasks} tugas.`
    );
  };

  return (
    <div className="px-5 pt-6 space-y-5">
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
          Jadwal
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
            placeholder="Cari mata kuliah atau kegiatan"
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
          {selectedDay}, {selectedDateInfo?.dateNum}{" "}
          {new Intl.DateTimeFormat("id-ID", { month: "long" }).format(
            new Date()
          )}
        </h2>
        <span className="text-xs font-semibold text-[#0F766E] dark:text-[#14B8A6]">
          Pekan ini
        </span>
      </div>

      {/* Schedule List or Empty State (No repetitive "Kuliah" pills!) */}
      {daySchedules.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200/70 dark:border-white/[0.08] p-7 text-center">
          <div className="mx-auto h-11 w-11 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-[#0F766E] dark:text-[#14B8A6] mb-3">
            <Calendar className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
            Tidak ada jadwal di hari {selectedDay}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Tambahkan jadwal kuliah manual, impor file <code>.ics</code>, atau
            gabung Kode Kelas.
          </p>
          <button
            type="button"
            onClick={() => {
              setDay(selectedDay);
              setShowAddModal(true);
            }}
            className="mt-4 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold cursor-pointer"
          >
            + Tambah Jadwal {selectedDay}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {daySchedules.map((sch, idx) => {
            const isNext = selectedDay === todayName && idx === 0;
            return (
              <div
                key={sch.id}
                onClick={() => setSelectedItem(sch)}
                className={`rounded-xl bg-white dark:bg-[#18181B] p-3.5 border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  isNext
                    ? "border-[#0F766E]/40 dark:border-[#14B8A6]/40"
                    : "border-slate-200/70 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-11 w-14 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                      isNext
                        ? "bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6]"
                        : "bg-slate-100 dark:bg-zinc-800/80 text-slate-700 dark:text-zinc-300"
                    }`}
                  >
                    {sch.startTime.replace(":", ".")}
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
                      {sch.room} · {sch.startTime.replace(":", ".")} –{" "}
                      {sch.endTime.replace(":", ".")}
                    </p>
                  </div>
                </div>
                {isNext && (
                  <span className="px-2 py-0.5 rounded-md bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 text-[#0F766E] dark:text-[#14B8A6] text-[10px] font-bold shrink-0">
                    Berikutnya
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
        onClose={() => setSelectedItem(null)}
        title={selectedItem?.course || "Detail Jadwal"}
        badge={selectedItem?.day}
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 dark:bg-zinc-900 p-3.5 border border-slate-200/70 dark:border-white/[0.08] text-xs space-y-1">
              <p>
                <span className="text-slate-400 dark:text-zinc-500">Waktu:</span>{" "}
                <strong>
                  {selectedItem.startTime.replace(":", ".")} –{" "}
                  {selectedItem.endTime.replace(":", ".")} WIB
                </strong>
              </p>
              <p>
                <span className="text-slate-400 dark:text-zinc-500">Ruang:</span>{" "}
                <strong>{selectedItem.room}</strong>
              </p>
              <p>
                <span className="text-slate-400 dark:text-zinc-500">Jenis:</span>{" "}
                <strong>{selectedItem.type}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                deleteSchedule(selectedItem.id);
                setSelectedItem(null);
              }}
              className="w-full py-3 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Hapus Jadwal Ini
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Add Schedule Modal */}
      <BottomSheet
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Tambah Jadwal Kuliah"
        badge="Input Manual"
      >
        <form onSubmit={handleAddSchedule} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">
              Nama Mata Kuliah / Kegiatan
            </label>
            <input
              type="text"
              required
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="Mis. Literasi Teknologi Digital"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">Hari</label>
              <select
                value={day}
                onChange={(e) => setDay(e.target.value as DayName)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              >
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Jenis</label>
              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value as ScheduleItem["type"])
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              >
                <option value="Kuliah">Kuliah</option>
                <option value="Praktikum">Praktikum</option>
                <option value="Kegiatan">Kegiatan</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">Mulai</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Selesai</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-zinc-900 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Ruangan</label>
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
            Simpan Jadwal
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
        title="Impor Jadwal (.ics)"
        badge="Kalender Kampus / Google"
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-500 dark:text-zinc-400">
            Unggah file <code>.ics</code> untuk langsung mengisi jadwal kuliah &amp;
            deadline tugasmu.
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
            <Upload className="w-4 h-4" /> Pilih File .ics
          </button>
          <button
            type="button"
            onClick={() => handleIcsText(SAMPLE_DEMO_ICS)}
            className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold cursor-pointer"
          >
            Coba Impor File .ics Contoh
          </button>
          {icsFeedback && (
            <div className="rounded-xl bg-[#0F766E]/10 dark:bg-[#14B8A6]/15 p-3 text-[#0F766E] dark:text-[#14B8A6] font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{icsFeedback}</span>
            </div>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
