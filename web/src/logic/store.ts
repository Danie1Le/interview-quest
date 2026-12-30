// App state container: load once, save on every change, follow other tabs (spec 7.1).
// No React and no DOM globals: storage and the event target are passed in, so tests use fakes.
import { STORAGE_KEY, seed, validateV2, type StateV2 } from "./state";
import { load, save } from "./migrate";
import { SAFETY_KEEP, corruptKeys, exportFile, pruneSafetyCopies, writeSafetyCopy, type ExportFile, type ImportResult, type SafetyCopy } from "./backup";
import { autoStart, withStart } from "./videoPlan";
import { readKey, removeKey, type StorageLike } from "./storage";
import type { Day } from "./dates";
import { clearBoards, loadBoards, mergeBoards, replaceBoards, saveBoard, type Shape } from "./whiteboard";
import { mergeSync, stamp, type SyncData } from "./sync";

export interface Snapshot {
  readonly state: StateV2;
  /** False when storage is unavailable or the last save failed. */
  readonly storageOk: boolean;
  /** Load warning (unreadable data), shown once to the user; null if none. */
  readonly warning: string | null;
  /**
   * Bumped each time a `storage` event from another tab replaces the state. Lets the UI tell an
   * outside write (import, reset or work done elsewhere) from a change made in this tab. An open
   * Board reloads from storage on it: a tab writes the Boards before the state, so they are there.
   */
  readonly external: number;
  /** Bumped each time `applySync` saves a merge, so an open Board reloads from storage. */
  readonly synced: number;
}

/** Result of Import, Reset or Restore: the safety copy key, or null when none was kept. */
export interface ReplaceResult {
  safetyCopy: string | null;
  /** Import only: the change could not be saved, so it was undone. */
  refused?: true;
}

/** Minimal event target: `window` in the app, a plain EventTarget in tests. */
export interface EventSource {
  addEventListener(type: "storage", fn: (e: Event) => void): void;
  removeEventListener(type: "storage", fn: (e: Event) => void): void;
}

export interface Store {
  getSnapshot(): Snapshot;
  subscribe(fn: () => void): () => void;
  /** Apply a change and save it, with the time of each entry it changes. Returning the same object is a no-op. */
  update(fn: (s: StateV2) => StateV2): void;
  /** Save one Board (empty removes it) and record when it changed. False when not saved. */
  saveBoard(id: string, shapes: Shape[]): boolean;
  /** The local snapshot to merge with a pulled one. */
  syncData(): SyncData;
  /**
   * Save a merged snapshot as it is: its times are kept, not restamped. The Boards are written
   * first and the state only once they are, so the times never claim a Board that is not saved.
   * False when either could not be saved.
   */
  applySync(merged: SyncData): boolean;
  /**
   * Keep a safety copy of the current state, then apply a parsed import (spec 7.4, 7.6).
   * A v1 import merges its NeetCode fields onto the state as it is now, not as it was when parsed.
   * When no copy can be kept, or the import cannot be saved next to it, it changes nothing (null): ask, then pass
   * `withoutCopy`, which writes no copy, so the import gets all the room there is. When the progress or the file's
   * Boards cannot be saved even then, or storage is off, everything stays as it was (`refused`).
   */
  applyImport(result: Extract<ImportResult, { ok: true }>, withoutCopy?: boolean): ReplaceResult;
  /**
   * Keep a safety copy, then reset to the seed (spec 7.5, 7.6). Every removal is recorded.
   * When no copy can be kept (null), it changes nothing: ask, then pass `withoutCopy`, which writes no copy.
   */
  reset(withoutCopy?: boolean): ReplaceResult;
  /**
   * Swap the current state with a safety copy (spec 7.6): keep a safety copy of the current state, apply `copy`,
   * then remove `copy`, which is now the current state. Changes nothing (null) when the current state could not
   * be kept or the restored one could not be saved. Boards are not in safety copies and stay as they are.
   */
  restore(copy: SafetyCopy): ReplaceResult;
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
  let snap: Snapshot = { state: withStart(loaded.state), storageOk: loaded.storageOk, warning: loaded.warning, external: 0, synced: 0 };
  // Initial read failed: stored data may exist. Keep state in memory, never overwrite it.
  const readFailed = loaded.readFailed === true;
  const subs = new Set<() => void>();

  /** With `undoTo`, a failed save puts that snapshot back and tells no subscriber, so Sync never sees the change. */
  const set = (next: StateV2, persist: boolean, undoTo?: Snapshot) => {
    const state = withStart(next); // after the stamp, so an automatic Start date gets no change time
    const storageOk = persist && !readFailed ? save(storage, state) : snap.storageOk;
    if (undoTo && !storageOk) {
      snap = undoTo;
      return;
    }
    // Not persisted means it came from another tab.
    snap = { ...snap, state, storageOk, external: persist ? snap.external : snap.external + 1 };
    subs.forEach((fn) => fn());
  };

  /**
   * Run `writeBoards` if given, then save `next` with every entry that differs from the current
   * state and Boards stamped now. The Boards are read back after the write, so a failed write
   * records nothing. Returns what `writeBoards` returned; with `undoTo`, false from it changes nothing.
   * shortcut: reads and diffs every Board on each save; keep Boards in memory if big Boards make saves slow.
   */
  const change = (next: StateV2, writeBoards?: () => unknown, undoTo?: Snapshot): unknown => {
    const before = loadBoards(storage);
    const written = writeBoards?.();
    if (undoTo && written === false) {
      snap = undoTo;
      return written;
    }
    const after = writeBoards ? loadBoards(storage) : before;
    set(stamp({ state: snap.state, boards: before }, { state: next, boards: after }, now()), true, undoTo);
    return written;
  };

