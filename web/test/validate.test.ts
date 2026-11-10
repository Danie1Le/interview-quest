import { describe, expect, it } from "vitest";
import { seed, validateV2, type StateV2 } from "../src/logic/state";
import { PHASES } from "../src/data/neetcode";

function full(): StateV2 {
  return {
    version: 2,
    lessons: {
      "load-balancers": { done: "2026-11-18" },
      dns: { at: "tradeoffs", marks: { "lookup-steps": "got", ttl: "missed" } },
      cdn: {},
    },
    recall: {
      "load-balancers#l4-vs-l7": { box: 0, due: "2026-11-19" },
      "load-balancers#algorithms": { box: 1, due: "2026-11-22", seen: "2026-11-19" },
      "load-balancers#lb-spof": { box: 2, due: null, seen: "2026-11-26" },
    },
    solved: {
      p1: { "duplicate-integer": "before", "implement-prefix-tree": "2026-11-10" },
      p2: { "trapping-rain-water": "2026-11-11" },
    },
    shaky: { "implement-prefix-tree": true },
    reviews: [{ slug: "implement-prefix-tree", date: "2026-11-12" }],
    lastExport: "2026-11-10",
  };
}

/** Round-trip through JSON, like storage and import do. */
const viaJson = (v: unknown) => JSON.parse(JSON.stringify(v));

describe("seed", () => {
  it("marks the 32 Phase 1 problems solved before v1 and nothing else", () => {
    const s = seed();
    expect(Object.keys(s.solved.p1)).toHaveLength(32);
    expect(Object.values(s.solved.p1).every((v) => v === "before")).toBe(true);
    const before = PHASES[0].problems.filter((p) => p.solvedBefore).map((p) => p.slug);
    expect(Object.keys(s.solved.p1).sort()).toEqual(before.sort());
    expect(s).toMatchObject({ version: 2, lessons: {}, recall: {}, solved: { p2: {} }, shaky: {}, reviews: [], lastExport: null });
    expect(validateV2(viaJson(s))).toEqual({ state: s, dropped: 0 });
  });
});

