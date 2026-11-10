// Warm-up, Leitner-lite (spec 6.2). Box 0 = due tomorrow after a miss, box 1 = due in 3 days,
// box 2 = retired (`due: null`). At most 5 answers a day; oldest due first.
import { addDays, type Day } from "./dates";
import { questionKey, type LessonRef } from "./lesson";
import type { Mark, RecallCard, StateV2 } from "./state";

/** Most Warm-up answers per day. */
export const WARMUP_MAX = 5;

export interface WarmupItem<L extends LessonRef> {
  /** Global question id, `<lesson-id>#<question-id>`. */
  key: string;
  lesson: L;
  question: L["recall"][number];
  card: RecallCard;
}

/** Apply a Warm-up answer. A missing card leaves the state unchanged. */
export function answerWarmup(state: StateV2, key: string, result: Mark, today: Day): StateV2 {
  const old = state.recall[key];
  if (!old) return state;
  const card: RecallCard =
    result === "missed"
      ? { box: 0, due: addDays(today, 1) }
      : old.box === 0
        ? { box: 1, due: addDays(today, 3) }
        : { box: 2, due: null }; // retired
  return { ...state, recall: { ...state.recall, [key]: { ...card, seen: today } } };
}

function shownCards<L extends LessonRef>(state: StateV2, written: readonly L[]) {
  const where = new Map<string, { lesson: L; question: L["recall"][number]; pos: number }>();
  for (const lesson of written) {
    lesson.recall.forEach((question, pos) => where.set(questionKey(lesson.id, question.id), { lesson, question, pos }));
  }
  const out: (WarmupItem<L> & { pos: number; due: Day })[] = [];
  for (const [key, card] of Object.entries(state.recall)) {
    const w = where.get(key);
    if (w && card.box !== 2 && card.due !== null) out.push({ key, card, due: card.due, ...w });
  }
  return out;
}

/**
 * Every Warm-up question due today and not answered today, uncapped: oldest due first, then by
 * Lesson order, then by question position in the file. Cards whose Lesson or question is not in
 * `written` are kept in storage but never shown.
 */
export function warmupDue<L extends LessonRef>(state: StateV2, written: readonly L[], today: Day): WarmupItem<L>[] {
  return shownCards(state, written)
    .filter((c) => c.due <= today && c.card.seen !== today)
    .sort((a, b) => a.due.localeCompare(b.due) || a.lesson.order - b.lesson.order || a.pos - b.pos)
    .map(({ key, lesson, question, card }) => ({ key, lesson, question, card }));
}

/** Today's Warm-up: `warmupDue` capped at 5 minus the answers already given today. */
export function warmupList<L extends LessonRef>(state: StateV2, written: readonly L[], today: Day): WarmupItem<L>[] {
  const slots = Math.max(0, WARMUP_MAX - Object.values(state.recall).filter((c) => c.seen === today).length);
  return slots === 0 ? [] : warmupDue(state, written, today).slice(0, slots);
}

/** Earliest `due` among shown, live cards not in today's due list; null when none. */
export function nextWarmupDue<L extends LessonRef>(state: StateV2, written: readonly L[], today: Day): Day | null {
  const dueNow = new Set(warmupDue(state, written, today).map((x) => x.key));
  let next: Day | null = null;
  for (const c of shownCards(state, written)) {
    if (!dueNow.has(c.key) && (next === null || c.due < next)) next = c.due;
  }
  return next;
}

/** Minutes shown for `n` questions, about 30 s each. */
export function warmupMinutes(n: number): number {
  return Math.ceil(n / 2);
}
