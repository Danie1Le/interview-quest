// NeetCode tab list rules (spec 4.5): group by category, tick Solved, toggle Shaky.
import type { Day } from "./dates";
import type { StateV2 } from "./state";
import { CATEGORY_ORDER, type Phase, type PhaseId, type Problem } from "../data/neetcode";

export interface CategoryGroup {
  category: string;
  problems: Problem[];
  /** Problems solved in this Phase. */
  solved: number;
}

/** The Phase's problems grouped by category in `CATEGORY_ORDER`; empty categories are left out. */
export function groupByCategory(phase: Phase, state: StateV2): CategoryGroup[] {
  const done = state.solved[phase.id];
  return CATEGORY_ORDER.map((category) => {
    const problems = phase.problems.filter((p) => p.category === category);
    return { category, problems, solved: problems.filter((p) => done[p.slug]).length };
  }).filter((g) => g.problems.length > 0);
}

export function solvedCount(phase: Phase, state: StateV2): number {
  return phase.problems.filter((p) => state.solved[phase.id][p.slug]).length;
}

/**
 * Tick Solved: `solved[phase][slug] = today` (a "before" mark is kept). Untick: delete the key.
 * Shaky is never touched here.
 */
export function setSolved(state: StateV2, phase: PhaseId, slug: string, solved: boolean, today: Day): StateV2 {
  const map = { ...state.solved[phase] };
  if (solved) {
    if (map[slug] === undefined) map[slug] = today;
  } else {
    delete map[slug];
  }
  return { ...state, solved: { ...state.solved, [phase]: map } };
}

/** Toggle the Shaky flag. Only a solved problem (in either Phase) can be flagged; unflagging always works. */
export function setShaky(state: StateV2, slug: string, shaky: boolean): StateV2 {
  if (shaky === !!state.shaky[slug]) return state;
  if (shaky) {
    if (!state.solved.p1[slug] && !state.solved.p2[slug]) return state;
    return { ...state, shaky: { ...state.shaky, [slug]: true } };
  }
  const next = { ...state.shaky };
  delete next[slug];
  return { ...state, shaky: next };
}
