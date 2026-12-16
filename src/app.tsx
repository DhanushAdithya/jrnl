import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { Composer } from "./components/Composer";
import { EntryFeed } from "./components/EntryFeed";
import { Header } from "./components/Header";
import { SettingsSheet } from "./components/SettingsSheet";
import { Toast } from "./components/Toast";
import { useStore } from "./state/store";

export function App() {
  const ui = useStore();
  const shellRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    feed.scrollTop = feed.scrollHeight;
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
        settingsOpen={ui.sheet === "settings"}
        onGear={() => ui.setSheet(ui.sheet === "settings" ? null : "settings")}
      />
      <EntryFeed
        entries={ui.entries}
        timeFormat={ui.settings.timeFormat}
        feedRef={feedRef}
        onDelete={ui.deleteEntry}
      />
      <Toast toast={ui.toast} onDismiss={ui.dismissToast} />
      <Composer composerRef={composerRef} onAdd={handleAdd} />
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
