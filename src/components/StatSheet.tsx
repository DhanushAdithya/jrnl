import { useEffect, useMemo, useState } from "preact/hooks";
import {
  dayOfMonth,
  daysInYear,
  matrixLayout,
  matrixMonthLabels,
  monthOfYear,
  narrowWeekdayNames,
  shortMonthName,
  toDateKeyFromTs,
  toDateKeyFromYmd,
  todayRef,
  weekdayOf,
} from "../state/dates";
import type { JournalEntry } from "../state/store";

function computeCurrentStreak(daySet: Set<string>): number {
  const cursor = new Date();
  cursor.setHours(12, 0, 0, 0);
  const keyOf = (d: Date) =>
    toDateKeyFromYmd(d.getFullYear(), d.getMonth(), d.getDate());

  if (!daySet.has(keyOf(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!daySet.has(keyOf(cursor))) return 0;
  }

  let streak = 0;
  while (daySet.has(keyOf(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function heatLevel(count: number, maxCount: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (maxCount <= 1) return 4;
  const ratio = count / maxCount;
  if (ratio > 0.75) return 4;
  if (ratio > 0.5) return 3;
  if (ratio > 0.25) return 2;
  return 1;
}

function StatSheetBody(props: {
  entries: JournalEntry[];
  onClose: () => void;
  onSelectEntry: (id: string) => void;
}) {
  const today = useMemo(() => todayRef(), []);
  const [viewYear, setViewYear] = useState(today.y);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [props.onClose]);

  const data = useMemo(() => {
    const dayCounts = new Map<string, number>();
    const firstEntryByDay = new Map<string, string>();
    const firstEntryByMonth = new Map<string, string>();
    const allDays = new Set<string>();
    const yearSet = new Set<number>([today.y]);

    for (const e of props.entries) {
      const dt = new Date(e.ts);
      const y = dt.getFullYear();
      const m = dt.getMonth();
      const dayKey = toDateKeyFromTs(e.ts);
      const monthKey = `${y}-${m}`;

      yearSet.add(y);
      allDays.add(dayKey);
      dayCounts.set(dayKey, (dayCounts.get(dayKey) ?? 0) + 1);
      if (!firstEntryByDay.has(dayKey)) firstEntryByDay.set(dayKey, e.id);
      if (!firstEntryByMonth.has(monthKey))
        firstEntryByMonth.set(monthKey, e.id);
    }

    const sortedYears = Array.from(yearSet).sort((a, b) => a - b);
    const minYear = sortedYears[0];
    const maxYear = sortedYears[sortedYears.length - 1];

    const streak = computeCurrentStreak(allDays);

    let yearEntries = 0;
    let yearActiveDays = 0;
    let maxDayCount = 0;
    const totalDays = daysInYear(viewYear);
    for (let idx = 0; idx < totalDays; idx++) {
      const m = monthOfYear(viewYear, idx);
      const d = dayOfMonth(viewYear, idx);
      const c = dayCounts.get(toDateKeyFromYmd(viewYear, m, d)) ?? 0;
      if (c > 0) {
        yearEntries += c;
        yearActiveDays++;
        if (c > maxDayCount) maxDayCount = c;
      }
    }

    return {
      dayCounts,
      firstEntryByDay,
      firstEntryByMonth,
      minYear,
      maxYear,
      streak,
      yearEntries,
      yearActiveDays,
      maxDayCount,
    };
  }, [props.entries, today.y, viewYear]);

  const layout = useMemo(() => matrixLayout(viewYear, 0), [viewYear]);
  const monthLabels = useMemo(() => matrixMonthLabels(viewYear, 0), [viewYear]);
  const wdNames = useMemo(() => narrowWeekdayNames(), []);
  const totalDays = daysInYear(viewYear);

  const cells = [];
  for (let idx = 0; idx < totalDays; idx++) {
    const wd = weekdayOf(viewYear, idx);
    const row = layout.rowOf(wd);
    const col = layout.colOf(idx);
    const m = monthOfYear(viewYear, idx);
    const d = dayOfMonth(viewYear, idx);
    const dayKey = toDateKeyFromYmd(viewYear, m, d);
    const count = data.dayCounts.get(dayKey) ?? 0;
    const level = heatLevel(count, data.maxDayCount);
    const isToday = viewYear === today.y && idx === today.idx;
    const isFuture =
      viewYear > today.y || (viewYear === today.y && idx > today.idx);
    const firstId = data.firstEntryByDay.get(dayKey);
    const label =
      count > 0
        ? `${shortMonthName(m)} ${d}, ${viewYear}: ${count} ${count === 1 ? "entry" : "entries"}`
        : `${shortMonthName(m)} ${d}, ${viewYear}`;

    const cls =
      "mx-cell" +
      (level > 0 ? ` lv${level}` : "") +
      (isFuture ? " f" : "") +
      (isToday ? " t" : "");

    cells.push(
      <button
        key={idx}
        type="button"
        class={cls}
        style={{ gridColumn: col + 1, gridRow: row + 1 }}
        aria-label={label}
        title={label}
        disabled={!firstId}
        onClick={() => {
          if (!firstId) return;
          props.onSelectEntry(firstId);
          props.onClose();
        }}
      />,
    );
  }

  return (
    <>
      <div class="ovl" onClick={props.onClose} />
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Journal Statistics"
      >
        <div class="sh-head">
          <b>Stats</b>
          <button
            type="button"
            class="icon-btn"
            aria-label="Close"
            onClick={props.onClose}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div class="sh-body">
          <div class="stat-summary">
            <span class="stat-title">{viewYear}</span>
            <div class="stat-chevrons">
              <button
                type="button"
                class="stat-chevron-btn"
                aria-label="Previous year"
                disabled={viewYear <= data.minYear}
                onClick={() => setViewYear((y) => y - 1)}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <button
                type="button"
                class="stat-chevron-btn"
                aria-label="Next year"
                disabled={viewYear >= data.maxYear}
                onClick={() => setViewYear((y) => y + 1)}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </div>

          <div class="stat-cards">
            <div class="stat-card">
              <span class="stat-card-val">{data.yearEntries}</span>
              <span class="stat-card-lbl">
                {data.yearEntries === 1 ? "Entry" : "Entries"}
              </span>
            </div>
            <div class="stat-card">
              <span class="stat-card-val">{data.yearActiveDays}</span>
              <span class="stat-card-lbl">
                {data.yearActiveDays === 1 ? "Active day" : "Active days"}
              </span>
            </div>
            <div class="stat-card">
              <span class="stat-card-val">{data.streak}</span>
              <span class="stat-card-lbl">
                {data.streak === 1 ? "Day streak" : "Day streak"}
              </span>
            </div>
          </div>

          <div class="scroll-x">
            <div
              class="mx"
              style={{
                gridTemplateColumns: `14px repeat(${layout.colCount}, var(--mx))`,
                gridTemplateRows: `12px repeat(${layout.rows.length}, var(--mx))`,
              }}
            >
              {monthLabels.map((l) => {
                const firstId = data.firstEntryByMonth.get(
                  `${viewYear}-${l.m}`,
                );
                return (
                  <button
                    key={`m${l.m}`}
                    type="button"
                    class="mx-lab"
                    style={{ gridColumn: `${l.col + 2} / span 2`, gridRow: 1 }}
                    disabled={!firstId}
                    aria-label={`Jump to ${shortMonthName(l.m)} ${viewYear}`}
                    onClick={() => {
                      if (!firstId) return;
                      props.onSelectEntry(firstId);
                      props.onClose();
                    }}
                  >
                    {shortMonthName(l.m)}
                  </button>
                );
              })}
              {layout.rows.map((wd, i) => (
                <span key={`w${wd}`} class="mx-wd" style={{ gridRow: i + 2 }}>
                  {wdNames[wd]}
                </span>
              ))}
              {cells}
            </div>
          </div>

          <div class="mx-legend" aria-hidden="true">
            <span>Less</span>
            <span class="mx-leg-cell" />
            <span class="mx-leg-cell lv1" />
            <span class="mx-leg-cell lv2" />
            <span class="mx-leg-cell lv3" />
            <span class="mx-leg-cell lv4" />
            <span>More</span>
          </div>
        </div>
      </div>
    </>
  );
}

export function StatSheet(props: {
  open: boolean;
  entries: JournalEntry[];
  onClose: () => void;
  onSelectEntry: (id: string) => void;
}) {
  if (!props.open) return null;
  return (
    <StatSheetBody
      entries={props.entries}
      onClose={props.onClose}
      onSelectEntry={props.onSelectEntry}
    />
  );
}
