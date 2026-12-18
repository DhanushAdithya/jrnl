import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "preact/hooks";
import { Composer } from "./components/Composer";
import { EntryFeed } from "./components/EntryFeed";
import { Header } from "./components/Header";
import { SearchSheet } from "./components/SearchSheet";
import { SettingsSheet } from "./components/SettingsSheet";
import { StatSheet } from "./components/StatSheet";
import { Toast } from "./components/Toast";
import { useStore } from "./state/store";
import { triggerFeedback } from "./ui/feedback";

const JUMP_SHOW_DIST = 320;
const JUMP_HIDE_DIST = 24;

export function App() {
  const ui = useStore();
  const shellRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [showJumpToday, setShowJumpToday] = useState(false);

  const syncJumpState = useCallback(() => {
    const feed = feedRef.current;
    if (!feed) return;
    const dist = feed.scrollHeight - feed.scrollTop - feed.clientHeight;
    setShowJumpToday((prev) => {
      if (dist > JUMP_SHOW_DIST) return true;
      if (dist <= JUMP_HIDE_DIST) return false;
      return prev;
    });
  }, []);

  useLayoutEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    feed.scrollTop = feed.scrollHeight;
    syncJumpState();
  }, [syncJumpState]);

  useEffect(() => {
    syncJumpState();
  }, [ui.entries.length, syncJumpState]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const shell = shellRef.current;
    const composer = composerRef.current;
    if (!shell || !composer) return;

    const syncHeight = () => {
      const h = Math.ceil(composer.getBoundingClientRect().height);
      shell.style.setProperty("--composer-h", `${h}px`);
      syncJumpState();
    };

    syncHeight();

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(syncHeight);
    ro.observe(composer);
    if (feedRef.current) ro.observe(feedRef.current);
    return () => ro.disconnect();
  }, [syncJumpState]);

  const focusEntry = (id: string) => {
    if (highlightTimerRef.current !== null) {
      clearTimeout(highlightTimerRef.current);
    }
    setHighlightedId(id);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedId(null);
      highlightTimerRef.current = null;
    }, 1600);

    requestAnimationFrame(() => {
      const feed = feedRef.current;
      if (!feed) return;
      const row = feed.querySelector<HTMLElement>(`[data-entry-id="${id}"]`);
      if (row) {
        row.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    });
  };

  const handleAdd = (text: string, customTs?: number) => {
    const created = ui.addEntry(text, customTs);
    if (!created) return;

    requestAnimationFrame(() => {
      const feed = feedRef.current;
      if (!feed) return;

      if (customTs === undefined) {
        feed.scrollTo({ top: feed.scrollHeight, behavior: "smooth" });
        return;
      }

      const row = feed.querySelector<HTMLElement>(
        `[data-entry-id="${created.id}"]`,
      );
      if (row) {
        row.scrollIntoView({ block: "center", behavior: "smooth" });
      } else {
        feed.scrollTo({ top: feed.scrollHeight, behavior: "smooth" });
      }
    });
  };

  const handleJumpToday = () => {
    const feed = feedRef.current;
    if (!feed) return;
    triggerFeedback(ui.settings, "on");
    feed.scrollTo({ top: feed.scrollHeight, behavior: "smooth" });
  };

  const todayDay = new Date().getDate();

  return (
    <div
      class={`app-shell${ui.settings.privacy ? " is-privacy" : ""}`}
      ref={shellRef}
    >
      <Header
        showAppSwitcher={ui.settings.showAppSwitcher}
        showStats={ui.settings.showStats}
        statsOpen={ui.sheet === "stats"}
        searchOpen={ui.sheet === "search"}
        settingsOpen={ui.sheet === "settings"}
        onStats={() => ui.setSheet(ui.sheet === "stats" ? null : "stats")}
        onSearch={() => ui.setSheet(ui.sheet === "search" ? null : "search")}
        onGear={() => ui.setSheet(ui.sheet === "settings" ? null : "settings")}
      />
      <EntryFeed
        entries={ui.entries}
        timeFormat={ui.settings.timeFormat}
        locked={ui.settings.locked}
        highlightedId={highlightedId}
        feedRef={feedRef}
        onScroll={syncJumpState}
        onDelete={ui.deleteEntry}
      />
      {showJumpToday && (
        <div class="jump-today-wrap">
          <div class="jump-today-in">
            <button
              type="button"
              class="jump-today-btn"
              aria-label="Jump to today"
              title="Jump to today"
              onClick={handleJumpToday}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="18" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
                <text
                  x="12"
                  y="16"
                  text-anchor="middle"
                  dominant-baseline="central"
                  fill="currentColor"
                  stroke="none"
                  font-size="9"
                  font-weight="700"
                  font-family="system-ui, -apple-system, sans-serif"
                >
                  {todayDay}
                </text>
              </svg>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <line x1="12" y1="5" x2="12" y2="19" />
                <polyline points="19 12 12 19 5 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
      <Toast toast={ui.toast} onDismiss={ui.dismissToast} />
      <Composer
        composerRef={composerRef}
        locked={ui.settings.locked}
        onToggleLock={() => ui.setSetting("locked", !ui.settings.locked)}
        onAdd={handleAdd}
      />
      <StatSheet
        open={ui.sheet === "stats"}
        entries={ui.entries}
        onClose={() => ui.setSheet(null)}
        onSelectEntry={focusEntry}
      />
      <SearchSheet
        open={ui.sheet === "search"}
        entries={ui.entries}
        timeFormat={ui.settings.timeFormat}
        locked={ui.settings.locked}
        onClose={() => ui.setSheet(null)}
        onSelectEntry={focusEntry}
        onDeleteEntry={ui.deleteEntry}
      />
      <SettingsSheet
        open={ui.sheet === "settings"}
        settings={ui.settings}
        entries={ui.entries}
        onSet={ui.setSetting}
        onClose={() => ui.setSheet(null)}
        onExportJson={ui.exportJson}
        onExportCsv={ui.exportCsv}
        onImportJson={ui.importJson}
        onDeleteAllData={ui.deleteAllData}
        canInstall={ui.canInstall}
        onInstall={ui.installApp}
      />
    </div>
  );
}
