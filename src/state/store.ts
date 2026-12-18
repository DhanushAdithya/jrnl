import { useEffect, useState } from "preact/hooks";
import { triggerFeedback } from "../ui/feedback";
import { idbClear, idbGet, idbSet } from "./db";
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  type Settings,
  type ThemeName,
} from "./settings";

export interface JournalEntry {
  id: string;
  text: string;
  ts: number;
  createdAt: number;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastData {
  id: number;
  message: string;
  action?: ToastAction;
}

export type SheetKind = "settings" | "search" | "stats" | null;

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const LS_KEY = "jrnl_data_v1";
const IDB_KEY_ENTRIES = "entries";
const IDB_KEY_SETTINGS = "settings";

let entriesState: JournalEntry[] = [];
let settingsState: Settings = { ...DEFAULT_SETTINGS };
let sheetState: SheetKind = null;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let toastState: ToastData | null = null;
let toastSeq = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;
let initPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const fn of listeners) fn();
}

function resolveTheme(theme: ThemeName): "light" | "dark" {
  if (theme === "light" || theme === "dark") return theme;
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
  ) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return "light";
}

export function applyTheme(theme: ThemeName): void {
  if (typeof document === "undefined") return;
  const resolved = resolveTheme(theme);
  document.documentElement.dataset.theme = resolved;
  const metas = document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  for (const meta of metas) {
    if (!meta.media) {
      meta.content = resolved === "dark" ? "#101014" : "#fafafa";
    }
  }
}

function compareEntries(a: JournalEntry, b: JournalEntry): number {
  return a.ts - b.ts || a.createdAt - b.createdAt || a.id.localeCompare(b.id);
}

function normalizeEntries(raw: unknown): JournalEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: JournalEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Partial<JournalEntry>;
    if (
      typeof obj.id !== "string" ||
      typeof obj.text !== "string" ||
      typeof obj.ts !== "number" ||
      !Number.isFinite(obj.ts)
    ) {
      continue;
    }
    valid.push({
      id: obj.id,
      text: obj.text,
      ts: obj.ts,
      createdAt:
        typeof obj.createdAt === "number" && Number.isFinite(obj.createdAt)
          ? obj.createdAt
          : obj.ts,
    });
  }
  valid.sort(compareEntries);
  return valid;
}

function readLocalStorage(): {
  entries: JournalEntry[];
  settings: Settings | null;
} {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { entries: [], settings: null };
    const parsed = JSON.parse(raw) as
      | { entries?: unknown; settings?: Partial<Settings> }
      | unknown[];
    if (Array.isArray(parsed)) {
      return { entries: normalizeEntries(parsed), settings: null };
    }
    if (parsed && typeof parsed === "object") {
      return {
        entries: normalizeEntries(parsed.entries),
        settings: parsed.settings ? normalizeSettings(parsed.settings) : null,
      };
    }
    return { entries: [], settings: null };
  } catch {
    return { entries: [], settings: null };
  }
}

function persistLocal(): void {
  try {
    localStorage.setItem(
      LS_KEY,
      JSON.stringify({
        entries: entriesState,
        settings: settingsState,
      }),
    );
  } catch {
    // Ignore storage quota errors; IndexedDB remains primary.
  }
}

function persistEntries(): void {
  persistLocal();
  void idbSet(IDB_KEY_ENTRIES, entriesState);
}

function persistSettings(): void {
  persistLocal();
  void idbSet(IDB_KEY_SETTINGS, settingsState);
}

function makeId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function initThemeListener(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  try {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", () => {
      if (settingsState.theme === "system") {
        applyTheme("system");
      }
    });
  } catch {
    // Ignore environments without matchMedia.
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

export async function installApp(): Promise<void> {
  if (!deferredPrompt) return;
  const prompt = deferredPrompt;
  deferredPrompt = null;
  notify();
  await prompt.prompt();
  await prompt.userChoice;
}

export async function initStore(): Promise<void> {
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const ls = readLocalStorage();
    entriesState = ls.entries;
    settingsState = ls.settings ?? { ...DEFAULT_SETTINGS };

    const [idbEntries, idbSettings] = await Promise.all([
      idbGet<unknown>(IDB_KEY_ENTRIES),
      idbGet<Partial<Settings>>(IDB_KEY_SETTINGS),
    ]);

    if (idbEntries !== null) {
      const normalized = normalizeEntries(idbEntries);
      if (normalized.length > 0 || ls.entries.length === 0) {
        entriesState = normalized;
      } else if (ls.entries.length > 0) {
        void idbSet(IDB_KEY_ENTRIES, ls.entries);
      }
    } else if (ls.entries.length > 0) {
      void idbSet(IDB_KEY_ENTRIES, ls.entries);
    }

    if (idbSettings !== null) {
      settingsState = normalizeSettings(idbSettings);
    } else if (ls.settings !== null) {
      void idbSet(IDB_KEY_SETTINGS, settingsState);
    }

    applyTheme(settingsState.theme);
    initialized = true;
    notify();
  })();

  return initPromise;
}

