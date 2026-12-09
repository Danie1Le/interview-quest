// Game layer (#57): XP, levels, today's quests, badges and the world map.
// Pure functions of the state, the written Lessons and today. Nothing here is saved.
import { addDays, weekday, type Day } from "./dates";
import { isDone, questionKey, type LessonRef } from "./lesson";
import { currentPhase, todayPicks } from "./neetcode";
import { activeDays } from "./streak";
import { warmupList } from "./warmup";
import type { StateV2 } from "./state";
import { hasBoard, type LessonKind } from "../content/types";
import { STEPS, type Step } from "../content/videos";
import { ROADMAP } from "../content/roadmap";
import { finalStep, nextStep, stepDates, tickedSteps } from "./videoPlan";
import { PHASES, PROBLEM_BY_SLUG, type Difficulty, type Problem } from "../data/neetcode";

// ---------- XP ----------

export const XP_RULES = {
  /** Concept Lesson finished. */
  lesson: 100,
  /** Design Lesson finished (a mini-boss). */
  miniBoss: 150,
  /** Lesson 31, the mock interview (the final boss). */
  finalBoss: 300,
  /** Each Recall check question marked Got it, paid when the Lesson is finished. */
  recallGot: 10,
  /** Each Warm-up question answered, counted once per question. */
  warmupAnswer: 10,
  /** Bonus when a missed question is retired in Warm-up. */
  recallRetired: 15,
  /** Each solved NeetCode problem, per Phase ("before" solves count too). */
  solve: { E: 10, M: 20, H: 30 } as Record<Difficulty, number>,
  /** Each Shaky review. */
  review: 5,
} as const;

export function lessonXp(kind: LessonKind): number {
  return kind === "mock" ? XP_RULES.finalBoss : kind === "design" ? XP_RULES.miniBoss : XP_RULES.lesson;
}

/** XP a finished Lesson paid: its kind, plus Got it questions (every question without a recall card). */
function finishedLessonXp(state: StateV2, id: string, byId: ReadonlyMap<string, LessonRef>): number {
  const w = byId.get(id);
  if (!w) return XP_RULES.lesson; // done but no file any more: count it as a concept Lesson
  if (w.kind === "mock") return lessonXp("mock");
  const missed = w.recall.filter((q) => state.recall[questionKey(id, q.id)] !== undefined).length;
  return lessonXp(w.kind) + (w.recall.length - missed) * XP_RULES.recallGot;
}

const byIdOf = (written: readonly LessonRef[]) => new Map(written.map((l) => [l.id, l]));

function solveXp(slug: string): number {
  const p = PROBLEM_BY_SLUG.get(slug);
  return p ? XP_RULES.solve[p.difficulty] : 0;
}

export interface XpBreakdown {
  lessons: number;
  /** Ticked Video plan Steps: a concept Lesson's XP each. */
  videos: number;
  warmup: number;
  neetcode: number;
  reviews: number;
  total: number;
}

/** Total XP, derived from the state. `lessons` includes the Recall check Got it XP. */
export function xpBreakdown(state: StateV2, written: readonly LessonRef[]): XpBreakdown {
  const byId = byIdOf(written);
  let lessons = 0;
  for (const l of ROADMAP.lessons) if (isDone(state, l.id)) lessons += finishedLessonXp(state, l.id, byId);
  let warmup = 0;
  for (const c of Object.values(state.recall)) {
    if (c.seen !== undefined) warmup += XP_RULES.warmupAnswer;
    if (c.box === 2) warmup += XP_RULES.recallRetired;
  }
  let neetcode = 0;
  for (const map of [state.solved.p1, state.solved.p2]) for (const slug of Object.keys(map)) neetcode += solveXp(slug);
  const videos = tickedSteps(state).length * XP_RULES.lesson;
  const reviews = state.reviews.length * XP_RULES.review;
  return { lessons, videos, warmup, neetcode, reviews, total: lessons + videos + warmup + neetcode + reviews };
}

