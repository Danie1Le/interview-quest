// Sync merge layer: per-entry change times and the merge of two snapshots.
// Pure: no storage, no network, no clock. The store stamps; the sync engine merges.
import { seed, type EntryKind, type StateV2 } from "./state";
import { readBackup } from "./backup";
import { withStart } from "./videoPlan";
import { FREE_BOARD, type Boards } from "./whiteboard";
import { MS_PER_DAY } from "./dates";
import { SLUGS } from "../data/neetcode";
import { BOARD_STEP_IDS, STEP_IDS } from "../content/videos";
import { ROADMAP_IDS } from "../content/roadmap";

/** What a backup file and a synced row hold: the state, with its change times, plus the Boards. */
export interface SyncData {
  state: StateV2;
  boards: Boards;
}

/** Days a Review's removal marker is kept; a copy offline longer may bring that Review back. */
export const REVIEW_MARKER_DAYS = 365;

/**
 * Every entry of a snapshot by entry key: `start`, `lastExport`, `list`, `videos/<step>`, `solved/<slug>`,
 * `shaky/<slug>`, `lessons/<id>`, `recall/<lesson#q>`, `boards/<id>` and
 * `reviews/<slug>/<day>` (value: how many Reviews of that problem that day). Keys follow the data's own order.
 */
function entries(data: SyncData): Map<string, unknown> {
  const { state } = data;
  const out = new Map<string, unknown>();
  if (state.start) out.set("start", state.start);
  if (state.lastExport) out.set("lastExport", state.lastExport);
  out.set("list", state.list);
  for (const [kind, rec] of Object.entries(records(data))) {
    for (const [id, v] of Object.entries(rec)) out.set(`${kind}/${id}`, v);
  }
  for (const r of state.reviews) {
    const key = `reviews/${r.slug}/${r.date}`;
    out.set(key, ((out.get(key) as number | undefined) ?? 0) + 1);
  }
  return out;
}

/** The keyed records of a snapshot, by entry kind (the part of an entry key before the `/`). */
const records = ({ state, boards }: SyncData): Record<EntryKind, Record<string, unknown>> => ({
  videos: state.videos,
  solved: state.solved,
  shaky: state.shaky,
  lessons: state.lessons,
  recall: state.recall,
  boards,
});

/** The inverse of `entries`, with the given change times. */
function fromEntries(all: Map<string, unknown>, changed: Record<string, number>): SyncData {
  const out: SyncData = { state: { ...seed(), changed }, boards: {} };
  const { state } = out;
  const recs = records(out);
  for (const [key, v] of all) {
    if (key === "start" || key === "lastExport" || key === "list") {
      Object.assign(state, { [key]: v });
      continue;
    }
    const cut = key.indexOf("/");
    const kind = key.slice(0, cut);
    const id = key.slice(cut + 1);
    if (kind === "reviews") {
      const [slug, date] = id.split("/");
      for (let i = 0; i < (v as number); i++) state.reviews.push({ slug, date });
    } else recs[kind as EntryKind][id] = v;
  }
  return out;
}

/** Ids that can name an entry of each kind: removal markers for any other id are dropped. */
const KNOWN: Record<EntryKind, (id: string) => boolean> = {
  videos: (id) => STEP_IDS.has(id),
  solved: (id) => SLUGS.has(id),
  shaky: (id) => SLUGS.has(id),
  lessons: (id) => ROADMAP_IDS.has(id),
  recall: (id) => id.includes("#") && ROADMAP_IDS.has(id.slice(0, id.indexOf("#"))),
  boards: (id) => id === FREE_BOARD || BOARD_STEP_IDS.has(id),
};

/**
 * `changed` without the removal markers (times of entries not in `present`) that name no possible
 * entry, nor Review markers older than `REVIEW_MARKER_DAYS`. Every other marker stays, so a removal
 * never comes back; the known ids bound how many there can be.
 */
function pruneMarkers(changed: Record<string, number>, present: Map<string, unknown>, now: number): Record<string, number> {
  const keep = (key: string, t: number) => {
    if (present.has(key) || key === "start" || key === "lastExport" || key === "list") return true;
    const cut = key.indexOf("/");
    const [kind, id] = [key.slice(0, cut), key.slice(cut + 1)];
    if (kind === "reviews") return SLUGS.has(id.slice(0, id.indexOf("/"))) && now - t <= REVIEW_MARKER_DAYS * MS_PER_DAY;
    return KNOWN[kind as EntryKind]?.(id) === true;
  };
  return Object.fromEntries(Object.entries(changed).filter(([k, t]) => keep(k, t)));
}

