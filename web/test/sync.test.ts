import { describe, expect, it } from "vitest";
import { mergeSync, type SyncData } from "../src/logic/sync";
import { SLUGS } from "../src/data/neetcode";
import { seed, type StateV2 } from "../src/logic/state";
import { MAX_SHAPES, type Boards, type Shape } from "../src/logic/whiteboard";

const STEP = "how-to-prepare";
const SLUG = "two-integer-sum";
const box: Shape = { id: "a", kind: "rect", x: 10, y: 20, w: 100, h: 50 };
const line: Shape = { id: "b", kind: "line", points: [[0, 0], [30, 40]] };
/** The merge's clock: after every change time used here. */
const NOW = Date.UTC(2026, 10, 30);

/** A snapshot: seeded state with `patch`, plus boards. */
function snap(patch: Partial<StateV2> = {}, boards: Boards = {}): SyncData {
  return { state: { ...seed(), ...patch }, boards };
}

/** The same snapshot as a pushed row or backup file would hold it. */
const wire = (s: SyncData) => JSON.parse(JSON.stringify({ ...s.state, boards: s.boards }));

/** Merge `local` with `remote` sent over the wire; fails the test if the remote is rejected. */
function merge(local: SyncData, remote: SyncData): SyncData {
  const out = mergeSync(local, wire(remote), NOW);
  if (!out) throw new Error("remote rejected");
  return out;
}

/** A snapshot with something in every kind of entry, each stamped. */
function rich(): SyncData {
  return snap(
    {
      start: "2026-11-02",
      lessons: { dns: { done: "2026-11-10" }, cdn: { at: "picture", marks: { push: "got" } } },
      recall: { "dns#ttl": { box: 0, due: "2026-11-11" }, "dns#a-record": { box: 2, due: null, seen: "2026-11-12" } },
      solved: { [SLUG]: "2026-11-05", "duplicate-integer": "before", "trapping-rain-water": "2026-11-06" },
      list: "nc150",
      shaky: { [SLUG]: true },
      reviews: [
        { slug: SLUG, date: "2026-11-07" },
        { slug: SLUG, date: "2026-11-09" },
      ],
      lastExport: "2026-11-09",
      videos: { [STEP]: "2026-11-03" },
      changed: {
        start: 50,
        lastExport: 90,
        [`videos/${STEP}`]: 30,
        "videos/api-design": 40, // a removal marker: unticked
        "lessons/dns": 60,
        "recall/dns#ttl": 61,
        [`solved/${SLUG}`]: 20,
        [`shaky/${SLUG}`]: 21,
        list: 80,
        [`reviews/${SLUG}/2026-11-07`]: 22,
        "boards/free": 70,
      },
    },
    { free: [box, line], "bitly-your-turn": [box] },
  );
}

