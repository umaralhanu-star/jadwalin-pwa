"use client";

import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronDown } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { WEEKDAYS } from "@/lib/dateUtils";
import { getDayShortLabel, tr } from "@/lib/i18n";
import { asDate, daily, daysBetween, dayName, displayDate, moveMonth, shift, spans } from "@/lib/schedule";
import type { AcademicEvent } from "@/types/jadwalin";
import { accent, muted } from "./Agenda";

export function Calendar({
  date,
  today,
  events,
  selected,
  onChange,
}: {
  date: string;
  today: string;
  events?: AcademicEvent[];
  selected: boolean;
  onChange: (d: string, picked: boolean) => void;
}) {
  const { language, academicData } = useApp();
  const t = (id: string, en: string) => tr(language, id, en);
  const [expanded, setExpanded] = useState(false);
  const month = !!events || expanded;
  const start = month ? date.slice(0, 8) + "01" : date;
  const offset = WEEKDAYS.indexOf(dayName(start));
  const cells = month ? Math.ceil((offset + asDate(shift(moveMonth(start, 1), -1)).getDate()) / 7) * 7 : 7;
  // Highlight the shortest matching period when several semester activities overlap.
  const focus =
    selected && events
      ? events
          .filter((e) => spans(e, date) && e.startDate !== e.endDate)
          .sort((a, b) => daysBetween(a.startDate, a.endDate) - daysBetween(b.startDate, b.endDate))[0]
      : undefined;
  const touch = useRef<{ x: number; y: number } | null>(null);
  function move(n: number) {
    onChange(month ? moveMonth(date, n) : shift(date, 7 * n), false);
  }
  const heading = displayDate(date, language, { month: "long", year: "numeric" });
  return (
    <div
      className="touch-pan-y border-b border-slate-200 pb-3 dark:border-zinc-800"
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        if (
          Math.abs(dx) > 50 &&
          Math.abs(dx) > 1.5 * Math.abs(e.changedTouches[0].clientY - touch.current.y)
        )
          move(dx > 0 ? -1 : 1);
        touch.current = null;
      }}
    >
      <div className="flex items-center gap-1 py-2">
        {events ? (
          <h2 className="text-[15px] font-bold">{heading}</h2>
        ) : (
          <button
            className="flex min-h-11 items-center gap-1 text-[15px] font-bold"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {heading}
            <ChevronDown size={16} className={expanded ? "rotate-180" : ""} />
          </button>
        )}
        <button
          className={"ml-auto min-h-11 text-xs font-semibold " + accent}
          onClick={() => {
            onChange(today, true);
            setExpanded(false);
          }}
        >
          {t("Hari ini", "Today")}
        </button>
        <button
          className="grid size-10 place-items-center"
          onClick={() => move(-1)}
          aria-label={
            month ? t("Bulan sebelumnya", "Previous month") : t("Minggu sebelumnya", "Previous week")
          }
        >
          <ChevronLeft size={18} />
        </button>
        <button
          className="grid size-10 place-items-center"
          onClick={() => move(1)}
          aria-label={month ? t("Bulan berikutnya", "Next month") : t("Minggu berikutnya", "Next week")}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {WEEKDAYS.map((d) => (
          <span key={d} className={"pb-1 text-[11px] " + muted}>
            {getDayShortLabel(d, language)}
          </span>
        ))}
        {Array.from({ length: cells }, (_, i) => {
          const key = shift(start, i - offset);
          const active = selected && key === date;
          const match = events ? events.filter((e) => spans(e, key)) : [];
          const day = events ? null : daily(academicData, key);
          const dot =
            day?.classes.length ||
            match.some((e) => e.category !== "exam" && (e.startDate === key || e.endDate === key));
          const exam = day?.exams.length || match.some((e) => e.category === "exam");
          const range = focus && spans(focus, key);
          return (
            <button
              key={key}
              aria-pressed={active}
              aria-current={key === today ? "date" : undefined}
              aria-label={displayDate(key, language, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              onClick={() => {
                onChange(key, true);
                setExpanded(false);
              }}
              className={
                "my-0.5 flex min-h-11 flex-col items-center justify-center gap-1 text-[13px] " +
                (range ? "bg-teal-50 dark:bg-teal-400/10 " : "") +
                (range && key === focus.startDate ? "rounded-l-full " : "") +
                (range && key === focus.endDate ? "rounded-r-full " : "") +
                (month && key.slice(0, 7) !== date.slice(0, 7) ? "opacity-50" : "")
              }
            >
              <span
                className={
                  "grid size-8 place-items-center rounded-full font-semibold " +
                  (active
                    ? "bg-teal-brand text-white"
                    : key === today
                      ? "ring-1 ring-teal-brand " + accent
                      : "hover:bg-slate-100 dark:hover:bg-zinc-800")
                }
              >
                {Number(key.slice(-2))}
              </span>
              <span className="flex h-1 gap-1">
                {!!dot && <span className="size-1 rounded-full bg-teal-brand dark:bg-teal-400" />}
                {!!exam && <span className="size-1 rounded-full bg-amber-600 dark:bg-amber-400" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
