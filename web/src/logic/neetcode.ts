// NeetCode daily pick and Shaky reviews (spec 6.4), kept from v1 `quest` and `reviewQueue`.
import { daysBetween, weekday, type Day } from "./dates";
import { setShaky } from "./neetcode-list";
import type { SolvedMap, StateV2 } from "./state";
import { PHASES, POINTS, PROBLEMS, type Phase, type Problem } from "../data/neetcode";

/** Most Shaky reviews shown a day. */
export const REVIEW_MAX = 3;

/** Daily points: 4 on Monday to Friday, 3 on Saturday and Sunday. */
export function budgetFor(today: Day): number {
  const w = weekday(today);
  return w === 0 || w === 6 ? 3 : 4;
}

/** Phase 2 once every Phase 1 problem is solved, else Phase 1. */
export function currentPhase(state: StateV2): Phase {
  const [p1, p2] = PHASES;
  return p1.problems.every((p) => state.solved.p1[p.slug]) ? p2 : p1;
}

/**
 * Problems solved today stay listed; then unsolved problems in order until the next one would
 * go over `budget`. Stops there, never skips ahead. The first pick is added even if over budget.
 */
export function fillBudget(problems: readonly Problem[], done: SolvedMap, today: Day, budget: number): Problem[] {
  const picks = problems.filter((p) => done[p.slug] === today);
  let used = picks.reduce((t, p) => t + POINTS[p.difficulty], 0);
  for (const p of problems) {
    if (done[p.slug]) continue;
    if (picks.length > 0 && used + POINTS[p.difficulty] > budget) break;
    picks.push(p);
    used += POINTS[p.difficulty];
  }
  return picks;
}

/** Today's problems in the current Phase. Computed fresh each day: missed picks do not carry over. */
export function todayPicks(state: StateV2, today: Day): Problem[] {
  const ph = currentPhase(state);
  return fillBudget(ph.problems, state.solved[ph.id], today, budgetFor(today));
}

/** Latest dated solve in either Phase, "before" if only solved before v1, or null. */
export function lastSolve(state: StateV2, slug: string): Day | "before" | null {
  const ds = [state.solved.p1[slug], state.solved.p2[slug]].filter((d) => d !== undefined);
  if (ds.length === 0) return null;
  const dated = ds.filter((d) => d !== "before").sort();
  return dated.length > 0 ? dated[dated.length - 1] : "before";
}

/** Shaky problems solved 2 or more days ago and not reviewed in the last 3 days. Max 3, in list order. */
export function reviewQueue(state: StateV2, today: Day): Problem[] {
  const out: Problem[] = [];
  for (const p of PROBLEMS) {
    if (!state.shaky[p.slug]) continue;
    const last = lastSolve(state, p.slug);
    if (last === null || (last !== "before" && daysBetween(last, today) < 2)) continue;
    const lastReview = state.reviews.filter((r) => r.slug === p.slug).map((r) => r.date).sort().pop();
    if (lastReview !== undefined && daysBetween(lastReview, today) < 3) continue;
    out.push(p);
    if (out.length === REVIEW_MAX) break;
  }
  return out;
}

/** Reviewed button: append `{slug, date: today}` to `reviews`. */
export function markReviewed(state: StateV2, slug: string, today: Day): StateV2 {
  return { ...state, reviews: [...state.reviews, { slug, date: today }] };
}

/** Shaky toggle on a review row: log the review, then clear Shaky so the problem leaves the queue for good. */
export function reviewedNotShaky(state: StateV2, slug: string, today: Day): StateV2 {
  return setShaky(markReviewed(state, slug, today), slug, false);
}
