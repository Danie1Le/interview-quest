// Change times are recorded by the store and the Board save, so callers never have to.
import { describe, expect, it } from "vitest";
import { createStore } from "../src/logic/store";
import { CONFIRM_V2, exportFile, parseImport } from "../src/logic/backup";
import { STORAGE_KEY, seed, type StateV2 } from "../src/logic/state";
import { BOARDS_KEY, loadBoards, type Shape } from "../src/logic/whiteboard";
import { mergeSync } from "../src/logic/sync";
import { markSolvedBefore, setSolved, setShaky } from "../src/logic/neetcode-list";
import { markReviewed, reviewedNotShaky } from "../src/logic/neetcode";
import { tick, untick } from "../src/logic/videoPlan";
import { SLUGS } from "../src/data/neetcode";
import { addDays } from "../src/logic/dates";
import { FakeStorage, v1State } from "./fakeStorage";

const STEP = "how-to-prepare";
const SLUG = "two-integer-sum";
const box: Shape = { id: "a", kind: "rect", x: 10, y: 20, w: 100, h: 50 };

/** A store over fresh storage holding `state`, with a clock the test moves. */
function setup(state: Partial<StateV2> = {}, boards: Record<string, Shape[]> = {}) {
  const clock = { now: 1000 };
  const st = new FakeStorage({
    [STORAGE_KEY]: JSON.stringify({ ...seed(), start: "2026-11-02", ...state }),
    [BOARDS_KEY]: JSON.stringify(boards),
  });
  const store = createStore(st, () => clock.now);
  const changed = () => store.getSnapshot().state.changed;
  const saved = () => JSON.parse(st.map.get(STORAGE_KEY)!).changed;
  return { clock, st, store, changed, saved };
}

