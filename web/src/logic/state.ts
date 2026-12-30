// v2 state: types (spec 7.1), seed (7.3) and per-entry validation (7.2).
import { isDay, type Day } from "./dates";
import { DEFAULT_LIST, LISTS, SLUGS, type ListId } from "../data/neetcode";
import { STEP_IDS } from "../content/videos";
import { ID_RE } from "../content/types";

export type { Day } from "./dates";

export const STORAGE_KEY = "interview-quest-v2";
export const V1_STORAGE_KEY = "interview-quest-v1";
export const REMINDER_DISMISSED_KEY = "interview-quest-v2-reminder-dismissed";
export const WARMUP_SKIPPED_KEY = "interview-quest-v2-warmup-skipped";
/** Set while the 3D office on Today is hidden. Missing: shown. Not part of the synced or exported state. */
export const OFFICE_HIDDEN_KEY = "interview-quest-v2-office-hidden";
export const CORRUPT_PREFIX = "interview-quest-v2-corrupt-";
export const SAFETY_PREFIX = "interview-quest-v2-before-";

export const SECTION_KEYS = [
  "idea", "problem", "estimates", "picture", "tradeoffs", "recall", "say", // concept, design
  "prompt", "checklist", "answer", // mock
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export type Mark = "got" | "missed";

export interface LessonProgress {
  done?: Day; // set by Finish lesson
  at?: SectionKey; // furthest section reached, while not done
  marks?: Record<string, Mark>; // question id -> mark, while not done
}

export interface RecallCard {
  box: 0 | 1 | 2; // 2 = retired
  due: Day | null; // null only when box == 2
  seen?: Day; // last Warm-up answer
}

export type SolvedMap = Record<string, Day | "before">;

export interface Review {
  slug: string;
  date: Day;
}

/**
 * The state of the v2 app. Schema `version` 3 holds one solve per problem; saves of version 2
 * (`solved.p1` / `solved.p2`) convert on read (ADR 0005), and the old app refuses version 3.
 */
export interface StateV2 {
  version: 3;
  lessons: Record<string, LessonProgress>; // key: Lesson id
  recall: Record<string, RecallCard>; // key: "<lesson-id>#<question-id>"
  /** key: NeetCode slug. One solve counts in every list that holds the problem. */
  solved: SolvedMap;
  /** The NeetCode list Today's picks come from. */
  list: ListId;
  shaky: Record<string, true>; // key: NeetCode slug
  reviews: Review[];
  lastExport: Day | null;
  /** Day 1 of the Video plan; null (today) until the first ticked Step or the learner sets it (`withStart`). */
  start: Day | null;
  videos: Record<string, Day>; // key: Step id, value: the day it was ticked
  /**
   * When each entry last changed (epoch ms), removals included, so sync can merge per entry.
   * Keys are entry keys (`entries` in logic/sync.ts). No key: never changed (an old save), time 0.
   */
  changed: Record<string, number>;
}

export interface Validated<T> {
  state: T;
  /** Entries removed because they were invalid. Unknown NeetCode slugs are not counted. */
  dropped: number;
}

const RECALL_KEY_RE = /^[a-z0-9-]+#[a-z0-9-]+$/;
/** Kinds of keyed entry: each one's change time sits under `<kind>/<id>` in `changed` (logic/sync.ts). */
export const ENTRY_KINDS = ["videos", "solved", "shaky", "lessons", "recall", "boards"] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];
/** A `changed` key: `start`, `lastExport`, `list`, `reviews/<slug>/<day>` or `<kind>/<id>` (a Recall id has a `#`). */
const CHANGE_KEY_RE = new RegExp(
  `^(start|lastExport|list|reviews/[a-z0-9-]+/\\d{4}-\\d{2}-\\d{2}|(${ENTRY_KINDS.join("|")})/[a-z0-9-]+(#[a-z0-9-]+)?)$`,
);
/** A version 2 `changed` key of an old two-map solve: `solved.p1/<slug>` or `solved.p2/<slug>`. */
const PHASE_KEY_RE = /^solved\.(p1|p2)\/([a-z0-9-]+)$/;

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

const isSectionKey = (v: unknown): v is SectionKey =>
  typeof v === "string" && (SECTION_KEYS as readonly string[]).includes(v);

/** Empty state: no solves, no lessons, no ticked Steps, no start date yet. */
export function seed(): StateV2 {
  return {
    version: 3,
    lessons: {},
    recall: {},
    solved: {},
    list: DEFAULT_LIST,
    shaky: {},
    reviews: [],
    lastExport: null,
    start: null,
    videos: {},
    changed: {},
  };
}

/** Counts dropped entries while the field validators run. */
export class Tally {
  dropped = 0;
  drop(n = 1) {
    this.dropped += n;
  }
}

