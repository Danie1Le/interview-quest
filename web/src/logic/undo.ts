// Undo of one tick or untick (#30): puts the entry it changed back as it was. Pure, like the other rules.
import type { StateV2 } from "./state";
import { autoStart } from "./videoPlan";

/** One change that can be taken back: the entry it changed, and the state before and right after it. */
export interface Undo {
  kind: "videos" | "solved";
  /** Step id or NeetCode slug. */
  id: string;
  was: StateV2;
  left: StateV2;
}

/** False once the entry has a newer change, made here, in another tab or on another device: that one stays. */
export function canUndo(state: StateV2, { kind, id, left }: Undo): boolean {
  const key = `${kind}/${id}`;
  return state[kind][id] === left[kind][id] && state.changed[key] === left.changed[key];
}

/** Take the change back: only its own entry, and the Start date when the change moved it. */
export function undo(state: StateV2, u: Undo): StateV2 {
  if (!canUndo(state, u)) return state;
  const { [u.id]: _, ...rest } = state[u.kind];
  const old = u.was[u.kind][u.id];
  const next: StateV2 = { ...state, [u.kind]: old === undefined ? rest : { ...rest, [u.id]: old } };
  return u.kind === "videos" ? { ...next, start: startBefore(state, u) } : next;
}

/**
 * The first tick fixes the Start date and unticking the last Step can drop it, so Undo puts it back.
 * A date set by hand since stays. If Sync brought another automatic date since, the earlier one holds (ADR 0004).
 */
function startBefore(state: StateV2, { was, left }: Undo): StateV2["start"] {
  const { start } = state;
  if (state.changed.start !== was.changed.start) return start;
  // `withStart` drops an automatic date with the last tick; clearing it here would record a removal.
  if (was.start === null) return autoStart(state) || start !== left.start ? start : null;
  return start !== null && start < was.start ? start : was.start;
}