describe("the store records a change time for every kind of change", () => {
  it("each change and each removal gets the time it happened, and is saved", () => {
    const { clock, store, changed, saved } = setup();
    const at = (ms: number, fn: (s: StateV2) => StateV2) => {
      clock.now = ms;
      store.update(fn);
    };
    at(10_000, (s) => tick(s, STEP, "2026-11-03"));
    at(10_001, (s) => setSolved(s, "p1", SLUG, true, "2026-11-03"));
    at(10_002, (s) => setSolved(s, "p2", SLUG, true, "2026-11-03"));
    at(10_003, (s) => setShaky(s, SLUG, true));
    at(10_004, (s) => markReviewed(s, SLUG, "2026-11-04"));
    at(10_005, (s) => ({ ...s, lessons: { dns: { at: "picture" } } }));
    at(10_006, (s) => ({ ...s, recall: { "dns#ttl": { box: 0, due: "2026-11-05" } } }));
    at(10_007, (s) => ({ ...s, start: "2026-11-09" }));
    expect(changed()).toEqual({
      [`videos/${STEP}`]: 10_000,
      [`solved.p1/${SLUG}`]: 10_001,
      [`solved.p2/${SLUG}`]: 10_002,
      [`shaky/${SLUG}`]: 10_003,
      [`reviews/${SLUG}/2026-11-04`]: 10_004,
      "lessons/dns": 10_005,
      "recall/dns#ttl": 10_006,
      start: 10_007,
    });

    at(20_000, (s) => untick(s, STEP));
    at(20_001, (s) => setSolved(s, "p1", SLUG, false, "2026-11-06"));
    at(20_002, (s) => setSolved(s, "p2", SLUG, false, "2026-11-06"));
    at(20_003, (s) => setShaky(s, SLUG, false));
    at(20_004, (s) => ({ ...s, lessons: {} }));
    at(20_005, (s) => ({ ...s, recall: {} }));
    expect(changed()).toMatchObject({
      [`videos/${STEP}`]: 20_000,
      [`solved.p1/${SLUG}`]: 20_001,
      [`solved.p2/${SLUG}`]: 20_002,
      [`shaky/${SLUG}`]: 20_003,
      "lessons/dns": 20_004,
      "recall/dns#ttl": 20_005,
    });
    expect(saved()).toEqual(changed());
  });

  it("the Shaky toggle on a review row stamps the Shaky removal and the review, and both survive a merge with an older device", () => {
    const { clock, store, changed } = setup({ shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: 100 } });
    const olderDevice = JSON.parse(JSON.stringify(store.syncData().state));
    clock.now = 9_000;
    store.update((s) => reviewedNotShaky(s, SLUG, "2026-11-04"));
    expect(changed()).toEqual({ [`shaky/${SLUG}`]: 9_000, [`reviews/${SLUG}/2026-11-04`]: 9_000 });
    const merged = mergeSync(store.syncData(), olderDevice, clock.now)!.state;
    expect(merged.shaky).toEqual({});
    expect(merged.reviews).toEqual([{ slug: SLUG, date: "2026-11-04" }]);
  });

  it("an entry whose value did not change keeps its time", () => {
    const { clock, store, changed } = setup({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 500 } });
    clock.now = 9_000;
    store.update((s) => ({ ...s, shaky: { [SLUG]: true } }));
    expect(changed()).toEqual({ [`videos/${STEP}`]: 500, [`shaky/${SLUG}`]: 9_000 });
  });

  it("Export records lastExport, and the file carries that time", () => {
    const { clock, store, changed } = setup();
    clock.now = 7_000;
    const file = store.exportNow("2026-11-18");
    expect(changed()).toEqual({ lastExport: 7_000 });
    expect(JSON.parse(file.text).changed).toEqual({ lastExport: 7_000 });
  });

  it("saving a Board records it, and an emptied Board records the removal", () => {
    const { clock, st, store, changed } = setup();
    clock.now = 3_000;
    expect(store.saveBoard("free", [box])).toBe(true);
    expect(loadBoards(st)).toEqual({ free: [box] });
    expect(changed()).toEqual({ "boards/free": 3_000 });
    clock.now = 4_000;
    store.saveBoard("free", []);
    expect(loadBoards(st)).toEqual({});
    expect(changed()).toEqual({ "boards/free": 4_000 });
  });

  it("a Board that could not be saved records nothing", () => {
    const { st, store, changed } = setup();
    st.failSet = true;
    expect(store.saveBoard("free", [box])).toBe(false);
    expect(changed()).toEqual({});
  });

  it("Reset records the removal of every entry and every Board", () => {
    const { clock, store, changed, st } = setup(
      { videos: { [STEP]: "2026-11-03" }, shaky: { [SLUG]: true }, reviews: [{ slug: SLUG, date: "2026-11-04" }] },
      { free: [box] },
    );
    clock.now = new Date(2026, 10, 30, 12).getTime();
    store.reset();
    expect(loadBoards(st)).toEqual({});
    expect(changed()).toEqual({
      [`videos/${STEP}`]: clock.now,
      [`shaky/${SLUG}`]: clock.now,
      [`reviews/${SLUG}/2026-11-04`]: clock.now,
      "boards/free": clock.now,
      start: clock.now, // reset to today
    });
    expect(store.getSnapshot().state.start).toBe("2026-11-30");
  });

  it("a v1 import records the NeetCode entries it changes", () => {
    const { clock, store, changed } = setup();
    clock.now = 6_000;
    const r = parseImport(JSON.stringify(v1State()), store.getSnapshot().state);
    if (!r.ok) throw new Error("v1 import failed");
    store.applyImport(r);
    expect(changed()).toMatchObject({ [`solved.p1/${SLUG}`]: 6_000, [`shaky/${SLUG}`]: 6_000, lastExport: 6_000 });
  });

  it("an Import of solved problems records each Phase entry it sets, and not a kept dated solve", () => {
    const { clock, store, changed } = setup({ solved: { p1: { [SLUG]: "2026-11-03" }, p2: {} } });
    clock.now = 30_000;
    store.update((s) => markSolvedBefore(s, [SLUG, "trapping-rain-water"]));
    expect(changed()).toEqual({
      [`solved.p2/${SLUG}`]: 30_000,
      "solved.p2/trapping-rain-water": 30_000,
    });
  });
  it("the Start date the first open fills in is not a change", () => {
    const st = new FakeStorage();
    const store = createStore(st, () => new Date(2026, 10, 30, 12).getTime());
    expect(store.getSnapshot().state.start).toBe("2026-11-30");
    expect(store.getSnapshot().state.changed).toEqual({});
  });

  it("a state from another tab keeps its own times", () => {
    const { store, changed } = setup();
    const other = { ...seed(), start: "2026-11-02", shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: 42 } };
    const tab = new EventTarget();
    store.listen(tab);
    tab.dispatchEvent(Object.assign(new Event("storage"), { key: STORAGE_KEY, newValue: JSON.stringify(other) }));
    expect(changed()).toEqual({ [`shaky/${SLUG}`]: 42 });
  });

  it("stamping drops removal markers that name no possible entry, and keeps the rest", () => {
    const { clock, store, changed } = setup({ lessons: { "not-a-lesson": {}, dns: {} } }, { free: [box] });
    clock.now = 5_000;
    store.update((s) => ({ ...s, lessons: {} }));
    expect(changed()).toEqual({ "lessons/dns": 5_000 });
  });

  it("a Reset of 1,200 entries holds: merged with a copy that still has them all, none come back", () => {
    const slugs = [...SLUGS];
    const every = <T,>(v: T) => Object.fromEntries(slugs.map((s) => [s, v]));
    const reviews = Array.from({ length: 1200 - 3 * slugs.length }, (_, i) => ({ slug: SLUG, date: addDays("2025-01-01", i) }));
    const { clock, store } = setup({ solved: { p1: every("before" as const), p2: every("before" as const) }, shaky: every(true as const), reviews });
    const otherDevice = JSON.parse(JSON.stringify({ ...store.syncData().state, boards: {} }));
    clock.now = 5_000;
    store.reset();
    expect(Object.keys(store.getSnapshot().state.changed).filter((k) => k !== "start")).toHaveLength(1200);
    let local = store.syncData();
    for (let i = 0; i < 3; i++) local = mergeSync(local, otherDevice, clock.now)!; // every later sync too
    expect(local.state.solved).toEqual({ p1: {}, p2: {} });
    expect(local.state.shaky).toEqual({});
    expect(local.state.reviews).toEqual([]);
  });

  it("no time is recorded later than now, so an Import carrying future times cannot win for good", () => {
    const { clock, store, changed, saved } = setup();
    const future = clock.now + 10 * 365 * 86_400_000;
    const file = exportFile({ ...seed(), start: "2026-11-02", shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: future, "lessons/dns": future } }, "2026-11-18");
    const r = parseImport(file.text, store.getSnapshot().state);
    if (!r.ok) throw new Error("import failed");
    clock.now = 5_000;
    store.applyImport(r);
    expect(changed()).toEqual({ [`shaky/${SLUG}`]: 5_000, "lessons/dns": 5_000, lastExport: 5_000 });
    expect(saved()).toEqual(changed());
    // Another device unflags it later: that change wins.
    const unflag = { ...seed(), start: "2026-11-02", changed: { [`shaky/${SLUG}`]: 9_000 } };
    expect(mergeSync(store.syncData(), unflag, 10_000)!.state.shaky).toEqual({});
  });
});

