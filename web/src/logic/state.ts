// v2 state: types (spec 7.1), seed (7.3) and per-entry validation (7.2).
import { isDay, type Day } from "./dates";
import { PHASES, SLUGS } from "../data/neetcode";

export type { Day } from "./dates";

export const STORAGE_KEY = "interview-quest-v2";
export const V1_STORAGE_KEY = "interview-quest-v1";
export const REMINDER_DISMISSED_KEY = "interview-quest-v2-reminder-dismissed";
export const WARMUP_SKIPPED_KEY = "interview-quest-v2-warmup-skipped";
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

export interface StateV2 {
  version: 2;
  lessons: Record<string, LessonProgress>; // key: Lesson id
  recall: Record<string, RecallCard>; // key: "<lesson-id>#<question-id>"
  solved: { p1: SolvedMap; p2: SolvedMap }; // key: NeetCode slug
  shaky: Record<string, true>; // key: NeetCode slug
  reviews: Review[];
  lastExport: Day | null;
}

export interface Validated<T> {
  state: T;
  /** Entries removed because they were invalid. Unknown NeetCode slugs are not counted. */
  dropped: number;
}

/** Lesson and question id format (spec 5.1). */
export const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RECALL_KEY_RE = /^[a-z0-9-]+#[a-z0-9-]+$/;

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

const isSectionKey = (v: unknown): v is SectionKey =>
  typeof v === "string" && (SECTION_KEYS as readonly string[]).includes(v);

/** Empty state, with every Phase 1 problem solved on neetcode.io before v1 marked "before" (32). */
export function seed(): StateV2 {
  const p1: SolvedMap = {};
  for (const p of PHASES[0].problems) if (p.solvedBefore) p1[p.slug] = "before";
  return { version: 2, lessons: {}, recall: {}, solved: { p1, p2: {} }, shaky: {}, reviews: [], lastExport: null };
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

/** `solved.p1` / `solved.p2`. Unknown slugs are dropped silently. */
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

function validateLastExport(raw: unknown, t: Tally): Day | null {
  if (raw === undefined || raw === null) return null;
  if (isDay(raw)) return raw;
  t.drop();
  return null;
}

/** The NeetCode fields shared by v2 and v1 (`solved`, `shaky`, `reviews`, `lastExport`). */
export type NeetCodeFields = Pick<StateV2, "solved" | "shaky" | "reviews" | "lastExport">;

/**
 * Validate the NeetCode fields of a v2 or v1 value. `solved` must already be a plain object.
 * Returns null when `solved.p1` or `solved.p2` is not an object (top level).
 * `missingPhaseOk`: v1 tolerated a missing `p1`/`p2`; v2 does not.
 */
export function validateNeetCodeFields(
  raw: Record<string, unknown> & { solved: Record<string, unknown> },
  t: Tally,
  missingPhaseOk: boolean,
): NeetCodeFields | null {
  const phase = (v: unknown) => (v === undefined && missingPhaseOk ? {} : v);
  const p1 = phase(raw.solved.p1);
  const p2 = phase(raw.solved.p2);
  if (!isPlainObject(p1) || !isPlainObject(p2)) return null;
  return {
    solved: { p1: validateSolved(p1, t), p2: validateSolved(p2, t) },
    shaky: validateShaky(raw.shaky, t),
    reviews: validateReviews(raw.reviews, t),
    lastExport: validateLastExport(raw.lastExport, t),
  };
}

/**
 * Validate an untrusted v2 value (storage load, import, storage event). Spec 7.2.
 * Returns null only for a bad top level: not a plain object, `version !== 2`, or `solved`
 * not an object with `p1` and `p2` objects. Every other invalid entry is dropped and counted.
 */
export function validateV2(raw: unknown): Validated<StateV2> | null {
  if (!isPlainObject(raw) || raw.version !== 2 || !isPlainObject(raw.solved)) return null;
  const t = new Tally();
  const nc = validateNeetCodeFields(raw as typeof raw & { solved: Record<string, unknown> }, t, false);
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

  return { state: { version: 2, lessons, recall, ...nc }, dropped: t.dropped };
}