  /**
   * An automatic Start date brought back by an Undo, an import or a restore stays automatic: taken on before the
   * diff, it gets no change time. Over one that has a time (set by hand here, or a Reset) it needs a time too, or
   * Sync brings the old one back.
   */
  const keepAutoStart = (next: StateV2) => {
    if (next.start !== null && autoStart(next) && autoStart(snap.state)) snap = { ...snap, state: { ...snap.state, start: next.start } };
  };

  /** Replace the whole state with one from a file or a safety copy, stamped like any change, so it sticks through Sync. */
  const replaceState = (raw: StateV2, writeBoards?: () => unknown, undoTo?: Snapshot) => {
    const next = withStart(raw);
    keepAutoStart(next);
    change(next, writeBoards, undoTo);
  };

  /** Merge a save per entry into the state and save it, so the newer change of each entry stays. False when not saved. */
  const mergeIn = (raw: object): boolean => {
    const local = { state: snap.state, boards: loadBoards(storage) };
    const merged = mergeSync(local, { ...raw, boards: local.boards }, now());
    if (merged) set(merged.state, true);
    return merged !== null && snap.storageOk;
  };

  // An old-app page that loaded a new save kept it under a corrupt key and saved a fresh state over it
  // (ADR 0005). Merge each such copy (version 3, read whole) back in once, then remove it. Others stay:
  // an older copy may predate change times and bring back a removed entry.
  if (!readFailed) {
    for (const key of corruptKeys(storage)) {
      const raw = parseJson(readKey(storage, key) ?? "");
      const v3 = (raw as { version?: unknown } | undefined)?.version === 3;
      if (v3 && validateV2(raw)?.dropped === 0 && mergeIn(raw as object)) removeKey(storage, key);
    }
  }

  const onStorage = (e: Event) => {
    const { key, newValue } = e as Event & { key?: string | null; newValue?: string | null };
    if (key !== STORAGE_KEY || newValue == null) return;
    const raw = parseJson(newValue);
    const v = validateV2(raw);
    if (!v) return;
    if ((raw as { version: unknown }).version !== 2) return set(v.state, false); // another tab already saved it
    // A tab still running the old app saved the old shape over ours: merge it in, so our newer changes stay (ADR 0005).
    mergeIn(raw as object);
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
      if (next === snap.state) return;
      keepAutoStart(next);
      change(next);
    },
    saveBoard(id, shapes) {
      return change(snap.state, () => saveBoard(storage, id, shapes)) === true;
    },
    syncData: () => ({ state: snap.state, boards: loadBoards(storage) }),
    applySync(merged) {
      if (!replaceBoards(storage, merged.boards)) return false;
      snap = { ...snap, synced: snap.synced + 1 };
      set(merged.state, true);
      return snap.storageOk;
    },
    applyImport(result, withoutCopy = false) {
      if (storage === null || readFailed) return { safetyCopy: null, refused: true }; // never saved, with a copy or not
      const before = snap;
      const safetyCopy = withoutCopy ? null : writeSafetyCopy(storage, before.state, "import", now, Infinity); // pruned once it is saved
      if (safetyCopy === null && !withoutCopy) return { safetyCopy };
      let putBoardsBack = () => {};
      const { solved, shaky, reviews, lastExport } = result.state;
      // What the import replaces or removes is stamped now, so it sticks through Sync.
      if (result.kind === "v1") change({ ...before.state, solved, shaky, reviews, lastExport }, undefined, before);
      else {
        const { boards } = result;
        const writeBoards = () => {
          const back = mergeBoards(storage, boards!);
          if (back) putBoardsBack = back;
          return back !== null;
        };
        replaceState(result.state, boards && writeBoards, before);
      }
      if (snap === before) {
        if (safetyCopy !== null) removeKey(storage, safetyCopy); // first: the old Boards may need its space
        putBoardsBack();
        // The copy may have taken the room the import needs: that is worth asking about.
        return withoutCopy ? { safetyCopy: null, refused: true } : { safetyCopy: null };
      }
      if (safetyCopy !== null) pruneSafetyCopies(storage, SAFETY_KEEP);
      return { safetyCopy };
    },
    reset(withoutCopy = false) {
      const safetyCopy = withoutCopy ? null : writeSafetyCopy(storage, snap.state, "reset", now);
      if (safetyCopy === null && !withoutCopy) return { safetyCopy };
      change(seed(), () => clearBoards(storage));
      return { safetyCopy };
    },
    restore(copy) {
      const before = snap;
      const safetyCopy = writeSafetyCopy(storage, before.state, "restore", now, Infinity); // pruned once it is saved
      if (safetyCopy === null) return { safetyCopy };
      replaceState(copy.state, undefined, before);
      if (snap === before) {
        removeKey(storage, safetyCopy); // not saved: `copy` is the newest again
        return { safetyCopy: null };
      }
      // One more than usual for a moment, so the swap never pushes an older copy out.
      pruneSafetyCopies(storage, SAFETY_KEEP + 1);
      if (copy.dropped === 0) removeKey(storage, copy.key);
      return { safetyCopy };
    },
    exportNow(today) {
      change({ ...snap.state, lastExport: today });
      return exportFile(snap.state, today, loadBoards(storage));
    },
    listen(source) {
      source.addEventListener("storage", onStorage);
      return () => source.removeEventListener("storage", onStorage);
    },
  };
}
