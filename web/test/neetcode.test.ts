import { describe, expect, it } from "vitest";
import {
  budgetFor,
  currentPhase,
  fillBudget,
  lastSolve,
  markReviewed,
  reviewedNotShaky,
  reviewQueue,
  todayPicks,
} from "../src/logic/neetcode";
import { PHASES, PROBLEMS } from "../src/data/neetcode";
import { setShaky } from "../src/logic/neetcode-list";
import type { StateV2 } from "../src/logic/state";
import { state } from "./session";

const MON = "2026-11-09";
const SAT = "2026-11-14";
const names = (ps: { name: string }[]) => ps.map((p) => p.name);
/** Synthetic fixture: the first 4 Phase 1 problems in list order are marked "before" (an imported v1 / older save). */
const FIXTURE_SOLVED = 4;
function seeded(patch: Partial<StateV2> = {}): StateV2 {
  const p1: StateV2["solved"]["p1"] = {};
  for (const p of PHASES[0].problems.slice(0, FIXTURE_SOLVED)) p1[p.slug] = "before";
  return state({ solved: { p1, p2: {} }, ...patch });
}
/** The next unsolved Phase 1 problems for that fixture, taken from the data order. */
const NEXT = PHASES[0].problems.slice(FIXTURE_SOLVED);
const [FIRST, SECOND] = [NEXT[0].name, NEXT[1].name];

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

describe("todayPicks (spec 6.4 worked example, first 4 Phase 1 problems marked before)", () => {
  it("the fixture's next two problems are Mediums (2 + 2 = 4 points)", () => {
    expect([NEXT[0].difficulty, NEXT[1].difficulty]).toEqual(["M", "M"]);
  });

  it("Monday (budget 4): the first two Mediums", () => {
    expect(names(todayPicks(seeded(), MON))).toEqual([FIRST, SECOND]);
  });

  it("solved today stays listed; the second Medium still fits; no third problem", () => {
    const s = seeded();
    const solved = { ...s.solved, p1: { ...s.solved.p1, [NEXT[0].slug]: MON } };
    expect(names(todayPicks({ ...s, solved }, MON))).toEqual([FIRST, SECOND]);
  });

  it("Saturday (budget 3): one Medium, the next would make 4 > 3", () => {
    expect(names(todayPicks(seeded(), SAT))).toEqual([FIRST]);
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
    expect(names(todayPicks(seeded(), "2026-11-10"))).toEqual([FIRST, SECOND]);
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
    const s = seeded({ shaky: { "duplicate-integer": true } }); // "before" mark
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
    const s = seeded({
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
    const before = PHASES[0].problems.slice(0, 5);
    const s = seeded({ shaky: Object.fromEntries([...before].reverse().map((p) => [p.slug, true as const])) });
    expect(reviewQueue(s, MON)).toEqual(before.slice(0, 3));
  });
});

describe("reviewedNotShaky (spec 6.4)", () => {
  const X = "binary-search";
  const start = () => state({ solved: { p1: {}, p2: { [X]: "2026-11-10" } }, shaky: { [X]: true } });

  it("logs the review, clears Shaky, and the problem never returns", () => {
    const s = reviewedNotShaky(start(), X, "2026-11-12");
    expect(s.shaky[X]).toBeUndefined();
    expect(s.reviews).toEqual([{ slug: X, date: "2026-11-12" }]);
    for (const d of ["2026-11-12", "2026-11-15", "2026-12-30"]) expect(reviewQueue(s, d)).toEqual([]);
  });

  it("flagging Shaky again brings it back as normal, 3 days after the review", () => {
    const s = setShaky(reviewedNotShaky(start(), X, "2026-11-12"), X, true);
    expect(reviewQueue(s, "2026-11-14")).toEqual([]);
    expect(reviewQueue(s, "2026-11-15").map((p) => p.slug)).toEqual([X]);
  });
});
