// App state container: load once, save on every change, follow other tabs (spec 7.1).
// No React and no DOM globals: storage and the event target are passed in, so tests use fakes.
import { STORAGE_KEY, seed, validateV2, type StateV2 } from "./state";
import { load, save } from "./migrate";
import { exportFile, writeSafetyCopy, type ExportFile, type ImportResult } from "./backup";
import { withStart } from "./videoPlan";
import type { StorageLike } from "./storage";
import { dayOf, type Day } from "./dates";
import { clearBoards, loadBoards, mergeBoards } from "./whiteboard";

export interface Snapshot {
  readonly state: StateV2;
  /** False when storage is unavailable or the last save failed. */
  readonly storageOk: boolean;
  /** Load warning (unreadable data), shown once to the user; null if none. */
  readonly warning: string | null;
  /**
   * Bumped each time a `storage` event from another tab replaces the state. Lets the UI tell an
   * outside write (import, reset or work done elsewhere) from a change made in this tab.
   */
  readonly external: number;
}

/** Result of Import or Reset: the safety copy key, or null when it could not be written. */
export interface ReplaceResult {
  safetyCopy: string | null;
}

/** Minimal event target: `window` in the app, a plain EventTarget in tests. */
export interface EventSource {
  addEventListener(type: "storage", fn: (e: Event) => void): void;
  removeEventListener(type: "storage", fn: (e: Event) => void): void;
}

export interface Store {
  getSnapshot(): Snapshot;
  subscribe(fn: () => void): () => void;
  /** Apply a change and save it. Returning the same object is a no-op. */
  update(fn: (s: StateV2) => StateV2): void;
  /**
   * Keep a safety copy of the current state, then apply a parsed import (spec 7.4, 7.6).
   * A v1 import merges its NeetCode fields onto the state as it is now, not as it was when parsed.
   */
  applyImport(result: Extract<ImportResult, { ok: true }>): ReplaceResult;
  /** Keep a safety copy, then reset to the seed (spec 7.5, 7.6). */
  reset(): ReplaceResult;
  /** Set `lastExport = today`, save, and return the file to download. */
  exportNow(today: Day): ExportFile;
  /** Follow `storage` events from other tabs. Returns a function that stops listening. */
  listen(source: EventSource): () => void;
  readonly storage: StorageLike | null;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function createStore(storage: StorageLike | null, now: () => number = Date.now): Store {
  const loaded = load(storage, now);
  let snap: Snapshot = { state: loaded.state, storageOk: loaded.storageOk, warning: loaded.warning, external: 0 };
  // Initial read failed: stored data may exist. Keep state in memory, never overwrite it.
  const readFailed = loaded.readFailed === true;
  const subs = new Set<() => void>();

  const set = (next: StateV2, persist: boolean) => {
    // A null start (first open, Reset, an old backup) becomes today: Day 1 of the Video plan.
    const state = persist ? withStart(next, dayOf(new Date(now()))) : next;
    const storageOk = persist && !readFailed ? save(storage, state) : snap.storageOk;
    // Not persisted means it came from another tab.
    snap = { ...snap, state, storageOk, external: persist ? snap.external : snap.external + 1 };
    subs.forEach((fn) => fn());
  };

  if (snap.state.start === null) set(snap.state, true); // first open

  const onStorage = (e: Event) => {
    const { key, newValue } = e as Event & { key?: string | null; newValue?: string | null };
    if (key !== STORAGE_KEY || newValue == null) return;
    const v = validateV2(parseJson(newValue));
    if (v) set(v.state, false); // another tab already saved it
  };

  return {
    storage,
    getSnapshot: () => snap,
    subscribe(fn) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
    update(fn) {
      const next = fn(snap.state);
      if (next !== snap.state) set(next, true);
    },
    applyImport(result) {
      const safetyCopy = writeSafetyCopy(storage, snap.state, "import", now);
      const { solved, shaky, reviews, lastExport } = result.state;
      set(result.kind === "v1" ? { ...snap.state, solved, shaky, reviews, lastExport } : result.state, true);
      if (result.kind === "v2" && result.boards) mergeBoards(storage, result.boards);
      return { safetyCopy };
    },
    reset() {
      const safetyCopy = writeSafetyCopy(storage, snap.state, "reset", now);
      set(seed(), true);
      clearBoards(storage);
      return { safetyCopy };
    },
    exportNow(today) {
      const file = exportFile(snap.state, today, loadBoards(storage));
      set(file.state, true);
      return file;
    },
    listen(source) {
      source.addEventListener("storage", onStorage);
      return () => source.removeEventListener("storage", onStorage);
    },
  };
}
