// Lesson page rules (spec 4.2): which sections a Lesson shows, reading position and Recall check marks.
// Pure: no React, no DOM. Each writer returns the same state object when nothing changes,
// so `store.update` saves nothing.
import { isDone, nextLesson, type LessonRef } from "./lesson";
import type { Mark, SectionKey, StateV2 } from "./state";
import type { BodySectionKey, LessonKind } from "../content/types";

export interface SectionRef {
  key: SectionKey;
  title: string;
}

/** The parts of a Lesson the page rules need. A full `Lesson` fits. */
export interface PageLesson extends LessonRef {
  kind: LessonKind;
  sections: readonly { key: BodySectionKey; title: string }[];
}

const RECALL: SectionRef = { key: "recall", title: "Recall check" };
const SAY: SectionRef = { key: "say", title: "Say it in an interview" };

/**
 * Sections in page order (spec 4.2 item 4). Body sections come from the file (the linter
 * guarantees the required ones, in order); Recall check and Say it come from frontmatter.
 */
export function lessonSections(lesson: Pick<PageLesson, "kind" | "sections">): SectionRef[] {
  const body = (key: BodySectionKey) => lesson.sections.find((s) => s.key === key);
  if (lesson.kind === "mock") {
    const answer = body("answer");
    return [
      { key: "prompt", title: "Prompt" },
      { key: "checklist", title: "Checklist" },
      ...(answer ? [{ key: "answer" as const, title: answer.title }] : []),
    ];
  }
  return [...lesson.sections.map((s) => ({ key: s.key, title: s.title })), RECALL, SAY];
}

/**
 * Index of the section being read: the last one whose heading is above 40% of the viewport
 * (spec 4.2). At the very bottom of the page the last section counts, since a short last
 * section can never scroll that high. Never below 0: the top of the page is the first section.
 */
export function currentSection(headingTops: readonly number[], viewportHeight: number, atBottom: boolean): number {
  if (atBottom && headingTops.length > 0) return headingTops.length - 1;
  let current = 0;
  headingTops.forEach((top, i) => {
    if (top < viewportHeight * 0.4) current = i;
  });
  return current;
}

/**
 * Whether reading position is saved for this Lesson. Not for a done Lesson (re-read writes
 * nothing). Gap filled: "opening a Lesson ahead of the next one changes nothing until marks or
 * Finish", so a Lesson ahead of the next one starts saving position only once it has progress.
 */
export function tracksPosition<L extends LessonRef>(state: StateV2, lesson: LessonRef, written: readonly L[]): boolean {
  if (isDone(state, lesson.id)) return false;
  if (nextLesson(state, written)?.id === lesson.id) return true;
  const p = state.lessons[lesson.id];
  return p !== undefined && Object.keys(p.marks ?? {}).length > 0;
}

/**
 * Set `lessons[id].at = key` when `key` is further than the stored section (spec 4.2).
 * The first section is where every Lesson starts, so it is never written: just opening a
 * Lesson saves nothing.
 */
export function advanceAt(state: StateV2, lessonId: string, sections: readonly SectionRef[], key: SectionKey): StateV2 {
  if (isDone(state, lessonId)) return state;
  const index = (k: SectionKey | undefined) => (k === undefined ? 0 : sections.findIndex((s) => s.key === k));
  const p = state.lessons[lessonId] ?? {};
  const next = index(key);
  if (next <= 0 || next <= index(p.at)) return state;
  return { ...state, lessons: { ...state.lessons, [lessonId]: { ...p, at: key } } };
}

/**
 * Mark a Recall check question, or clear its mark with `null` (spec 4.2 item 5). Saved as it
 * happens so a half-done Recall check survives a reload. A done Lesson is never written:
 * re-reading is practice only. Clearing the last bit of progress removes the Lesson's entry.
 * For a Lesson that is not next (`isNext` false) only marks count as progress, so clearing the
 * last mark also drops `at`: the Roadmap must not offer "resume" for a Lesson never really started.
 */
export function setMark(
  state: StateV2,
  lessonId: string,
  questionId: string,
  mark: Mark | null,
  isNext = true,
): StateV2 {
  if (isDone(state, lessonId)) return state;
  const p = state.lessons[lessonId] ?? {};
  if ((p.marks?.[questionId] ?? null) === mark) return state;
  const marks = { ...p.marks };
  if (mark === null) delete marks[questionId];
  else marks[questionId] = mark;
  const { marks: _old, ...rest } = p;
  const hasMarks = Object.keys(marks).length > 0;
  const { at: _at, ...restNoAt } = rest;
  const progress = hasMarks ? { ...rest, marks } : isNext ? rest : restNoAt;
  const lessons = { ...state.lessons };
  if (Object.keys(progress).length > 0) lessons[lessonId] = progress;
  else delete lessons[lessonId];
  return { ...state, lessons };
}

/** The hint next to a disabled Finish lesson. */
export function finishHint(total: number, left: number): string {
  return `Mark all ${total} ${total === 1 ? "question" : "questions"} to finish (${left} left)`;
}