describe("change times in backups", () => {
  it("Export then Import round-trips the change times", () => {
    const { clock, store } = setup();
    clock.now = 2_000;
    store.update((s) => tick(s, STEP, "2026-11-03"));
    store.saveBoard("free", [box]);
    const file = store.exportNow("2026-11-18");
    const r = parseImport(file.text, seed());
    expect(r).toMatchObject({ ok: true, kind: "v2", dropped: 0 });
    if (!r.ok) return;
    expect(r.state.changed).toEqual({ [`videos/${STEP}`]: 2_000, "boards/free": 2_000, lastExport: 2_000 });

    // Imported over the same progress, nothing changes, so the file's times are kept as they are.
    const before = store.syncData();
    clock.now = 9_000;
    store.applyImport(r);
    expect(store.syncData()).toEqual(before);
  });

  it("an import records what it replaces and removes, and keeps the later time of the rest", () => {
    const { clock, st, store, changed } = setup(
      { shaky: { [SLUG]: true }, lessons: { dns: { at: "picture" } }, changed: { [`shaky/${SLUG}`]: 100, "lessons/dns": 900 } },
      { "bitly-your-turn": [box] },
    );
    const file = exportFile(
      { ...seed(), start: "2026-11-02", videos: { [STEP]: "2026-11-03" }, lessons: { dns: { at: "picture" } }, changed: { "lessons/dns": 300 } },
      "2026-11-18",
      { free: [box] },
    );
    const r = parseImport(file.text, store.getSnapshot().state);
    if (!r.ok) throw new Error("import failed");
    clock.now = 5_000;
    store.applyImport(r);
    expect(changed()).toEqual({
      [`shaky/${SLUG}`]: 5_000, // removed by the import
      [`videos/${STEP}`]: 5_000, // added
      lastExport: 5_000,
      "boards/free": 5_000, // a Board the file brings
      "lessons/dns": 900, // unchanged: the later of the two times
    });
    expect(loadBoards(st)).toEqual({ free: [box], "bitly-your-turn": [box] }); // Boards not in the file stay
  });

  it("a removal by Import sticks when merged with a copy that still has the entry", () => {
    const { clock, store } = setup({ shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: 100 } });
    const otherDevice = store.syncData();
    const r = parseImport(exportFile({ ...seed(), start: "2026-11-02" }, "2026-11-18").text, store.getSnapshot().state);
    if (!r.ok) throw new Error("import failed");
    clock.now = 5_000;
    store.applyImport(r);
    expect(mergeSync(store.syncData(), JSON.parse(JSON.stringify(otherDevice.state)), clock.now)!.state.shaky).toEqual({});
  });

  it("an old backup without change times still imports, with no times", () => {
    const { changed: _c, ...old } = { ...seed(), videos: { [STEP]: "2026-11-03" } };
    const r = parseImport(JSON.stringify(old), seed());
    expect(r).toMatchObject({ ok: true, kind: "v2", dropped: 0, confirm: CONFIRM_V2 });
    if (r.ok) expect(r.state.changed).toEqual({});
  });
});

