import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { formatTime } from "../state/dates";
import type { TimeFormat } from "../state/settings";
import type { JournalEntry } from "../state/store";

const dateLabelFmt = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function highlightMatch(text: string, rawQuery: string) {
  const q = rawQuery.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${escaped})`, "gi");
  const parts = text.split(re);
  if (parts.length === 1) return text;
  const qLower = q.toLowerCase();
  return parts.map((part, idx) =>
    part.toLowerCase() === qLower ? (
      <mark key={idx} class="srch-mark">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function SearchSheetBody(props: {
  entries: JournalEntry[];
  timeFormat: TimeFormat;
  locked: boolean;
  onClose: () => void;
  onSelectEntry: (id: string) => void;
  onDeleteEntry: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [props.onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...props.entries].sort(
      (a, b) =>
        b.ts - a.ts || b.createdAt - a.createdAt || b.id.localeCompare(a.id),
    );
    if (!q) return sorted;

    return sorted.filter((entry) => {
      if (entry.text.toLowerCase().includes(q)) return true;
      const dateStr = dateLabelFmt.format(new Date(entry.ts)).toLowerCase();
      const timeStr = formatTime(entry.ts, props.timeFormat).toLowerCase();
      return `${dateStr} ${timeStr}`.includes(q);
    });
  }, [props.entries, props.timeFormat, query]);

  const hasQuery = query.trim() !== "";

  return (
    <>
      <div class="ovl" onClick={props.onClose} />
      <div
        class="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Search Entries"
      >
        <div class="sh-head">
          <b>Search</b>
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
          <div class="srch-wrap">
            <input
              ref={inputRef}
              type="search"
              class="sh-input srch-input"
              placeholder="Search notes or dates..."
              aria-label="Search notes or dates"
              value={query}
              onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            />
            {hasQuery && (
              <button
                type="button"
                class="srch-clear"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
              >
                Clear
              </button>
            )}
          </div>

          {results.length === 0 ? (
            <div class="sh-empty">
              {props.entries.length === 0
                ? "No entries recorded yet."
                : "No matching entries."}
            </div>
          ) : (
            <div class="srch-list">
              <div class="srch-summary">
                <span>
                  {results.length} {results.length === 1 ? "entry" : "entries"}
                </span>
              </div>
              {results.map((item) => {
                const dateLabel = dateLabelFmt.format(new Date(item.ts));
                const timeLabel = formatTime(item.ts, props.timeFormat);
                const selectItem = () => {
                  props.onSelectEntry(item.id);
                  props.onClose();
                };

                return (
                  <div
                    key={item.id}
                    class="srch-item"
                    role="button"
                    tabIndex={0}
                    onClick={selectItem}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectItem();
                      }
                    }}
                  >
                    <div class="srch-item-head">
                      <span class="srch-item-date">
                        {dateLabel} · {timeLabel}
                      </span>
                      {!props.locked && (
                        <button
                          type="button"
                          class="sh-icon-act sh-del"
                          aria-label="Delete entry"
                          title="Delete entry"
                          onClick={(e) => {
                            e.stopPropagation();
                            props.onDeleteEntry(item.id);
                          }}
                        >
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      )}
                    </div>
                    <div class="srch-item-text">
                      {highlightMatch(item.text, query)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function SearchSheet(props: {
  open: boolean;
  entries: JournalEntry[];
  timeFormat: TimeFormat;
  locked: boolean;
  onClose: () => void;
  onSelectEntry: (id: string) => void;
  onDeleteEntry: (id: string) => void;
}) {
  if (!props.open) return null;
  return (
    <SearchSheetBody
      entries={props.entries}
      timeFormat={props.timeFormat}
      locked={props.locked}
      onClose={props.onClose}
      onSelectEntry={props.onSelectEntry}
      onDeleteEntry={props.onDeleteEntry}
    />
  );
}
