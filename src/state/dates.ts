import type { TimeFormat } from "./settings";
import type { JournalEntry } from "./store";

export interface DayGroup {
  key: string;
  day: number;
  label: string;
  entries: JournalEntry[];
}

export interface MonthGroup {
  key: string;
  month: number;
  label: string;
  days: DayGroup[];
}

export interface YearGroup {
  year: number;
  months: MonthGroup[];
}

const shortMonthFmt = new Intl.DateTimeFormat(undefined, { month: "short" });
const shortWeekdayFmt = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
});

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatTime(ts: number, format: TimeFormat = "24h"): string {
  const d = new Date(ts);
  const h24 = d.getHours();
  const min = pad2(d.getMinutes());
  if (format === "12h") {
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 || 12;
    return `${h12}:${min} ${period}`;
  }
  return `${pad2(h24)}:${min}`;
}

export function toLocalDateTimeValue(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function parseLocalDateTimeValue(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const dt = new Date(year, month, day, hour, minute, 0, 0);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt.getTime();
}

export function groupEntriesByDate(entries: JournalEntry[]): YearGroup[] {
  const years: YearGroup[] = [];

  for (const entry of entries) {
    const dt = new Date(entry.ts);
    const year = dt.getFullYear();
    const month = dt.getMonth();
    const day = dt.getDate();

    let yrGrp = years[years.length - 1];
    if (!yrGrp || yrGrp.year !== year) {
      yrGrp = { year, months: [] };
      years.push(yrGrp);
    }

    const monthKey = `${year}-${pad2(month + 1)}`;
    let moGrp = yrGrp.months[yrGrp.months.length - 1];
    if (!moGrp || moGrp.key !== monthKey) {
      moGrp = {
        key: monthKey,
        month,
        label: shortMonthFmt.format(new Date(year, month, 1)),
        days: [],
      };
      yrGrp.months.push(moGrp);
    }

    const dayKey = `${monthKey}-${pad2(day)}`;
    let dayGrp = moGrp.days[moGrp.days.length - 1];
    if (!dayGrp || dayGrp.key !== dayKey) {
      const weekday = shortWeekdayFmt.format(new Date(year, month, day));
      dayGrp = {
        key: dayKey,
        day,
        label: `${pad2(day)} ${weekday}`,
        entries: [],
      };
      moGrp.days.push(dayGrp);
    }

    dayGrp.entries.push(entry);
  }

  return years;
}

const MS_DAY = 86_400_000;
const MLEN = [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInYear(y: number): number {
  return isLeap(y) ? 366 : 365;
}

export function daysInMonth(y: number, m: number): number {
  if (m === 1) return isLeap(y) ? 29 : 28;
  return MLEN[m];
}

export function monthStarts(y: number): number[] {
  const s: number[] = [];
  let a = 0;
  for (let m = 0; m < 12; m++) {
    s.push(a);
    a += daysInMonth(y, m);
  }
  return s;
}

export function ymdToIdx(y: number, m: number, d: number): number {
  return monthStarts(y)[m] + d - 1;
}

export function monthOfYear(y: number, idx: number): number {
  const s = monthStarts(y);
  let m = 11;
  while (m > 0 && idx < s[m]) m--;
  return m;
}

export function dayOfMonth(y: number, idx: number): number {
  const s = monthStarts(y);
  return idx - s[monthOfYear(y, idx)] + 1;
}

function jan1Weekday(y: number): number {
  return ((Math.round(Date.UTC(y, 0, 1) / MS_DAY) % 7) + 11) % 7;
}

export function weekdayOf(y: number, idx: number): number {
  return (jan1Weekday(y) + idx) % 7;
}

export function toDateKeyFromYmd(y: number, m: number, d: number): string {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

export function toDateKeyFromTs(ts: number): string {
  const dt = new Date(ts);
  return toDateKeyFromYmd(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export function todayRef(): { y: number; m: number; d: number; idx: number } {
  const t = new Date();
  return {
    y: t.getFullYear(),
    m: t.getMonth(),
    d: t.getDate(),
    idx: ymdToIdx(t.getFullYear(), t.getMonth(), t.getDate()),
  };
}

export function matrixMonthLabels(
  y: number,
  weekStart: 0 | 1 = 0,
): { m: number; col: number }[] {
  const o = (jan1Weekday(y) - weekStart + 7) % 7;
  const starts = monthStarts(y);
  const out: { m: number; col: number }[] = [];
  let prev = -99;
  for (let m = 0; m < 12; m++) {
    const inCol = (starts[m] + o) % 7;
    let col = Math.floor((starts[m] + o) / 7);
    if (inCol > 3) col--;
    col = Math.max(0, col);
    if (col - prev < 3) continue;
    prev = col;
    out.push({ m, col });
  }
  return out;
}

export function matrixLayout(y: number, weekStart: 0 | 1 = 0) {
  const o = (jan1Weekday(y) - weekStart + 7) % 7;
  const rows = Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
  const colCount = Math.ceil((o + daysInYear(y)) / 7);
  return {
    colCount,
    rows,
    rowOf: (wd: number) => rows.indexOf(wd) + 1,
    colOf: (idx: number) => Math.floor((idx + o) / 7) + 1,
  };
}

export function shortMonthName(m: number): string {
  return shortMonthFmt.format(new Date(2000, m, 1));
}

export function narrowWeekdayNames(): string[] {
  const fmt = new Intl.DateTimeFormat(undefined, { weekday: "narrow" });
  // 2023-01-01 is Sunday
  return Array.from({ length: 7 }, (_, wd) =>
    fmt.format(new Date(2023, 0, 1 + wd)),
  );
}