describe("the store saves a merge as is", () => {
  it("syncData is the local snapshot; applySync saves a merge without restamping it", () => {
    const { clock, st, store, changed } = setup({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 100 } }, { free: [box] });
    const remote = exportFile({ ...seed(), start: "2026-11-02", changed: { [`videos/${STEP}`]: 200, "boards/free": 200 } }, "2026-11-20");
    const merged = mergeSync(store.syncData(), JSON.parse(remote.text), clock.now)!;
    clock.now = 99_999;
    store.applySync(merged);
    expect(store.getSnapshot().state.videos).toEqual({});
    expect(loadBoards(st)).toEqual({});
    expect(changed()).toEqual({ [`videos/${STEP}`]: 200, "boards/free": 200 });
    expect(store.syncData()).toEqual(merged);
  });

  it("each saved merge is signalled (an open Board reloads on it); local saves are not", () => {
    const { st, store } = setup();
    store.update((s) => tick(s, STEP, "2026-11-03"));
    store.saveBoard("free", [box]);
    expect(store.getSnapshot().synced).toBe(0);
    store.applySync({ state: store.getSnapshot().state, boards: { free: [] } });
    expect(store.getSnapshot().synced).toBe(1);
    st.failSet = true;
    expect(store.applySync(store.syncData())).toBe(false);
    expect(store.getSnapshot().synced).toBe(1);
  });
});
