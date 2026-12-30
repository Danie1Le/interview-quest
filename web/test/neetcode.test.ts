import { describe, expect, it } from "vitest";
import {
  budgetFor,
  currentList,
  fillBudget,
  finishDay,
  markReviewed,
  reviewedNotShaky,
  reviewQueue,
  todayPicks,
} from "../src/logic/neetcode";
import { PROBLEMS, listById } from "../src/data/neetcode";
import { addDays } from "../src/logic/dates";
import { setShaky, setSolved } from "../src/logic/neetcode-list";
import type { StateV2 } from "../src/logic/state";
import { state } from "./session";

const MON = "2026-11-09";
const SAT = "2026-11-14";
const names = (ps: { name: string }[]) => ps.map((p) => p.name);
const NC75 = listById("nc75").problems;
/** Synthetic fixture: NeetCode 75 picked, its first 4 problems in list order marked "before" (an imported v1 / older save). */
const FIXTURE_SOLVED = 4;
function seeded(patch: Partial<StateV2> = {}): StateV2 {
  const solved: StateV2["solved"] = {};
  for (const p of NC75.slice(0, FIXTURE_SOLVED)) solved[p.slug] = "before";
  return state({ solved, list: "nc75", ...patch });
}
/** The next unsolved NeetCode 75 problems for that fixture, taken from the data order. */
const NEXT = NC75.slice(FIXTURE_SOLVED);
const [FIRST, SECOND] = [NEXT[0].name, NEXT[1].name];

/** NeetCode 75 picked, and every problem of it before `slug` solved on 2026-11-01. */
function solvedUpTo(slug: string): StateV2 {
  const solved: StateV2["solved"] = {};
  for (const p of NC75) {
    if (p.slug === slug) break;
    solved[p.slug] = "2026-11-01";
  }
  return state({ solved, list: "nc75" });
}

describe("budgetFor", () => {
  it("is 4 Monday to Friday, 3 on Saturday and Sunday", () => {
    const week = ["2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"];
    expect(week.map(budgetFor)).toEqual([3, 4, 4, 4, 4, 4, 3]);
  });
});

describe("todayPicks (spec 6.4 worked example, first 4 NeetCode 75 problems marked before)", () => {
  it("the fixture's next two problems are Mediums (2 + 2 = 4 points)", () => {
    expect([NEXT[0].difficulty, NEXT[1].difficulty]).toEqual(["M", "M"]);
  });

  it("Monday (budget 4): the first two Mediums", () => {
    expect(names(todayPicks(seeded(), MON))).toEqual([FIRST, SECOND]);
  });

  it("solved today stays listed; the second Medium still fits; no third problem", () => {
    const s = seeded();
    const solved = { ...s.solved, [NEXT[0].slug]: MON };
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
    const [m1, m2] = NC75.filter((p) => p.difficulty === "M");
    const e = NC75.find((p) => p.difficulty === "E")!;
    expect(fillBudget([m1, m2, e], {}, MON, 3)).toEqual([m1]);
  });

  it("the first pick is added even if it alone exceeds the budget", () => {
    const hard = PROBLEMS.find((p) => p.difficulty === "H")!;
    expect(fillBudget([hard], {}, MON, 2)).toEqual([hard]);
  });

  it("problems solved today that already exceed the budget pull in nothing more", () => {
    const [m1, m2, m3] = NC75.filter((p) => p.difficulty === "M");
    expect(fillBudget([m1, m2, m3], { [m1.slug]: SAT, [m2.slug]: SAT }, SAT, 3)).toEqual([m1, m2]);
  });

  it("missed days: picks are computed fresh, nothing carries over (6.6)", () => {
    // Nothing solved Monday; Tuesday gets the same budget-sized list, not a doubled one.
    expect(names(todayPicks(seeded(), "2026-11-10"))).toEqual([FIRST, SECOND]);
  });
});