/**
 * XP from work dated today: Lessons finished, Steps ticked, Warm-up questions answered (plus the retire bonus),
 * problems solved and Shaky reviews. A Warm-up question answered before and again today counts here,
 * though the total counts it once.
 */
export function xpToday(state: StateV2, written: readonly LessonRef[], today: Day): number {
  const byId = byIdOf(written);
  let xp = 0;
  for (const l of ROADMAP.lessons) if (state.lessons[l.id]?.done === today) xp += finishedLessonXp(state, l.id, byId);
  xp += tickedSteps(state).filter((s) => state.videos[s.id] === today).length * XP_RULES.lesson;
  for (const c of Object.values(state.recall)) {
    if (c.seen === today) xp += XP_RULES.warmupAnswer + (c.box === 2 ? XP_RULES.recallRetired : 0);
  }
  for (const map of [state.solved.p1, state.solved.p2]) {
    for (const [slug, d] of Object.entries(map)) if (d === today) xp += solveXp(slug);
  }
  return xp + state.reviews.filter((r) => r.date === today).length * XP_RULES.review;
}

// ---------- Levels ----------

/** XP needed to reach level `n` (level 1 = 0): 0, 100, 300, 600, 1000 ... (each level needs 100 more). */
export function levelStart(n: number): number {
  return 50 * n * (n - 1);
}

/** Title per level: two levels each, then Principal from level 11 on. */
const TITLES = ["Intern", "Intern", "Junior", "Junior", "Engineer", "Engineer", "Senior", "Senior", "Staff", "Staff", "Principal"];

export interface LevelInfo {
  level: number;
  title: string;
  /** XP into this level. */
  into: number;
  /** XP this level spans. */
  span: number;
  /** XP still needed for the next level. */
  toNext: number;
  /** 0 to 1. */
  pct: number;
}

export function levelOf(xp: number): LevelInfo {
  let n = 1;
  while (levelStart(n + 1) <= xp) n++;
  const into = xp - levelStart(n);
  const span = levelStart(n + 1) - levelStart(n);
  return { level: n, title: TITLES[Math.min(n, TITLES.length) - 1], into, span, toNext: span - into, pct: into / span };
}

// ---------- Today's quests ----------

export type QuestId = "warmup" | "neetcode" | "step";
/** `free` = nothing to do today (nothing due, all solved, every main Step ticked): it counts as cleared. */
export type QuestStatus = "todo" | "done" | "skipped" | "free";

export interface Quest {
  id: QuestId;
  status: QuestStatus;
  /** XP on offer while open; XP earned today once done. */
  xp: number;
  progress: { done: number; total: number };
  /** Step quest: the last Step ticked today (when done) or the next Step; once every main Step is ticked (free), the next extra. */
  step?: Step;
}

