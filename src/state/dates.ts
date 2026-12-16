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
