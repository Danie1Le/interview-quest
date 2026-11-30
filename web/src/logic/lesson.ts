// Lesson rules (spec 6.1): finishing a Lesson, the next Lesson, and the resume point.
// Pure: every function takes the state (and `today`) and returns a new value.
import { addDays, type Day } from "./dates";
import type { SectionKey, StateV2 } from "./state";
import type { LessonKind } from "../content/types";
import { ROADMAP_IDS } from "../content/roadmap";

/** The parts of a Lesson the rules need. A full `Lesson` from `content/lessons.ts` fits. */
export interface LessonRef {
  id: string;
  order: number;
  kind: LessonKind;
  recall: readonly { id: string }[];
}

/** Global question id, `<lesson-id>#<question-id>` (spec 5.1). Also the `recall` key. */
export function questionKey(lessonId: string, questionId: string): string {
  return `${lessonId}#${questionId}`;
}

export function isDone(state: StateV2, id: string): boolean {
  return state.lessons[id]?.done !== undefined;
}

/** Recall check questions still unmarked. Finish lesson needs 0. Always 0 for `mock`. */
export function marksLeft(state: StateV2, lesson: LessonRef): number {
  if (lesson.kind === "mock") return 0;
  const marks = state.lessons[lesson.id]?.marks ?? {};
  return lesson.recall.filter((q) => marks[q.id] === undefined).length;
}

/**
 * Finish lesson (spec 6.1). Returns null when the Lesson is already done or a question is unmarked.
 * Each "missed" question becomes a box-0 recall card due tomorrow; "got" writes nothing.
 * The Lesson's progress becomes `{ done: today }`, dropping `at` and `marks`.
 */
export function finishLesson(state: StateV2, lesson: LessonRef, today: Day): StateV2 | null {
  if (isDone(state, lesson.id) || marksLeft(state, lesson) > 0) return null;
  const marks = state.lessons[lesson.id]?.marks ?? {};
  const recall = { ...state.recall };
  if (lesson.kind !== "mock") {
    for (const q of lesson.recall) {
      if (marks[q.id] === "missed") recall[questionKey(lesson.id, q.id)] = { box: 0, due: addDays(today, 1) };
    }
  }
  return { ...state, lessons: { ...state.lessons, [lesson.id]: { done: today } }, recall };
}

/**
 * First written Lesson with no `done`, or null (spec 6.1). `written` must be in roadmap order,
 * as `lessons` from `content/lessons.ts` is. Null means either nothing is written yet or every
 * written Lesson is done; `lessonsLeft` tells "N more coming" from "all 31 done".
 */
export function nextLesson<L extends LessonRef>(state: StateV2, written: readonly L[]): L | null {
  return written.find((l) => !isDone(state, l.id)) ?? null;
}

/** Lessons on the Roadmap, written or not. */
export const TOTAL_LESSONS = 31;

/**
 * `TOTAL_LESSONS` minus Lessons with `done`. Counts only ids on the Roadmap (ids kept by
 * validation after a rename are ignored), and never goes below 0.
 */
export function lessonsLeft(state: StateV2): number {
  const done = Object.entries(state.lessons).filter(([id, p]) => ROADMAP_IDS.has(id) && p.done !== undefined).length;
  return Math.max(0, TOTAL_LESSONS - done);
}

/** Section to reopen a half-read Lesson at, or null when it is done or was never opened. */
export function resumeSection(state: StateV2, id: string): SectionKey | null {
  const p = state.lessons[id];
  return p && p.done === undefined && p.at !== undefined ? p.at : null;
}
