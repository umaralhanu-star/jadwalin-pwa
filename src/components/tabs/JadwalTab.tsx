"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CalendarDays,
  CalendarPlus,
  ChevronDown,
  ChevronRight,
  Download,
  GraduationCap,
  MessageCircle,
  Plus,
  Search,
  Upload,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Calendar } from "../schedule/Calendar";
import { accent, categories, EventDialog, muted, ScheduleDialog, Timeline } from "../schedule/Agenda";
import { downloadIcsFile, parseIcsContent } from "@/lib/icsParser";
import { getDayLabel, tr } from "@/lib/i18n";
import { EASE_OUT, SPRING_SNAPPY, TAP_ICON } from "@/lib/motion";
import { playSound } from "@/lib/sound";
import {
  byDate,
  byStart,
  daily,
  dayName,
  daysBetween,
  displayDate,
  localDate,
  nextDate,
  spans,
  sttnfEvents,
  type Occurrence,
  type ScheduleView,
} from "@/lib/schedule";
import type { AcademicEvent, ScheduleItem } from "@/types/jadwalin";

const heading = "text-[16px] font-bold tracking-tight";
const icon = "press-icon grid size-11 shrink-0 cursor-pointer place-items-center rounded-full";
const row = "press-card flex min-h-14 w-full items-center gap-3 text-left text-sm font-semibold cursor-pointer";
const empty = "py-9 text-center text-sm " + muted;

