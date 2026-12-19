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
import { CATEGORY_ORDER, PROBLEMS, listById } from "../src/data/neetcode";
import { state } from "./session";

const DAY = "2026-11-09";
const [NC75, NC150, NC250] = [listById("nc75"), listById("nc150"), listById("nc250")];
const unsolved = NC75.problems[0].slug;
const total = (g: { problems: unknown[] }[]) => g.reduce((t, x) => t + x.problems.length, 0);
const solvedIn = (g: { solved: number }[]) => g.reduce((t, x) => t + x.solved, 0);

describe("groupByCategory", () => {
  it("follows CATEGORY_ORDER, counts solved, and covers every problem", () => {
    const s = state();
    const g = groupByCategory(NC75, s);
    const order = g.map((x) => CATEGORY_ORDER.indexOf(x.category));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(total(g)).toBe(75);
    expect(solvedIn(g)).toBe(0);
    expect(solvedCount(NC75, s)).toBe(0);
    expect(total(groupByCategory(NC150, s))).toBe(150);
    expect(total(groupByCategory(NC250, s))).toBe(250);
  });
  it("one tick counts in every list that holds the problem, and only there", () => {
    const s = setSolved(setSolved(state(), "two-integer-sum", true, DAY), "concatenation-of-array", true, DAY);
    expect([NC75, NC150, NC250].map((l) => solvedCount(l, s))).toEqual([1, 1, 2]);
    expect([NC75, NC150, NC250].map((l) => solvedIn(groupByCategory(l, s)))).toEqual([1, 1, 2]);
  });
});

describe("setSolved", () => {
  it("tick sets today, untick deletes the key", () => {
    const a = setSolved(state(), unsolved, true, DAY);
    expect(a.solved[unsolved]).toBe(DAY);
    const b = setSolved(a, unsolved, false, DAY);
    expect(unsolved in b.solved).toBe(false);
  });
  it("keeps an existing before mark when ticked again", () => {
    const slug = NC75.problems[1].slug;
    const s = state({ solved: { [slug]: "before" } });
    expect(setSolved(s, slug, true, DAY).solved[slug]).toBe("before");
  });
  it("does not mutate the input", () => {
    const s = state();
    setSolved(s, unsolved, true, DAY);
    expect(s.solved[unsolved]).toBeUndefined();
  });
  it("untick keeps Shaky", () => {
    let s = setShaky(setSolved(state(), unsolved, true, DAY), unsolved, true);
    s = setSolved(s, unsolved, false, DAY);
    expect(s.shaky[unsolved]).toBe(true);
  });
});

describe("canShaky", () => {
  it("is true when solved, including before", () => {
    expect(canShaky(state(), unsolved)).toBe(false);
    expect(canShaky(setSolved(state(), unsolved, true, DAY), unsolved)).toBe(true);
    expect(canShaky(state({ solved: { [unsolved]: "before" } }), unsolved)).toBe(true);
  });
});

describe("setShaky", () => {
  it("flags a solved problem, unflags, and refuses an unsolved one", () => {
    const s0 = state();
    expect(setShaky(s0, unsolved, true)).toBe(s0);
    const s1 = setShaky(setSolved(s0, unsolved, true, DAY), unsolved, true);
    expect(s1.shaky[unsolved]).toBe(true);
    expect(setShaky(s1, unsolved, false).shaky[unsolved]).toBeUndefined();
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
    expect(parseSolvedList("House\nRobber II\nHouse Robber IV").slugs).toEqual([]);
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
  it("marks each problem once, whatever lists hold it", () => {
    const s = markSolvedBefore(state(), ["two-integer-sum", "concatenation-of-array"]);
    expect(s.solved).toEqual({ "two-integer-sum": "before", "concatenation-of-array": "before" });
  });
  it("keeps dated solves, Shaky flags and reviews", () => {
    const s0 = state({
      solved: { "two-integer-sum": DAY },
      shaky: { "two-integer-sum": true },
      reviews: [{ slug: "two-integer-sum", date: DAY }],
    });
    expect(markSolvedBefore(s0, ["two-integer-sum"])).toBe(s0);
    const s = markSolvedBefore(s0, ["two-integer-sum", "is-anagram"]);
    expect(s.solved).toEqual({ "two-integer-sum": DAY, "is-anagram": "before" });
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
    expect(s0.solved).toEqual({});
  });
});

describe("unmarked", () => {
  it("keeps the problems not solved yet", () => {
    const s = state({ solved: { "two-integer-sum": DAY, "trapping-rain-water": "before" } });
    expect(unmarked(s, ["two-integer-sum", "trapping-rain-water", "is-anagram"])).toEqual(["is-anagram"]);
    expect(unmarked(markSolvedBefore(s, ["two-integer-sum", "is-anagram"]), ["two-integer-sum", "is-anagram"])).toEqual(
      [],
    );
  });
});

describe("Import panel with the 250 list", () => {
  // "Sqrt(x)" and "sqrtx" normalise to different keys, so each line proves its own match path.
  const only250 = NC250.problems.find((p) => p.slug === "sqrtx")!;
  it("recognises, previews and marks a 250-only problem pasted by name or slug", () => {
    expect(NC150.problems.some((p) => p.slug === only250.slug)).toBe(false);
    for (const line of [only250.name, only250.slug]) {
      expect(parseSolvedList(`${line}\nnot a problem`)).toEqual({ slugs: [only250.slug], unknown: ["not a problem"] });
    }
    expect(parseSolvedList(`${only250.name}\n${only250.slug}`).slugs).toEqual([only250.slug]);
    expect(unmarked(state(), [only250.slug])).toEqual([only250.slug]);
    expect(markSolvedBefore(state(), [only250.slug]).solved).toEqual({ [only250.slug]: "before" });
  });
  it("still reads a name this app showed before it took neetcode.io's wording", () => {
    expect(parseSolvedList("Sum of All Subsets XOR Total\nSum of All Subset XOR Totals").slugs).toEqual([
      "sum-of-all-subset-xor-totals",
    ]);
  });
});
