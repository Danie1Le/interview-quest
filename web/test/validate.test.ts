import { describe, expect, it } from "vitest";
import { seed, validateV2, type StateV2 } from "../src/logic/state";

function full(): StateV2 {
  return {
    version: 3,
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
    solved: { "duplicate-integer": "before", "two-integer-sum": "2030-01-02", "trapping-rain-water": "2030-01-03" },
    list: "nc150",
    shaky: { "two-integer-sum": true },
    reviews: [{ slug: "two-integer-sum", date: "2030-01-04" }],
    lastExport: "2030-01-02",
    start: "2026-11-13",
    videos: { "how-to-prepare": "2026-11-13", "bitly-your-turn": "2026-11-21" },
    changed: { "videos/how-to-prepare": 1_763_000_000_000, "shaky/two-integer-sum": 1_763_100_000_000, "solved/two-integer-sum": 1_763_000_000_000, list: 1_763_000_000_000 },
  };
}

/** Round-trip through JSON, like storage and import do. */
const viaJson = (v: unknown) => JSON.parse(JSON.stringify(v));

describe("seed", () => {
  it("is empty: no solves, lessons or reviews", () => {
    const s = seed();
    expect(s).toMatchObject({ version: 3, lessons: {}, recall: {}, solved: {}, list: "nc250", shaky: {}, reviews: [], lastExport: null });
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
    expect(validateV2({ ...full(), version: 4 })).toBeNull();
    expect(validateV2({ ...full(), version: "2" })).toBeNull();
    const { version: _v, ...noVersion } = full();
    expect(validateV2(noVersion)).toBeNull();
    const { solved: _s, ...noSolved } = full();
    expect(validateV2(noSolved)).toBeNull();
    expect(validateV2({ ...full(), solved: [] })).toBeNull();
    // A version 2 save needs both of its solve maps.
    expect(validateV2({ ...full(), version: 2, solved: { p1: {} } })).toBeNull();
    expect(validateV2({ ...full(), version: 2, solved: { p1: {}, p2: [] } })).toBeNull();
    expect(validateV2({ ...full(), version: 2, solved: { p1: null, p2: {} } })).toBeNull();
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
        "duplicate-integer": "before",
        "is-anagram": "2026-02-30", // 1
        "two-integer-sum": true, // 1
        "trapping-rain-water": "2030-01-03",
        "anagram-groups": null, // 1
      },
      shaky: { "two-integer-sum": true, "duplicate-integer": "yes" }, // 1
      reviews: [
        { slug: "two-integer-sum", date: "2030-01-04" },
        { slug: "two-integer-sum", date: "12/11/2026" }, // 1
        { slug: 5, date: "2030-01-04" }, // 1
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
    expect(v.state.solved).toEqual({ "duplicate-integer": "before", "trapping-rain-water": "2030-01-03" });
    expect(v.state.shaky).toEqual({ "two-integer-sum": true });
    expect(v.state.reviews).toEqual([{ slug: "two-integer-sum", date: "2030-01-04" }]);
    expect(v.state.lastExport).toBeNull();
    expect(v.dropped).toBe(3 + 2 + 1 + 5 + 3 + 1 + 3 + 1);
  });

  it("replaces a container of the wrong type with empty and counts it", () => {
    const v = validateV2({ ...full(), lessons: [], recall: [{ box: 0 }], shaky: "x", reviews: {} })!;
    expect(v.state).toMatchObject({ lessons: {}, recall: {}, shaky: {}, reviews: [] });
    expect(v.dropped).toBe(4);
  });

  it("defaults missing optional containers to empty without counting", () => {
    const v = validateV2({ version: 3, solved: {} });
    expect(v).toEqual({
      state: {
        version: 3,
        lessons: {},
        recall: {},
        solved: {},
        list: "nc250",
        shaky: {},
        reviews: [],
        lastExport: null,
        start: null,
        videos: {},
        changed: {},
      },
      dropped: 0,
    });
  });

  it("drops unknown NeetCode slugs silently", () => {
    const v = validateV2({
      ...full(),
      solved: { "not-a-problem": "2026-11-10", constructor: "before", __proto__x: "before" },
      shaky: { "not-a-problem": true, toString: true },
      reviews: [{ slug: "not-a-problem", date: "2026-11-12" }],
    })!;
    expect(v.dropped).toBe(0);
    expect(v.state.solved).toEqual({});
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
    const v = validateV2(JSON.parse('{"version":3,"solved":{},"lessons":{"__proto__":{"done":"2026-11-10"}}}'))!;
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

describe("validateV2: Video plan fields", () => {
  it("seeds start null and no ticks", () => {
    expect(seed()).toMatchObject({ start: null, videos: {} });
  });

  it("drops a bad start and counts it", () => {
    for (const start of ["2026-02-30", "13/11/2026", 5, {}]) {
      const v = validateV2({ ...full(), start })!;
      expect(v.state.start).toBeNull();
      expect(v.dropped).toBe(1);
    }
    expect(validateV2({ ...full(), start: null })).toMatchObject({ state: { start: null }, dropped: 0 });
  });

  it("drops unknown Step ids silently and counts bad days", () => {
    const v = validateV2({
      ...full(),
      videos: {
        caching: "2026-11-19",
        "not-a-step": "2026-11-19", // unknown: silent
        toString: "2026-11-19", // unknown: silent
        "api-design": "2026-02-30", // 1
        "cap-theorem": true, // 1
      },
    })!;
    expect(v.state.videos).toEqual({ caching: "2026-11-19" });
    expect(v.dropped).toBe(2);
  });

  it("replaces a videos value of the wrong type with empty and counts it", () => {
    const v = validateV2({ ...full(), videos: ["caching"] })!;
    expect(v.state.videos).toEqual({});
    expect(v.dropped).toBe(1);
  });

  it("loads an old save without the fields as start null and no ticks", () => {
    const { start: _s, videos: _v, ...old } = full();
    expect(validateV2(viaJson(old))).toEqual({ state: { ...full(), start: null, videos: {} }, dropped: 0 });
  });
});
