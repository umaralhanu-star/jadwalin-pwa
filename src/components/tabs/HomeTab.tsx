"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Bell, ExternalLink, Plus, Search, Users } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { JadwalinLogo, JadwalinStar } from "@/components/brand/JadwalinLogo";
import { BottomSheet } from "@/components/ui/BottomSheet";
import {
  formatClockTime,
  formatDeadlineRelative,
  getRealTodayDayName,
  getStatusLabel,
  isTaskUrgent,
} from "@/lib/dateUtils";
import type { ScheduleItem, TaskItem, TaskStatus } from "@/types/jadwalin";

interface HomeTabProps {
  onOpenAlin: () => void;
  onOpenNotifs: () => void;
}

const accent = "text-teal-brand dark:text-teal-400";
const muted = "text-slate-600 dark:text-zinc-400";

function SectionTitle({ title, onClick }: { title: string; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 mb-2">
      <h2 className="text-[17px] font-bold tracking-tight">{title}</h2>
      <button onClick={onClick} className={`py-2 text-[13px] font-semibold hover:underline cursor-pointer ${accent}`}>
        Lihat semua
      </button>
    </div>
  );
}

export function HomeTab({ onOpenAlin, onOpenNotifs }: HomeTabProps) {
  const { currentUser, academicData, hasUnreadNotifs, timeFormat,
    setActiveTab, updateTaskStatus } = useApp();
  const [query, setQuery] = useState("");
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [schedule, setSchedule] = useState<ScheduleItem | null>(null);
  const [now, setNow] = useState(() => new Date());
  const clock = (value: string) => formatClockTime(value, timeFormat);

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const q = query.trim().toLowerCase();
  const today = getRealTodayDayName(now);
  const time = now.toTimeString().slice(0, 5);
  const todaysClasses = today
    ? academicData.schedules
        .filter((s) => s.day === today)
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
    : [];
  const next = todaysClasses.find(s => s.startTime > time);
  const schedules = todaysClasses.filter(s => `${s.course} ${s.room}`.toLowerCase().includes(q));
  const urgent = academicData.tasks.filter(isTaskUrgent);
  const tasks = (q ? academicData.tasks.filter(t =>
    t.status !== "selesai" && `${t.title} ${t.course}`.toLowerCase().includes(q)
  ) : urgent).sort((a,b) => Date.parse(a.deadline) - Date.parse(b.deadline));
  const isEmpty = !academicData.tasks.length && !academicData.schedules.length;

  return (
    <div>
      <header className="rounded-b-[28px] bg-teal-brand dark:bg-[#115E59] px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6 text-white">
        <div className="flex items-center justify-between mb-5">
          <JadwalinLogo variant="light" size="sm" />
          <div className="flex items-center gap-3">
            <button aria-label="Notifikasi" onClick={onOpenNotifs}
              className="relative grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20 cursor-pointer">
              <Bell size={19} />
              {hasUnreadNotifs && <span className="absolute top-2 right-2 size-2 rounded-full bg-red-400 ring-2 ring-teal-brand" />}
            </button>
            <button aria-label="Buka profil" onClick={() => setActiveTab("profil")}
              className="size-10 rounded-full overflow-hidden bg-amber-brand text-zinc-950 font-bold cursor-pointer">
              {currentUser?.avatarUrl
                ? <img src={currentUser.avatarUrl} alt="" className="size-full object-cover" />
                : (currentUser?.name || "J").charAt(0).toUpperCase()}
            </button>
          </div>
        </div>
        <p className="text-[13px] font-medium text-white/85">
          {now.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="mt-1 text-[28px] leading-tight font-bold tracking-tight break-words">
          Halo, {currentUser?.name || "Mahasiswa"}
        </h1>
        <p className="mt-1 text-[13px] text-white/85">
          {isEmpty ? "Yuk, susun agenda kuliahmu." : `${todaysClasses.length} kelas hari ini · ${urgent.length} tugas mendesak`}
        </p>
        <label className="mt-5 flex items-center gap-3 rounded-2xl bg-white dark:bg-black/20 px-4 text-slate-900 dark:text-white focus-within:ring-2 ring-amber-brand">
          <Search size={18} className="shrink-0 text-slate-500 dark:text-white/80" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)}
            aria-label="Cari tugas atau kelas hari ini" placeholder="Cari tugas atau kelas hari ini"
            className="h-12 min-w-0 w-full bg-transparent text-sm placeholder:text-slate-500 dark:placeholder:text-white/80 outline-none" />
        </label>
        <button onClick={onOpenAlin}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-white/20 bg-white/[0.12] hover:bg-white/20 transition-colors duration-200 px-4 py-3 text-left cursor-pointer">
          <JadwalinStar size={22} className="shrink-0" />
          <span className="flex-1">
            <span className="block font-bold text-[15px]">Tanya Alin AI</span>
            <span className="block text-[13px] text-white/90">Catat tugas atau pindai KRS</span>
          </span>
          <ArrowRight size={19} />
        </button>
      </header>

      <div className="px-6 pt-6 space-y-6">
        {isEmpty ? (
          <section className="text-center pt-3">
            <h2 className="font-bold text-lg">Mulai dari agenda pertamamu</h2>
            <p className={`mt-2 text-sm ${muted}`}>Tambah tugas, impor kalender, atau gabung kelas untuk menerima jadwal.</p>
            <button onClick={() => setActiveTab("tugas")} className="mt-5 flex items-center gap-2 justify-center w-full py-3 bg-teal-brand text-white rounded-xl font-semibold text-sm cursor-pointer">
              <Plus size={18} /> Tambah tugas atau impor .ics
            </button>
            <button onClick={() => setActiveTab("kelas")} className={`flex items-center gap-2 justify-center w-full py-3 font-semibold text-sm cursor-pointer ${accent}`}>
              <Users size={18} /> Gabung dengan kode kelas
            </button>
          </section>
        ) : (
          <>
            <section>
              <SectionTitle title="Jadwal Hari Ini" onClick={() => setActiveTab("jadwal")} />
              {!schedules.length && <p className={`text-sm ${muted}`}>
                {q ? "Tidak ada kelas yang cocok hari ini." : "Tidak ada kelas hari ini."}
              </p>}
              {schedules.map(s => {
                const past = s.endTime <= time;
                const active = !past && s.startTime <= time;
                const label = active ? "Sedang berlangsung" : next === s ? "Berikutnya" : "";
                return (
                  <button key={s.id} onClick={() => setSchedule(s)}
                    className={`group grid grid-cols-[auto_12px_1fr] gap-x-3 w-full text-left pt-1 pb-5 last:pb-0 cursor-pointer ${past ? muted : ""}`}>
                    <span className="flex flex-col justify-between tabular-nums text-sm leading-5">
                      <span className="font-semibold">{clock(s.startTime)}</span>
                      <span className={`text-[13px] ${muted}`}>{clock(s.endTime)}</span>
                    </span>
                    <span className="relative flex justify-center" aria-hidden="true">
                      <span className="absolute top-2 -bottom-9 group-last:bottom-2 w-px bg-slate-300 dark:bg-zinc-700" />
                      <span className={`relative mt-1.5 size-2.5 rounded-full ${label ? "bg-teal-brand dark:bg-teal-400" : "bg-slate-400 dark:bg-zinc-500"}`} />
                    </span>
                    <span className="min-w-0 break-words">
                      <span className="block text-[15px] font-semibold leading-5 group-hover:underline">{s.course}</span>
                      <span className={`block mt-1 text-[13px] ${muted}`}>{s.room}</span>
                      {label && <span className={`block mt-1 text-xs font-semibold ${accent}`}>{label}</span>}
                    </span>
                  </button>
                );
              })}
            </section>
            <section>
              <SectionTitle title={`${q ? "Hasil tugas" : "Tugas Terdekat"} (${tasks.length})`} onClick={() => setActiveTab("tugas")} />
              {!tasks.length && <p className={`text-sm ${muted}`}>{q ? "Tidak ada tugas yang cocok." : "Tidak ada tugas mendesak hingga lusa."}</p>}
              <div className="divide-y divide-slate-200 dark:divide-zinc-800">
                {tasks.map(task => {
                  const dl = formatDeadlineRelative(task.deadline, timeFormat);
                  const date = Date.parse(task.deadline) < now.getTime() ? "Terlewat" : dl.label;
                  const color = date === "Hari ini" || date === "Terlewat"
                    ? "text-red-700 dark:text-red-400" : date === "Besok"
                    ? "text-orange-700 dark:text-orange-400" : muted;
                  return (
                    <button key={task.id} onClick={() => setSelectedTask(task)}
                      className="group flex gap-3 w-full text-left py-4 first:pt-2 cursor-pointer">
                      <span aria-hidden="true" className={`mt-0.5 size-[18px] shrink-0 rounded-full border-2 overflow-hidden ${task.status === "dikerjakan" ? accent : "text-slate-400"}`}>
                        {task.status === "dikerjakan" && <span className="block w-1/2 h-full bg-current" />}
                      </span>
                      <span className="sr-only">{getStatusLabel(task.status)}</span>
                      <span className="min-w-0 flex-1 break-words">
                        <span className="block text-[15px] font-semibold group-hover:underline">{task.title}</span>
                        <span className={`block mt-1 text-[13px] ${muted}`}>{task.course}</span>
                      </span>
                      <span className="text-right text-[13px] leading-[22px]">
                        <span className={`block font-semibold ${color}`}>{date}</span>
                        <span className={`block mt-1 tabular-nums ${muted}`}>{dl.timeText.replace(" WIB", "")}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
      <BottomSheet open={!!schedule} onClose={() => setSchedule(null)} title={schedule?.course || "Detail Jadwal"} badge={schedule?.type}>
        {schedule && <div className="space-y-2 text-sm">
          <p>{schedule.day}, {clock(schedule.startTime)} – {clock(schedule.endTime)}</p>
          <p>{schedule.room}</p>
          {schedule.lecturer && <p>{schedule.lecturer}</p>}
        </div>}
      </BottomSheet>
      {/* Quick Task Action Sheet from Home */}
      <BottomSheet
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        title={selectedTask?.title || "Detail Tugas"}
        badge={selectedTask?.course}
      >
        {selectedTask && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Deadline:{" "}
              <strong className="text-slate-900 dark:text-zinc-100">
                {formatDeadlineRelative(selectedTask.deadline, timeFormat).label},{" "}
                {formatDeadlineRelative(selectedTask.deadline, timeFormat).timeText}
              </strong>
            </p>

            <div>
              <p className="text-xs font-bold mb-2">Ubah Status Pengerjaan</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "belum_mulai", label: "Belum mulai" },
                    { id: "dikerjakan", label: "Dikerjakan" },
                    { id: "selesai", label: "Selesai" },
                  ] as { id: TaskStatus; label: string }[]
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      updateTaskStatus(selectedTask.id, st.id);
                      setSelectedTask({ ...selectedTask, status: st.id });
                    }}
                    className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      selectedTask.status === st.id
                        ? "bg-[#0F766E] text-white border-[#0F766E]"
                        : "bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-zinc-300"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <a
              href={selectedTask.elenaUrl || "https://elena.nurulfikri.ac.id"}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" /> Buka di Elena
            </a>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