describe("mergeSync: newest change wins per entry", () => {
  it("a tick on A and a later untick on B: the untick wins, both ways round", () => {
    const a = snap({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 100 } });
    const b = snap({ changed: { [`videos/${STEP}`]: 200 } });
    expect(merge(a, b).state.videos).toEqual({});
    expect(merge(b, a).state.videos).toEqual({});
    expect(merge(a, b).state.changed).toEqual({ [`videos/${STEP}`]: 200 });
  });

  it("an untick on A and a later tick on B: the tick wins, both ways round", () => {
    const a = snap({ changed: { [`videos/${STEP}`]: 100 } });
    const b = snap({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 200 } });
    expect(merge(a, b).state.videos).toEqual({ [STEP]: "2026-11-03" });
    expect(merge(b, a).state.videos).toEqual({ [STEP]: "2026-11-03" });
  });

  it("the same Board edited on both sides: the newer drawing wins whole", () => {
    const a = snap({ changed: { "boards/free": 100 } }, { free: [box] });
    const b = snap({ changed: { "boards/free": 200 } }, { free: [line] });
    expect(merge(a, b).boards).toEqual({ free: [line] });
    expect(merge(b, a).boards).toEqual({ free: [line] });
  });

  it("a Board cleared later on one side is cleared in the merge", () => {
    const a = snap({ changed: { "boards/free": 100 } }, { free: [box] });
    const cleared = snap({ changed: { "boards/free": 200 } });
    expect(merge(a, cleared).boards).toEqual({});
    expect(merge(cleared, a).boards).toEqual({});
  });

  it("a solve on one side only is kept, both ways round", () => {
    const a = snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [`solved/${SLUG}`]: 100 } });
    const b = snap();
    expect(merge(a, b).state.solved).toEqual({ [SLUG]: "2026-11-05" });
    expect(merge(b, a).state.solved).toEqual({ [SLUG]: "2026-11-05" });
    expect(merge(b, a).state.changed).toEqual({ [`solved/${SLUG}`]: 100 });
  });

  it("a dated solve beats a newer \"before\", both ways round, and is saved as just newer", () => {
    const dated = snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [`solved/${SLUG}`]: 100 } });
    const before = snap({ solved: { [SLUG]: "before" }, changed: { [`solved/${SLUG}`]: 200 } });
    for (const m of [merge(dated, before), merge(before, dated)]) {
      expect(m.state.solved).toEqual({ [SLUG]: "2026-11-05" });
      expect(m.state.changed).toEqual({ [`solved/${SLUG}`]: 201 });
      expect(merge(m, before)).toEqual(m); // the other device's next sync changes nothing
      expect(merge(before, m)).toEqual(m);
    }
  });

  it("a dated solve beats \"before\" on equal times too, and when neither has a time", () => {
    for (const [changed, after] of [[{ [`solved/${SLUG}`]: 100 }, 101], [{}, 1]] as [Record<string, number>, number][]) {
      const dated = snap({ solved: { [SLUG]: "2026-11-05" }, changed });
      const before = snap({ solved: { [SLUG]: "before" }, changed });
      const kept = snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [`solved/${SLUG}`]: after } });
      expect(merge(dated, before)).toEqual(kept);
      expect(merge(before, dated)).toEqual(kept);
    }
  });

  it.each([
    ["an older date", 100, 200],
    ["a date of the same time", 200, 200],
    ["a date and a \"before\" without times", undefined, undefined],
  ])("a tab on the version before this rule, holding \"before\", takes %s in one round", (_what, datedAt, beforeAt) => {
    const key = `solved/${SLUG}`;
    const solve = (value: string, at?: number) => snap({ solved: { [SLUG]: value }, changed: at === undefined ? {} : { [key]: at } });
    /** That version's rule for one solve: the newest change wins, and on equal times the local copy stays. */
    const oldMerge = (local: SyncData, remote: SyncData) =>
      (remote.state.changed[key] ?? 0) > (local.state.changed[key] ?? 0) ? remote : local;
    const oldTab = solve("before", beforeAt);
    const here = merge(solve("2026-11-05", datedAt), oldTab); // pushed
    const after = oldMerge(oldTab, here); // and pushed back
    expect(after.state.solved).toEqual({ [SLUG]: "2026-11-05" });
    expect(merge(here, after)).toEqual(here); // nothing left to push
  });

  it("two devices with different days that both merged a newer \"before\" settle on the earlier day", () => {
    const key = `solved/${SLUG}`;
    const before = snap({ solved: { [SLUG]: "before" }, changed: { [key]: 200 } });
    const a = merge(snap({ solved: { [SLUG]: "2026-11-09" }, changed: { [key]: 100 } }), before);
    const b = merge(snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [key]: 150 } }), before);
    for (const m of [merge(a, b), merge(b, a)]) {
      expect(m.state.solved).toEqual({ [SLUG]: "2026-11-05" });
      expect(merge(a, m)).toEqual(m);
      expect(merge(m, b)).toEqual(m);
    }
  });

  it.each([
    ["in the millisecond of the \"before\"", 200, { [SLUG]: "2026-11-05" }, 201],
    ["1 ms later, at the time the date was saved with", 201, {}, 201],
    ["2 ms later", 202, {}, 202],
  ])("an untick %s, against the date that won over a \"before\", is the same both ways round", (_when, at, solved, time) => {
    const key = `solved/${SLUG}`;
    const m = merge(
      snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [key]: 100 } }),
      snap({ solved: { [SLUG]: "before" }, changed: { [key]: 200 } }),
    );
    const unticked = snap({ changed: { [key]: at } });
    for (const r of [merge(m, unticked), merge(unticked, m)]) {
      expect(r.state.solved).toEqual(solved);
      expect(r.state.changed).toEqual({ [key]: time });
    }
  });

  it("an untick newer than a dated solve and a \"before\" removes the problem, whichever two merge first", () => {
    const key = `solved/${SLUG}`;
    const dated = snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [key]: 100 } });
    const before = snap({ solved: { [SLUG]: "before" }, changed: { [key]: 200 } });
    const unticked = snap({ changed: { [key]: 300 } });
    for (const m of [
      merge(merge(dated, before), unticked),
      merge(unticked, merge(before, dated)),
      merge(merge(dated, unticked), before),
      merge(merge(before, unticked), dated),
    ]) {
      expect(m.state.solved).toEqual({});
      expect(m.state.changed).toEqual({ [key]: 300 });
    }
  });

  it("of two dated solves the newer change still wins, even with the later day", () => {
    const a = snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [`solved/${SLUG}`]: 100 } });
    const b = snap({ solved: { [SLUG]: "2026-11-09" }, changed: { [`solved/${SLUG}`]: 200 } });
    expect(merge(a, b).state.solved).toEqual({ [SLUG]: "2026-11-09" });
    expect(merge(b, a).state.solved).toEqual({ [SLUG]: "2026-11-09" });
  });

  it("the list picked later wins; an unpicked list (the default) loses to a picked one", () => {
    const a = snap({ list: "nc75", changed: { list: 100 } });
    const b = snap({ list: "nc150", changed: { list: 200 } });
    expect(merge(a, b).state.list).toBe("nc150");
    expect(merge(b, a).state.list).toBe("nc150");
    expect(merge(snap(), a).state.list).toBe("nc75");
  });

  it("changes to different entries on each side are all kept", () => {
    const a = snap({ shaky: { [SLUG]: true }, lessons: { dns: { done: "2026-11-10" } }, changed: { [`shaky/${SLUG}`]: 100, "lessons/dns": 300 } });
    const b = snap({
      recall: { "dns#ttl": { box: 1, due: "2026-11-20" } },
      lessons: { dns: { at: "picture" } },
      lastExport: "2026-11-11",
      changed: { "recall/dns#ttl": 200, "lessons/dns": 250, lastExport: 400 },
    });
    const m = merge(a, b).state;
    expect(m.shaky).toEqual({ [SLUG]: true });
    expect(m.recall).toEqual({ "dns#ttl": { box: 1, due: "2026-11-20" } });
    expect(m.lessons).toEqual({ dns: { done: "2026-11-10" } }); // one Lesson's progress is one entry
    expect(m.lastExport).toBe("2026-11-11");
  });

  it("Reviews from both sides are all kept", () => {
    const r = (date: string) => ({ slug: SLUG, date });
    const a = snap({ reviews: [r("2026-11-07")], changed: { [`reviews/${SLUG}/2026-11-07`]: 100 } });
    const b = snap({ reviews: [r("2026-11-08")], changed: { [`reviews/${SLUG}/2026-11-08`]: 200 } });
    expect(merge(a, b).state.reviews).toEqual([r("2026-11-07"), r("2026-11-08")]);
  });

  it("on an exact tie, local wins", () => {
    const a = snap({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 100 } });
    const b = snap({ changed: { [`videos/${STEP}`]: 100 } });
    expect(merge(a, b).state.videos).toEqual({ [STEP]: "2026-11-03" });
    expect(merge(b, a).state.videos).toEqual({});
  });

  it("an automatic Start date (each device's first tick) keeps the earlier day, unstamped, both ways round", () => {
    const videos = { [STEP]: "2026-11-20" };
    const a = snap({ start: "2026-11-02", videos });
    const b = snap({ start: "2026-11-20", videos });
    for (const m of [merge(a, b), merge(b, a)]) expect([m.state.start, m.state.changed]).toEqual(["2026-11-02", {}]);
  });

  it("an automatic Start date with no ticked Step (an old save) never wins, both ways round", () => {
    const old = snap({ start: "2026-11-02" });
    const ticked = snap({ start: "2026-11-20", videos: { [STEP]: "2026-11-20" }, changed: { [`videos/${STEP}`]: 100 } });
    for (const m of [merge(old, ticked), merge(ticked, old)]) expect(m).toEqual(ticked);
    expect(merge(old, old)).toEqual(snap());
  });

  it("the last tick removed on another device: an automatic Start date goes, one set by hand stays", () => {
    const ticked = (changed = {}) => snap({ start: "2026-11-02", videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 100, ...changed } });
    const unticked = snap({ changed: { [`videos/${STEP}`]: 200 } });
    expect(merge(ticked(), unticked).state.start).toBeNull();
    expect(merge(unticked, ticked()).state.start).toBeNull();
    expect(merge(ticked({ start: 50 }), unticked).state.start).toBe("2026-11-02");
  });

  it("a Start date set later wins over an earlier day", () => {
    const a = snap({ start: "2026-11-02", changed: { start: 100 } });
    const b = snap({ start: "2026-12-07", changed: { start: 200 } });
    expect(merge(a, b).state.start).toBe("2026-12-07");
    expect(merge(b, a).state.start).toBe("2026-12-07");
  });
});