describe("currentList", () => {
  it("is the picked list, NeetCode 250 by default", () => {
    expect(currentList(state()).id).toBe("nc250");
    expect(currentList(state({ list: "nc150" })).name).toBe("NeetCode 150");
  });

  it("never moves on by itself: a finished list has no picks until another is picked", () => {
    const all = Object.fromEntries(NC75.map((p) => [p.slug, "2026-11-01"]));
    const s = state({ solved: all, list: "nc75" });
    expect(currentList(s).id).toBe("nc75");
    expect(todayPicks(s, MON)).toEqual([]);
    // Picking NeetCode 150 skips what NeetCode 75 already solved: one solve counts in every list.
    const nc150 = listById("nc150").problems;
    expect(todayPicks({ ...s, list: "nc150" }, MON)[0]).toBe(nc150.find((p) => !all[p.slug]));
    expect(nc150[0].slug in all).toBe(true);
  });

  it("NeetCode 250 picks reach the problems only it holds", () => {
    const nc150 = Object.fromEntries(listById("nc150").problems.map((p) => [p.slug, "2026-11-01"]));
    expect(todayPicks(state({ solved: nc150 }), MON)[0].slug).toBe("concatenation-of-array");
  });
});

describe("finishDay (the Finish estimate)", () => {
  const [m1, m2, m3] = NC75.filter((p) => p.difficulty === "M");
  const easy = NC75.find((p) => p.difficulty === "E")!;
  const hard = NC75.find((p) => p.difficulty === "H")!;

  it("spends each day's points: 4 on a weekday, 3 at the weekend", () => {
    expect(finishDay([m1, m2, m3], {}, MON)).toBe("2026-11-10"); // 2 + 2, then 2
    expect(finishDay([m1, m2, m3], {}, SAT)).toBe("2026-11-16"); // one Medium a day: Saturday, Sunday, Monday
    expect(finishDay([hard, easy], {}, MON)).toBe(MON); // 3 + 1
    expect(finishDay([hard, easy], {}, SAT)).toBe("2026-11-15"); // 3, then 1
  });

  it("counts what is solved today against today's points, and moves as problems are solved", () => {
    expect(finishDay([m1, m2, m3], { [m1.slug]: MON, [m2.slug]: MON }, MON)).toBe("2026-11-10");
    expect(finishDay([m1, m2, m3], { [m1.slug]: "before" }, MON)).toBe(MON);
  });

  it("is null once every problem is solved", () => {
    expect(finishDay([m1], { [m1.slug]: "before" }, MON)).toBeNull();
  });

  it("matches solving every pick Today shows, day after day", () => {
    let s = seeded();
    let day = MON;
    for (;;) {
      s = todayPicks(s, day).reduce((t, p) => setSolved(t, p.slug, true, day), s);
      if (NC75.every((p) => s.solved[p.slug])) break;
      day = addDays(day, 1);
    }
    expect(finishDay(NC75, seeded().solved, MON)).toBe(day);
  });
});

describe("reviewQueue (spec 6.4)", () => {
  const X = "binary-search";

  it("review example: solved 11-10, Shaky; due 11-12, reviewed 11-12, due again 11-15", () => {
    let s = state({ solved: { [X]: "2026-11-10" }, shaky: { [X]: true } });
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
    expect(reviewQueue(state({ shaky: { [X]: true } }), MON)).toEqual([]);
  });

  it("reviews Shaky problems from any list, not just the picked one", () => {
    const s = state({ solved: { "concatenation-of-array": "2026-11-01" }, shaky: { "concatenation-of-array": true }, list: "nc75" });
    expect(reviewQueue(s, MON).map((p) => p.slug)).toEqual(["concatenation-of-array"]);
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
    const before = NC75.slice(0, 5);
    const s = seeded({ shaky: Object.fromEntries([...before].reverse().map((p) => [p.slug, true as const])) });
    expect(reviewQueue(s, MON)).toEqual(before.slice(0, 3));
  });
});

describe("reviewedNotShaky (spec 6.4)", () => {
  const X = "binary-search";
  const start = () => state({ solved: { [X]: "2026-11-10" }, shaky: { [X]: true } });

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