/** `times` with every time more than a day after `now` counted as `now`, so a fast clock cannot win for good. */
const clamp = (times: Record<string, number>, now: number) =>
  Object.fromEntries(Object.entries(times).map(([k, t]) => [k, t > now + MS_PER_DAY ? now : t]));

/**
 * `after.state` with every entry that differs from `before` stamped `now`, removals included.
 * Other entries keep the later of their two times (an imported file brings its own), but never
 * later than `now`; removal markers are pruned (`pruneMarkers`). Used by the store on every save.
 */
export function stamp(before: SyncData, after: SyncData, now: number): StateV2 {
  const was = entries(before);
  const is = entries(after);
  const changed: Record<string, number> = {};
  for (const times of [before.state.changed, after.state.changed]) {
    for (const [key, t] of Object.entries(times)) changed[key] = Math.min(now, Math.max(changed[key] ?? 0, t));
  }
  for (const key of new Set([...was.keys(), ...is.keys()])) {
    const [a, b] = [was.get(key), is.get(key)];
    if (a !== b && JSON.stringify(a) !== JSON.stringify(b)) changed[key] = now; // same object: unchanged
  }
  return { ...after.state, changed: pruneMarkers(changed, is, now) };
}

/** An entry's change time: its stamp; else 0 when present (an old save), -1 when never seen. */
const timeOf = (changed: Record<string, number>, all: Map<string, unknown>, key: string) =>
  Object.hasOwn(changed, key) ? changed[key] : all.has(key) ? 0 : -1;

/**
 * Merge a pulled snapshot into the local one. `remote` is untrusted and passes the same validators
 * as Import; null when it is not a v2 snapshot at all. For each entry the newer change wins, value
 * or removal; on a tie local wins, except the Start date, where the earlier day wins (an automatic
 * Start date is each device's first tick, and the first of those is the real one). An automatic Start
 * date without a ticked Step is ignored on either side (`withStart`).
 * A solve with a date wins over "before" whichever is newer, and is saved as newer than it, so a tab on
 * the version before this rule takes it too. On a tie between two solves the earlier day wins, and an
 * untick wins over a solve, so no two devices keep pushing their own.
 * A time more than a day after `now`, on either side, counts as `now` and is saved so: a fast clock
 * or an imported future time cannot win for good. Removal markers are pruned (`pruneMarkers`).
 * Pure, deterministic and idempotent: merging a snapshot with itself returns it unchanged.
 */
export function mergeSync(local: SyncData, remote: unknown, now: number): SyncData | null {
  const pulled = readBackup(remote);
  if (!pulled) return null;
  const mine = entries({ ...local, state: withStart(local.state) });
  const theirs = entries({ state: withStart(pulled.state), boards: pulled.boards ?? {} });
  const myTimes = clamp(local.state.changed, now);
  const theirTimes = clamp(pulled.state.changed, now);
  const out = new Map<string, unknown>();
  const changed: Record<string, number> = {};
  for (const key of new Set([...mine.keys(), ...theirs.keys(), ...Object.keys(myTimes), ...Object.keys(theirTimes)])) {
    const myTime = timeOf(myTimes, mine, key);
    const theirTime = timeOf(theirTimes, theirs, key);
    const [a, b] = [mine.get(key), theirs.get(key)] as (string | undefined)[]; // as days: only read for these two kinds
    const isSolve = key.startsWith("solved/");
    let theirsWin = theirTime > myTime;
    let time = Math.max(myTime, theirTime);
    // "before" only says that the day is unknown (Import solved problems), so it never replaces a known one.
    if (isSolve && a !== undefined && b !== undefined && (a === "before") !== (b === "before")) {
      theirsWin = a === "before";
      const [dated, before] = theirsWin ? [theirTime, myTime] : [myTime, theirTime];
      // Not past the limit of `clamp`, or the next merge would set it back to now.
      if (before >= dated) time = Math.min(before + 1, now + MS_PER_DAY);
    } else if (theirTime === myTime && (isSolve || key === "start")) {
      theirsWin = (a !== undefined && b !== undefined && b < a) || (isSolve && b === undefined);
    }
    const winner = theirsWin ? theirs : mine;
    if (winner.has(key)) out.set(key, winner.get(key));
    if (time > 0) changed[key] = time;
  }
  const merged = fromEntries(out, pruneMarkers(changed, out, now));
  return { ...merged, state: withStart(merged.state) };
}