describe("mergeSync: edge cases", () => {
  it("both sides empty: empty", () => {
    expect(merge(snap(), snap())).toEqual(snap());
  });

  it("one side empty: the other side, whole", () => {
    expect(merge(snap(), rich())).toEqual(rich());
    expect(merge(rich(), snap())).toEqual(rich());
  });

  it("an old save without change times against a new one", () => {
    // Old copy: solved two problems, never synced; its entries count as changed at time 0.
    const old = snap({ solved: { [SLUG]: "2026-10-01", "duplicate-integer": "before" }, videos: { [STEP]: "2026-10-02" } });
    // New copy: unsolved one of them since, and ticked another Step.
    const fresh = snap({
      solved: { "duplicate-integer": "before" },
      videos: { "api-design": "2026-11-04" },
      changed: { [`solved/${SLUG}`]: 100, "videos/api-design": 100 },
    });
    for (const m of [merge(old, fresh), merge(fresh, old)]) {
      expect(m.state.solved).toEqual({ "duplicate-integer": "before" }); // the recorded unsolve beats time 0
      expect(m.state.videos).toEqual({ [STEP]: "2026-10-02", "api-design": "2026-11-04" }); // nothing else lost
    }
  });

  it("a remote without boards or change times (an old backup) merges", () => {
    const { changed: _c, ...oldState } = snap({ videos: { [STEP]: "2026-11-03" } }).state;
    expect(mergeSync(snap(), JSON.parse(JSON.stringify(oldState)), NOW)!.state.videos).toEqual({ [STEP]: "2026-11-03" });
  });

  it("is idempotent: merging a snapshot with itself returns it unchanged", () => {
    expect(merge(rich(), rich())).toEqual(rich());
    const once = merge(rich(), snap({ videos: { "api-design": "2026-11-05" }, changed: { "videos/api-design": 999 } }));
    expect(merge(once, once)).toEqual(once);
  });

  it("merging the result again with either side changes nothing", () => {
    const a = rich();
    const b = snap({ shaky: {}, changed: { [`shaky/${SLUG}`]: 500, [`videos/${STEP}`]: 10 } }, { free: [line] });
    const m = merge(a, b);
    expect(merge(m, b)).toEqual(m);
    expect(merge(m, a)).toEqual(m);
  });

  it("is pure and deterministic: inputs untouched, same result every time", () => {
    const a = rich();
    const b = snap({ changed: { "boards/free": 999 } });
    const before = JSON.stringify([a, b]);
    expect(merge(a, b)).toEqual(merge(a, b));
    expect(JSON.stringify([a, b])).toBe(before);
  });
});

