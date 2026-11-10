// What the Today screen shows (spec 4.1), as pure functions of the state, the written Lessons and today.
import { addDays, weekday, type Day } from "./dates";
import { isDone, nextLesson, resumeSection, type LessonRef } from "./lesson";
import { lessonsLeft, paceLine, TOTAL_LESSONS } from "./pace";
import { streak } from "./streak";
import { nextWarmupDue, warmupDue, warmupList, type WarmupItem } from "./warmup";
import type { SectionKey, StateV2 } from "./state";
import type { LessonKind } from "../content/types";
import { ROADMAP } from "../content/roadmap";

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

/** Short section names, used for the Today pills and "Resume lesson · <section>". */
export const SECTION_LABEL: Record<SectionKey, string> = {
  idea: "Idea",
  problem: "The problem",
  estimates: "Estimates",
  picture: "Picture it",
  tradeoffs: "Trade-offs",
  recall: "Recall check",
  say: "Say it",
  prompt: "Prompt",
  checklist: "Checklist",
  answer: "Model answer",
};

const SECTIONS_BY_KIND: Record<LessonKind, SectionKey[]> = {
  concept: ["idea", "picture", "tradeoffs", "recall", "say"],
  design: ["problem", "estimates", "picture", "tradeoffs", "recall", "say"],
  mock: ["prompt", "checklist", "answer"],
};

/** Section pill names for a Lesson kind, in Lesson page order (spec 4.2). */
export function sectionPills(kind: LessonKind): string[] {
  return SECTIONS_BY_KIND[kind].map((k) => SECTION_LABEL[k]);
}

/** A written Lesson as Today needs it. `Lesson` from `content/lessons.ts` fits. */
export interface TodayLesson extends LessonRef {
  title: string;
  stage: number;
  minutes: number;
}

export type NextView<L extends TodayLesson> =
  /** Next Lesson to start, or to resume at `resume`. */
  | { kind: "next"; lesson: L; resume: SectionKey | null }
  /** No Lesson file exists yet. */
  | { kind: "none-written" }
  /** Every written Lesson done; `more` Lessons still to come. */
  | { kind: "written-done"; written: number; more: number }
  /** All 31 done. */
  | { kind: "all-done" };

/** Which Next Lesson state applies (spec 4.1 states). */
export function nextView<L extends TodayLesson>(state: StateV2, written: readonly L[]): NextView<L> {
  const left = lessonsLeft(state);
  if (left === 0) return { kind: "all-done" };
  const lesson = nextLesson(state, written);
  if (lesson) return { kind: "next", lesson, resume: resumeSection(state, lesson.id) };
  if (written.length === 0) return { kind: "none-written" };
  return { kind: "written-done", written: written.length, more: left };
}

/** Greeting h1: "Monday 9 November. Lesson 1: How to approach a system design interview." */
export function greeting(view: NextView<TodayLesson>, today: Day): string {
  const date = formatDay(today);
  switch (view.kind) {
    case "next":
      return `${date}. Lesson ${view.lesson.order}: ${view.lesson.title}.`;
    case "none-written":
      return `${date}. No Lessons written yet.`;
    case "written-done":
      return `${date}. All ${view.written} written Lessons done.`;
    case "all-done":
      return `${date}. All ${TOTAL_LESSONS} Lessons done.`;
  }
}

/** Subline: pace line, streak, and the Sunday note. */
export function subline(state: StateV2, today: Day): string {
  const parts = [paceLine(state, today), `${streak(state, today)}-day streak.`];
  if (weekday(today) === 0) parts.push("Sunday is a rest day.");
  return parts.join(" ");
}

/** No progress yet: no Lesson touched, no recall card, no dated solve, no review, never exported. */
export function isFirstRun(state: StateV2): boolean {
  const dated = [state.solved.p1, state.solved.p2].some((m) => Object.values(m).some((d) => d !== "before"));
  return (
    Object.keys(state.lessons).length === 0 &&
    Object.keys(state.recall).length === 0 &&
    state.reviews.length === 0 &&
    state.lastExport === null &&
    !dated
  );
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

export type CellStatus = "done" | "next" | "todo";

export interface BarStage {
  n: number;
  short: string;
  cells: { id: string; status: CellStatus }[];
}

/** The Roadmap panel's segmented bar: one group per Stage, one cell per Lesson. */
export function roadmapBar(state: StateV2, nextId: string | null): BarStage[] {
  return ROADMAP.stages.map((s) => ({
    n: s.n,
    short: s.short,
    cells: s.lessons.map((l) => ({
      id: l.id,
      status: isDone(state, l.id) ? "done" : l.id === nextId ? "next" : "todo",
    })),
  }));
}

/** Lessons done, out of 31. */
export function lessonsDone(state: StateV2): number {
  return TOTAL_LESSONS - lessonsLeft(state);
}

/** "1 question" / "5 questions". */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
