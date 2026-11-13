import { describe, expect, it } from "vitest";
import { groupByCategory, setShaky, setSolved, solvedCount } from "../src/logic/neetcode-list";
import { CATEGORY_ORDER, PHASES } from "../src/data/neetcode";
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