/** Optional container: missing → empty; wrong type → empty and counted as dropped. */
function container(raw: unknown, t: Tally): Record<string, unknown> {
  if (raw === undefined) return {};
  if (isPlainObject(raw)) return raw;
  t.drop();
  return {};
}

function validateLesson(raw: unknown, t: Tally): LessonProgress | null {
  if (!isPlainObject(raw)) return null;
  if (raw.done !== undefined && !isDay(raw.done)) return null;
  const out: LessonProgress = {};
  if (raw.done !== undefined) out.done = raw.done as Day;
  if (raw.at !== undefined) {
    if (isSectionKey(raw.at)) out.at = raw.at;
    else t.drop(); // unknown section: treat as absent, keep the Lesson
  }
  if (raw.marks !== undefined) {
    if (!isPlainObject(raw.marks)) t.drop();
    else {
      const marks: Record<string, Mark> = {};
      for (const [q, m] of Object.entries(raw.marks)) {
        if (ID_RE.test(q) && (m === "got" || m === "missed")) marks[q] = m;
        else t.drop();
      }
      out.marks = marks;
    }
  }
  return out;
}

function validateCard(raw: unknown, t: Tally): RecallCard | null {
  if (!isPlainObject(raw)) return null;
  const { box, due } = raw;
  if (box !== 0 && box !== 1 && box !== 2) return null;
  if (box === 2 ? due !== null : !isDay(due)) return null;
  const card: RecallCard = { box, due: due as Day | null };
  if (raw.seen !== undefined) {
    if (isDay(raw.seen)) card.seen = raw.seen;
    else t.drop(); // bad `seen`: treat as absent, keep the card
  }
  return card;
}

/** A map of solves. Unknown slugs are dropped silently. */
function validateSolved(raw: Record<string, unknown>, t: Tally): SolvedMap {
  const out: SolvedMap = {};
  for (const [slug, v] of Object.entries(raw)) {
    if (!SLUGS.has(slug)) continue;
    if (v === "before" || isDay(v)) out[slug] = v;
    else t.drop();
  }
  return out;
}

function validateShaky(raw: unknown, t: Tally): Record<string, true> {
  const out: Record<string, true> = {};
  for (const [slug, v] of Object.entries(container(raw, t))) {
    if (!SLUGS.has(slug)) continue;
    if (v === true) out[slug] = true;
    else t.drop();
  }
  return out;
}

function validateReviews(raw: unknown, t: Tally): Review[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    t.drop();
    return [];
  }
  const out: Review[] = [];
  for (const r of raw) {
    if (!isPlainObject(r) || typeof r.slug !== "string" || !isDay(r.date)) t.drop();
    else if (SLUGS.has(r.slug)) out.push({ slug: r.slug, date: r.date });
  }
  return out;
}

/** An optional Day (`lastExport`, `start`): missing or null → null; any other non-Day is dropped. */
function optionalDay(raw: unknown, t: Tally): Day | null {
  if (raw === undefined || raw === null) return null;
  if (isDay(raw)) return raw;
  t.drop();
  return null;
}

/** The earlier dated solve; "before" only when neither is dated. */
function earlierSolve(a: Day | "before" | undefined, b: Day | "before" | undefined): Day | "before" | undefined {
  if (a === undefined || (a === "before" && b !== undefined)) return b;
  if (b === undefined || b === "before") return a;
  return a < b ? a : b;
}

/**
 * The two solve maps (`p1`, `p2`) of a version 2 or v1 save as one solve per problem (ADR 0005), with
 * their change times: `solved/<slug>` gets the later time of the maps that hold the problem or, with
 * neither, the later of their removal markers. No `solved.p1`/`solved.p2` key is left in `changed`.
 */
function mergePhases(p1: SolvedMap, p2: SolvedMap, changed: Record<string, number>): Pick<StateV2, "solved" | "changed"> {
  const solved: SolvedMap = {};
  const out: Record<string, number> = {};
  const times: Record<string, { p1?: number; p2?: number }> = {};
  for (const [key, ms] of Object.entries(changed)) {
    const m = PHASE_KEY_RE.exec(key);
    if (m) (times[m[2]] ??= {})[m[1] as "p1" | "p2"] = ms;
    else out[key] = ms;
  }
  for (const slug of new Set([...Object.keys(p1), ...Object.keys(p2), ...Object.keys(times)])) {
    const v = earlierSolve(p1[slug], p2[slug]);
    if (v !== undefined) solved[slug] = v;
    const t = times[slug] ?? {};
    const held = v === undefined ? [t.p1, t.p2] : [p1[slug] ? t.p1 : 0, p2[slug] ? t.p2 : 0];
    const ms = Math.max(0, ...held.map((x) => x ?? 0));
    if (ms > 0) out[`solved/${slug}`] = ms;
  }
  return { solved, changed: out };
}

