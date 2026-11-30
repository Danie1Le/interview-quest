import { describe, expect, it } from "vitest";
import { carryV1, firstRun, load } from "../src/logic/migrate";
import { createStore } from "../src/logic/store";
import { CORRUPT_PREFIX, STORAGE_KEY, V1_STORAGE_KEY, seed, type StateV2 } from "../src/logic/state";
import { FakeStorage, v1State } from "./fakeStorage";

const NOW = 1_762_700_000_000;
const now = () => NOW;

const carried = (): StateV2 => ({
  version: 2,
  lessons: {},
  recall: {},
  solved: v1State().solved as StateV2["solved"],
  shaky: { "two-integer-sum": true },
  reviews: [{ slug: "two-integer-sum", date: "2030-01-04" }],
  lastExport: "2030-01-02",
  start: null,
  videos: {},
  changed: {},
});

describe("carryV1", () => {
  it("copies solved, shaky, reviews and lastExport only", () => {
    expect(carryV1(v1State())).toEqual(carried());
  });

  it("ignores malformed XP, achievement and timer fields", () => {
    const raw = {
      ...v1State(),
      xp: "lots",
      achievements: "broken",
      timer: [1, 2],
      timerStart: "soon",
      sd: null,
      longest: -4,
      early: 7,
      owl: {},
      lastLevel: 99,
    };
    expect(carryV1(raw)).toEqual(carried());
  });

  it("treats a missing solved.p1 or solved.p2 as empty, like v1 did", () => {
    expect(carryV1({ solved: { p1: { "is-anagram": "before" } } })).toEqual({
      ...seed(),
      solved: { p1: { "is-anagram": "before" }, p2: {} },
    });
  });

  it("returns null for a malformed carried field", () => {
    const bad: Record<string, unknown>[] = [
      { solved: { p1: { "is-anagram": "2026-02-30" }, p2: {} } },
      { solved: { p1: [], p2: {} } },
      { solved: { p1: {}, p2: {} }, shaky: { "is-anagram": 1 } },
      { solved: { p1: {}, p2: {} }, shaky: [] },
      { solved: { p1: {}, p2: {} }, reviews: {} },
      { solved: { p1: {}, p2: {} }, reviews: [{ slug: "is-anagram" }] },
      { solved: { p1: {}, p2: {} }, lastExport: "yesterday" },
    ];
    for (const raw of bad) expect(carryV1({ ...v1State(), ...raw })).toBeNull();
  });

  it("returns null when the value is not a v1 state", () => {
    for (const raw of [null, "x", [], {}, { solved: [] }, { solved: null }]) expect(carryV1(raw)).toBeNull();
    expect(carryV1({ ...v1State(), version: 2 })).toBeNull();
  });
});

describe("firstRun", () => {
  it("carries v1 over and leaves the v1 key untouched", () => {
    const v1raw = JSON.stringify(v1State());
    const st = new FakeStorage({ [V1_STORAGE_KEY]: v1raw });
    expect(firstRun(st)).toEqual(carried());
    expect(st.map.get(V1_STORAGE_KEY)).toBe(v1raw);
  });

  it("seeds when there is no v1 data, v1 is junk, or storage throws", () => {
    expect(firstRun(new FakeStorage())).toEqual(seed());
    expect(firstRun(new FakeStorage({ [V1_STORAGE_KEY]: "{not json" }))).toEqual(seed());
    expect(firstRun(new FakeStorage({ [V1_STORAGE_KEY]: '{"solved":5}' }))).toEqual(seed());
    const throwing = new FakeStorage({ [V1_STORAGE_KEY]: JSON.stringify(v1State()) });
    throwing.failGet = true;
    expect(firstRun(throwing)).toEqual(seed());
    expect(firstRun(null)).toEqual(seed());
  });
});