export function JadwalTab({
  initialView,
  initialDay,
  onOpenAlin,
}: {
  initialView: ScheduleView;
  initialDay: string | null;
  onOpenAlin: () => void;
}) {
  const { currentUser, language, academicData, updateAcademicData, importFromIcs } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const [now, setNow] = useState(() => new Date());
  const today = localDate(now);
  const [view, setView] = useState(initialView);
  const [picked, setPicked] = useState<string | null>(initialDay);
  const date = picked || today;
  const [dayOnly, setDayOnly] = useState(!!initialDay);
  const [reveal, setReveal] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [past, setPast] = useState(false);
  const [examDay, setExamDay] = useState(initialView === "exams" ? initialDay : null);
  const [menu, setMenu] = useState(false);
  const [current, setCurrent] = useState<Occurrence | null>(null);
  const [event, setEvent] = useState<AcademicEvent | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const views = {
    classes: t("Kuliah", "Classes"),
    exams: t("Ujian", "Exams"),
    academic: t("Akademik", "Academic"),
  };
  function select(v: ScheduleView) {
    setView(v);
    setExamDay(null);
    setFilter("");
    setQuery("");
    setSearch(false);
    setDayOnly(false);
    setReveal(false);
    setFeedback("");
  }
  function pick(key: string, specific: boolean) {
    setPicked(key);
    setDayOnly(specific);
    setReveal(false);
  }
  function add(kind: "Kuliah" | "Kegiatan" | "exam" | "academic") {
    setMenu(false);
    if (kind === "academic")
      return setEvent({ id: "", title: "", category: "academic", startDate: date, endDate: date });
    setCurrent({
      date,
      item: {
        id: "",
        course: "",
        room: "",
        day: dayName(date),
        startTime: "08:00",
        endTime: "09:40",
        type: kind === "Kuliah" ? "Kuliah" : "Kegiatan",
        date: kind === "Kuliah" ? undefined : date,
        exam: kind === "exam" ? "UAS" : undefined,
      },
    });
  }
  async function readCalendar(f: File) {
    try {
      const data = parseIcsContent(await f.text());
      if (!data.tasks.length && !data.schedules.length && !data.events.length)
        return setFeedback(t("Tidak ada agenda yang valid.", "No valid calendar entries."));
      const result = importFromIcs(data);
      if (!result.addedTasks && !result.addedSchedules)
        return setFeedback(t("Semua entri sudah ada.", "All entries already exist."));
      const first = data.schedules[0];
      select(first ? (first.exam ? "exams" : "classes") : "academic");
      pick(first?.date || first?.from || data.events[0]?.startDate || today, false);
      setPast(!!first?.date && first.date < today);
      setFeedback(
        t("Berhasil diimpor", "Imported") +
          " · " +
          result.addedTasks +
          t(" tugas, ", " tasks, ") +
          result.addedSchedules +
          t(" jadwal", " events"),
      );
    } catch {
      setFeedback(t("File tidak bisa dibaca.", "Unable to read file."));
    }
  }
  const q = query.trim().toLowerCase();
  const matches = (s: ScheduleItem) =>
    [s.course, s.room, s.classCode, s.lecturer, s.exam, getDayLabel(s.day, language), s.date]
      .join(" ")
      .toLowerCase()
      .includes(q);
  const day = daily(academicData, date);
  const schedules = reveal ? [...day.classes, ...day.hidden].sort(byDateTime) : day.classes;
  const found = !q
    ? []
    : academicData.schedules
        .filter((s) => !s.exam && matches(s))
        .flatMap((item) => {
          const key = nextDate(item, today);
          return key ? [{ item, date: key }] : [];
        })
        .sort((a, b) => a.date.localeCompare(b.date) || byDateTime(a.item, b.item));
  const exams = academicData.schedules
    .filter((s) => s.exam && s.date && (!filter || s.exam === filter) && matches(s))
    .sort(byDate);
  const dates = Array.from(new Set(exams.map((s) => s.date!))).filter(
    (key) => q || (examDay ? key === examDay : past || key >= today),
  );
  const events = academicData.events
    .filter((e) => (!filter || filter === e.category) && e.title.toLowerCase().includes(q))
    .sort(byStart);
  const month = date.slice(0, 7);
  const shown = events.filter(
    (e) =>
      q || (dayOnly ? spans(e, date) : e.startDate.slice(0, 7) <= month && e.endDate.slice(0, 7) >= month),
  );
  const period = academicData.events.some(
    (e) =>
      e.id.startsWith("sttnf-2026-1-") ||
      Boolean(e.externalUid?.startsWith("sttnf-2026-1-"))
  );
  const fullDate = (key: string) =>
    displayDate(key, language, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const timeline = (items: ScheduleItem[], key: string) => (
    <Timeline items={items} date={key} now={now} onOpen={setCurrent} />
  );
  const category = categories(language);
  return (
    <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))] min-[375px]:px-6">
      <header className="mb-3 flex items-center gap-2">
        <div className="mr-auto">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{t("Jadwal", "Schedule")}</h1>
          <p className={"mt-1 text-[13px] " + muted}>
            {displayDate(today, language, { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <motion.button
          whileTap={TAP_ICON}
          type="button"
          className={icon + " " + muted}
          aria-label={t("Cari jadwal", "Search schedule")}
          aria-expanded={search}
          onClick={() => {
            playSound("tap");
            setSearch(!search);
            setQuery("");
          }}
        >
          {search ? <X size={19} /> : <Search size={19} />}
        </motion.button>
        <motion.button
          whileTap={TAP_ICON}
          type="button"
          className={icon + " bg-teal-50 dark:bg-teal-400/10 " + accent}
          aria-label={t("Tambah jadwal", "Add schedule")}
          onClick={() => {
            playSound("tap");
            setMenu(true);
          }}
        >
          <Plus size={23} />
        </motion.button>
      </header>
      <div className="flex border-b border-slate-200 dark:border-zinc-800">
        {(Object.keys(views) as ScheduleView[]).map((v) => {
          const active = view === v;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (!active) playSound("tap");
                select(v);
              }}
              className={
                "relative min-h-11 flex-1 cursor-pointer text-sm font-semibold transition-colors " +
                (active ? accent : muted)
              }
            >
              {views[v]}
              {active && (
                <motion.span
                  layoutId="jadwal-view-underline"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-current"
                />
              )}
            </button>
          );
        })}
      </div>
      <AnimatePresence initial={false}>
        {search && (
          <motion.input
            initial={{ opacity: 0, scaleY: 0.9, y: -6 }}
            animate={{ opacity: 1, scaleY: 1, y: 0 }}
            exit={{ opacity: 0, scaleY: 0.9, y: -6 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            type="search"
            autoFocus
            aria-label={t("Cari", "Search")}
            placeholder={t("Cari di semua tanggal", "Search all dates")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="origin-top mt-4 h-11 w-full rounded-xl bg-slate-100 px-4 text-sm outline-none ring-teal-brand focus:ring-2 dark:bg-zinc-900 dark:ring-teal-400"
          />
        )}
      </AnimatePresence>
      {feedback && (
        <p role="status" className={"mt-3 text-sm " + accent}>
          {feedback}
        </p>
      )}
      {view !== "exams" && !q && (
        <Calendar
          key={view}
          events={view === "academic" ? events : undefined}
          date={date}
          today={today}
          selected={view === "classes" || dayOnly}
          onChange={pick}
        />
      )}
      {view === "classes" &&
        (q ? (
          <section className="pt-5">
            {!found.length && <p className={empty}>{t("Jadwal tidak ditemukan.", "No matches.")}</p>}
            {found.map((o) => (
              <div key={o.item.id}>
                <p className={"text-xs " + muted}>{fullDate(o.date)}</p>
                {timeline([o.item], o.date)}
              </div>
            ))}
          </section>
        ) : (
          <section className="mt-5">
            <h2 className={heading}>{date === today ? t("Hari ini", "Today") : fullDate(date)}</h2>
            {!!day.exams.length && (
              <button
                className={row + " " + accent}
                onClick={() => {
                  select("exams");
                  setExamDay(date);
                  setPast(date < today);
                }}
              >
                <GraduationCap size={17} />
                {day.exams.length}{" "}
                {date === today ? t("ujian hari ini", "exams today") : t("ujian", "exams")}
                <ChevronRight size={16} className="ml-auto" />
              </button>
            )}
            {day.events
              .filter((e) => e.suspendClasses)
              .map((e) => (
                <button
                  key={e.id}
                  onClick={() => setEvent(e)}
                  className={"block pt-2 text-left text-sm " + accent}
                >
                  {e.title}
                </button>
              ))}
            {!!day.hidden.length && (
              <button className={"py-3 text-sm " + accent} onClick={() => setReveal(!reveal)}>
                {reveal
                  ? t("Sembunyikan kelas reguler", "Hide regular classes")
                  : t("Lihat kelas yang disembunyikan", "Show hidden classes")}{" "}
                ({day.hidden.length})
              </button>
            )}
            {schedules.length ? (
              timeline(schedules, date)
            ) : (
              <p className={empty}>{t("Tidak ada kuliah pada hari ini.", "No classes on this day.")}</p>
            )}
          </section>
        ))}
      {view === "exams" && (
        <section>
          <div className="flex items-center justify-between py-2 text-[13px] font-semibold">
            <label
              className={`relative flex min-h-11 items-center gap-1 rounded-sm focus-within:ring-2 focus-within:ring-teal-500 ${
                filter ? accent : muted
              }`}
            >
              <span>
                {!filter
                  ? t("Semua ujian", "All exams")
                  : filter === "Susulan"
                    ? t("Susulan", "Make-up")
                    : filter}
              </span>
              <ChevronDown size={15} className="shrink-0" />
              <select
                aria-label={t("Jenis ujian", "Exam type")}
                value={filter}
                onChange={(e) => {
                  setExamDay(null);
                  setFilter(e.target.value);
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                <option value="">{t("Semua ujian", "All exams")}</option>
                <option value="UTS">UTS</option>
                <option value="UAS">UAS</option>
                <option value="Susulan">{t("Susulan", "Make-up")}</option>
              </select>
            </label>
            {!q && examDay ? (
              <button className={accent} onClick={() => setExamDay(null)}>
                {t("Semua tanggal", "All dates")}
              </button>
            ) : (
              !q &&
              exams.some((s) => s.date! < today) && (
                <button className={accent} onClick={() => setPast(!past)}>
                  {past ? t("Sembunyikan riwayat", "Hide past") : t("Lihat riwayat", "Show past")}
                </button>
              )
            )}
          </div>
          {!dates.length && (
            <p className={empty}>{t("Belum ada ujian yang sesuai.", "No matching exams.")}</p>
          )}
          {dates.map((key) => {
            const delta = daysBetween(today, key);
            return (
              <section
                key={key}
                className="mb-5 border-b border-slate-200 pb-2 last:border-0 dark:border-zinc-800"
              >
                <h2 className={heading + " mb-1 flex items-center justify-between gap-2"}>
                  {fullDate(key)}
                  <span className={"shrink-0 text-xs " + accent}>
                    {delta === 0
                      ? t("Hari ini", "Today")
                      : delta < 0
                        ? t("Lewat", "Past")
                        : t("H-" + delta, delta + "d left")}
                  </span>
                </h2>
                {timeline(
                  exams.filter((s) => s.date === key),
                  key,
                )}
              </section>
            );
          })}
        </section>
      )}
      {view === "academic" && (
        <section>
          <div className="flex min-h-12 items-center justify-between gap-2 text-[13px] font-semibold">
            <label
              className={`relative flex min-h-11 items-center gap-1 rounded-sm focus-within:ring-2 focus-within:ring-teal-500 ${
                filter ? accent : muted
              }`}
            >
              <span>
                {filter
                  ? category[filter as keyof typeof category]
                  : t("Semua kategori", "All categories")}
              </span>
              <ChevronDown size={15} className="shrink-0" />
              <select
                aria-label={t("Kategori", "Category")}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              >
                <option value="">{t("Semua kategori", "All categories")}</option>
                {Object.entries(category).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {dayOnly && !q ? (
              <button className={accent} onClick={() => setDayOnly(false)}>
                {t("Sebulan penuh", "Full month")}
              </button>
            ) : (
              period && <span className={"text-xs " + muted}>STT NF · 2026-1</span>
            )}
          </div>
          {!period && (
            <button
              className={row + " " + accent}
              onClick={() => {
                updateAcademicData((prev) => ({ ...prev, events: [...prev.events, ...sttnfEvents] }));
                pick(
                  today >= sttnfEvents[0].startDate && today <= "2027-02-28"
                    ? today
                    : sttnfEvents[0].startDate,
                  false,
                );
                setFilter("");
                setQuery("");
              }}
            >
              <CalendarPlus size={18} />
              {t("Gunakan kalender STT NF · Ganjil 2026-1", "Use STT NF calendar · 2026-1")} (
              {sttnfEvents.length})
            </button>
          )}
          <h2 className={heading}>
            {q
              ? t("Hasil pencarian", "Results")
              : dayOnly
                ? fullDate(date)
                : t("Agenda bulan ini", "Monthly agenda")}
          </h2>
          {!shown.length && (
            <p className={empty}>{t("Tidak ada agenda yang sesuai.", "No matching events.")}</p>
          )}
          {shown.map((e) => (
            <button
              key={e.id}
              onClick={() => setEvent(e)}
              className={row + " border-b border-slate-100 py-4 dark:border-zinc-800"}
            >
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <span className={"mb-1 block text-xs " + accent}>
                  {displayDate(
                    e.startDate,
                    language,
                    q ? { day: "numeric", month: "short", year: "numeric" } : undefined,
                  )}
                  {e.startDate !== e.endDate && " – " + displayDate(e.endDate, language)} ·{" "}
                  {category[e.category]}
                </span>
                {e.title}
                {e.reviewNote && (
                  <span className="mt-1 block text-xs text-amber-800 dark:text-amber-300">
                    {t("Tanggal perlu konfirmasi", "Date needs confirmation")}
                  </span>
                )}
              </span>
              <ChevronRight size={16} className={muted} />
            </button>
          ))}
        </section>
      )}
      <input
        hidden
        type="file"
        ref={file}
        accept=".ics,text/calendar"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void readCalendar(f);
          e.target.value = "";
        }}
      />
      <BottomSheet
        open={menu}
        origin="top-right"
        title={t("Tambah jadwal", "Add schedule")}
        onClose={() => setMenu(false)}
      >
        <button className={row} onClick={() => { playSound("tap"); add("Kuliah"); }}>
          <BookOpen size={19} />
          {t("Kuliah atau praktikum", "Lecture or lab")}
        </button>
        <button className={row} onClick={() => { playSound("tap"); add("exam"); }}>
          <GraduationCap size={19} />
          {t("Ujian", "Exam")}
        </button>
        <button className={row} onClick={() => { playSound("tap"); add("Kegiatan"); }}>
          <CalendarPlus size={19} />
          {t("Kegiatan pribadi", "Personal activity")}
        </button>
        <button className={row} onClick={() => { playSound("tap"); add("academic"); }}>
          <CalendarDays size={19} />
          {t("Agenda akademik", "Academic event")}
        </button>
        <button
          className={row + " " + accent}
          onClick={() => {
            playSound("tap");
            setMenu(false);
            onOpenAlin();
          }}
        >
          <MessageCircle size={19} />
          {t("Pindai jadwal dengan Alin", "Scan schedule with Alin")}
        </button>
        <button
          className={row}
          onClick={() => {
            playSound("tap");
            setMenu(false);
            file.current?.click();
          }}
        >
          <Upload size={19} />
          {t("Impor kalender .ics", "Import .ics calendar")}
        </button>
        <button
          className={row}
          onClick={() => {
            playSound("check");
            setMenu(false);
            const count = downloadIcsFile(
              academicData,
              currentUser?.name || "Mahasiswa"
            );
            setFeedback(
              count > 0
                ? t(
                    `Berhasil mengekspor ${count} agenda ke file .ics.`,
                    `Exported ${count} entries to .ics file.`
                  )
                : t(
                    "Belum ada jadwal atau tugas untuk diekspor.",
                    "No schedules or tasks to export yet."
                  )
            );
          }}
        >
          <Download size={19} />
          {t("Ekspor kalender .ics", "Export .ics calendar")}
        </button>
      </BottomSheet>
      {current && (
        <ScheduleDialog
          current={current}
          onClose={() => setCurrent(null)}
          onSaved={(s) => {
            select(s.exam ? "exams" : "classes");
            setPast(!!s.date && s.date < today);
            pick(s.date || nextDate(s, date) || date, true);
          }}
        />
      )}
      {event && (
        <EventDialog
          event={event}
          onClose={() => setEvent(null)}
          onSaved={(e) => {
            select("academic");
            pick(e.startDate, true);
          }}
        />
      )}
    </div>
  );
}
function byDateTime(a: ScheduleItem, b: ScheduleItem) {
  return a.startTime.localeCompare(b.startTime);
}
