import { describe, expect, it } from "vitest";
import {
  finishLesson,
  lessonsLeft,
  marksLeft,
  nextLesson,
  questionKey,
  resumeSection,
  TOTAL_LESSONS,
} from "../src/logic/lesson";
import { ROADMAP, ROADMAP_IDS } from "../src/content/roadmap";
import { LOAD_BALANCERS, done, lesson, lessons, state } from "./session";

describe("lessonsLeft", () => {
  it("ignores ids not on the Roadmap (stale or renamed)", () => {
    const s = state({ lessons: done([ROADMAP.lessons[0].id, "2026-11-09"], ["renamed-old", "2026-11-09"]) });
    expect(lessonsLeft(s)).toBe(30);
  });

  it("Roadmap has TOTAL_LESSONS Lessons, 8 Stages, unique ids", () => {
    expect(ROADMAP.lessons).toHaveLength(TOTAL_LESSONS);
    expect(ROADMAP.stages).toHaveLength(8);
    expect(ROADMAP_IDS.size).toBe(TOTAL_LESSONS);
    expect(ROADMAP.lessons[0].order).toBe(1);
  });
});

describe("finishLesson (spec 6.1)", () => {
  it("worked example: missed marks become box-0 cards due tomorrow, got marks write nothing", () => {
    const s = state({
      lessons: {
        "load-balancers": {
          at: "recall",
          marks: { "two-jobs": "got", "l4-vs-l7": "missed", "lb-spof": "got", algorithms: "missed" },
        },
      },
    });
    const out = finishLesson(s, LOAD_BALANCERS, "2026-11-18")!;
    expect(out.lessons["load-balancers"]).toEqual({ done: "2026-11-18" });
    expect(out.recall).toEqual({
      "load-balancers#l4-vs-l7": { box: 0, due: "2026-11-19" },
      "load-balancers#algorithms": { box: 0, due: "2026-11-19" },
    });
    expect(s.lessons["load-balancers"].done).toBeUndefined(); // input not mutated
  });

  it("refuses while a question is unmarked, and reports how many are left", () => {
    const s = state({ lessons: { "load-balancers": { marks: { "two-jobs": "got", "l4-vs-l7": "missed" } } } });
    expect(marksLeft(s, LOAD_BALANCERS)).toBe(2);
    expect(finishLesson(s, LOAD_BALANCERS, "2026-11-18")).toBeNull();
    expect(marksLeft(state(), LOAD_BALANCERS)).toBe(4);
  });

  it("refuses a Lesson that is already done", () => {
    const s = state({ lessons: done(["load-balancers", "2026-11-18"]) });
    expect(finishLesson(s, LOAD_BALANCERS, "2026-11-19")).toBeNull();
  });

  it("mock needs no marks", () => {
    const mock = lesson("mock-interview", 31, [], "mock");
    expect(marksLeft(state(), mock)).toBe(0);
    const out = finishLesson(state(), mock, "2026-12-14")!;
    expect(out.lessons["mock-interview"]).toEqual({ done: "2026-12-14" });
    expect(out.recall).toEqual({});
  });

  it("ignores stray marks for questions no longer in the Lesson", () => {
    const s = state({
      lessons: {
        "load-balancers": {
          marks: { "two-jobs": "got", "l4-vs-l7": "got", "lb-spof": "got", algorithms: "got", removed: "missed" },
        },
      },
    });
    expect(finishLesson(s, LOAD_BALANCERS, "2026-11-18")!.recall).toEqual({});
  });

  it("builds global question keys", () => {
    expect(questionKey("load-balancers", "l4-vs-l7")).toBe("load-balancers#l4-vs-l7");
  });
});

describe("resumeSection (spec 6.1)", () => {
  it("worked example: read to Trade-offs and closed the tab", () => {
    expect(resumeSection(state({ lessons: { "load-balancers": { at: "tradeoffs" } } }), "load-balancers")).toBe(
      "tradeoffs",
    );
  });

  it("is null when done or never opened", () => {
    expect(resumeSection(state({ lessons: { a: { done: "2026-11-18", at: "say" } } }), "a")).toBeNull();
    expect(resumeSection(state({ lessons: { a: { marks: { q1: "got" } } } }), "a")).toBeNull();
    expect(resumeSection(state(), "a")).toBeNull();
  });
});

describe("nextLesson (spec 6.1, 4.1)", () => {
  it("first run: the first written Lesson", () => {
    expect(nextLesson(state(), lessons(5))?.id).toBe("l1");
  });

  it("skips done Lessons, and Lessons with no file (only written ones are passed)", () => {
    // Lessons 1-5 and 8 written; 1-5 done → next written is 8, even though 6 and 7 are not done.
    const written = [...lessons(5), lesson("load-balancers", 8, ["q1"])];
    const s = state({ lessons: done(["l1", "2026-11-10"], ["l2", "2026-11-10"], ["l3", "2026-11-10"], ["l4", "2026-11-10"], ["l5", "2026-11-10"]) });
    expect(nextLesson(s, written)?.id).toBe("load-balancers");
  });

  it("a half-read Lesson is still next", () => {
    expect(nextLesson(state({ lessons: { l1: { at: "picture" } } }), lessons(3))?.id).toBe("l1");
  });

  it("null when all 12 written Lessons are done, with 19 more coming", () => {
    const written = ROADMAP.lessons.slice(0, 12).map((l) => lesson(l.id, l.order, ["q1", "q2"]));
    const real = ROADMAP.lessons.slice(0, 12).map((l): [string, string] => [l.id, "2026-11-20"]);
    const s = state({ lessons: done(...real) });
    expect(nextLesson(s, written)).toBeNull();
    expect(lessonsLeft(s)).toBe(19);
  });

  it("null when no Lessons are written yet", () => {
    expect(nextLesson(state(), [])).toBeNull();
    expect(lessonsLeft(state())).toBe(31);
  });

  it("missed days: Lessons are a queue, so a gap changes nothing (6.6)", () => {
    const s = state({ lessons: done(["l1", "2026-11-09"]) });
    expect(nextLesson(s, lessons(5))?.id).toBe("l2"); // same next Lesson whatever today is
  });
});