describe("load", () => {
  it("first run with v1 data: carries it over, saves v2, v1 unchanged", () => {
    const v1raw = JSON.stringify(v1State());
    const st = new FakeStorage({ [V1_STORAGE_KEY]: v1raw });
    const r = load(st, now);
    expect(r).toEqual({ state: carried(), storageOk: true, warning: null });
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(carried());
    expect(st.map.get(V1_STORAGE_KEY)).toBe(v1raw);
  });

  it("first run without v1 data: empty seed, saved", () => {
    const st = new FakeStorage();
    const r = load(st, now);
    expect(r.state).toEqual(seed());
    expect(Object.keys(r.state.solved.p1)).toHaveLength(0);
    expect(st.map.has(STORAGE_KEY)).toBe(true);
  });

  it("returns a valid stored state as is, writing nothing", () => {
    const s = { ...seed(), lessons: { dns: { done: "2026-11-10" } } };
    const raw = JSON.stringify(s);
    const st = new FakeStorage({ [STORAGE_KEY]: raw });
    expect(load(st, now)).toEqual({ state: s, storageOk: true, warning: null });
    expect([...st.map.keys()]).toEqual([STORAGE_KEY]);
    expect(st.map.get(STORAGE_KEY)).toBe(raw);
  });

  it("bad top level: raw copy under -corrupt-, then firstRun (v1 carried again)", () => {
    const v1raw = JSON.stringify(v1State());
    for (const raw of ["{oops", '{"version":3}', '{"version":2}', "null"]) {
      const st = new FakeStorage({ [STORAGE_KEY]: raw, [V1_STORAGE_KEY]: v1raw });
      const r = load(st, now);
      const key = CORRUPT_PREFIX + NOW;
      expect(st.map.get(key)).toBe(raw);
      expect(r.state).toEqual(carried());
      expect(r.warning).toBe(`Saved progress was unreadable. A copy is kept under ${key}. Starting fresh.`);
      expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(carried());
      expect(st.map.get(V1_STORAGE_KEY)).toBe(v1raw);
    }
  });

  it("partly bad state: keeps the rest, saves it, raw original under -corrupt-", () => {
    const raw = JSON.stringify({
      ...seed(),
      lessons: { a: { at: "removed-section", marks: { q1: "got" } }, b: { done: "2026-02-30" }, c: { done: "2026-11-12" } },
      recall: { "c#q1": { box: 1, due: "2026-11-20" }, "c#q2": { box: 7, due: null } },
    });
    const st = new FakeStorage({ [STORAGE_KEY]: raw });
    const r = load(st, now);
    const key = CORRUPT_PREFIX + NOW;
    expect(st.map.get(key)).toBe(raw);
    expect(r.state.lessons).toEqual({ a: { marks: { q1: "got" } }, c: { done: "2026-11-12" } });
    expect(r.state.recall).toEqual({ "c#q1": { box: 1, due: "2026-11-20" } });
    expect(r.warning).toBe(`3 saved entries were unreadable and were dropped. A copy of the original is kept under ${key}.`);
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(r.state);
  });

  it("says so when the corrupt copy cannot be written", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: "{oops" });
    st.failSet = true;
    const r = load(st, now);
    expect(r.warning).toBe("Saved progress was unreadable. It could not be backed up. Starting fresh.");
    expect(r.storageOk).toBe(false);
    expect(r.state).toEqual(seed());
  });

  it("getItem that always throws: seed, storageOk false, no crash", () => {
    const st = new FakeStorage();
    st.failGet = true;
    expect(load(st, now)).toEqual({ state: seed(), storageOk: false, warning: null, readFailed: true });
    expect(load(null, now)).toEqual({ state: seed(), storageOk: false, warning: null, readFailed: true });
  });
});

