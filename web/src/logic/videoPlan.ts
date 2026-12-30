// Video plan rules: each Step's date from the start date, the next Step, ticking, and Pace.
// Pure: every function takes the state (and `today`) and returns a new value.
import { addDays, isDay, isStudyDay, type Day } from "./dates";
import { STEPS, STEP_IDS, type Step } from "../content/videos";
import type { StateV2 } from "./state";
import { hasBoard } from "../content/types";
import { href } from "../router";

/** The date of each Step, in Step order: one per study day (Monday to Saturday) from `start`. */
export function stepDates(start: Day): Day[] {
  const out: Day[] = [];
  for (let d = start; out.length < STEPS.length; d = addDays(d, 1)) if (isStudyDay(d)) out.push(d);
  return out;
}

/** The main Steps: every Step but the extras. Pace, the all-done states and the bosses count these only. */
export const MAIN_STEPS: readonly Step[] = STEPS.filter((s) => !s.extra);

/** The final boss: the last main Step. The extras after it don't move it. */
export function finalStep(): Step {
  return MAIN_STEPS[MAIN_STEPS.length - 1]; // checkVideos guarantees at least one main Step
}

/** Ticked Steps, in Step order. Ticks for ids no longer in the plan are ignored. */
export function tickedSteps(state: StateV2): Step[] {
  return STEPS.filter((s) => state.videos[s.id] !== undefined);
}

/** The first unticked Step (catch-up in order), or null when every Step is ticked. */
export function nextStep(state: StateV2): Step | null {
  return STEPS.find((s) => state.videos[s.id] === undefined) ?? null;
}

/** Tick a Step on `today`. Already ticked or unknown id: the same state. */
export function tick(state: StateV2, id: string, today: Day): StateV2 {
  if (!STEP_IDS.has(id) || state.videos[id] !== undefined) return state;
  return { ...state, videos: { ...state.videos, [id]: today } };
}

/** Untick a Step. Not ticked (or unknown id): the same state. */
export function untick(state: StateV2, id: string): StateV2 {
  if (state.videos[id] === undefined) return state;
  const { [id]: _, ...videos } = state.videos;
  return { ...state, videos };
}

/** Pace: main Steps ticked against main Steps due. `ahead` is ticked minus due; negative means behind. */
export interface VideoPace {
  due: number;
  ticked: number;
  ahead: number;
}

/** Pace (spec-v2 6.5): main Steps dated today or earlier are due; extras never count. No start date yet: nothing is due. */
export function videoPace(state: StateV2, today: Day): VideoPace {
  const ticked = MAIN_STEPS.filter((s) => state.videos[s.id] !== undefined).length;
  const due = state.start === null ? 0 : stepDates(state.start).slice(0, MAIN_STEPS.length).filter((d) => d <= today).length;
  return { due, ticked, ahead: ticked - due };
}

/** The Start date is automatic unless it carries a change time: the learner set it, or it replaced one that had a time (ADR 0004). */
export const autoStart = (state: StateV2) => state.changed.start === undefined;

/**
 * The Start date rule, applied by the store to every state it takes. A null `start` means today, so an
 * automatic date is dropped while no Step is ticked (older saves hold the first open's day). The first
 * ticked Step fixes it: a null `start` becomes the earliest tick's day. Nothing to do: the same state.
 */
export function withStart(state: StateV2): StateV2 {
  const ticks = Object.values(state.videos).sort();
  if (ticks.length > 0) return state.start === null ? { ...state, start: ticks[0] } : state;
  return state.start !== null && autoStart(state) ? { ...state, start: null } : state;
}

/**
 * Backup screen's Start date field: a real date re-dates every Step, ticks kept, and is set by hand from
 * `now` on, even when it is the automatic date already. Anything else: null (refused).
 */
export function setStart(state: StateV2, raw: string, now: number): StateV2 | null {
  if (!isDay(raw)) return null;
  if (raw === state.start && !autoStart(state)) return state;
  return { ...state, start: raw, changed: { ...state.changed, start: now } };
}

/** Where a Step's title goes: its Board, or else its first link (the video), which opens in a new tab. */
export function mainLink(step: Step): { href: string; external: boolean } | null {
  const board = boardHref(step);
  if (board) return { href: board, external: false };
  return step.links[0] ? { href: step.links[0].url, external: true } : null;
}

/** The Step's links that the title does not already carry: a second video or article. */
export function otherLinks(step: Step): Step["links"] {
  return boardHref(step) ? step.links : step.links.slice(1);
}

/** The Board link of a design or redo Step (spec 4.7); null for a watch or review Step, which has no Board. */
export function boardHref(step: Step): string | null {
  return hasBoard(step.kind) ? href({ name: "whiteboard", id: step.id }) : null;
}