export function showToast(
  message: string,
  action?: ToastAction,
  durationMs = 5000,
): void {
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  const id = ++toastSeq;
  toastState = { id, message, action };
  notify();

  if (durationMs > 0) {
    toastTimer = setTimeout(() => {
      if (toastState?.id === id) {
        toastState = null;
        toastTimer = null;
        notify();
      }
    }, durationMs);
  }
}

export function dismissToast(): void {
  if (toastTimer !== null) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  if (toastState !== null) {
    toastState = null;
    notify();
  }
}

export function setSheet(sheet: SheetKind): void {
  sheetState = sheet;
  notify();
}

export function setSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
): void {
  const prev = settingsState[key];
  settingsState = normalizeSettings({ ...settingsState, [key]: value });
  if (key === "theme") applyTheme(settingsState.theme);
  if (key === "showStats" && value === false && sheetState === "stats") {
    sheetState = null;
  }
  if (typeof value === "boolean") {
    triggerFeedback(settingsState, value ? "on" : "off");
  } else if (prev !== value) {
    triggerFeedback(settingsState, "on");
  }
  persistSettings();
  notify();
}

export function addEntry(
  rawText: string,
  customTs?: number,
): JournalEntry | null {
  if (settingsState.locked) return null;
  const text = rawText.trim();
  if (!text) return null;

  const now = Date.now();
  const entry: JournalEntry = {
    id: makeId(),
    text,
    ts:
      typeof customTs === "number" && Number.isFinite(customTs)
        ? customTs
        : now,
    createdAt: now,
  };

  entriesState = [...entriesState, entry].sort(compareEntries);
  triggerFeedback(settingsState, "on");
  persistEntries();
  notify();
  return entry;
}

export function deleteEntry(id: string): void {
  if (settingsState.locked) return;
  const target = entriesState.find((e) => e.id === id);
  if (!target) return;

  entriesState = entriesState.filter((e) => e.id !== id);
  triggerFeedback(settingsState, "off");
  persistEntries();
  notify();

  showToast("Entry deleted", {
    label: "Undo",
    onClick: () => {
      if (entriesState.some((e) => e.id === target.id)) return;
      entriesState = [...entriesState, target].sort(compareEntries);
      triggerFeedback(settingsState, "on");
      persistEntries();
      notify();
    },
  });
}

export function exportJson(): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: settingsState,
      entries: entriesState,
    },
    null,
    2,
  );
}

function escapeCsvCell(val: string): string {
  if (/[",\n\r]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

export function exportCsv(): string {
  const lines = ["date,time,timestamp,text"];
  for (const e of entriesState) {
    const dt = new Date(e.ts);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    const hh = String(dt.getHours()).padStart(2, "0");
    const mm = String(dt.getMinutes()).padStart(2, "0");
    lines.push(
      `${y}-${m}-${d},${hh}:${mm},${dt.toISOString()},${escapeCsvCell(e.text)}`,
    );
  }
  return lines.join("\n");
}

export function importJson(raw: string): boolean {
  try {
    const parsed = JSON.parse(raw) as
      | { entries?: unknown; settings?: Partial<Settings> }
      | unknown[];
    const rawEntries = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object"
        ? parsed.entries
        : null;

    if (!Array.isArray(rawEntries)) {
      showToast("Invalid backup file");
      return false;
    }

    const imported = normalizeEntries(rawEntries);
    const byId = new Map<string, JournalEntry>();
    for (const e of entriesState) byId.set(e.id, e);
    for (const e of imported) byId.set(e.id, e);
    entriesState = Array.from(byId.values()).sort(compareEntries);

    if (!Array.isArray(parsed) && parsed.settings) {
      settingsState = normalizeSettings(parsed.settings);
      applyTheme(settingsState.theme);
      persistSettings();
    }

    persistEntries();
    triggerFeedback(settingsState, "on");
    notify();
    showToast(
      `Imported ${imported.length} ${imported.length === 1 ? "entry" : "entries"}`,
    );
    return true;
  } catch {
    showToast("Invalid backup file");
    return false;
  }
}

export function deleteAllData(): void {
  entriesState = [];
  settingsState = { ...DEFAULT_SETTINGS };
  sheetState = null;
  applyTheme(settingsState.theme);
  try {
    localStorage.removeItem(LS_KEY);
  } catch {}
  void idbClear();
  notify();
  showToast("All data deleted");
}

export function useStore() {
  const [, setTick] = useState(0);

  useEffect(() => {
    const fn = () => setTick((t) => t + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  return {
    entries: entriesState,
    settings: settingsState,
    sheet: sheetState,
    toast: toastState,
    canInstall: deferredPrompt !== null,
    setSheet,
    setSetting,
    addEntry,
    deleteEntry,
    dismissToast,
    exportJson,
    exportCsv,
    importJson,
    deleteAllData,
    installApp,
  };
}