describe("mergeSync: a clock far ahead", () => {
  const DAY = 86_400_000;

  it("a remote time more than a day ahead counts as now, so a later local change still wins", () => {
    const remote = snap({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: NOW + 30 * DAY } });
    const m = merge(snap(), remote);
    expect(m.state.videos).toEqual({ [STEP]: "2026-11-03" });
    expect(m.state.changed).toEqual({ [`videos/${STEP}`]: NOW });
    const untick = snap({ changed: { [`videos/${STEP}`]: NOW + 1 } });
    expect(merge(untick, m).state.videos).toEqual({});
  });

  it("a local time more than a day ahead counts as now too, so a later change on another device wins", () => {
    const local = snap({ shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: NOW + 3650 * DAY } });
    const m = merge(local, snap());
    expect(m.state.changed).toEqual({ [`shaky/${SLUG}`]: NOW }); // saved as now: it stops moving
    const unflag = snap({ changed: { [`shaky/${SLUG}`]: NOW + 5 * DAY } });
    expect(mergeSync(m, wire(unflag), NOW + 6 * DAY)!.state.shaky).toEqual({});
  });

  it("a date that wins over a \"before\" from a fast clock is never saved past the limit", () => {
    const key = `solved/${SLUG}`;
    const dated = snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [key]: 100 } });
    for (const [at, saved] of [[NOW + DAY, NOW + DAY], [NOW + 30 * DAY, NOW + 1]]) {
      const before = snap({ solved: { [SLUG]: "before" }, changed: { [key]: at } });
      const kept = snap({ solved: { [SLUG]: "2026-11-05" }, changed: { [key]: saved } });
      expect(merge(dated, before)).toEqual(kept);
      expect(merge(before, dated)).toEqual(kept);
      expect(merge(kept, before)).toEqual(kept);
    }
  });

  it("up to a day ahead is kept as it is", () => {
    const remote = snap({ changed: { [`videos/${STEP}`]: NOW + DAY } });
    expect(merge(snap(), remote).state.changed).toEqual({ [`videos/${STEP}`]: NOW + DAY });
  });
});

