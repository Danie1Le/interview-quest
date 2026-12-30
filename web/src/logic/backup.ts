// Export, import, reset and safety copies (spec 7.4, 7.5, 7.6).
import { CORRUPT_PREFIX, SAFETY_PREFIX, isPlainObject, validateV2, type StateV2 } from "./state";
import { carryV1 } from "./migrate";
import { keysWithPrefix, readKey, removeKey, writeKey, type StorageLike } from "./storage";
import { dayOf, type Day } from "./dates";
import { validateBoards, type Boards } from "./whiteboard";

export const IMPORT_FAILED = "Import failed: not a valid progress file. Nothing changed.";
export const CONFIRM_V2 = "Replace your current progress with this file?";
export const CONFIRM_V1 = "Replace your NeetCode progress with this v1 file? Lesson progress is kept.";
export const SAFETY_COPY_FAILED = "Could not keep a safety copy.";
export const IMPORT_REFUSED = "This browser could not save the change, so nothing was imported. Your progress and drawings are as they were.";
export const RESTORE_UNREADABLE = "The safety copy could not be read. Nothing changed.";
export const RESTORE_REFUSED = "This browser could not save the change, so nothing was restored. Your progress is as it was.";
/** Safety copies kept after pruning. */
export const SAFETY_KEEP = 3;
export const MAX_IMPORT_BYTES = 5_000_000;
export const NOT_SAVED = "Not saved: progress is only in this tab.";

/** True when a file is too big to be a real progress file (read nothing). */
export function tooLarge(size: number): boolean {
  return size > MAX_IMPORT_BYTES;
}

/** Result line for Import/Reset: failed save or safety copy → error-styled. */
export function resultMessage(base: string, safetyCopy: unknown, storageOk: boolean): { text: string; error: boolean } {
  const parts = [base];
  if (!safetyCopy) parts.push(SAFETY_COPY_FAILED);
  if (!storageOk) parts.push(NOT_SAVED);
  return { text: parts.join(" "), error: !safetyCopy || !storageOk };
}

export interface ExportFile {
  /** The state with `lastExport = today`; the caller saves it. */
  state: StateV2;
  filename: string;
  text: string;
}

/**
 * Build the export file: `interview-quest-v2-YYYY-MM-DD.json`, pretty JSON, `lastExport = today`.
 * Saved whiteboards ride along under `boards` when there are any.
 */
export function exportFile(current: StateV2, today: Day, boards: Boards = {}): ExportFile {
  const state = { ...current, lastExport: today };
  const file = Object.keys(boards).length > 0 ? { ...state, boards } : state;
  return { state, filename: `interview-quest-v2-${today}.json`, text: JSON.stringify(file, null, 2) };
}

export type ImportResult =
  /** `boards`: validated whiteboards from the file; undefined for files without boards. */
  | { ok: true; kind: "v2"; state: StateV2; dropped: number; confirm: string; boards?: Boards }
  | { ok: true; kind: "v1"; state: StateV2; dropped: 0; confirm: string }
  | { ok: false; error: string };

/**
 * Validate an untrusted v2 backup (an Import file or a synced row): the state via `validateV2`, the
 * Boards via `validateBoards`. Null for a bad top level. `boards` is undefined when the value has none.
 */
export function readBackup(raw: unknown): { state: StateV2; dropped: number; boards?: Boards } | null {
  const v = validateV2(raw);
  if (!v) return null;
  const boards = (raw as Record<string, unknown>).boards;
  return { ...v, boards: boards === undefined ? undefined : validateBoards(boards) };
}

/**
 * Parse an import file against the current state. Pure: writes nothing.
 * v2 file (schema version 2 or 3) → the whole state is replaced. v1 file → only the NeetCode fields are replaced;
 * the current `lessons` and `recall` are kept. Anything else → `IMPORT_FAILED`.
 */
export function parseImport(text: string, current: StateV2): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: IMPORT_FAILED };
  }
  if (isPlainObject(raw) && "version" in raw) {
    const v = readBackup(raw);
    return v ? { ok: true, kind: "v2", ...v, confirm: CONFIRM_V2 } : { ok: false, error: IMPORT_FAILED };
  }
  const v1 = carryV1(raw);
  if (!v1) return { ok: false, error: IMPORT_FAILED };
  const { solved, shaky, reviews, lastExport } = v1;
  return {
    ok: true,
    kind: "v1",
    state: { ...current, solved, shaky, reviews, lastExport },
    dropped: 0,
    confirm: CONFIRM_V1,
  };
}

const epochOf = (key: string) => {
  const n = Number(key.slice(key.lastIndexOf("-") + 1));
  return Number.isFinite(n) ? n : 0;
};

/**
 * When a safety copy was made. Its key ends in that time, plus a second, later number when an existing copy
 * had a later time (a clock that was once ahead): `epochOf` sorts by the last number, so the new copy is the newest.
 */
const madeAt = (key: string) => Number(/(\d+)(?:-\d+)?$/.exec(key)?.[1] ?? 0);

/** Safety copies, newest first. */
export function safetyCopyKeys(storage: StorageLike | null): string[] {
  return keysWithPrefix(storage, SAFETY_PREFIX).sort((a, b) => epochOf(b) - epochOf(a));
}

export interface SafetyCopy {
  key: string;
  /** The day it was made. */
  day: Day;
  state: StateV2;
  /** Entries that were invalid and left out. */
  dropped: number;
}

/** The newest safety copy, checked like an Import file; null when there is none or it cannot be read. */
export function newestSafetyCopy(storage: StorageLike | null): SafetyCopy | null {
  const key = safetyCopyKeys(storage)[0];
  if (key === undefined) return null;
  try {
    const v = validateV2(JSON.parse(readKey(storage, key) ?? ""));
    return v && { key, day: dayOf(new Date(madeAt(key))), ...v };
  } catch {
    return null;
  }
}

/** Raw copies of unreadable data, newest first. Never pruned; the store merges back and removes only an old-app copy of a version 3 save. */
export function corruptKeys(storage: StorageLike | null): string[] {
  return keysWithPrefix(storage, CORRUPT_PREFIX).sort((a, b) => epochOf(b) - epochOf(a));
}

/**
 * Write `current` to `interview-quest-v2-before-<reason>-<epoch ms>`, always as the newest safety copy, then
 * keep only the newest `keep`. Returns the key written, or null when the write failed (nothing is pruned).
 */
export function writeSafetyCopy(
  storage: StorageLike | null,
  current: StateV2,
  reason: "import" | "reset" | "restore",
  now: () => number = Date.now,
  keep = SAFETY_KEEP,
): string | null {
  const made = now();
  const newest = epochOf(safetyCopyKeys(storage)[0] ?? "");
  const key = `${SAFETY_PREFIX}${reason}-${made}${newest >= made ? `-${newest + 1}` : ""}`;
  if (!writeKey(storage, key, JSON.stringify(current))) return null;
  pruneSafetyCopies(storage, keep);
  return key;
}

/** Remove all but the newest `keep` safety copies (best effort). */
export function pruneSafetyCopies(storage: StorageLike | null, keep: number): void {
  for (const old of safetyCopyKeys(storage).slice(keep)) removeKey(storage, old);
}

