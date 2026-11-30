import { describe, expect, it } from "vitest";
import {
  formatDay,
  lessonHeading,
  isFirstRun,
  lessonsDone,
  nextView,
  sectionPills,
  roadmapSubline,
  subline,
  warmupView,
  type TodayLesson,
} from "../src/logic/today";
import { setSolved } from "../src/logic/neetcode-list";
import { worldMap } from "../src/logic/game";
import { lessons } from "../src/content/lessons";
import { ROADMAP } from "../src/content/roadmap";
import { done, state } from "./session";

// The first `n` Roadmap Lessons as written files, two questions each.
const written = (n: number): TodayLesson[] =>
  ROADMAP.lessons.slice(0, n).map((l) => ({
    id: l.id,
    order: l.order,
    stage: l.stage,
    title: l.title,
    kind: "concept",
    minutes: 30,
    recall: [{ id: "q1" }, { id: "q2" }],
  }));

const allDone = () => done(...ROADMAP.lessons.map((l): [string, string] => [l.id, "2026-11-10"]));

describe("formatDay", () => {
  it("names weekday, day and month", () => {
    expect(formatDay("2026-11-09")).toBe("Monday 9 November");
    expect(formatDay("2026-12-14")).toBe("Monday 14 December");
    expect(formatDay("2026-11-15")).toBe("Sunday 15 November");
  });
});

describe("nextView and lessonHeading (spec 4.1 states)", () => {
  const MON = "2026-11-09";

  it("first run names Lesson 1", () => {
    const v = nextView(state(), written(10));
    expect(v).toMatchObject({ kind: "next", resume: null });
    expect(lessonHeading(v)).toBe("Lesson 1: How to approach a system design interview");
  });

  it("resume: next Lesson has `at` and is not done", () => {
    const s = state({ lessons: { "interview-approach": { at: "tradeoffs" } } });
    expect(nextView(s, written(10))).toMatchObject({ kind: "next", resume: "tradeoffs" });
  });

  it("skips done Lessons", () => {
    const s = state({ lessons: done(["interview-approach", MON]) });
    const v = nextView(s, written(10));
    expect(lessonHeading(v)).toBe("Lesson 2: Performance, scalability, latency, throughput");
  });

  it("no Lessons written yet", () => {
    const v = nextView(state(), []);
    expect(v).toEqual({ kind: "none-written" });
    expect(lessonHeading(v)).toBe("No Lessons written yet");
  });

  it("all written Lessons done, fewer than 31", () => {
    const ten = written(10);
    const s = state({ lessons: done(...ten.map((l): [string, string] => [l.id, MON])) });
    const v = nextView(s, ten);
    expect(v).toEqual({ kind: "written-done", written: 10, more: 21 });
    expect(lessonHeading(v)).toBe("All 10 written Lessons done");
  });

  it("all 31 done", () => {
    const v = nextView(state({ lessons: allDone() }), written(31));
    expect(v).toEqual({ kind: "all-done" });
    expect(lessonHeading(v)).toBe("All 31 Lessons done");
  });
});

describe("subline", () => {
  it("local copy: pace line and streak", () => {
    expect(subline(state(), "2026-11-09", false)).toBe(
      "31 Lessons left, 31 study days to 14 December: on pace. 0-day streak.",
    );
  });

  it("adds the Sunday note", () => {
    const s = state({ lessons: done(["interview-approach", "2026-11-14"]) });
    expect(subline(s, "2026-11-15", false)).toBe(
      "30 Lessons left, 25 study days to 14 December: 5 behind. 1-day streak. Sunday is a rest day.",
    );
  });

  it("hosted copy drops the pace line and keeps the streak", () => {
    const s = state({ lessons: done(["interview-approach", "2026-11-14"]) });
    expect(subline(state(), "2026-11-09", true)).toBe("0-day streak.");
    expect(subline(s, "2026-11-15", true)).toBe("1-day streak. Sunday is a rest day.");
  });
});

describe("isFirstRun", () => {
  it("true for the seed, false once anything is dated", () => {
    expect(isFirstRun(state())).toBe(true);
    expect(isFirstRun(state({ lessons: { "interview-approach": { at: "idea" } } }))).toBe(false);
    expect(isFirstRun(state({ lastExport: "2026-11-09" }))).toBe(false);
    const s = state();
    expect(isFirstRun(setSolved(s, "p1", "binary-search", true, "2026-11-09"))).toBe(false);
  });
});