describe("mergeSync: removal markers", () => {
  const DAY = 86_400_000;
  const day = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * DAY).toISOString().slice(0, 10);

  it("1,200 removals all hold against a copy that still has every entry", () => {
    const slugs = [...SLUGS];
    const reviews = Array.from({ length: 1200 - 2 * slugs.length }, (_, i) => ({ slug: SLUG, date: day(i) }));
    const every = <T,>(v: T) => Object.fromEntries(slugs.map((s) => [s, v]));
    const old = snap({ solved: every("before" as const), shaky: every(true as const), reviews });
    const keys = [
      ...slugs.flatMap((s) => [`solved/${s}`, `shaky/${s}`]),
      ...reviews.map((r) => `reviews/${r.slug}/${r.date}`),
    ];
    expect(keys).toHaveLength(1200);
    const removed = snap({ changed: Object.fromEntries(keys.map((k) => [k, NOW - 1000])) });
    const once = merge(removed, old);
    // The markers must survive the first merge, or the next merge with the old copy brings entries back.
    for (const m of [once, merge(once, old), merge(old, once), merge(old, removed)]) {
      expect(m.state.solved).toEqual({});
      expect(m.state.shaky).toEqual({});
      expect(m.state.reviews).toEqual([]);
      expect(Object.keys(m.state.changed)).toHaveLength(keys.length);
    }
  });

  it("a marker is kept only for a key that can name an entry", () => {
    const changed = {
      [`videos/${STEP}`]: 1,
      "videos/not-a-step": 1,
      [`solved/${SLUG}`]: 1,
      "solved/not-a-slug": 1,
      "shaky/not-a-slug": 1,
      "lessons/dns": 1,
      "lessons/not-a-lesson": 1,
      "recall/dns#ttl": 1,
      "recall/not-a-lesson#ttl": 1,
      "recall/dns": 1,
      "boards/free": 1,
      "boards/bitly-your-turn": 1,
      [`boards/${STEP}`]: 1, // a Step without a Board
      "reviews/not-a-slug/2026-11-07": NOW,
      start: 1,
      lastExport: 1,
      list: 1,
    };
    expect(Object.keys(merge(snap({ changed }), snap()).state.changed).sort()).toEqual(
      [`videos/${STEP}`, `solved/${SLUG}`, "lessons/dns", "recall/dns#ttl", "boards/free", "boards/bitly-your-turn", "start", "lastExport", "list"].sort(),
    );
  });

  it("a Review removal marker is kept for a year, then dropped", () => {
    const key = `reviews/${SLUG}/2025-11-01`;
    expect(merge(snap({ changed: { [key]: NOW - 365 * DAY } }), snap()).state.changed).toEqual({ [key]: NOW - 365 * DAY });
    expect(merge(snap({ changed: { [key]: NOW - 366 * DAY } }), snap()).state.changed).toEqual({});
  });

  it("times of entries that exist are never dropped", () => {
    const m = merge(snap({ lessons: { "not-a-lesson": {} }, changed: { "lessons/not-a-lesson": 1 } }), snap());
    expect(m.state.changed).toEqual({ "lessons/not-a-lesson": 1 });
  });
});

