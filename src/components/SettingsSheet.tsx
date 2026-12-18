import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Settings, ThemeName, TimeFormat } from "../state/settings";
import type { JournalEntry } from "../state/store";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const DEFAULT_APP_SIZE = 45 * 1024;

function getLoadedAppSize(): number {
  if (typeof window === "undefined" || !window.performance) {
    return DEFAULT_APP_SIZE;
  }
  try {
    let total = 0;
    const nav = window.performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (nav) {
      total +=
        nav.decodedBodySize || nav.encodedBodySize || nav.transferSize || 0;
    }
    const resources = window.performance.getEntriesByType(
      "resource",
    ) as PerformanceResourceTiming[];
    for (const r of resources) {
      if (
        r.name.startsWith(window.location.origin) ||
        r.initiatorType === "script" ||
        r.initiatorType === "link" ||
        r.initiatorType === "css" ||
        r.initiatorType === "img"
      ) {
        total += r.decodedBodySize || r.encodedBodySize || r.transferSize || 0;
      }
    }
    return total > 1024 ? total : DEFAULT_APP_SIZE;
  } catch {
    return DEFAULT_APP_SIZE;
  }
}

function Switch(props: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      class="switch"
      role="switch"
      aria-checked={props.checked}
      aria-label={props.label}
      onClick={props.onToggle}
    />
  );
}

