// NeetCode daily pick and Shaky reviews (spec 6.4), kept from v1 `quest` and `reviewQueue`.
import { addDays, daysBetween, weekday, type Day } from "./dates";
import { setShaky } from "./neetcode-list";
import type { SolvedMap, StateV2 } from "./state";
import { POINTS, PROBLEMS, listById, type NeetCodeList, type Problem } from "../data/neetcode";

/** Most Shaky reviews shown a day. */
export const REVIEW_MAX = 3;

/** Daily points: 4 on Monday to Friday, 3 on Saturday and Sunday. */
export function budgetFor(today: Day): number {
  const w = weekday(today);
  return w === 0 || w === 6 ? 3 : 4;
}

/** The picked NeetCode list. It changes only when the learner picks another. */
export function currentList(state: StateV2): NeetCodeList {
  return listById(state.list);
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

/** Today's problems in the picked list. Computed fresh each day: missed picks do not carry over. */
export function todayPicks(state: StateV2, today: Day): Problem[] {
  return fillBudget(currentList(state).problems, state.solved, today, budgetFor(today));
}

/**
 * The day the last unsolved problem would be solved if every day's picks were solved from `today` on, as Today
 * picks them; null when none is left. An estimate to show, never saved: the app has no target date (ADR 0003).
 */
export function finishDay(problems: readonly Problem[], solved: SolvedMap, today: Day): Day | null {
  const done = { ...solved };
  let left = problems.filter((p) => !done[p.slug]).length;
  if (left === 0) return null;
  for (let d = today; ; d = addDays(d, 1)) {
    for (const p of fillBudget(problems, done, d, budgetFor(d))) {
      if (done[p.slug]) continue; // solved today already
      done[p.slug] = d;
      left--;
    }
    if (left === 0) return d;
  }
}

/** Shaky problems, from any list, solved 2 or more days ago and not reviewed in the last 3 days. Max 3, in list order. */
export function reviewQueue(state: StateV2, today: Day): Problem[] {
  const out: Problem[] = [];
  for (const p of PROBLEMS) {
    if (!state.shaky[p.slug]) continue;
    const last = state.solved[p.slug];
    if (last === undefined || (last !== "before" && daysBetween(last, today) < 2)) continue;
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
