import { describe, expect, it } from "vitest";
import {
  canShaky,
  groupByCategory,
  markSolvedBefore,
  parseSolvedList,
  setShaky,
  setSolved,
  solvedCount,
  unmarked,
} from "../src/logic/neetcode-list";
import { CATEGORY_ORDER, PHASES, PROBLEMS } from "../src/data/neetcode";
import { state } from "./session";

const DAY = "2026-11-09";
const unsolved = PHASES[0].problems[0].slug;

describe("groupByCategory", () => {
  it("follows CATEGORY_ORDER, counts solved, and covers every problem", () => {
    const s = state();
    const g = groupByCategory(PHASES[0], s);
    const order = g.map((x) => CATEGORY_ORDER.indexOf(x.category));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(g.reduce((t, x) => t + x.problems.length, 0)).toBe(68);
    expect(g.reduce((t, x) => t + x.solved, 0)).toBe(0);
    expect(solvedCount(PHASES[0], s)).toBe(0);
    expect(groupByCategory(PHASES[1], s).reduce((t, x) => t + x.problems.length, 0)).toBe(150);
  });
  it("counts Phase 2 solved", () => {
    const slug = PHASES[1].problems[0].slug;
    const g = groupByCategory(PHASES[1], setSolved(state(), "p2", slug, true, DAY));
    expect(g.reduce((t, x) => t + x.solved, 0)).toBe(solvedCount(PHASES[1], state()) + 1);
  });
});

describe("setSolved", () => {
  it("tick sets today, untick deletes the key", () => {
    const a = setSolved(state(), "p1", unsolved, true, DAY);
    expect(a.solved.p1[unsolved]).toBe(DAY);
    const b = setSolved(a, "p1", unsolved, false, DAY);
    expect(unsolved in b.solved.p1).toBe(false);
  });
  it("keeps an existing before mark when ticked again", () => {
    const slug = PHASES[0].problems[1].slug;
    const s = state({ solved: { p1: { [slug]: "before" }, p2: {} } });
    expect(setSolved(s, "p1", slug, true, DAY).solved.p1[slug]).toBe("before");
  });
  it("does not mutate the input", () => {
    const s = state();
    setSolved(s, "p1", unsolved, true, DAY);
    expect(s.solved.p1[unsolved]).toBeUndefined();
  });
  it("untick keeps Shaky", () => {
    let s = setShaky(setSolved(state(), "p1", unsolved, true, DAY), unsolved, true);
    s = setSolved(s, "p1", unsolved, false, DAY);
    expect(s.shaky[unsolved]).toBe(true);
  });
});

describe("canShaky", () => {
  it("is true when solved in either Phase, including before", () => {
    expect(canShaky(state(), unsolved)).toBe(false);
    expect(canShaky(setSolved(state(), "p1", unsolved, true, DAY), unsolved)).toBe(true);
    expect(canShaky(setSolved(state(), "p2", unsolved, true, DAY), unsolved)).toBe(true);
    expect(canShaky(state({ solved: { p1: { [unsolved]: "before" }, p2: {} } }), unsolved)).toBe(true);
  });
});

describe("setShaky", () => {
  it("flags a solved problem, unflags, and refuses an unsolved one", () => {
    const s0 = state();
    expect(setShaky(s0, unsolved, true)).toBe(s0);
    const s1 = setShaky(setSolved(s0, "p1", unsolved, true, DAY), unsolved, true);
    expect(s1.shaky[unsolved]).toBe(true);
    expect(setShaky(s1, unsolved, false).shaky[unsolved]).toBeUndefined();
  });
  it("flags when solved only in the other Phase", () => {
    const s = setSolved(state(), "p2", unsolved, true, DAY);
    expect(setShaky(s, unsolved, true).shaky[unsolved]).toBe(true);
  });
  it("unflags an unsolved-but-flagged slug", () => {
    const s = { ...state(), shaky: { [unsolved]: true as const } };
    expect(setShaky(s, unsolved, false).shaky[unsolved]).toBeUndefined();
  });
});

