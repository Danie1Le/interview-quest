// Load, first run and v1 carry-over (spec 7.3, 7.4).
import {
  CORRUPT_PREFIX,
  STORAGE_KEY,
  Tally,
  V1_STORAGE_KEY,
  isPlainObject,
  seed,
  validateNeetCodeFields,
  validateV2,
  type StateV2,
} from "./state";
import { readKey, writeKey, type StorageLike } from "./storage";

export interface LoadResult {
  state: StateV2;
  /** False when storage could not be read or the state could not be saved. */
  storageOk: boolean;
  /** Message for the user when stored data was unreadable; null otherwise. */
  warning: string | null;
  /** True when the stored value could not be read at all: it may still exist, so never overwrite it. */
  readFailed?: boolean;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Save the state; false when storage is unavailable or full. */
export function save(storage: StorageLike | null, state: StateV2): boolean {
  return writeKey(storage, STORAGE_KEY, JSON.stringify(state));
}

/**
 * Carry v1 NeetCode progress over: copies only `solved`, `shaky`, `reviews`, `lastExport`.
 * Every other v1 field (XP, achievements, timer, ...) is ignored, even when malformed.
 * Returns null if `raw` is not a v1 state or any carried field or entry is malformed.
 * Unknown NeetCode slugs are dropped silently, as in validateV2.
 */
export function carryV1(raw: unknown): StateV2 | null {
  if (!isPlainObject(raw) || "version" in raw || !isPlainObject(raw.solved)) return null;
  const t = new Tally();
  const nc = validateNeetCodeFields(
    raw as typeof raw & { solved: Record<string, unknown> },
    t,
    true, // v1 treated a missing solved.p1 / solved.p2 as empty
  );
  if (!nc || t.dropped > 0) return null;
  return { version: 2, lessons: {}, recall: {}, ...nc };
}

/** v1 carry-over if `interview-quest-v1` holds a valid v1 state, else the seed. Never writes v1. */
export function firstRun(storage: StorageLike | null): StateV2 {
  const v1raw = readKey(storage, V1_STORAGE_KEY);
  const carried = v1raw === null ? null : carryV1(parseJson(v1raw));
  return carried ?? seed();
}

const droppedText = (n: number) =>
  n === 1 ? "1 saved entry was unreadable and was dropped." : `${n} saved entries were unreadable and were dropped.`;

/**
 * Load the state from storage (spec 7.3). Never throws.
 * Unreadable or partly dropped data is first copied raw to `interview-quest-v2-corrupt-<epoch ms>`.
 */
export function load(storage: StorageLike | null, now: () => number = Date.now): LoadResult {
  let raw: string | null;
  try {
    if (!storage) throw new Error("storage unavailable");
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { state: firstRun(storage), storageOk: false, warning: null, readFailed: true };
  }

  if (raw === null) {
    const state = firstRun(storage);
    return { state, storageOk: save(storage, state), warning: null };
  }

  const v = validateV2(parseJson(raw));
  if (v && v.dropped === 0) return { state: v.state, storageOk: true, warning: null };

  let key: string | null = CORRUPT_PREFIX + now();
  if (!writeKey(storage, key, raw)) key = null;

  if (v) {
    const warning =
      droppedText(v.dropped) +
      " " +
      (key ? `A copy of the original is kept under ${key}.` : "They could not be backed up.");
    return { state: v.state, storageOk: save(storage, v.state), warning };
  }

  const warning =
    "Saved progress was unreadable. " +
    (key ? `A copy is kept under ${key}.` : "It could not be backed up.") +
    " Starting fresh.";
  const state = firstRun(storage);
  return { state, storageOk: save(storage, state), warning };
}
