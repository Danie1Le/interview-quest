import { describe, expect, it } from "vitest";
import {
  budgetFor,
  currentPhase,
  fillBudget,
  lastSolve,
  markReviewed,
  reviewQueue,
  todayPicks,
} from "../src/logic/neetcode";
import { PHASES, PROBLEMS } from "../src/data/neetcode";
import type { StateV2 } from "../src/logic/state";
import { state } from "./session";

const MON = "2026-11-09";
const SAT = "2026-11-14";
const names = (ps: { name: string }[]) => ps.map((p) => p.name);
const CONSTRUCT = "Construct Binary Tree From Preorder And Inorder Traversal";
const TRIE = "Implement Trie Prefix Tree";

/** Every Phase 1 problem before `slug` solved on 2026-11-01. */
function solvedUpTo(slug: string): StateV2 {
  const p1: StateV2["solved"]["p1"] = {};
  for (const p of PHASES[0].problems) {
    if (p.slug === slug) break;
    p1[p.slug] = "2026-11-01";
  }
  return state({ solved: { p1, p2: {} } });
}

describe("budgetFor", () => {
  it("is 4 Monday to Friday, 3 on Saturday and Sunday", () => {
    const week = ["2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"];
    expect(week.map(budgetFor)).toEqual([3, 4, 4, 4, 4, 4, 3]);
  });
});

describe("todayPicks (spec 6.4 worked example, seeded state)", () => {
  it("Monday (budget 4): the first two Mediums", () => {
    expect(names(todayPicks(state(), MON))).toEqual([CONSTRUCT, TRIE]);
  });

  it("solved today stays listed; the second Medium still fits; no third problem", () => {
    const s = state();
    const solved = { ...s.solved, p1: { ...s.solved.p1, "binary-tree-from-preorder-and-inorder-traversal": MON } };
    expect(names(todayPicks({ ...s, solved }, MON))).toEqual([CONSTRUCT, TRIE]);
  });

  it("Saturday (budget 3): one Medium, the next would make 4 > 3", () => {
    expect(names(todayPicks(state(), SAT))).toEqual([CONSTRUCT]);
  });

  it("Saturday, Easy then Medium next: 1 + 2 = 3 → both", () => {
    const picks = todayPicks(solvedUpTo("climbing-stairs"), SAT);
    expect(picks.map((p) => [p.slug, p.difficulty])).toEqual([
      ["climbing-stairs", "E"],
      ["house-robber", "M"],
    ]);
  });

  it("stops at the first problem over budget, never skips ahead to a cheaper one", () => {
    // M, M, E with budget 3: the second M would make 4 > 3, so stop; the E after it is not pulled in.
    const [m1, m2] = PHASES[0].problems.filter((p) => p.difficulty === "M");
    const e = PHASES[0].problems.find((p) => p.difficulty === "E")!;
    expect(fillBudget([m1, m2, e], {}, MON, 3)).toEqual([m1]);
  });

  it("the first pick is added even if it alone exceeds the budget", () => {
    const hard = PROBLEMS.find((p) => p.difficulty === "H")!;
    expect(fillBudget([hard], {}, MON, 2)).toEqual([hard]);
  });

  it("problems solved today that already exceed the budget pull in nothing more", () => {
    const [m1, m2, m3] = PHASES[0].problems.filter((p) => p.difficulty === "M");
    expect(fillBudget([m1, m2, m3], { [m1.slug]: SAT, [m2.slug]: SAT }, SAT, 3)).toEqual([m1, m2]);
  });

  it("missed days: picks are computed fresh, nothing carries over (6.6)", () => {
    // Nothing solved Monday; Tuesday gets the same budget-sized list, not a doubled one.
    expect(names(todayPicks(state(), "2026-11-10"))).toEqual([CONSTRUCT, TRIE]);
  });
});

describe("currentPhase", () => {
  it("is Phase 1 until every Phase 1 problem is solved, then Phase 2", () => {
    expect(currentPhase(state()).id).toBe("p1");
    const all = Object.fromEntries(PHASES[0].problems.map((p) => [p.slug, "2026-11-20"]));
    const last = PHASES[0].problems[PHASES[0].problems.length - 1].slug;
    const almost = { ...all };
    delete almost[last];
    expect(currentPhase(state({ solved: { p1: almost, p2: {} } })).id).toBe("p1");
    const s = state({ solved: { p1: all, p2: {} } });
    expect(currentPhase(s).id).toBe("p2");
    // Phase 2 starts from scratch: its first problem, whatever Phase 1 says.
    expect(todayPicks(s, MON)[0]).toBe(PHASES[1].problems[0]);
  });
});

describe("reviewQueue (spec 6.4)", () => {
  const X = "binary-search";

  it("review example: solved 11-10, Shaky; due 11-12, reviewed 11-12, due again 11-15", () => {
    let s = state({ solved: { p1: {}, p2: { [X]: "2026-11-10" } }, shaky: { [X]: true } });
    expect(reviewQueue(s, "2026-11-11")).toEqual([]); // 1 day
    expect(reviewQueue(s, "2026-11-12").map((p) => p.slug)).toEqual([X]); // 2 days
    s = markReviewed(s, X, "2026-11-12");
    expect(s.reviews).toEqual([{ slug: X, date: "2026-11-12" }]);
    expect(reviewQueue(s, "2026-11-13")).toEqual([]);
    expect(reviewQueue(s, "2026-11-14")).toEqual([]); // 2 days since review
    expect(reviewQueue(s, "2026-11-15").map((p) => p.slug)).toEqual([X]); // 3 days
  });

  it("\"before\" counts as old: due at once", () => {
    const s = state({ shaky: { "duplicate-integer": true } }); // seeded "before"
    expect(reviewQueue(s, MON).map((p) => p.slug)).toEqual(["duplicate-integer"]);
  });

  it("skips Shaky problems that are not solved", () => {
    expect(reviewQueue(state({ solved: { p1: {}, p2: {} }, shaky: { [X]: true } }), MON)).toEqual([]);
  });

  it("uses the latest dated solve across both Phases", () => {
    const s = state({ solved: { p1: { "is-anagram": "before" }, p2: { "is-anagram": "2026-11-08" } }, shaky: { "is-anagram": true } });
    expect(lastSolve(s, "is-anagram")).toBe("2026-11-08");
    expect(reviewQueue(s, MON)).toEqual([]); // 1 day since the Phase 2 solve
    expect(lastSolve(s, "duplicate-integer")).toBeNull();
  });

  it("uses the latest review when there are several", () => {
    const s = state({
      shaky: { "duplicate-integer": true },
      reviews: [
        { slug: "duplicate-integer", date: "2026-11-08" },
        { slug: "duplicate-integer", date: "2026-11-01" },
      ],
    });
    expect(reviewQueue(s, "2026-11-10")).toEqual([]);
    expect(reviewQueue(s, "2026-11-11")).toHaveLength(1);
  });

  it("returns at most 3, in problem list order", () => {
    const before = PHASES[0].problems.filter((p) => p.solvedBefore).slice(0, 5);
    const s = state({ shaky: Object.fromEntries([...before].reverse().map((p) => [p.slug, true as const])) });
    expect(reviewQueue(s, MON)).toEqual(before.slice(0, 3));
  });
});