describe("warmupView", () => {
  const W = written(2);
  const TODAY = "2026-11-10";
  const card = (due: string, seen?: string) => ({ box: 0 as const, due, ...(seen ? { seen } : {}) });

  it("never: no recall card yet", () => {
    expect(warmupView(state(), W, TODAY, false)).toEqual({ kind: "never" });
  });

  it("due, and skipped keeps the count", () => {
    const s = state({ recall: { "interview-approach#q1": card(TODAY), "interview-approach#q2": card("2026-11-09") } });
    const v = warmupView(s, W, TODAY, false);
    expect(v.kind).toBe("due");
    if (v.kind === "due") expect(v.items.map((i) => i.key)).toEqual(["interview-approach#q2", "interview-approach#q1"]);
    expect(warmupView(s, W, TODAY, true)).toEqual({ kind: "skipped", count: 2 });
  });

  it("empty: nothing due, nothing answered today", () => {
    const s = state({ recall: { "interview-approach#q1": card("2026-11-12") } });
    expect(warmupView(s, W, TODAY, false)).toEqual({ kind: "empty" });
  });

  it("done today with the next due day", () => {
    const s = state({
      recall: {
        "interview-approach#q1": { box: 1, due: "2026-11-13", seen: TODAY },
        "interview-approach#q2": card("2026-11-12"),
      },
    });
    expect(warmupView(s, W, TODAY, false)).toEqual({ kind: "done", next: "2026-11-12" });
  });

  it("done today with nothing else live", () => {
    const s = state({ recall: { "interview-approach#q1": { box: 2, due: null, seen: TODAY } } });
    expect(warmupView(s, W, TODAY, false)).toEqual({ kind: "done", next: null });
  });

  it("cap of 5 reached with more still due: next due is tomorrow", () => {
    const w = written(4);
    const recall: Record<string, { box: 0 | 1; due: string; seen?: string }> = {};
    w.forEach((l, i) => {
      recall[`${l.id}#q1`] = i < 3 ? { box: 1, due: "2026-11-13", seen: TODAY } : card(TODAY);
      recall[`${l.id}#q2`] = i < 2 ? { box: 1, due: "2026-11-13", seen: TODAY } : card(TODAY);
    });
    // 5 answered today, 3 still due.
    expect(warmupView(state({ recall }), w, TODAY, false)).toEqual({ kind: "done", next: "2026-11-11" });
  });
});

describe("Roadmap strip (worldMap)", () => {
  it("one group per Stage, one node per Lesson, done / here / todo", () => {
    const s = state({ lessons: done(["interview-approach", "2026-11-09"]) });
    const worlds = worldMap(s, lessons, "performance-scalability");
    expect(worlds).toHaveLength(8);
    expect(worlds.flatMap((w) => w.nodes)).toHaveLength(31);
    expect(worlds[0].nodes.slice(0, 3).map((n) => [n.status, n.here])).toEqual([
      ["done", false],
      ["next", true],
      ["todo", false],
    ]);
    expect(worlds[0].short).toBe("Foundations");
    expect(lessonsDone(s)).toBe(1);
  });
});

describe("sectionPills", () => {
  it("follows the Lesson page order for each kind", () => {
    expect(sectionPills("concept")).toEqual(["Idea", "Picture it", "Trade-offs", "Recall check", "Say it"]);
    expect(sectionPills("design")).toEqual([
      "The problem", "Estimates", "Picture it", "Trade-offs", "Recall check", "Say it",
    ]);
    expect(sectionPills("mock")).toEqual(["Prompt", "Checklist", "Model answer"]);
  });
});

describe("roadmapSubline", () => {
  it("local copy: Lessons done and the pace line", () => {
    expect(roadmapSubline(state(), "2026-11-09", false)).toBe(
      "0 of 31 Lessons done. 31 Lessons left, 31 study days to 14 December: on pace.",
    );
  });

  it("hosted copy drops the pace line", () => {
    expect(roadmapSubline(state(), "2026-11-09", true)).toBe("0 of 31 Lessons done.");
  });
});
