import { describe, expect, it } from "vitest";
import type { Quest, QuestStatus } from "../src/logic/game";
import { arriveAction, clickIntent, officeQuests } from "../src/logic/office";
import { href, parseRoute, type Route } from "../src/router";

const qs = (warmup: QuestStatus, neetcode: QuestStatus, lesson: QuestStatus): Quest[] =>
  (
    [
      ["warmup", warmup],
      ["neetcode", neetcode],
      ["lesson", lesson],
    ] as const
  ).map(([id, status]) => ({ id, status, xp: 0, progress: { done: 0, total: 1 } }));

describe("officeQuests", () => {
  it("idles at the first open quest: Warm-up, then NeetCode, then Lesson", () => {
    expect(officeQuests(qs("todo", "todo", "todo")).active).toBe("warmup");
    expect(officeQuests(qs("done", "todo", "todo")).active).toBe("neetcode");
    expect(officeQuests(qs("free", "todo", "todo")).active).toBe("neetcode");
    expect(officeQuests(qs("done", "done", "todo")).active).toBe("lesson");
  });

  it("passes over a skipped Warm-up", () => {
    expect(officeQuests(qs("skipped", "todo", "todo")).active).toBe("neetcode");
    expect(officeQuests(qs("skipped", "done", "done")).active).toBeNull();
  });

  it("takes a break once the day is cleared", () => {
    expect(officeQuests(qs("free", "done", "done"))).toEqual({ active: null, doneToday: { lesson: true, neetcode: true } });
  });

  it("ticks only quests done today, never a free clear or the trophy shelf", () => {
    expect(officeQuests(qs("done", "todo", "free")).doneToday).toEqual({ warmup: true });
  });
});

const click = (patch: Partial<Parameters<typeof clickIntent>[2]> = {}) => ({
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...patch,
});

describe("clickIntent", () => {
  it("takes over a plain left click on a link", () => {
    expect(clickIntent("lesson", "#/lesson/l1", click())).toEqual({ s: "lesson", to: "#/lesson/l1" });
  });

  it("leaves middle, modified and already handled clicks alone", () => {
    for (const patch of [{ button: 1 }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { defaultPrevented: true }])
      expect(clickIntent("warmup", "#/warmup", click(patch))).toBeNull();
  });

  it("needs an href", () => {
    expect(clickIntent("warmup", null, click())).toBeNull();
  });
});

describe("arriveAction", () => {
  const none = { intent: null, nextLesson: null, warmupDue: false };

  it("follows the pending link for this station, e.g. a Resume lesson link", () => {
    const intent = { s: "lesson" as const, to: "#/lesson/interview-approach" };
    expect(arriveAction("lesson", { ...none, intent })).toEqual({ go: "#/lesson/interview-approach" });
  });

  it("drops a link for another station after a retarget and does that station's own thing", () => {
    const intent = { s: "lesson" as const, to: "#/lesson/interview-approach" };
    expect(arriveAction("neetcode", { ...none, intent, nextLesson: "interview-approach" })).toEqual({ focus: "quest-neetcode" });
  });

  it("whiteboard opens the next Lesson (the resume link is the same href), else focuses the Lesson card", () => {
    expect(arriveAction("lesson", { ...none, nextLesson: "interview-approach" })).toEqual({ go: "#/lesson/interview-approach" });
    expect(arriveAction("lesson", none)).toEqual({ focus: "quest-lesson" });
  });

  it("flashcard corner opens the Warm-up only when questions are due (not skipped, not none due)", () => {
    expect(arriveAction("warmup", { ...none, warmupDue: true })).toEqual({ go: "#/warmup" });
    expect(arriveAction("warmup", none)).toEqual({ focus: "quest-warmup" });
  });

  it("NeetCode desk and trophy shelf only focus their panel", () => {
    expect(arriveAction("neetcode", { ...none, nextLesson: "x", warmupDue: true })).toEqual({ focus: "quest-neetcode" });
    expect(arriveAction("trophies", { ...none, nextLesson: "x", warmupDue: true })).toEqual({ focus: "trophy-shelf" });
  });
});

describe("href", () => {
  it("is the inverse of parseRoute", () => {
    const routes: Route[] = [
      { name: "today" },
      { name: "lesson", id: "load-balancers" },
      { name: "lesson", id: "a b/c" },
      { name: "warmup" },
      { name: "roadmap" },
      { name: "neetcode" },
      { name: "backup" },
    ];
    for (const r of routes) expect(parseRoute(href(r))).toEqual(r);
    expect(href({ name: "lesson", id: "load-balancers" })).toBe("#/lesson/load-balancers");
    expect(href({ name: "warmup" })).toBe("#/warmup");
  });
});
