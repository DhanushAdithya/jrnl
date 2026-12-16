import { useEffect, useState } from "preact/hooks";
import { idbGet, idbSet } from "./db";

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

const LS_KEY = "jrnl_data_v1";
const IDB_KEY_ENTRIES = "entries";

let entriesState: JournalEntry[] = [];
let toastState: ToastData | null = null;
let toastSeq = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;
let initPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const fn of listeners) fn();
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

function readLocalStorage(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { entries?: unknown } | unknown[];
    if (Array.isArray(parsed)) return normalizeEntries(parsed);
    if (parsed && typeof parsed === "object") {
      return normalizeEntries(parsed.entries);
    }
    return [];
  } catch {
    return [];
  }
}

function persistEntries(entries: JournalEntry[]): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ entries }));
  } catch {
    // Ignore storage quota errors; IndexedDB remains primary.
  }
  void idbSet(IDB_KEY_ENTRIES, entries);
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
    const apply = (dark: boolean) => {
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    };
    apply(mq.matches);
    mq.addEventListener("change", (e) => apply(e.matches));
  } catch {
    // Ignore environments without matchMedia.
  }
}

export async function initStore(): Promise<void> {
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const lsEntries = readLocalStorage();
    entriesState = lsEntries;

    const idbEntries = await idbGet<unknown>(IDB_KEY_ENTRIES);
    if (idbEntries !== null) {
      const normalized = normalizeEntries(idbEntries);
      if (normalized.length > 0 || lsEntries.length === 0) {
        entriesState = normalized;
      } else if (lsEntries.length > 0) {
        void idbSet(IDB_KEY_ENTRIES, lsEntries);
      }
    } else if (lsEntries.length > 0) {
      void idbSet(IDB_KEY_ENTRIES, lsEntries);
    }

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

export function addEntry(
  rawText: string,
  customTs?: number,
): JournalEntry | null {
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
  persistEntries(entriesState);
  notify();
  return entry;
}

export function deleteEntry(id: string): void {
  const target = entriesState.find((e) => e.id === id);
  if (!target) return;

  entriesState = entriesState.filter((e) => e.id !== id);
  persistEntries(entriesState);
  notify();

  showToast("Entry deleted", {
    label: "Undo",
    onClick: () => {
      if (entriesState.some((e) => e.id === target.id)) return;
      entriesState = [...entriesState, target].sort(compareEntries);
      persistEntries(entriesState);
      notify();
    },
  });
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
    toast: toastState,
    addEntry,
    deleteEntry,
    dismissToast,
  };
}
