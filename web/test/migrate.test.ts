import { describe, expect, it } from "vitest";
import { carryV1, firstRun, load } from "../src/logic/migrate";
import { createStore } from "../src/logic/store";
import { parseImport } from "../src/logic/backup";
import { setStart, tick, untick, videoPace } from "../src/logic/videoPlan";
import { CORRUPT_PREFIX, STORAGE_KEY, V1_STORAGE_KEY, seed, type StateV2 } from "../src/logic/state";
import { FakeStorage, V1_SOLVED, v1State } from "./fakeStorage";

const NOW = 1_762_700_000_000;
const now = () => NOW;

const carried = (): StateV2 => ({
  version: 3,
  lessons: {},
  recall: {},
  solved: V1_SOLVED,
  list: "nc250",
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
      solved: { "is-anagram": "before" },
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
    expect(Object.keys(r.state.solved)).toHaveLength(0);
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

describe("createStore: the Start date waits for the first ticked Step", () => {
  const STEP = "how-to-prepare";
  const DAY = 86_400_000;
  const monday = new Date(2026, 10, 9, 12).getTime(); // local Mon 2026-11-09
  /** Open the app on `ms` over `saved`; returns the store and its Start date. */
  const open = (saved: Partial<StateV2> | null, ms = monday) => {
    const st = new FakeStorage(saved ? { [STORAGE_KEY]: JSON.stringify({ ...seed(), ...saved }) } : {});
    const clock = { ms };
    const store = createStore(st, () => clock.ms);
    return { st, store, clock, start: () => store.getSnapshot().state.start, saved: () => JSON.parse(st.map.get(STORAGE_KEY)!) };
  };

  it("a look today and a return ten days later: not behind, and the first tick is Day 1", () => {
    const first = open(null);
    first.store.update((s) => ({ ...s, list: "nc75" })); // used, but no Step ticked
    expect(first.start()).toBeNull();
    const back = open(first.saved(), monday + 10 * DAY);
    expect(videoPace(back.store.getSnapshot().state, "2026-11-19").ahead).toBe(0);
    back.store.update((s) => tick(s, STEP, "2026-11-19"));
    expect(back.saved()).toMatchObject({ start: "2026-11-19", videos: { [STEP]: "2026-11-19" } });
    expect(back.saved().changed.start).toBeUndefined(); // still automatic
    back.clock.ms += 3 * DAY;
    back.store.update((s) => tick(s, "api-design", "2026-11-22"));
    expect(back.start()).toBe("2026-11-19");
  });

  it("a save with the first open's date: dropped with no ticked Step, kept with one", () => {
    expect(open({ start: "2026-11-01" }).start()).toBeNull();
    expect(open({ start: "2026-11-01", videos: { [STEP]: "2026-11-05" } }).start()).toBe("2026-11-01");
  });

  it("a date set by hand is kept, ticked Steps or not", () => {
    const { store, start, saved } = open(null);
    store.update((s) => setStart(s, "2026-11-02", monday)!);
    expect(start()).toBe("2026-11-02");
    store.update((s) => tick(s, STEP, "2026-11-09"));
    store.update((s) => untick(s, STEP));
    expect(start()).toBe("2026-11-02");
    expect(open(saved(), monday + 10 * DAY).start()).toBe("2026-11-02");
  });

  it("unticking the only Step makes an automatic date today again", () => {
    const { store, start } = open(null);
    store.update((s) => tick(s, STEP, "2026-11-09"));
    store.update((s) => untick(s, STEP));
    expect(start()).toBeNull();
  });

  it("Reset goes back to an automatic date, also from one set by hand", () => {
    const { store, start } = open({ start: "2026-11-02", videos: { [STEP]: "2026-11-05" }, changed: { start: 100 } });
    store.reset();
    expect(start()).toBeNull();
    store.update((s) => tick(s, STEP, "2026-11-09"));
    expect(start()).toBe("2026-11-09");
  });

  describe("Import keeps an automatic date automatic", () => {
    const into = (current: Partial<StateV2> | null, file: Partial<StateV2>) => {
      const o = open(current);
      const r = parseImport(JSON.stringify({ ...seed(), ...file }), o.store.getSnapshot().state);
      if (!r.ok) throw new Error("import failed");
      o.store.applyImport(r);
      return { start: o.start(), time: o.saved().changed.start as number | undefined };
    };
    const ticks = { videos: { [STEP]: "2026-11-05" } };

    it.each<[string, Partial<StateV2> | null, Partial<StateV2>, string | null, number | undefined]>([
      ["no ticked Step in the file, into a new browser", null, { start: "2026-11-01" }, null, undefined],
      ["no ticked Step in the file, over ticked Steps here: the removal is timed", { ...ticks, start: "2026-11-03" }, { start: "2026-11-01" }, null, monday],
      ["a ticked Step, into a new browser", null, { ...ticks, start: "2026-11-01" }, "2026-11-01", undefined],
      ["a ticked Step, over another automatic date", { ...ticks, start: "2026-11-03" }, { ...ticks, start: "2026-11-01" }, "2026-11-01", undefined],
      ["a date set by hand in the file stays so", null, { start: "2026-11-01", changed: { start: 100 } }, "2026-11-01", monday],
      ["over a date set by hand here: the file's date wins", { start: "2026-11-02", changed: { start: 100 } }, { ...ticks, start: "2026-11-01" }, "2026-11-01", monday],
    ])("%s", (_name, current, file, start, time) => {
      expect(into(current, file)).toEqual({ start, time });
    });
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