describe("validateV2", () => {
  it("accepts a full valid state unchanged", () => {
    const s = full();
    expect(validateV2(viaJson(s))).toEqual({ state: s, dropped: 0 });
  });

  it("rejects the whole value only for a bad top level", () => {
    for (const raw of [null, undefined, "x", 2, [], [full()]]) expect(validateV2(raw)).toBeNull();
    expect(validateV2({ ...full(), version: 1 })).toBeNull();
    expect(validateV2({ ...full(), version: "2" })).toBeNull();
    const { version: _v, ...noVersion } = full();
    expect(validateV2(noVersion)).toBeNull();
    const { solved: _s, ...noSolved } = full();
    expect(validateV2(noSolved)).toBeNull();
    expect(validateV2({ ...full(), solved: [] })).toBeNull();
    expect(validateV2({ ...full(), solved: { p1: {} } })).toBeNull();
    expect(validateV2({ ...full(), solved: { p1: {}, p2: [] } })).toBeNull();
    expect(validateV2({ ...full(), solved: { p1: null, p2: {} } })).toBeNull();
  });

  it("spec 7.2 worked example: drops 3 entries, keeps the rest", () => {
    const raw = {
      ...seed(),
      lessons: {
        a: { at: "removed-section", marks: { q1: "got" } },
        b: { done: "2026-02-30" },
        c: { done: "2026-11-12" },
      },
      recall: { "c#q1": { box: 1, due: "2026-11-20" }, "c#q2": { box: 7, due: null } },
    };
    const v = validateV2(raw);
    expect(v).not.toBeNull();
    expect(v!.dropped).toBe(3);
    expect(v!.state.lessons).toEqual({ a: { marks: { q1: "got" } }, c: { done: "2026-11-12" } });
    expect(v!.state.recall).toEqual({ "c#q1": { box: 1, due: "2026-11-20" } });
    expect(v!.state.solved).toEqual(seed().solved);
  });

  it("drops a bad entry per field, not the state", () => {
    const raw = {
      ...full(),
      lessons: {
        ok: { done: "2026-11-12" },
        "not an id": {}, // bad id: 1
        num: 5, // not an object: 1
        bad: { done: "nope" }, // bad done: 1
        marks: { marks: { q1: "maybe", q2: "got", "Q 3": "got" } }, // 2 bad marks
        badmarks: { marks: [] }, // marks not an object: 1, lesson kept
      },
      recall: {
        "x#ok": { box: 2, due: null },
        nohash: { box: 0, due: "2026-11-12" }, // bad key: 1
        "x#retired-with-due": { box: 2, due: "2026-11-12" }, // 1
        "x#open-without-due": { box: 0, due: null }, // 1
        "x#bad-seen": { box: 1, due: "2026-11-12", seen: "yesterday" }, // seen dropped: 1, card kept
        "x#str": "card", // 1
      },
      solved: {
        p1: { "duplicate-integer": "before", "is-anagram": "2026-02-30", "two-integer-sum": true }, // 2
        p2: { "trapping-rain-water": "2026-11-11", "anagram-groups": null }, // 1
      },
      shaky: { "implement-prefix-tree": true, "duplicate-integer": "yes" }, // 1
      reviews: [
        { slug: "implement-prefix-tree", date: "2026-11-12" },
        { slug: "implement-prefix-tree", date: "12/11/2026" }, // 1
        { slug: 5, date: "2026-11-12" }, // 1
        "review", // 1
      ],
      lastExport: "last week", // 1
    };
    const v = validateV2(raw)!;
    expect(v.state.lessons).toEqual({
      ok: { done: "2026-11-12" },
      marks: { marks: { q2: "got" } },
      badmarks: {},
    });
    expect(v.state.recall).toEqual({
      "x#ok": { box: 2, due: null },
      "x#bad-seen": { box: 1, due: "2026-11-12" },
    });
    expect(v.state.solved).toEqual({ p1: { "duplicate-integer": "before" }, p2: { "trapping-rain-water": "2026-11-11" } });
    expect(v.state.shaky).toEqual({ "implement-prefix-tree": true });
    expect(v.state.reviews).toEqual([{ slug: "implement-prefix-tree", date: "2026-11-12" }]);
    expect(v.state.lastExport).toBeNull();
    expect(v.dropped).toBe(3 + 2 + 1 + 5 + 3 + 1 + 3 + 1);
  });

  it("replaces a container of the wrong type with empty and counts it", () => {
    const v = validateV2({ ...full(), lessons: [], recall: [{ box: 0 }], shaky: "x", reviews: {} })!;
    expect(v.state).toMatchObject({ lessons: {}, recall: {}, shaky: {}, reviews: [] });
    expect(v.dropped).toBe(4);
  });

  it("defaults missing optional containers to empty without counting", () => {
    const v = validateV2({ version: 2, solved: { p1: {}, p2: {} } });
    expect(v).toEqual({
      state: { version: 2, lessons: {}, recall: {}, solved: { p1: {}, p2: {} }, shaky: {}, reviews: [], lastExport: null },
      dropped: 0,
    });
  });

  it("drops unknown NeetCode slugs silently", () => {
    const v = validateV2({
      ...full(),
      solved: { p1: { "not-a-problem": "2026-11-10", constructor: "before" }, p2: { __proto__x: "before" } },
      shaky: { "not-a-problem": true, toString: true },
      reviews: [{ slug: "not-a-problem", date: "2026-11-12" }],
    })!;
    expect(v.dropped).toBe(0);
    expect(v.state.solved).toEqual({ p1: {}, p2: {} });
    expect(v.state.shaky).toEqual({});
    expect(v.state.reviews).toEqual([]);
  });

  it("keeps unknown Lesson ids and recall keys", () => {
    const v = validateV2({
      ...full(),
      lessons: { "future-lesson": { at: "idea" } },
      recall: { "future-lesson#q9": { box: 0, due: "2026-12-01" } },
    })!;
    expect(v.dropped).toBe(0);
    expect(v.state.lessons).toEqual({ "future-lesson": { at: "idea" } });
    expect(v.state.recall).toEqual({ "future-lesson#q9": { box: 0, due: "2026-12-01" } });
  });

  it("never lets a __proto__ key change an object's prototype", () => {
    const v = validateV2(JSON.parse('{"version":2,"solved":{"p1":{},"p2":{}},"lessons":{"__proto__":{"done":"2026-11-10"}}}'))!;
    expect(v.dropped).toBe(1);
    expect(Object.getPrototypeOf(v.state.lessons)).toBe(Object.prototype);
    expect(v.state.lessons).toEqual({});
  });

  it("strips unknown fields without counting them", () => {
    const v = validateV2({ ...full(), xp: 900, lessons: { dns: { done: "2026-11-10", extra: 1 } } })!;
    expect(v.dropped).toBe(0);
    expect(v.state).not.toHaveProperty("xp");
    expect(v.state.lessons).toEqual({ dns: { done: "2026-11-10" } });
  });
});
