import { describe, expect, it } from "vitest";
import { BLIND75, CATEGORY_ORDER, PHASES, PROBLEMS, SLUGS } from "../src/data/neetcode";

describe("neetcode data (spec section 8)", () => {
  it("has 150 problems, 68 in Phase 1, 21 Hards, 32 solved before in Phase 1", () => {
    expect(PROBLEMS).toHaveLength(150);
    expect(SLUGS.size).toBe(150);
    expect(PHASES[0].problems).toHaveLength(68);
    expect(PHASES[1].problems).toHaveLength(150);
    expect(PROBLEMS.filter((p) => p.difficulty === "H")).toHaveLength(21);
    expect(PHASES[0].problems.filter((p) => p.solvedBefore)).toHaveLength(32);
  });

  it("names the Phases and builds problem URLs", () => {
    expect(PHASES.map((p) => [p.id, p.name])).toEqual([
      ["p1", "Phase 1 · Blind 75 (no Hards)"],
      ["p2", "Phase 2 · NeetCode 150 from scratch"],
    ]);
    expect(PROBLEMS.find((p) => p.slug === "duplicate-integer")?.url).toBe(
      "https://neetcode.io/problems/duplicate-integer/question",
    );
  });

  it("sorts by category order, then source order", () => {
    const cats = PROBLEMS.map((p) => CATEGORY_ORDER.indexOf(p.category));
    expect(cats.every((c) => c >= 0)).toBe(true);
    for (let i = 1; i < PROBLEMS.length; i++) {
      const [a, b] = [PROBLEMS[i - 1], PROBLEMS[i]];
      expect(cats[i - 1] < cats[i] || (cats[i - 1] === cats[i] && a.index < b.index)).toBe(true);
    }
    // Intervals comes before Greedy and Advanced Graphs in CATEGORY_ORDER, unlike the source list.
    expect(CATEGORY_ORDER.indexOf("Intervals")).toBeLessThan(CATEGORY_ORDER.indexOf("Greedy"));
  });

  it("Phase 1 is Blind 75 without Hards; every Blind 75 slug is a known problem", () => {
    for (const slug of BLIND75) expect(SLUGS.has(slug)).toBe(true);
    expect(PHASES[0].problems.every((p) => p.blind && p.difficulty !== "H")).toBe(true);
    // The spec 6.4 worked example: next unsolved Phase 1 problems after the seed.
    const next = PHASES[0].problems.filter((p) => !p.solvedBefore).slice(0, 3).map((p) => p.name);
    expect(next).toEqual([
      "Construct Binary Tree From Preorder And Inorder Traversal",
      "Implement Trie Prefix Tree",
      "Design Add And Search Words Data Structure",
    ]);
  });
});