/** The NeetCode fields of every save (`solved`, `shaky`, `reviews`, `lastExport`), with the change times. */
export type NeetCodeFields = Pick<StateV2, "solved" | "shaky" | "reviews" | "lastExport" | "changed">;

/**
 * Validate the NeetCode fields of a save of schema version 1 (v1), 2 or 3. `solved` must already be a
 * plain object. Version 1 and 2 maps `p1`/`p2` become one solve per problem, and their keys in `changed`
 * (already validated) fold the same way. Returns null (top level) when a version 1 or 2 `p1` or `p2` is
 * not an object (v1 tolerated a missing one, version 2 does not), or when a version 3 `p1` or `p2` is one.
 */
export function validateNeetCodeFields(
  raw: Record<string, unknown> & { solved: Record<string, unknown> },
  t: Tally,
  version: 1 | 2 | 3,
  changed: Record<string, number> = {},
): NeetCodeFields | null {
  let solved: Pick<StateV2, "solved" | "changed">;
  if (version === 3) {
    // The two-Phase shape under version 3 is a hand-edited file: refuse it, or it would import as no solves.
    if (isPlainObject(raw.solved.p1) || isPlainObject(raw.solved.p2)) return null;
    solved = { solved: validateSolved(raw.solved, t), changed };
  } else {
    const phase = (v: unknown) => (v === undefined && version === 1 ? {} : v);
    const p1 = phase(raw.solved.p1);
    const p2 = phase(raw.solved.p2);
    if (!isPlainObject(p1) || !isPlainObject(p2)) return null;
    solved = mergePhases(validateSolved(p1, t), validateSolved(p2, t), changed);
  }
  return {
    ...solved,
    shaky: validateShaky(raw.shaky, t),
    reviews: validateReviews(raw.reviews, t),
    lastExport: optionalDay(raw.lastExport, t),
  };
}

/**
 * Validate an untrusted save (storage load, import, storage event, sync pull). Spec 7.2.
 * Schema version 3 is current; version 2 converts (ADR 0005). Returns null only for a bad top level:
 * not a plain object, another `version`, `solved` not an object, a version 2 `solved` without
 * `p1` and `p2` objects, or a version 3 `solved` with either. Every other invalid entry is dropped and counted.
 */
export function validateV2(raw: unknown): Validated<StateV2> | null {
  if (!isPlainObject(raw) || (raw.version !== 2 && raw.version !== 3) || !isPlainObject(raw.solved)) return null;
  const version = raw.version;
  const t = new Tally();

  const changed: Record<string, number> = {};
  for (const [key, ms] of Object.entries(container(raw.changed, t))) {
    const keyOk = CHANGE_KEY_RE.test(key) || (version === 2 && PHASE_KEY_RE.test(key));
    if (keyOk && Number.isSafeInteger(ms) && (ms as number) > 0) changed[key] = ms as number;
    else t.drop();
  }

  const nc = validateNeetCodeFields(raw as typeof raw & { solved: Record<string, unknown> }, t, version, changed);
  if (!nc) return null;

  // Unknown Lesson ids are kept (content may land later); ids must still match the id format.
  const lessons: Record<string, LessonProgress> = {};
  for (const [id, v] of Object.entries(container(raw.lessons, t))) {
    const lesson = ID_RE.test(id) ? validateLesson(v, t) : null;
    if (lesson) lessons[id] = lesson;
    else t.drop();
  }

  // Unknown recall keys are kept (never shown, spec 6.2).
  const recall: Record<string, RecallCard> = {};
  for (const [key, v] of Object.entries(container(raw.recall, t))) {
    const card = RECALL_KEY_RE.test(key) ? validateCard(v, t) : null;
    if (card) recall[key] = card;
    else t.drop();
  }

  // Unknown Step ids are dropped silently, like unknown NeetCode slugs.
  const videos: Record<string, Day> = {};
  for (const [id, d] of Object.entries(container(raw.videos, t))) {
    if (!STEP_IDS.has(id)) continue;
    if (isDay(d)) videos[id] = d;
    else t.drop();
  }

  // Version 2 had no list: it starts on the default, like a new learner.
  let list = DEFAULT_LIST;
  if (version === 3 && raw.list !== undefined) {
    if (LISTS.some((l) => l.id === raw.list)) list = raw.list as ListId;
    else t.drop();
  }

  const state: StateV2 = { version: 3, lessons, recall, ...nc, list, start: optionalDay(raw.start, t), videos };
  return { state, dropped: t.dropped };
}
