// What the Today screen shows (spec 4.1), as pure functions of the state, the written Lessons and today.
import { addDays, weekday, type Day } from "./dates";
import type { LessonRef } from "./lesson";
import { todayPicks } from "./neetcode";
import { activeDays, streak } from "./streak";
import { MAIN_STEPS, nextStep, tickedSteps, videoPace } from "./videoPlan";
import { STEPS } from "../content/videos";
import { nextWarmupDue, warmupDue, warmupList, type WarmupItem } from "./warmup";
import type { StateV2 } from "./state";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "Monday 9 November". */
export function formatDay(d: Day): string {
  const [, m, day] = d.split("-").map(Number);
  return `${WEEKDAYS[weekday(d)]} ${day} ${MONTHS[m - 1]}`;
}

/** "9 November 2026", for a day that may be in another year. */
export function formatDate(d: Day): string {
  const [y, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[m - 1]} ${y}`;
}

/** When the Step quest's Step is dated: its day, or "From <day>" when catching up on a past Step. */
export function stepWhen(date: Day, today: Day): string {
  return date < today ? `From ${formatDay(date)}` : formatDay(date);
}

/** Lead-in to the next boss line on the Roadmap and its strip: "Boss fight next: " or "Next boss in 3 Steps: ". */
export function bossLead(inSteps: number): string {
  return inSteps === 0 ? "Boss fight next: " : `Next boss in ${plural(inSteps, "Step")}: `;
}

/** The Pace line (spec-v2 6.5), for example "2 behind: 3 Steps done, 5 due." */
function paceLine(state: StateV2, today: Day): string {
  const { due, ticked, ahead } = videoPace(state, today);
  if (ticked === MAIN_STEPS.length) return "All main Steps done.";
  if (ahead === 0) return `On pace: ${ticked} of ${plural(due, "Step")} due.`;
  return `${Math.abs(ahead)} ${ahead > 0 ? "ahead" : "behind"}: ${plural(ticked, "Step")} done, ${due} due.`;
}

/** Subline: pace line (every copy, hosted and local), streak, and the Sunday note. */
export function subline(state: StateV2, today: Day): string {
  const parts = [paceLine(state, today), `${streak(state, today)}-day streak.`];
  if (weekday(today) === 0) parts.push("Sunday is a rest day.");
  return parts.join(" ");
}

/**
 * The line under Today's h1. Day cleared: the next study day's Step and how many problems it has (Sunday is a rest
 * day, so Saturday looks to Monday). Not cleared: what keeps a running Streak, until something counts for it today.
 * Null when that does not apply: nothing left to name, no Streak, or a Sunday, which cannot break one.
 */
export function nextLine(state: StateV2, today: Day, cleared: boolean): string | null {
  const next = nextStep(state);
  const step = next && !next.extra ? next : null; // an extra: every main Step is done
  if (cleared) {
    const saturday = weekday(today) === 6;
    const problems = todayPicks(state, addDays(today, saturday ? 2 : 1)).length;
    if (!step || problems === 0) return null;
    return `${saturday ? "Monday" : "Tomorrow"} · Step ${STEPS.indexOf(step) + 1}: ${step.title} · ${plural(problems, "NeetCode problem")}`;
  }
  const days = streak(state, today);
  if (days === 0 || weekday(today) === 0 || activeDays(state).has(today)) return null;
  const problem = todayPicks(state, today).length > 0;
  if (!step && !problem) return null;
  const either = step && problem ? "A Step or a NeetCode problem" : step ? "A Step" : "A NeetCode problem";
  return `${either} today keeps your ${days}-day streak.`;
}

/** Roadmap subline: Steps done and the pace line. */
export function roadmapSubline(state: StateV2, today: Day): string {
  return `${tickedSteps(state).length} of ${STEPS.length} Steps done. ${paceLine(state, today)}`;
}

/** No progress yet: no Lesson touched, no Step ticked, no recall card, no dated solve, no review, never exported. */
export function isFirstRun(state: StateV2): boolean {
  const dated = Object.values(state.solved).some((d) => d !== "before");
  return (
    Object.keys(state.lessons).length === 0 &&
    Object.keys(state.videos).length === 0 &&
    Object.keys(state.recall).length === 0 &&
    state.reviews.length === 0 &&
    state.lastExport === null &&
    !dated
  );
}

/** `isFirstRun`, and no problem marked as solved before either: Today shows the starter goals and the way to Import. */
export function hasNoProgress(state: StateV2): boolean {
  return isFirstRun(state) && Object.keys(state.solved).length === 0;
}

export type WarmupView<L extends LessonRef> =
  /** No recall card ever: nothing missed yet. */
  | { kind: "never" }
  /** Questions due today. */
  | { kind: "due"; items: WarmupItem<L>[] }
  /** Questions due, but skipped today. */
  | { kind: "skipped"; count: number }
  /** Answered at least one today and nothing left for today. `next` is the next due day, if any. */
  | { kind: "done"; next: Day | null }
  /** Nothing answered today and nothing due. */
  | { kind: "empty" };

/** Which Warm-up panel state applies (spec 4.1). `skipped` = Skip today was pressed today. */
export function warmupView<L extends LessonRef>(
  state: StateV2,
  written: readonly L[],
  today: Day,
  skipped: boolean,
): WarmupView<L> {
  if (Object.keys(state.recall).length === 0) return { kind: "never" };
  const items = warmupList(state, written, today);
  if (items.length > 0) return skipped ? { kind: "skipped", count: items.length } : { kind: "due", items };
  const answeredToday = Object.values(state.recall).some((c) => c.seen === today);
  if (!answeredToday) return { kind: "empty" };
  // Capped at 5 with more still due: those come back tomorrow.
  const next = warmupDue(state, written, today).length > 0 ? addDays(today, 1) : nextWarmupDue(state, written, today);
  return { kind: "done", next };
}

/** "1 question" / "5 questions". */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