describe("createStore: first open sets the Video plan start", () => {
  const noon = () => new Date(2026, 10, 13, 12).getTime(); // local Fri 2026-11-13

  it("a null start becomes today, and is saved", () => {
    const st = new FakeStorage();
    const store = createStore(st, noon);
    expect(store.getSnapshot().state.start).toBe("2026-11-13");
    expect(JSON.parse(st.map.get(STORAGE_KEY)!).start).toBe("2026-11-13");
  });

  it("an old save without start gets today; a set start is kept", () => {
    const old = JSON.stringify({ ...seed(), start: undefined, videos: undefined });
    expect(createStore(new FakeStorage({ [STORAGE_KEY]: old }), noon).getSnapshot().state.start).toBe("2026-11-13");
    const set = JSON.stringify({ ...seed(), start: "2026-11-01" });
    expect(createStore(new FakeStorage({ [STORAGE_KEY]: set }), noon).getSnapshot().state.start).toBe("2026-11-01");
  });

  it("Reset and an old backup without start restart the plan today, not null", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify({ ...seed(), start: "2026-11-01" }) });
    const store = createStore(st, noon);
    store.reset();
    expect(store.getSnapshot().state.start).toBe("2026-11-13");
    store.update((s) => ({ ...s, start: "2026-11-01" }));
    store.applyImport({ ok: true, kind: "v2", state: seed(), dropped: 0, confirm: "" });
    expect(store.getSnapshot().state.start).toBe("2026-11-13");
    expect(JSON.parse(st.map.get(STORAGE_KEY)!).start).toBe("2026-11-13");
  });

  it("unreadable storage: start is set in memory, nothing is written", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify({ ...seed(), lastExport: "2026-11-01" }) });
    st.failGet = true;
    const store = createStore(st, noon);
    expect(store.getSnapshot().state.start).toBe("2026-11-13");
    expect(JSON.parse(st.map.get(STORAGE_KEY)!).start).toBeNull();
  });
});

describe("storage event (several tabs)", () => {
  const storageEvent = (key: string | null, newValue: string | null) =>
    Object.assign(new Event("storage"), { key, newValue });

  it("replaces state on a valid interview-quest-v2 event; ignores invalid, null and other keys", () => {
    const st = new FakeStorage();
    const store = createStore(st, now);
    const target = new EventTarget();
    const stop = store.listen(target);
    let renders = 0;
    store.subscribe(() => renders++);

    expect(store.getSnapshot().external).toBe(0);
    const other = { ...seed(), lessons: { dns: { done: "2026-11-10" } } };
    target.dispatchEvent(storageEvent(STORAGE_KEY, JSON.stringify(other)));
    expect(store.getSnapshot().state).toEqual(other);
    expect(store.getSnapshot().external).toBe(1); // Rewards rebaselines on this (#57)
    expect(renders).toBe(1);

    for (const ev of [
      storageEvent(STORAGE_KEY, "{junk"),
      storageEvent(STORAGE_KEY, '{"version":2}'),
      storageEvent(STORAGE_KEY, null),
      storageEvent("something-else", JSON.stringify(seed())),
      storageEvent(null, null), // localStorage.clear() in another tab
    ]) {
      target.dispatchEvent(ev);
    }
    expect(store.getSnapshot().state).toEqual(other);
    expect(store.getSnapshot().external).toBe(1); // ignored events do not count
    expect(renders).toBe(1);

    stop();
    target.dispatchEvent(storageEvent(STORAGE_KEY, JSON.stringify(seed())));
    expect(store.getSnapshot().state).toEqual(other);
  });

  it("saves on every change", () => {
    const st = new FakeStorage();
    const store = createStore(st, now);
    store.update((s) => ({ ...s, shaky: { "is-anagram": true } }));
    expect(JSON.parse(st.map.get(STORAGE_KEY)!).shaky).toEqual({ "is-anagram": true });
    st.failSet = true;
    store.update((s) => ({ ...s, shaky: {} }));
    expect(store.getSnapshot().storageOk).toBe(false);
    expect(store.getSnapshot().state.shaky).toEqual({}); // kept in memory
    expect(store.getSnapshot().external).toBe(0); // this tab's own writes are not external
  });
});
