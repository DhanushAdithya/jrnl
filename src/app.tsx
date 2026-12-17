import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Composer } from "./components/Composer";
import { EntryFeed } from "./components/EntryFeed";
import { Header } from "./components/Header";
import { SearchSheet } from "./components/SearchSheet";
import { SettingsSheet } from "./components/SettingsSheet";
import { Toast } from "./components/Toast";
import { useStore } from "./state/store";

export function App() {
  const ui = useStore();
  const shellRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useLayoutEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    feed.scrollTop = feed.scrollHeight;
  }, []);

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
    };

    syncHeight();

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(syncHeight);
    ro.observe(composer);
    return () => ro.disconnect();
  }, []);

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

  return (
    <div class="app-shell" ref={shellRef}>
      <Header
        searchOpen={ui.sheet === "search"}
        settingsOpen={ui.sheet === "settings"}
        onSearch={() => ui.setSheet(ui.sheet === "search" ? null : "search")}
        onGear={() => ui.setSheet(ui.sheet === "settings" ? null : "settings")}
      />
      <EntryFeed
        entries={ui.entries}
        timeFormat={ui.settings.timeFormat}
        highlightedId={highlightedId}
        feedRef={feedRef}
        onDelete={ui.deleteEntry}
      />
      <Toast toast={ui.toast} onDismiss={ui.dismissToast} />
      <Composer composerRef={composerRef} onAdd={handleAdd} />
      <SearchSheet
        open={ui.sheet === "search"}
        entries={ui.entries}
        timeFormat={ui.settings.timeFormat}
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