describe("parseSolvedList", () => {
  it("reads neetcode.io links with or without /question", () => {
    const text = "https://neetcode.io/problems/two-integer-sum\nhttps://neetcode.io/problems/house-robber/question";
    expect(parseSolvedList(text)).toEqual({ slugs: ["two-integer-sum", "house-robber"], unknown: [] });
  });
  it("reads a link anywhere on the line, in any case, over http, with a trailing slash or query", () => {
    const text = [
      "HTTPS://NEETCODE.IO/PROBLEMS/TWO-INTEGER-SUM",
      "http://neetcode.io/problems/house-robber/",
      "https://www.neetcode.io/problems/is-anagram/question?list=neetcode150#top",
      "Solved: https://neetcode.io/problems/trapping-rain-water (Hard)",
    ].join("\n");
    expect(parseSolvedList(text)).toEqual({
      slugs: ["two-integer-sum", "house-robber", "is-anagram", "trapping-rain-water"],
      unknown: [],
    });
  });
  it("reads bare slugs and ignores blank lines", () => {
    expect(parseSolvedList("  two-integer-sum \n\n   \r\nhouse-robber\r\n")).toEqual({
      slugs: ["two-integer-sum", "house-robber"],
      unknown: [],
    });
  });
  it("reads names case-insensitively, past bullets, numbers and a trailing difficulty", () => {
    const text = [
      "two sum",
      "- Valid Anagram",
      "* Group Anagrams.",
      "• Contains Duplicate",
      "12. House Robber II (Medium)",
      "3) 3Sum - Medium",
      "3Sum",
      "pow(x, n)",
      "Two Sum II - Input Array Is Sorted",
      "Trapping Rain Water Hard",
    ].join("\n");
    expect(parseSolvedList(text)).toEqual({
      slugs: [
        "two-integer-sum",
        "is-anagram",
        "anagram-groups",
        "duplicate-integer",
        "house-robber-ii",
        "three-integer-sum",
        "pow-x-n",
        "two-integer-sum-ii",
        "trapping-rain-water",
      ],
      unknown: [],
    });
  });
  it("matches whole names only", () => {
    expect(parseSolvedList("House Robber\nHouse Robber II").slugs).toEqual(["house-robber", "house-robber-ii"]);
    expect(parseSolvedList("House\nRobber II\nHouse Robber III").slugs).toEqual([]);
  });
  it("lists unknown lines as pasted, including links to unknown problems", () => {
    const text = "Two Sum\n  not a problem  \nhttps://neetcode.io/problems/no-such-slug\nhttps://leetcode.com/problems/two-sum/";
    expect(parseSolvedList(text)).toEqual({
      slugs: ["two-integer-sum"],
      unknown: ["not a problem", "https://neetcode.io/problems/no-such-slug", "https://leetcode.com/problems/two-sum/"],
    });
  });
  it("counts a problem once however often it is pasted", () => {
    const text = "Two Sum\ntwo-integer-sum\nhttps://neetcode.io/problems/two-integer-sum/question\n1. two sum";
    expect(parseSolvedList(text).slugs).toEqual(["two-integer-sum"]);
  });
  it("recognises every problem by its own name and slug", () => {
    const names = parseSolvedList(PROBLEMS.map((p) => p.name).join("\n"));
    const slugs = parseSolvedList(PROBLEMS.map((p) => p.slug).join("\n"));
    expect(names).toEqual({ slugs: PROBLEMS.map((p) => p.slug), unknown: [] });
    expect(slugs).toEqual(names);
  });
});

describe("markSolvedBefore", () => {
  // two-integer-sum is in both Phases; trapping-rain-water (Hard) only in Phase 2.
  it("marks every Phase that lists the problem", () => {
    const s = markSolvedBefore(state(), ["two-integer-sum", "trapping-rain-water"]);
    expect(s.solved).toEqual({
      p1: { "two-integer-sum": "before" },
      p2: { "two-integer-sum": "before", "trapping-rain-water": "before" },
    });
  });
  it("keeps dated solves, Shaky flags and reviews", () => {
    const s0 = state({
      solved: { p1: { "two-integer-sum": DAY }, p2: {} },
      shaky: { "two-integer-sum": true },
      reviews: [{ slug: "two-integer-sum", date: DAY }],
    });
    const s = markSolvedBefore(s0, ["two-integer-sum"]);
    expect(s.solved).toEqual({ p1: { "two-integer-sum": DAY }, p2: { "two-integer-sum": "before" } });
    expect(s.shaky).toBe(s0.shaky);
    expect(s.reviews).toBe(s0.reviews);
  });
  it("is idempotent and returns the same state when nothing changes", () => {
    const once = markSolvedBefore(state(), ["two-integer-sum"]);
    expect(markSolvedBefore(once, ["two-integer-sum"])).toBe(once);
    const s0 = state();
    expect(markSolvedBefore(s0, [])).toBe(s0);
  });
  it("does not mutate the input", () => {
    const s0 = state();
    markSolvedBefore(s0, ["two-integer-sum"]);
    expect(s0.solved).toEqual({ p1: {}, p2: {} });
  });
});

describe("unmarked", () => {
  it("keeps the problems with an unset entry in some Phase that lists them", () => {
    const s = state({ solved: { p1: { "two-integer-sum": DAY }, p2: { "trapping-rain-water": "before" } } });
    expect(unmarked(s, ["two-integer-sum", "trapping-rain-water", "is-anagram"])).toEqual([
      "two-integer-sum",
      "is-anagram",
    ]);
    expect(unmarked(markSolvedBefore(s, ["two-integer-sum", "is-anagram"]), ["two-integer-sum", "is-anagram"])).toEqual(
      [],
    );
  });
});