function Seg(props: {
  options: { v: string; label: string }[];
  value: string;
  onPick: (v: string) => void;
  label: string;
}) {
  return (
    <div class="seg" role="group" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={o.v === props.value}
          onClick={() => props.onPick(o.v)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SettingsSheet(props: {
  open: boolean;
  settings: Settings;
  entries: JournalEntry[];
  onSet: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  onClose: () => void;
  onExportJson: () => string;
  onExportCsv: () => string;
  onImportJson: (raw: string) => boolean;
  onDeleteAllData: () => void;
  canInstall?: boolean;
  onInstall?: () => void;
}) {
  if (!props.open) return null;

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [appBytes, setAppBytes] = useState<number>(() => getLoadedAppSize());
  const [visible, setVisible] = useState({
    app: true,
    entries: true,
    settings: true,
  });
  const fileRef = useRef<HTMLInputElement>(null);
  const s = props.settings;

  const toggleCategory = (k: "app" | "entries" | "settings") => {
    setVisible((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [props.onClose]);

  useEffect(() => {
    let active = true;
    if (typeof caches !== "undefined") {
      caches
        .keys()
        .then(async (keys) => {
          let total = 0;
          for (const k of keys) {
            if (k.startsWith("jrnl")) {
              const cache = await caches.open(k);
              const reqs = await cache.keys();
              for (const req of reqs) {
                const res = await cache.match(req);
                if (res) {
                  const blob = await res.blob();
                  total += blob.size;
                }
              }
            }
          }
          if (active && total > 0) {
            setAppBytes(total);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, []);

  const storageStats = useMemo(() => {
    const enc = new TextEncoder();
    const entriesBytes =
      props.entries.length > 0
        ? enc.encode(JSON.stringify(props.entries)).length
        : 0;
    const setBytes = enc.encode(JSON.stringify(props.settings)).length;
    const total = appBytes + entriesBytes + setBytes;
    const activeSum =
      (visible.app ? appBytes : 0) +
      (visible.entries ? entriesBytes : 0) +
      (visible.settings ? setBytes : 0);
    const pct = (v: number, show: boolean) =>
      show && activeSum > 0 ? (v / activeSum) * 100 : 0;
    return {
      appBytes,
      entriesBytes,
      setBytes,
      total,
      pctApp: pct(appBytes, visible.app),
      pctEntries: pct(entriesBytes, visible.entries),
      pctSet: pct(setBytes, visible.settings),
    };
  }, [appBytes, props.entries, props.settings, visible]);

  return (
    <>
      <div class="ovl" onClick={props.onClose} />
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Settings">
        <div class="sh-head">
          <b>Settings</b>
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
          {props.canInstall && props.onInstall && (
            <div class="sh-row">
              <div>
                <div>Install jrnl</div>
                <div class="sh-sub">Use offline as a standalone app</div>
              </div>
              <button
                type="button"
                class="sh-install-btn"
                onClick={props.onInstall}
              >
                Install
              </button>
            </div>
          )}

          <div class="sh-row">
            <span>Theme</span>
            <Seg
              label="Theme"
              value={s.theme}
              options={[
                { v: "system", label: "System" },
                { v: "light", label: "Light" },
                { v: "dark", label: "Dark" },
              ]}
              onPick={(v) => props.onSet("theme", v as ThemeName)}
            />
          </div>

          <div class="sh-row">
            <span>Time format</span>
            <Seg
              label="Time format"
              value={s.timeFormat}
              options={[
                { v: "12h", label: "12hr" },
                { v: "24h", label: "24hr" },
              ]}
              onPick={(v) => props.onSet("timeFormat", v as TimeFormat)}
            />
          </div>

          <div class="sh-row">
            <span>Privacy mode</span>
            <Switch
              label="Privacy mode"
              checked={s.privacy}
              onToggle={() => props.onSet("privacy", !s.privacy)}
            />
          </div>

          <div class="sh-row">
            <span>Show stats button</span>
            <Switch
              label="Show stats button"
              checked={s.showStats}
              onToggle={() => props.onSet("showStats", !s.showStats)}
            />
          </div>

          <div class="sh-row">
            <span>Show app switcher</span>
            <Switch
              label="Show app switcher"
              checked={s.showAppSwitcher}
              onToggle={() =>
                props.onSet("showAppSwitcher", !s.showAppSwitcher)
              }
            />
          </div>

          <div class="sh-row">
            <span>Sound</span>
            <Switch
              label="Sound"
              checked={s.sound}
              onToggle={() => props.onSet("sound", !s.sound)}
            />
          </div>

          <div class="sh-row">
            <span>Haptics</span>
            <Switch
              label="Haptics"
              checked={s.haptics}
              onToggle={() => props.onSet("haptics", !s.haptics)}
            />
          </div>

          <div class="sh-storage-box">
            <div class="sh-storage-head">
              <span class="sh-storage-title">Local storage</span>
              <span class="sh-storage-total">
                {formatBytes(storageStats.total)}
              </span>
            </div>
            <div class="sh-storage-bar">
              <div
                class="sh-storage-seg sh-seg-app"
                style={{ width: `${storageStats.pctApp}%` }}
              />
              <div
                class="sh-storage-seg sh-seg-entries"
                style={{ width: `${storageStats.pctEntries}%` }}
              />
              <div
                class="sh-storage-seg sh-seg-settings"
                style={{ width: `${storageStats.pctSet}%` }}
              />
            </div>
            <div class="sh-storage-legend">
              <div
                class="sh-storage-item"
                role="button"
                tabIndex={0}
                aria-pressed={visible.app}
                onClick={() => toggleCategory("app")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleCategory("app");
                  }
                }}
              >
                <span
                  class={`sh-storage-dot ${visible.app ? "sh-dot-app" : "sh-dot-off"}`}
                />
                <span class="sh-storage-label">App</span>
                <span class="sh-storage-val">
                  {formatBytes(storageStats.appBytes)}
                </span>
              </div>
              <div
                class="sh-storage-item"
                role="button"
                tabIndex={0}
                aria-pressed={visible.entries}
                onClick={() => toggleCategory("entries")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleCategory("entries");
                  }
                }}
              >
                <span
                  class={`sh-storage-dot ${visible.entries ? "sh-dot-entries" : "sh-dot-off"}`}
                />
                <span class="sh-storage-label">Entries</span>
                <span class="sh-storage-val">
                  {formatBytes(storageStats.entriesBytes)}
                </span>
              </div>
              <div
                class="sh-storage-item"
                role="button"
                tabIndex={0}
                aria-pressed={visible.settings}
                onClick={() => toggleCategory("settings")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleCategory("settings");
                  }
                }}
              >
                <span
                  class={`sh-storage-dot ${visible.settings ? "sh-dot-settings" : "sh-dot-off"}`}
                />
                <span class="sh-storage-label">Settings</span>
                <span class="sh-storage-val">
                  {formatBytes(storageStats.setBytes)}
                </span>
              </div>
            </div>
          </div>

          <div class="sh-row">
            <span>Backup &amp; Export</span>
            <div class="sh-row-actions">
              <button
                type="button"
                class="sh-install-btn sh-btn-secondary"
                onClick={() =>
                  downloadFile(
                    `jrnl-backup-${new Date().toISOString().slice(0, 10)}.json`,
                    props.onExportJson(),
                    "application/json",
                  )
                }
              >
                JSON
              </button>
              <button
                type="button"
                class="sh-install-btn sh-btn-secondary"
                onClick={() =>
                  downloadFile(
                    `jrnl-export-${new Date().toISOString().slice(0, 10)}.csv`,
                    props.onExportCsv(),
                    "text/csv",
                  )
                }
              >
                CSV
              </button>
              <button
                type="button"
                class="sh-install-btn sh-btn-secondary"
                onClick={() => fileRef.current?.click()}
              >
                Import
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                style={{ display: "none" }}
                onChange={(e) => {
                  const file = (e.target as HTMLInputElement).files?.[0];
                  if (!file) return;
                  file.text().then((txt) => {
                    props.onImportJson(txt);
                  });
                  (e.target as HTMLInputElement).value = "";
                }}
              />
            </div>
          </div>

          <div class="sh-row sh-delete-row sh-last">
            <div class="sh-delete-head">
              <div>
                <div>Delete all data</div>
                <div class="sh-sub">Reset settings and all entries</div>
              </div>
              {!confirmDelete && (
                <button
                  type="button"
                  class="sh-install-btn sh-danger-btn"
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete
                </button>
              )}
            </div>
            {confirmDelete && (
              <div class="sh-delete-confirm">
                <div class="sh-delete-warn">
                  This permanently deletes all local entries and settings. This
                  cannot be undone.
                </div>
                <div class="sh-delete-actions">
                  <button
                    type="button"
                    class="sh-install-btn sh-btn-secondary"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    class="sh-install-btn sh-danger-btn"
                    onClick={() => {
                      setConfirmDelete(false);
                      props.onDeleteAllData();
                    }}
                  >
                    Confirm Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
