// Pace (spec 6.5): Lessons left against study days (Monday to Saturday) left until TARGET.
import { addDays, isStudyDay, type Day } from "./dates";
import { ROADMAP_IDS } from "../content/roadmap";
import type { StateV2 } from "./state";

export const TARGET: Day = "2026-12-14";
export const TOTAL_LESSONS = 31;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * `TOTAL_LESSONS` minus Lessons with `done`. Counts only ids on the Roadmap (ids kept by
 * validation after a rename are ignored), and never goes below 0.
 */
export function lessonsLeft(state: StateV2): number {
  const done = Object.entries(state.lessons).filter(([id, p]) => ROADMAP_IDS.has(id) && p.done !== undefined).length;
  return Math.max(0, TOTAL_LESSONS - done);
}

/** Study days from today (tomorrow, once a Lesson is done today) to TARGET inclusive. */
export function studyDaysLeft(state: StateV2, today: Day): number {
  const doneToday = Object.entries(state.lessons).some(([id, p]) => ROADMAP_IDS.has(id) && p.done === today);
  let n = 0;
  for (let d = doneToday ? addDays(today, 1) : today; d <= TARGET; d = addDays(d, 1)) {
    if (isStudyDay(d)) n++;
  }
  return n;
}

/** The pace line, for example "31 Lessons left, 31 study days to 14 December: on pace." */
export function paceLine(state: StateV2, today: Day): string {
  const left = lessonsLeft(state);
  if (left === 0) return `All ${TOTAL_LESSONS} Lessons done.`;
  const lessons = `${plural(left, "Lesson")} left`;
  if (today > TARGET) return `${lessons}, past 14 December.`;
  const days = studyDaysLeft(state, today);
  const delta = days - left;
  const status = delta === 0 ? "on pace" : delta > 0 ? `${delta} ahead` : `${-delta} behind`;
  return `${lessons}, ${plural(days, "study day")} to 14 December: ${status}.`;
}