/** The Warm-up, NeetCode and Step quests for `today`, in that order. `warmupSkipped` = Skip today was pressed today. */
export function quests(state: StateV2, written: readonly LessonRef[], today: Day, warmupSkipped = false): Quest[] {
  // A ticked Step pays a concept Lesson's XP (as in xpBreakdown).
  const doneToday = tickedSteps(state).filter((s) => state.videos[s.id] === today);
  const next = nextStep(state);
  let step: Quest;
  if (doneToday.length > 0) {
    const xp = doneToday.length * XP_RULES.lesson;
    step = { id: "step", status: "done", xp, progress: { done: 1, total: 1 }, step: doneToday[doneToday.length - 1] };
  } else if (next && !next.extra) {
    step = { id: "step", status: "todo", xp: XP_RULES.lesson, progress: { done: 0, total: 1 }, step: next };
  } else {
    // Every main Step is ticked: a free clear. The next extra, if any, is still offered.
    step = { id: "step", status: "free", xp: 0, progress: { done: 0, total: 0 }, ...(next && { step: next }) };
  }

  const cards = Object.values(state.recall);
  const answered = cards.filter((c) => c.seen === today);
  const due = warmupList(state, written, today).length;
  const total = answered.length + due;
  const warmup: Quest = {
    id: "warmup",
    status: total === 0 ? "free" : due === 0 ? "done" : warmupSkipped ? "skipped" : "todo",
    xp:
      due > 0
        ? due * XP_RULES.warmupAnswer
        : answered.reduce((t, c) => t + XP_RULES.warmupAnswer + (c.box === 2 ? XP_RULES.recallRetired : 0), 0),
    progress: { done: answered.length, total },
  };

  const phase = currentPhase(state);
  // The day Phase 1 is finished, the picks switch to Phase 2. Keep today's quest on the Phase 1
  // problems solved today, so the biggest milestone does not reopen the quest or undo Day cleared.
  const p1Today = PHASES[0].problems.filter((p) => state.solved.p1[p.slug] === today);
  const finishedP1Today = phase.id === "p2" && p1Today.length > 0;
  const picks = finishedP1Today ? p1Today : todayPicks(state, today);
  const solved = finishedP1Today ? p1Today : picks.filter((p) => state.solved[phase.id][p.slug] === today);
  const neetcode: Quest = {
    id: "neetcode",
    status: picks.length === 0 ? "free" : solved.length === picks.length ? "done" : "todo",
    xp: (solved.length === picks.length ? solved : picks).reduce((t, p) => t + XP_RULES.solve[p.difficulty], 0),
    progress: { done: solved.length, total: picks.length },
  };
  return [warmup, neetcode, step];
}

/** The quest with this id; `quests()` always returns all three. */
export const questById = (qs: readonly Quest[], id: QuestId): Quest => qs.find((q) => q.id === id)!;

export const questCleared = (q: Quest): boolean => q.status === "done" || q.status === "free";

/** Every quest done or free. Skipping the Warm-up never clears it. */
export const dayCleared = (qs: readonly Quest[]): boolean => qs.every(questCleared);

// ---------- Rewards ----------

/** What the reward layer compares between two renders. `external` = the store's other-tab write count. */
export interface RewardMark {
  today: Day;
  external: number;
  xp: number;
  level: number;
  cleared: boolean;
}

export interface RewardEvents {
  /** XP gained (0 for none): the +XP pop. */
  xpGain: number;
  levelUp: boolean;
  dayCleared: boolean;
}

/**
 * Rewards earned between two marks. None when `quiet` (Backup screen: import or reset), when the date
 * rolled over, or when another tab replaced the state: those move the baseline, they are not rewards.
 */
export function rewardsBetween(prev: RewardMark, next: RewardMark, quiet: boolean): RewardEvents {
  if (quiet || prev.today !== next.today || prev.external !== next.external) {
    return { xpGain: 0, levelUp: false, dayCleared: false };
  }
  return {
    xpGain: Math.max(0, next.xp - prev.xp),
    levelUp: next.level > prev.level,
    dayCleared: next.cleared && !prev.cleared,
  };
}

// ---------- Badges ----------

export interface Badge {
  id: string;
  name: string;
  desc: string;
  earned: boolean;
  group: "roadmap" | "streak" | "neetcode" | "habit";
  progress?: { done: number; total: number };
}

/**
 * Longest run of active days ever, with the streak rule (spec 6.3): an empty Sunday is skipped
 * without a break, an active Sunday counts. Never smaller than the current streak.
 */
