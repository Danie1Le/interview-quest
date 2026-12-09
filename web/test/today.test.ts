import { describe, expect, it } from "vitest";
import { bossLead, formatDay, isFirstRun, roadmapSubline, stepWhen, subline, warmupView } from "../src/logic/today";
import { setSolved } from "../src/logic/neetcode-list";
import { ROADMAP } from "../src/content/roadmap";
import { STEPS } from "../src/content/videos";
import { MAIN_STEPS, stepDates } from "../src/logic/videoPlan";
import { done, state } from "./session";

// The first `n` Roadmap Lessons as written files, two questions each.
const written = (n: number) =>
  ROADMAP.lessons.slice(0, n).map((l) => ({
    id: l.id,
    order: l.order,
    kind: "concept" as const,
    recall: [{ id: "q1" }, { id: "q2" }],
  }));

describe("formatDay", () => {
  it("names weekday, day and month", () => {
    expect(formatDay("2026-11-09")).toBe("Monday 9 November");
    expect(formatDay("2026-12-14")).toBe("Monday 14 December");
    expect(formatDay("2026-11-15")).toBe("Sunday 15 November");
  });
});

describe("stepWhen (Step quest date)", () => {
  it("names the Step's date; a past date is a catch-up: \"From <date>\"", () => {
    expect(stepWhen("2026-11-16", "2026-11-16")).toBe("Monday 16 November");
    expect(stepWhen("2026-11-17", "2026-11-16")).toBe("Tuesday 17 November");
    expect(stepWhen("2026-11-13", "2026-11-16")).toBe("From Friday 13 November");
  });
});

describe("bossLead", () => {
  it("boss fight when the boss is next, else counts Steps", () => {
    expect(bossLead(0)).toBe("Boss fight next: ");
    expect(bossLead(1)).toBe("Next boss in 1 Step: ");
    expect(bossLead(7)).toBe("Next boss in 7 Steps: ");
  });
});

describe("subline", () => {
  it("Video plan pace line (spec-v2 6.5) and streak", () => {
    expect(subline(state(), "2026-11-09")).toBe("On pace: 0 of 0 Steps due. 0-day streak.");
    const one = state({ start: "2026-11-13", videos: { "how-to-prepare": "2026-11-13" } });
    expect(subline(one, "2026-11-13")).toBe("On pace: 1 of 1 Step due. 1-day streak.");
  });

  it("adds the Sunday note", () => {
    // Start Fri 11-13; on Sun 11-15 the Fri and Sat Steps are due, one is ticked.
    const s = state({ start: "2026-11-13", videos: { "how-to-prepare": "2026-11-14" } });
    expect(subline(s, "2026-11-15")).toBe("1 behind: 1 Step done, 2 due. 1-day streak. Sunday is a rest day.");
  });

  it("pace line says ahead, and all done", () => {
    const s = state({ start: "2026-11-13", videos: { "how-to-prepare": "2026-11-12", "delivery-framework": "2026-11-12" } });
    expect(subline(s, "2026-11-13")).toMatch(/^1 ahead: 2 Steps done, 1 due\. /);
    const all = state({ start: "2026-11-13", videos: Object.fromEntries(STEPS.map((x) => [x.id, "2026-11-20"])) });
    expect(subline(all, "2026-11-20")).toMatch(/^All main Steps done\. /);
  });

  it("all done with only the main Steps ticked, the extras left, even after the extras' dates", () => {
    const start = "2026-11-13";
    const videos = Object.fromEntries(MAIN_STEPS.map((x) => [x.id, start]));
    expect(subline(state({ start, videos }), stepDates(start)[STEPS.length - 1])).toMatch(/^All main Steps done\. /);
  });

  it("shows Pace in every copy: it does not depend on the hosted check", () => {
    // Hosted and local render the same subline; there is no hosted parameter any more.
    expect(subline.length).toBe(2);
    const s = state({ start: "2026-11-13", lessons: done(["interview-approach", "2026-11-14"]) });
    expect(subline(s, "2026-11-15")).toBe("2 behind: 0 Steps done, 2 due. 1-day streak. Sunday is a rest day.");
  });
});

describe("isFirstRun", () => {
  it("true for the seed, false once anything is dated", () => {
    expect(isFirstRun(state())).toBe(true);
    expect(isFirstRun(state({ lessons: { "interview-approach": { at: "idea" } } }))).toBe(false);
    expect(isFirstRun(state({ lastExport: "2026-11-09" }))).toBe(false);
    expect(isFirstRun(state({ videos: { caching: "2026-11-09" } }))).toBe(false);
    expect(isFirstRun(state({ start: "2026-11-09" }))).toBe(true); // set on every first open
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

describe("roadmapSubline", () => {
  it("Steps done and the pace line", () => {
    expect(roadmapSubline(state(), "2026-11-09")).toBe("0 of 40 Steps done. On pace: 0 of 0 Steps due.");
    const s = state({ start: "2026-11-13", videos: { "how-to-prepare": "2026-11-13" } });
    expect(roadmapSubline(s, "2026-11-16")).toBe("1 of 40 Steps done. 2 behind: 1 Step done, 3 due.");
  });
});