describe("mergeSync: an untrusted remote is validated like Import", () => {
  it("rejects anything that is not a version 2 or 3 snapshot", () => {
    for (const bad of [null, undefined, "x", 42, [], { version: 4, solved: {} }, { version: 3, solved: [] }, { version: 2 }, { version: 2, solved: { p1: [], p2: {} } }]) {
      expect(mergeSync(rich(), bad, NOW)).toBeNull();
    }
  });

  it("drops entries and change times of the wrong type, and merges the rest", () => {
    const remote = {
      ...wire(snap({ shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: 300 } })),
      videos: { [STEP]: 5, "not-a-step": "2026-11-01" },
      lessons: { dns: "done", "Bad Id": {} },
      changed: { [`shaky/${SLUG}`]: 300, start: "999", lastExport: -1, "videos/x": 1.5, "lessons/dns": 1e300, "nope/x": 9, "": 9 },
      boards: { free: "not shapes", "Bad Id": [box] },
    };
    const m = mergeSync(rich(), remote, NOW)!;
    expect(m.state.shaky).toEqual({ [SLUG]: true });
    expect(m.state.videos).toEqual(rich().state.videos);
    expect(m.state.lessons).toEqual(rich().state.lessons);
    expect(m.boards).toEqual(rich().boards);
    expect(m.state.changed).toEqual({ ...rich().state.changed, [`shaky/${SLUG}`]: 300 });
  });

  it("drops prototype keys and pollutes nothing", () => {
    const text = `{"version":3,"solved":{"__proto__":"before"},
      "videos":{"__proto__":"2026-11-01"},"lessons":{"__proto__":{"done":"2026-11-01"},"constructor":{}},
      "changed":{"__proto__":5,"constructor":5,"videos/__proto__":5},"boards":{"__proto__":[]}}`;
    const m = mergeSync(snap(), JSON.parse(text), NOW)!;
    expect(({} as Record<string, unknown>).done).toBeUndefined();
    expect(Object.getPrototypeOf(m.state.changed)).toBe(Object.prototype);
    expect(Object.keys(m.state.changed)).toEqual([]);
    expect(Object.keys(m.boards)).toEqual([]);
    expect(Object.keys(m.state.lessons)).toEqual(["constructor"]); // a well-formed id, kept like any unknown Lesson
  });

  it("caps huge remotes: Board shapes, and removal markers for keys that name no entry", () => {
    const shapes = Array.from({ length: MAX_SHAPES + 100 }, (_, i) => ({ ...box, id: `s${i}` }));
    const changed = Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [`lessons/x-${i}`, 1000 + i]));
    const m = mergeSync(snap(), { ...wire(snap()), changed, boards: { free: shapes } }, NOW)!;
    expect(m.boards.free).toHaveLength(MAX_SHAPES);
    expect(m.state.changed).toEqual({});
  });
});