export function longestStreak(state: StateV2): number {
  const days = [...activeDays(state)].sort();
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const d of days) {
    let expect: Day | null = prev === null ? null : addDays(prev, 1);
    if (expect !== null && expect !== d && weekday(expect) === 0) expect = addDays(expect, 1);
    run = expect === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

const STREAK_BADGES = [3, 7, 14];
const SOLVED_BADGES = [50, 100, 150];

/** The 22 badges: first Step, 8 Stages (optional reading), final boss (the last main Step), 3 streaks, first Hard, 3 solve counts, Blind 75, 4 habits. */
export function badges(state: StateV2): Badge[] {
  const out: Badge[] = [];
  out.push({ id: "first-step", name: "First step", desc: "Tick your first Step", earned: tickedSteps(state).length >= 1, group: "roadmap" });
  for (const s of ROADMAP.stages) {
    const done = s.lessons.filter((l) => isDone(state, l.id)).length;
    out.push({
      id: `stage-${s.n}`,
      name: `Stage ${s.n} cleared`,
      desc: s.title,
      earned: done === s.lessons.length,
      group: "roadmap",
      progress: { done, total: s.lessons.length },
    });
  }
  out.push({ id: "final-boss", name: "Final boss", desc: "Tick the last main Step", earned: state.videos[finalStep().id] !== undefined, group: "roadmap" });

  // Longest run, so a streak badge stays earned after the streak breaks.
  const best = longestStreak(state);
  for (const n of STREAK_BADGES) {
    out.push({ id: `streak-${n}`, name: `${n}-day streak`, desc: `${n} active days in a row`, earned: best >= n, group: "streak", progress: { done: Math.min(best, n), total: n } });
  }

  const slugs = new Set([...Object.keys(state.solved.p1), ...Object.keys(state.solved.p2)]);
  const solved = [...slugs].map((s) => PROBLEM_BY_SLUG.get(s)).filter((p): p is Problem => p !== undefined);
  out.push({ id: "first-hard", name: "First Hard", desc: "Solve a Hard problem", earned: solved.some((p) => p.difficulty === "H"), group: "neetcode" });
  for (const n of SOLVED_BADGES) {
    out.push({ id: `solved-${n}`, name: `${n} solved`, desc: `${n} NeetCode problems solved`, earned: solved.length >= n, group: "neetcode", progress: { done: Math.min(solved.length, n), total: n } });
  }
  const p1 = PHASES[0].problems;
  const p1Done = p1.filter((p) => state.solved.p1[p.slug] !== undefined).length;
  out.push({ id: "phase-1", name: "Blind 75 cleared", desc: "Every Phase 1 problem solved", earned: p1Done === p1.length, group: "neetcode", progress: { done: p1Done, total: p1.length } });

  const cards = Object.values(state.recall);
  out.push({ id: "first-warmup", name: "Warmed up", desc: "Answer your first Warm-up question", earned: cards.some((c) => c.seen !== undefined), group: "habit" });
  out.push({ id: "retired", name: "Remembered", desc: "Retire a missed question in Warm-up", earned: cards.some((c) => c.box === 2), group: "habit" });
  out.push({ id: "review", name: "Shaky no more", desc: "Review a Shaky problem", earned: state.reviews.length > 0, group: "habit" });
  out.push({ id: "backup", name: "Safe keeper", desc: "Export a backup", earned: state.lastExport !== null, group: "habit" });
  return out;
}

/** Up to `n` badges not yet earned, closest to done first (only badges with a progress count). */
export function nextUnlocks(all: readonly Badge[], n = 3): Badge[] {
  const frac = (b: Badge) => (b.progress ? b.progress.done / b.progress.total : 0);
  return all
    .filter((b) => !b.earned && b.progress && b.progress.done > 0)
    .sort((a, b) => frac(b) - frac(a))
    .slice(0, n);
}

// ---------- World map ----------

export type Boss = "mini" | "final" | null;

export interface MapNode {
  id: string;
  order: number;
  title: string;
  kind: LessonKind;
  boss: Boss;
  /** Roadmap node state (spec 4.4). Lessons are optional reading (ADR 0003), so none is "next". */
  status: "done" | "resume" | "todo" | "unwritten";
  /** Always false: Lessons have no "You are here". The map node component reads it for Steps too. */
  here: boolean;
  /** Minutes, when written. */
  minutes: number | null;
}

export interface World {
  n: number;
  title: string;
  short: string;
  /** cleared = every node done; current = holds the next one; ahead / behind otherwise. Lesson worlds are only cleared or ahead. */
  status: "cleared" | "current" | "ahead" | "behind";
  nodes: MapNode[];
  done: number;
}

export interface MapLesson extends LessonRef {
  minutes: number;
}

/** Stages as worlds: design Lessons are mini-bosses, the mock interview is the final boss. */
export function worldMap(state: StateV2, written: readonly MapLesson[]): World[] {
  const byId = new Map(written.map((l) => [l.id, l]));
  return ROADMAP.stages.map((s) => {
    const nodes = s.lessons.map((l): MapNode => {
      const w = byId.get(l.id);
      const kind = w?.kind ?? "concept";
      const p = state.lessons[l.id];
      const started = p !== undefined && (p.at !== undefined || Object.keys(p.marks ?? {}).length > 0);
      return {
        id: l.id,
        order: l.order,
        title: l.title,
        kind,
        boss: kind === "mock" ? "final" : kind === "design" ? "mini" : null,
        status: !w ? "unwritten" : isDone(state, l.id) ? "done" : started ? "resume" : "todo",
        here: false,
        minutes: w?.minutes ?? null,
      };
    });
    const done = nodes.filter((n) => n.status === "done").length;
    return { n: s.n, title: s.title, short: s.short, status: done === nodes.length ? "cleared" : "ahead", nodes, done };
  });
}

// ---------- Video plan timeline ----------

/** One Step on the Roadmap timeline and strip. `order` is its 1-based position in the Video plan. */
export interface StepNode extends Step {
  order: number;
  date: Day;
  /** Design and redo Steps are mini-bosses; the last main Step is the final boss. */
  boss: Boss;
  status: "done" | "next" | "todo";
  /** The next Step (the first unticked one): "You are here". */
  here: boolean;
}

/** One calendar week of the learner's Step dates. */
export interface Week {
  /** 1 for the week holding the first Step. */
  n: number;
  /** cleared = every Step ticked; current = holds the next Step; ahead / behind otherwise. */
  status: World["status"];
  nodes: StepNode[];
  done: number;
}

/** The Video plan as calendar weeks (Monday to Saturday) of the learner's dates. No start date yet: today is Day 1. */
export function stepWeeks(state: StateV2, today: Day): Week[] {
  const dates = stepDates(state.start ?? today);
  const nextId = nextStep(state)?.id ?? null;
  const weeks: Week[] = [];
  const finalId = finalStep().id;
  STEPS.forEach((s, i) => {
    const done = state.videos[s.id] !== undefined;
    const node: StepNode = {
      ...s,
      order: i + 1,
      date: dates[i],
      boss: s.id === finalId ? "final" : hasBoard(s.kind) ? "mini" : null,
      status: done ? "done" : s.id === nextId ? "next" : "todo",
      here: s.id === nextId,
    };
    // Steps fall on consecutive study days, so a Monday starts a new week.
    if (i === 0 || weekday(node.date) === 1) weeks.push({ n: weeks.length + 1, status: "ahead", nodes: [], done: 0 });
    const w = weeks[weeks.length - 1];
    w.nodes.push(node);
    if (done) w.done++;
  });
  const here = weeks.findIndex((w) => w.nodes.some((n) => n.here));
  for (const [i, w] of weeks.entries()) {
    w.status = w.done === w.nodes.length ? "cleared" : i === here ? "current" : here !== -1 && i < here ? "behind" : "ahead";
  }
  return weeks;
}

/** The next main-plan boss not yet beaten at or after the next Step, and how many Steps until it (0 = it is next). Extras have none. */
export function nextBoss(weeks: readonly Week[]): { node: StepNode; inSteps: number } | null {
  const nodes = weeks.flatMap((w) => w.nodes);
  const here = nodes.find((n) => n.here);
  if (!here) return null;
  const node = nodes.find((n) => n.boss !== null && !n.extra && n.status !== "done" && n.order >= here.order);
  return node ? { node, inSteps: node.order - here.order } : null;
}
