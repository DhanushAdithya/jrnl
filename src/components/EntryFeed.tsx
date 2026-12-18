import type { RefObject } from "preact";
import { useMemo } from "preact/hooks";
import { formatTime, groupEntriesByDate } from "../state/dates";
import type { TimeFormat } from "../state/settings";
import type { JournalEntry } from "../state/store";
import { MarkdownText } from "../ui/markdown";

export function EntryFeed(props: {
  entries: JournalEntry[];
  timeFormat: TimeFormat;
  locked: boolean;
  highlightedId: string | null;
  feedRef: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  onDelete: (id: string) => void;
}) {
  const yearGroups = useMemo(
    () => groupEntriesByDate(props.entries),
    [props.entries],
  );

  return (
    <main class="feed-scroll" ref={props.feedRef} onScroll={props.onScroll}>
      <div class="feed-inner">
        {yearGroups.length === 0 ? (
          <div class="feed-empty">
            <p class="feed-empty-title">No journal entries yet.</p>
            <p class="feed-empty-sub">
              Write a note below to add your first entry.
            </p>
          </div>
        ) : (
          yearGroups.map((yr) => (
            <section key={yr.year} class="yr-grp" aria-label={String(yr.year)}>
              <div class="col1-sub1 yr-lbl">{yr.year}</div>
              <div class="yr-months">
                {yr.months.map((mo) => (
                  <section
                    key={mo.key}
                    class="mo-grp"
                    aria-label={`${mo.label} ${yr.year}`}
                  >
                    <div class="col1-sub2 mo-lbl">{mo.label}</div>
                    {mo.days.map((day) => (
                      <section
                        key={day.key}
                        class="day-grp"
                        aria-label={`${day.label} ${mo.label} ${yr.year}`}
                      >
                        <div class="col1-sub1 day-lbl">{day.label}</div>
                        <div class="day-entries">
                          {day.entries.map((entry) => (
                            <article
                              key={entry.id}
                              class={`entry-row${props.highlightedId === entry.id ? " is-highlight" : ""}`}
                              data-entry-id={entry.id}
                            >
                              <div class="col1-sub2 entry-time-col">
                                <time
                                  class="entry-time"
                                  dateTime={new Date(entry.ts).toISOString()}
                                >
                                  {formatTime(entry.ts, props.timeFormat)}
                                </time>
                              </div>
                              <div class="entry-col2">
                                <div class="entry-text">
                                  <MarkdownText text={entry.text} />
                                </div>
                                {!props.locked && (
                                  <button
                                    type="button"
                                    class="entry-del"
                                    aria-label="Delete entry"
                                    title="Delete entry"
                                    onClick={() => props.onDelete(entry.id)}
                                  >
                                    <svg
                                      width="14"
                                      height="14"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      stroke-width="2"
                                      stroke-linecap="round"
                                      stroke-linejoin="round"
                                      aria-hidden="true"
                                    >
                                      <path d="M18 6L6 18M6 6l12 12" />
                                    </svg>
                                  </button>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      </section>
                    ))}
                  </section>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </main>
  );
}
