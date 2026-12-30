import { describe, expect, it } from "vitest";
import { activeDays, streak } from "../src/logic/streak";
import type { StateV2 } from "../src/logic/state";
import { done, state } from "./session";

/** One active day per entry, alternating Lesson finishes and NeetCode solves. */
function activeOn(...days: string[]): StateV2 {
  const lessons = done(...days.filter((_, i) => i % 2 === 0).map((d, i): [string, string] => [`l${i}`, d]));
  const solved = Object.fromEntries(days.filter((_, i) => i % 2 === 1).map((d, i) => [["binary-search", "two-integer-sum", "is-anagram"][i], d]));
  return state({ lessons, solved });
}

describe("activeDays (spec 6.3)", () => {
  it("counts Lesson finishes and solves, ignoring \"before\"", () => {
    const s = state({
      lessons: { a: { done: "2026-11-09" }, b: { at: "idea" } },
      solved: { "duplicate-integer": "before", "is-anagram": "2026-11-10", "binary-search": "2026-11-11" },
    });
    expect([...activeDays(s)].sort()).toEqual(["2026-11-09", "2026-11-10", "2026-11-11"]);
  });

  it("counts ticked Video plan Steps like finished Lessons", () => {
    const s = state({ lessons: done(["a", "2026-11-13"]), videos: { caching: "2026-11-14", "api-design": "2026-11-16" } });
    expect([...activeDays(s)].sort()).toEqual(["2026-11-13", "2026-11-14", "2026-11-16"]);
    expect(streak(s, "2026-11-16")).toBe(3);
  });

  it("counts Shaky reviews, so a day of review alone keeps the streak", () => {
    const s = state({
      solved: { "is-anagram": "2026-11-09", "binary-search": "2026-11-11" },
      reviews: [{ slug: "two-integer-sum", date: "2026-11-10" }],
    });
    expect([...activeDays(s)].sort()).toEqual(["2026-11-09", "2026-11-10", "2026-11-11"]);
    expect(streak(s, "2026-11-11")).toBe(3);
  });

  it("ignores Warm-up answers and the Shaky flag itself", () => {
    const s = state({
      recall: { "a#q": { box: 1, due: "2026-11-13", seen: "2026-11-10" } },
      shaky: { "is-anagram": true },
    });
    expect(activeDays(s).size).toBe(0);
    expect(streak(s, "2026-11-10")).toBe(0);
  });
});

describe("streak (spec 6.3 examples)", () => {
  it("Fri, Sat active, empty Sun, Mon active, today Mon → 3", () => {
    expect(streak(activeOn("2026-11-13", "2026-11-14", "2026-11-16"), "2026-11-16")).toBe(3);
  });

  it("same, but Mon not active yet → start at Sun (skip), Sat, Fri → 2", () => {
    expect(streak(activeOn("2026-11-13", "2026-11-14"), "2026-11-16")).toBe(2);
  });

  it("Sat, Sun, Mon all active, today Mon → 3 (an active Sunday counts)", () => {
    expect(streak(activeOn("2026-11-14", "2026-11-15", "2026-11-16"), "2026-11-16")).toBe(3);
  });

  it("Thu active, Fri empty, Sat active, today Sat → 1", () => {
    expect(streak(activeOn("2026-11-12", "2026-11-14"), "2026-11-14")).toBe(1);
  });

  it("nothing ever → 0", () => {
    expect(streak(state(), "2026-11-16")).toBe(0);
  });

  it("an empty Saturday breaks the run, even when today is Sunday", () => {
    // Fri 11-13 active, Sat 11-14 empty, today Sun 11-15 empty → start at Sat → break.
    expect(streak(activeOn("2026-11-13"), "2026-11-15")).toBe(0);
  });

  it("counts several actions on one day once", () => {
    const s = state({
      lessons: done(["a", "2026-11-10"]),
      solved: { "is-anagram": "2026-11-10", "binary-search": "2026-11-10" },
    });
    expect(streak(s, "2026-11-10")).toBe(1);
  });
});
