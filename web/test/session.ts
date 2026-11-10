// Shared helpers for the session rule tests (spec section 6).
import type { LessonRef } from "../src/logic/lesson";
import { seed, type StateV2 } from "../src/logic/state";

export function lesson(id: string, order: number, recall: string[], kind: LessonRef["kind"] = "concept"): LessonRef {
  return { id, order, kind, recall: recall.map((q) => ({ id: q })) };
}

/** The 5.5 sample Lesson. */
export const LOAD_BALANCERS = lesson("load-balancers", 8, ["two-jobs", "l4-vs-l7", "lb-spof", "algorithms"]);

/** Seeded state (32 Phase 1 problems "before") with `patch` applied. */
export function state(patch: Partial<StateV2> = {}): StateV2 {
  return { ...seed(), ...patch };
}

/** `n` roadmap-like Lessons, ids `l1`..`ln`, order 1..n, two questions each. */
export function lessons(n: number): LessonRef[] {
  return Array.from({ length: n }, (_, i) => lesson(`l${i + 1}`, i + 1, ["q1", "q2"]));
}

/** `{ id: { done } }` for each `[id, day]`. */
export function done(...pairs: [string, string][]): StateV2["lessons"] {
  return Object.fromEntries(pairs.map(([id, d]) => [id, { done: d }]));
}
