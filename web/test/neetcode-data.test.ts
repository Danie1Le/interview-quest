import { describe, expect, it } from "vitest";
import { NC150_SLUGS, NC250_SLUGS } from "./fixtures/neetcode-slugs";
import { BLIND75, CATEGORY_ORDER, DEFAULT_LIST, LISTS, PROBLEMS, SLUGS, listById } from "../src/data/neetcode";

const count = <T>(xs: readonly T[], key: (x: T) => string) =>
  xs.reduce<Record<string, number>>((m, x) => ({ ...m, [key(x)]: (m[key(x)] ?? 0) + 1 }), {});

const [nc75, nc150, nc250] = LISTS;

describe("neetcode data (spec section 8)", () => {
  it("has 250 problems: 60 Easy, 155 Medium, 35 Hard, as on neetcode.io", () => {
    expect(PROBLEMS).toHaveLength(250);
    expect(SLUGS.size).toBe(250);
    expect(count(PROBLEMS, (p) => p.difficulty)).toEqual({ E: 60, M: 155, H: 35 });
  });

  it("has neetcode.io's NeetCode 250 total in every category", () => {
    expect(count(PROBLEMS, (p) => p.category)).toEqual({
      "Arrays & Hashing": 22, "Two Pointers": 13, "Sliding Window": 9, Stack: 14, "Binary Search": 14,
      "Linked List": 14, Trees: 23, Tries: 4, "Heap / Priority Queue": 12, Backtracking: 17,
      Graphs: 21, "1-D Dynamic Programming": 17, Intervals: 7, Greedy: 14, "Advanced Graphs": 10,
      "2-D Dynamic Programming": 16, "Bit Manipulation": 10, "Math & Geometry": 13,
    });
  });

  it("names the three lists, NeetCode 250 by default", () => {
    expect(LISTS.map((l) => [l.id, l.name, l.problems.length])).toEqual([
      ["nc75", "NeetCode 75", 75],
      ["nc150", "NeetCode 150", 150],
      ["nc250", "NeetCode 250", 250],
    ]);
    expect(DEFAULT_LIST).toBe("nc250");
    expect(listById("nc150")).toBe(nc150);
    expect(PROBLEMS.find((p) => p.slug === "duplicate-integer")?.url).toBe(
      "https://neetcode.io/problems/duplicate-integer/question",
    );
  });

  it("NeetCode 75 is the full Blind 75, Hards included", () => {
    expect(BLIND75.size).toBe(75);
    expect(nc75.problems.map((p) => p.slug).sort()).toEqual([...BLIND75].sort());
    expect(count(nc75.problems, (p) => p.difficulty)).toEqual({ E: 19, M: 49, H: 7 });
  });

  it("NeetCode 150 is still the original 150: 21 Hards, none of the new problems", () => {
    expect(count(nc150.problems, (p) => p.difficulty)).toEqual({ E: 28, M: 101, H: 21 });
    const slugs = new Set(nc150.problems.map((p) => p.slug));
    expect(slugs.has("duplicate-integer")).toBe(true);
    expect(slugs.has("concatenation-of-array")).toBe(false);
    expect(slugs.has("minimum-array-end")).toBe(false);
  });

  it("follows neetcode.io's NeetCode 250 order: its category order, then its problem order", () => {
    expect(CATEGORY_ORDER).toEqual([
      "Arrays & Hashing", "Two Pointers", "Sliding Window", "Binary Search", "Linked List", "Stack",
      "Trees", "Tries", "Backtracking", "Heap / Priority Queue", "Graphs", "Advanced Graphs",
      "1-D Dynamic Programming", "2-D Dynamic Programming", "Greedy", "Intervals",
      "Bit Manipulation", "Math & Geometry",
    ]);
    const slugsOf = (category: string) => nc250.problems.filter((p) => p.category === category).map((p) => p.slug);
    // The 100 extras sit among the 150, not after them.
    expect(slugsOf("Arrays & Hashing").slice(0, 6)).toEqual([
      "concatenation-of-array", "duplicate-integer", "is-anagram", "two-integer-sum", "longest-common-prefix", "anagram-groups",
    ]);
    expect(slugsOf("Intervals")).toEqual([
      "insert-new-interval", "merge-intervals", "non-overlapping-intervals", "meeting-schedule",
      "meeting-schedule-ii", "meeting-rooms-iii", "minimum-interval-including-query",
    ]);
    expect(slugsOf("Math & Geometry").slice(-2)).toEqual(["multiply-strings", "count-squares"]);
  });

  it("each list is in NeetCode 250 order, and the smaller lists are subsets of the larger", () => {
    expect(nc250.problems).toBe(PROBLEMS);
    const cats = PROBLEMS.map((p) => CATEGORY_ORDER.indexOf(p.category));
    expect(cats.every((c, i) => c >= 0 && (i === 0 || c >= cats[i - 1]))).toBe(true);
    expect(PROBLEMS.map((p) => p.slug)).toEqual(NC250_SLUGS);
    expect(new Set(PROBLEMS.filter((p) => p.in150).map((p) => p.slug))).toEqual(new Set(NC150_SLUGS));
    expect(nc75.problems.every((p) => nc150.problems.includes(p))).toBe(true);
    expect(nc150.problems.every((p) => nc250.problems.includes(p))).toBe(true);
  });

  it("uses neetcode.io's wording for names", () => {
    const name = (slug: string) => PROBLEMS.find((p) => p.slug === slug)?.name;
    expect(name("buy-and-sell-crypto")).toBe("Best Time to Buy and Sell Stock");
    expect(name("find-target-in-rotated-sorted-array")).toBe("Search in Rotated Sorted Array");
    expect(name("sum-of-all-subset-xor-totals")).toBe("Sum of All Subsets XOR Total");
  });

  it("spec 6.4 fixture: after the first 4 NeetCode 75 problems come three Mediums in data order", () => {
    expect(nc75.problems.slice(4, 7).map((p) => [p.name, p.difficulty])).toEqual([
      ["Top K Frequent Elements", "M"],
      ["Encode and Decode Strings", "M"],
      ["Product of Array Except Self", "M"],
    ]);
  });
});
