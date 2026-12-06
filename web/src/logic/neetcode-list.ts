// NeetCode tab list rules (spec 4.5): group by category, tick Solved, toggle Shaky.
import type { Day } from "./dates";
import type { StateV2 } from "./state";
import { CATEGORY_ORDER, PHASES, PROBLEMS, SLUGS, type Phase, type PhaseId, type Problem } from "../data/neetcode";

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

export interface SolvedList {
  /** Recognised problem slugs, each once, in paste order. */
  slugs: string[];
  /** Lines that matched no problem, trimmed. */
  unknown: string[];
}

/** Lower case, punctuation to single spaces, then a leading number and a trailing difficulty dropped. */
const matchKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^\d+ /, "")
    .replace(/ (easy|medium|hard)$/, "");

/** Problem slug by the match key of its name and of its slug. */
const SLUG_BY_KEY: ReadonlyMap<string, string> = new Map(
  PROBLEMS.flatMap((p) => [[matchKey(p.slug), p.slug] as const, [matchKey(p.name), p.slug] as const]),
);

/**
 * Read a pasted list of solved problems, one per line: a neetcode.io problem link, a slug or a name.
 * A line holding a link is read by its link alone, wherever it sits on the line and in any case.
 * Otherwise matching is exact after `matchKey`, so "House Robber" never matches "House Robber II".
 * Blank lines are skipped.
 */
export function parseSolvedList(text: string): SolvedList {
  const slugs = new Set<string>();
  const unknown: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const link = /neetcode\.io\/problems\/([\w-]+)/i.exec(line)?.[1].toLowerCase();
    const slug = link ? (SLUGS.has(link) ? link : undefined) : SLUG_BY_KEY.get(matchKey(line));
    if (slug) slugs.add(slug);
    else unknown.push(line);
  }
  return { slugs: [...slugs], unknown };
}

const listedIn = (slug: string) => PHASES.filter((ph) => ph.problems.some((p) => p.slug === slug));

/** The `slugs` that `markSolvedBefore` would change: unset in some Phase that lists them. */
export function unmarked(state: StateV2, slugs: readonly string[]): string[] {
  return slugs.filter((slug) => listedIn(slug).some((ph) => state.solved[ph.id][slug] === undefined));
}

/**
 * Import solved-before problems: `solved[phase][slug] = "before"` in every Phase that lists the problem,
 * only where unset, so a dated solve is never overwritten. Shaky and reviews are untouched.
 * Returns `state` itself when nothing changes.
 */
export function markSolvedBefore(state: StateV2, slugs: readonly string[]): StateV2 {
  const todo = unmarked(state, slugs);
  if (todo.length === 0) return state;
  const solved = { p1: { ...state.solved.p1 }, p2: { ...state.solved.p2 } };
  for (const slug of todo) for (const ph of listedIn(slug)) solved[ph.id][slug] ??= "before";
  return { ...state, solved };
}

/** Whether Shaky can be set: the problem is solved (or solved before) in either Phase. */
export function canShaky(state: StateV2, slug: string): boolean {
  return !!state.solved.p1[slug] || !!state.solved.p2[slug];
}

/** Toggle the Shaky flag. Only a solved problem (in either Phase) can be flagged; unflagging always works. */
export function setShaky(state: StateV2, slug: string, shaky: boolean): StateV2 {
  if (shaky === !!state.shaky[slug]) return state;
  if (shaky) {
    if (!canShaky(state, slug)) return state;
    return { ...state, shaky: { ...state.shaky, [slug]: true } };
  }
  const next = { ...state.shaky };
  delete next[slug];
  return { ...state, shaky: next };
}
