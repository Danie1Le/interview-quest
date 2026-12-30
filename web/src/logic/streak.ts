// Streak and the active-day set (spec 6.3).
import { addDays, weekday, type Day } from "./dates";
import type { StateV2 } from "./state";

/**
 * Days with at least one Lesson finished, Step ticked, NeetCode problem solved ("before" ignored) or
 * Shaky problem reviewed. Warm-up answers do not count.
 */
export function activeDays(state: StateV2): Set<Day> {
  const days = new Set<Day>(Object.values(state.videos));
  for (const p of Object.values(state.lessons)) if (p.done !== undefined) days.add(p.done);
  for (const d of Object.values(state.solved)) if (d !== "before") days.add(d);
  for (const r of state.reviews) days.add(r.date);
  return days;
}

/**
 * Consecutive active days ending today, or yesterday while today is still open.
 * An empty Sunday is skipped (no break, no count); an active Sunday counts.
 */
export function streak(state: StateV2, today: Day): number {
  const active = activeDays(state);
  let d = active.has(today) ? today : addDays(today, -1);
  let n = 0;
  // An empty Sunday is skipped (no count); any other empty day ends the run.
  for (;;) {
    if (active.has(d)) n++;
    else if (weekday(d) !== 0) break;
    d = addDays(d, -1);
  }
  return n;
}
