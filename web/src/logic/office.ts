// What the office scene on Today shows (issue #58), from today's quests, and what a walk ends in.
import type { Quest } from "./game";
import type { StationId } from "../office/path";
import { href } from "../router";

export interface OfficeQuests {
  /** Station of the first open quest, in the order `quests()` returns them; null once none is open (the character takes a break). */
  active: StationId | null;
  /** Quests finished today. A free clear did nothing, so it gets no tick; the trophy shelf is never "done". */
  doneToday: Partial<Record<StationId, boolean>>;
}

export function officeQuests(qs: readonly Quest[]): OfficeQuests {
  const doneToday: Partial<Record<StationId, boolean>> = {};
  for (const q of qs) if (q.status === "done") doneToday[q.id] = true;
  const active = qs.find((q) => q.status === "todo")?.id ?? null;
  return { active, doneToday };
}

/** Heading id of the Today panel for each station: the focus target when a walk ends there without a link. */
export const PANEL_ID: Record<StationId, string> = {
  step: "quest-step",
  warmup: "quest-warmup",
  neetcode: "quest-neetcode",
  trophies: "trophy-shelf",
};

/** A quest card link waiting for the walk to station `s` to end. */
export type Intent = { s: StationId; to: string };

type Click = { defaultPrevented: boolean; button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean };

/** The link to follow after walking to `s`, or null to leave the click alone: only a plain left click
 * on a link is taken over (middle and modified clicks open the link as usual). */
export function clickIntent(s: StationId, to: string | null, e: Click): Intent | null {
  const plain = !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  return plain && to ? { s, to } : null;
}

export type ArriveAction = { go: string } | { focus: string };

/**
 * What arriving at station `s` does. A pending link for `s` is followed; otherwise (a station picked in the
 * office, or a link for another station dropped by a retarget) the station opens what it stands for: the next
 * Step's Board (`board`, same link as the quest card's Open whiteboard), the Warm-up when questions are due.
 * Anything else focuses its panel: a watch or review Step (its video opens in a new tab, never by itself),
 * a skipped or empty Warm-up, the NeetCode card (its problems open on neetcode.io, never by themselves),
 * the trophy shelf.
 */
export function arriveAction(
  s: StationId,
  ctx: { intent: Intent | null; board: string | null; warmupDue: boolean },
): ArriveAction {
  if (ctx.intent?.s === s) return { go: ctx.intent.to };
  if (s === "step" && ctx.board) return { go: ctx.board };
  if (s === "warmup" && ctx.warmupDue) return { go: href({ name: "warmup" }) };
  return { focus: PANEL_ID[s] };
}
