import { describe, expect, it } from "vitest";
import {
  CONFIRM_V1,
  CONFIRM_V2,
  IMPORT_FAILED,
  SAFETY_KEEP,
  exportFile,
  newestSafetyCopy,
  parseImport,
  safetyCopyKeys,
  writeSafetyCopy,
} from "../src/logic/backup";
import { createStore } from "../src/logic/store";
import { mergeSync } from "../src/logic/sync";
import { tick } from "../src/logic/videoPlan";
import { BOARDS_KEY, loadBoards, type Shape } from "../src/logic/whiteboard";
import { SAFETY_PREFIX, STORAGE_KEY, seed, type StateV2 } from "../src/logic/state";
import { SLUGS } from "../src/data/neetcode";
import { FakeStorage, V1_SOLVED, v1State } from "./fakeStorage";

function current(): StateV2 {
  return {
    ...seed(),
    lessons: { dns: { done: "2026-11-10" }, cdn: { at: "picture", marks: { push: "got" } } },
    recall: { "dns#ttl": { box: 0, due: "2026-11-11" } },
    shaky: { "duplicate-integer": true },
    lastExport: "2026-11-09",
    start: "2026-11-02",
    videos: { "how-to-prepare": "2026-11-02" },
  };
}

const box: Shape = { id: "a", kind: "rect", x: 10, y: 20, w: 100, h: 50 };
const v2 = (state: StateV2) => ({ ok: true as const, kind: "v2" as const, state, dropped: 0, confirm: CONFIRM_V2 });

describe("export", () => {
  it("names the file by date and sets lastExport", () => {
    const f = exportFile(current(), "2026-11-18");
    expect(f.filename).toBe("interview-quest-v2-2026-11-18.json");
    expect(f.state.lastExport).toBe("2026-11-18");
    expect(f.text).toBe(JSON.stringify({ ...current(), lastExport: "2026-11-18" }, null, 2));
  });

  it("store.exportNow saves lastExport", () => {
    const st = new FakeStorage();
    const store = createStore(st);
    const f = store.exportNow("2026-11-18");
    expect(JSON.parse(st.map.get(STORAGE_KEY)!).lastExport).toBe("2026-11-18");
    expect(JSON.parse(f.text)).toEqual(store.getSnapshot().state);
  });
});

describe("parseImport", () => {
  it("v2 file replaces the whole state", () => {
    const file = { ...seed(), lessons: { cdn: { done: "2026-11-12" } }, lastExport: "2026-11-12" };
    const r = parseImport(JSON.stringify(file), current());
    expect(r).toEqual({ ok: true, kind: "v2", state: file, dropped: 0, confirm: CONFIRM_V2 });
  });

  it("Export then Import round-trips start and ticked Steps", () => {
    const f = exportFile(current(), "2026-11-18");
    const r = parseImport(f.text, seed());
    expect(r).toMatchObject({ ok: true, kind: "v2", dropped: 0, state: f.state });
    if (r.ok) expect(r.state).toMatchObject({ start: "2026-11-02", videos: { "how-to-prepare": "2026-11-02" } });
  });

  it("an old v2 backup without the Video plan fields imports as start null and no ticks", () => {
    const { start: _s, videos: _v, ...old } = current();
    const r = parseImport(JSON.stringify(old), seed());
    expect(r).toMatchObject({ ok: true, kind: "v2", dropped: 0, state: { ...old, start: null, videos: {} } });
  });

  it("v1 file keeps the current start and ticked Steps", () => {
    const r = parseImport(JSON.stringify(v1State()), current());
    expect(r).toMatchObject({ ok: true, state: { start: "2026-11-02", videos: { "how-to-prepare": "2026-11-02" } } });
  });

  it("v2 file with a bad entry is salvaged and reports the count", () => {
    const r = parseImport(JSON.stringify({ ...seed(), lessons: { cdn: { done: "2026-02-30" } } }), current());
    expect(r).toMatchObject({ ok: true, kind: "v2", dropped: 1 });
  });

  it("v1 file replaces the NeetCode fields and keeps lessons and recall", () => {
    const r = parseImport(JSON.stringify(v1State()), current());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.kind).toBe("v1");
    expect(r.confirm).toBe(CONFIRM_V1);
    expect(r.state.lessons).toEqual(current().lessons);
    expect(r.state.recall).toEqual(current().recall);
    expect(r.state.solved).toEqual(V1_SOLVED);
    expect(r.state.shaky).toEqual({ "two-integer-sum": true });
    expect(r.state.reviews).toEqual([{ slug: "two-integer-sum", date: "2030-01-04" }]);
    expect(r.state.lastExport).toBe("2030-01-02");
  });

  it("rejects junk with 'Nothing changed'", () => {
    const junk = [
      "",
      "not json",
      "null",
      "[]",
      '"text"',
      "{}",
      '{"version":4,"solved":{}}',
      '{"version":3,"solved":[]}',
      '{"version":2}',
      '{"version":2,"solved":{"p1":[],"p2":{}}}',
      '{"solved":{"p1":{"is-anagram":"2026-02-30"}}}',
    ];
    for (const text of junk) expect(parseImport(text, current())).toEqual({ ok: false, error: IMPORT_FAILED });
    expect(IMPORT_FAILED).toBe("Import failed: not a valid progress file. Nothing changed.");
  });
});

describe("safety copies (spec 7.6)", () => {
  it("Import writes a -before-import- copy of the current state first", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()) });
    let t = 1000;
    const store = createStore(st, () => t);
    t = 2000;
    const next = { ...seed(), lastExport: "2026-11-12" };
    const r = store.applyImport(v2(next));
    expect(r.safetyCopy).toBe(`${SAFETY_PREFIX}import-2000`);
    expect(JSON.parse(st.map.get(r.safetyCopy!)!)).toEqual(current());
    const imported = { ...next, changed: expect.any(Object) }; // times: test/sync-store.test.ts
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(imported);
    expect(store.getSnapshot().state).toEqual(imported);
  });

  it("Reset writes a -before-reset- copy, then seeds (no v1 re-import)", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()), "interview-quest-v1": JSON.stringify(v1State()) });
    const store = createStore(st, () => 5000);
    const r = store.reset();
    expect(r.safetyCopy).toBe(`${SAFETY_PREFIX}reset-5000`);
    expect(JSON.parse(st.map.get(r.safetyCopy!)!)).toEqual(current());
    // Its removals are recorded in `changed` (test/sync-store.test.ts).
    const reset = { ...seed(), changed: expect.any(Object) };
    expect(store.getSnapshot().state).toEqual(reset);
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(reset);
  });

  it("keeps only the newest 3 -before- keys, across Import and Reset; -corrupt- keys untouched", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()), "interview-quest-v2-corrupt-1": "x" });
    let t = 100;
    const store = createStore(st, () => t);
    for (const step of ["import", "reset", "import", "reset", "import"] as const) {
      t += 100;
      if (step === "import") store.applyImport(v2(seed()));
      else store.reset();
    }
    expect(safetyCopyKeys(st)).toEqual([
      `${SAFETY_PREFIX}import-600`,
      `${SAFETY_PREFIX}reset-500`,
      `${SAFETY_PREFIX}import-400`,
    ]);
    expect(st.keys(SAFETY_PREFIX)).toHaveLength(3);
    expect(st.map.get("interview-quest-v2-corrupt-1")).toBe("x");
  });

  it("newest means largest epoch ms, not insertion or name order", () => {
    const st = new FakeStorage({
      [`${SAFETY_PREFIX}reset-9000`]: "{}",
      [`${SAFETY_PREFIX}import-200`]: "{}",
      [`${SAFETY_PREFIX}import-10000`]: "{}",
    });
    writeSafetyCopy(st, seed(), "import", () => 300);
    expect(safetyCopyKeys(st)).toEqual([`${SAFETY_PREFIX}import-300-10001`, `${SAFETY_PREFIX}import-10000`, `${SAFETY_PREFIX}reset-9000`]);
  });

  it("copies from a clock that was ahead: a new one is still the newest, is kept, and has its own date", () => {
    const at = (year: number) => new Date(year, 10, 16, 12).getTime();
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()) });
    for (const i of [0, 1, 2]) st.map.set(`${SAFETY_PREFIX}import-${at(2027) + i}`, "{}");
    const store = createStore(st, () => at(2026));
    for (let i = 0; i < 2; i++) {
      const { safetyCopy } = store.reset(); // twice at the same time
      expect(st.map.has(safetyCopy!)).toBe(true);
      expect(newestSafetyCopy(st)).toMatchObject({ key: safetyCopy, day: "2026-11-16" });
    }
    expect(safetyCopyKeys(st)).toHaveLength(3);
  });

  it("Reset changes nothing when no safety copy can be kept, unless told to go on without one", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()) });
    const store = createStore(st, () => 1000);
    store.saveBoard("free", [box]);
    const [before, stored] = [store.getSnapshot(), new Map(st.map)];
    st.failSet = true;
    expect(store.reset()).toEqual({ safetyCopy: null });
    expect(store.getSnapshot()).toBe(before);
    expect(st.map).toEqual(stored);
    expect(store.reset(true)).toEqual({ safetyCopy: null });
    expect(store.getSnapshot().state).toEqual({ ...seed(), changed: expect.any(Object) });
    expect(loadBoards(st)).toEqual({});
  });

  it("Reset told to go on without a copy writes none, even with room", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()) });
    expect(createStore(st, () => 1000).reset(true)).toEqual({ safetyCopy: null });
    expect(safetyCopyKeys(st)).toEqual([]);
  });

  it("a failed write returns null", () => {
    expect(writeSafetyCopy(null, seed(), "reset")).toBeNull();
  });
});

describe("Import with full storage (spec 7.6)", () => {
  const other: Shape = { ...box, id: "b", x: 500 };
  const FILES = {
    "a v2 file with drawings": JSON.stringify({ ...seed(), lastExport: "2026-11-12", boards: { free: [other], "yelp-redo": [other] } }),
    "a v2 file without drawings": JSON.stringify({ ...seed(), lastExport: "2026-11-12" }),
    "a v1 file": JSON.stringify(v1State()),
  };
  type File = keyof typeof FILES;

  /** A store over `current()` with these stored Boards and more safety copies than are kept, and a file to import. */
  function setup(file: File, boards: string | null = JSON.stringify({ free: [box] })) {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()) });
    if (boards !== null) st.map.set(BOARDS_KEY, boards);
    for (let n = 1; n <= SAFETY_KEEP + 1; n++) st.map.set(`${SAFETY_PREFIX}import-${n}`, "{}");
    const store = createStore(st, () => 1000);
    const result = parseImport(FILES[file], store.getSnapshot().state);
    if (!result.ok) throw new Error("not a valid file");
    let told = 0;
    store.subscribe(() => told++); // Sync listens the same way
    const [snapshot, sync, stored] = [store.getSnapshot(), store.syncData(), new Map(st.map)];
    const expectUntouched = () => {
      expect(store.getSnapshot()).toBe(snapshot);
      expect(store.syncData()).toEqual(sync);
      expect(st.map).toEqual(stored);
      expect(told).toBe(0);
    };
    /** Writes fail for the keys that `full` picks, and past `limit` characters in all. `peak`: the most held so far. */
    const storage = { full: (_key: string) => false, limit: Infinity, peak: 0, written: [] as string[] };
    const setItem = st.setItem.bind(st);
    st.setItem = (k, v) => {
      const total = [...new Map(st.map).set(k, v)].reduce((sum, [key, value]) => sum + key.length + value.length, 0);
      if (storage.full(k) || total > storage.limit) throw new Error("QuotaExceededError");
      setItem(k, v);
      storage.peak = Math.max(storage.peak, total);
      storage.written.push(k);
    };
    return { st, storage, store, result, expectUntouched };
  }

  it.each(Object.keys(FILES) as File[])("%s: no safety copy, so nothing changes unless told to go on without one", (file) => {
    const { st, storage, store, result, expectUntouched } = setup(file);
    storage.full = (k) => k.startsWith(SAFETY_PREFIX);
    expect(store.applyImport(result)).toEqual({ safetyCopy: null });
    expectUntouched();
    expect(store.applyImport(result, true)).toEqual({ safetyCopy: null });
    expect(store.getSnapshot().state.lastExport).toBe(result.state.lastExport);
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(store.getSnapshot().state);
    expect(loadBoards(st).free).toEqual(file === "a v2 file with drawings" ? [other] : [box]);
  });

  it.each<[string, File, string, string | null | undefined]>([
    ["the progress of a v2 file with drawings", "a v2 file with drawings", STORAGE_KEY, undefined],
    ["the progress of a v2 file with drawings, with none saved here", "a v2 file with drawings", STORAGE_KEY, null],
    ["the progress of a v2 file with drawings, over unreadable ones", "a v2 file with drawings", STORAGE_KEY, "{junk"],
    ["the drawings of a v2 file", "a v2 file with drawings", BOARDS_KEY, undefined],
    ["the progress of a v2 file without drawings", "a v2 file without drawings", STORAGE_KEY, undefined],
    ["the progress of a v1 file", "a v1 file", STORAGE_KEY, undefined],
  ])("%s cannot be saved: all of it is undone, with a safety copy or without", (_what, file, key, boards) => {
    const { st, storage, store, result, expectUntouched } = setup(file, boards);
    storage.full = (k) => k === key;
    expect(store.applyImport(result)).toEqual({ safetyCopy: null }); // the copy may have taken the room: ask
    expectUntouched();
    expect(store.applyImport(result, true)).toEqual({ safetyCopy: null, refused: true });
    expectUntouched();
    storage.full = () => false;
    expect(store.applyImport(result).safetyCopy).toBe(`${SAFETY_PREFIX}import-1000`);
    expect(store.getSnapshot().state.lastExport).toBe(result.state.lastExport);
    expect(safetyCopyKeys(st)).toHaveLength(SAFETY_KEEP);
  });

  it("an import that fits only without a safety copy changes nothing at first, and applies when told to go on", () => {
    const big = JSON.stringify({ ...seed(), solved: Object.fromEntries([...SLUGS].map((s) => [s, "2026-11-05"])), boards: { free: [other] } });
    const open = () => {
      const s = setup("a v2 file with drawings");
      const result = parseImport(big, s.store.getSnapshot().state);
      if (!result.ok) throw new Error("not a valid file");
      return { ...s, result };
    };
    const roomy = open();
    roomy.store.applyImport(roomy.result, true);

    const { st, storage, store, result, expectUntouched } = open();
    storage.limit = roomy.storage.peak; // what the import needs by itself
    expect(store.applyImport(result)).toEqual({ safetyCopy: null });
    expect(storage.written).toContain(`${SAFETY_PREFIX}import-1000`); // the copy did fit
    expectUntouched();
    expect(store.applyImport(result, true)).toEqual({ safetyCopy: null });
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(store.getSnapshot().state);
    expect(Object.keys(store.getSnapshot().state.solved)).toHaveLength(SLUGS.size);
    expect(loadBoards(st).free).toEqual([other]);
  });

  it.each<[string, () => FakeStorage | null]>([
    ["off", () => null],
    ["unreadable", () => Object.assign(new FakeStorage(), { failGet: true })],
  ])("with storage %s the import is refused at once: there is nothing to ask", (_what, storage) => {
    const store = createStore(storage(), () => 1000);
    const before = store.getSnapshot();
    expect(store.applyImport(v2(current()))).toEqual({ safetyCopy: null, refused: true });
    expect(store.getSnapshot()).toBe(before);
  });
});

describe("restoring the newest safety copy (spec 7.6)", () => {
  /** A store over `current()`, with a clock that moves on 100 ms per reading. */
  function setup() {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()) });
    let t = 1000;
    const store = createStore(st, () => (t += 100));
    const state = () => store.getSnapshot().state;
    const copy = () => newestSafetyCopy(st)!;
    return { st, store, state, copy };
  }
  /** A state without its change times, which every replacement stamps. */
  const plain = ({ changed: _c, ...s }: StateV2) => s;

  it("after a Reset it brings the progress back; restoring again returns to what was there", () => {
    const { st, store, state, copy } = setup();
    store.reset();
    const afterReset = plain(state());
    expect(store.restore(copy()).safetyCopy).toContain(`${SAFETY_PREFIX}restore-`);
    expect(plain(state())).toEqual(plain(current()));
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(state());
    store.restore(copy());
    expect(plain(state())).toEqual(afterReset);
  });

  it("keeps a copy of what it replaces, and pushes no older copy out", () => {
    const { st, store, state, copy } = setup();
    for (const list of ["nc75", "nc150"] as const) {
      store.applyImport(v2({ ...current(), list }));
    }
    store.reset();
    const [, middle, oldest] = safetyCopyKeys(st);
    for (let i = 0; i < 4; i++) {
      const replaced = state();
      const { safetyCopy } = store.restore(copy());
      expect(JSON.parse(st.map.get(safetyCopy!)!)).toEqual(replaced);
      expect(safetyCopyKeys(st)).toEqual([safetyCopy, middle, oldest]);
    }
  });

  it("changes nothing when the current progress cannot be kept", () => {
    const { st, store, state, copy } = setup();
    store.reset();
    store.update((s) => ({ ...s, shaky: { "is-anagram": true } }));
    const [before, stored, c] = [state(), new Map(st.map), copy()];
    st.failSet = true;
    expect(store.restore(c)).toEqual({ safetyCopy: null });
    expect(state()).toBe(before);
    expect(st.map).toEqual(stored);
  });

  it("is undone when the restored state cannot be saved, and the same copy is still offered", () => {
    const { st, store, copy } = setup();
    store.reset();
    for (const n of [901, 902, 903, 904]) st.map.set(`${SAFETY_PREFIX}import-${n}`, "{}"); // not pruned either
    const c = copy();
    const [before, stored] = [store.getSnapshot(), new Map(st.map)];
    let told = 0;
    store.subscribe(() => told++);
    const setItem = st.setItem.bind(st);
    st.setItem = (k, v) => {
      if (k === STORAGE_KEY) throw new Error("QuotaExceededError");
      setItem(k, v);
    };
    expect(store.restore(c)).toEqual({ safetyCopy: null });
    expect(store.getSnapshot()).toBe(before);
    expect(st.map).toEqual(stored);
    expect(copy()).toEqual(c);
    expect(told).toBe(0);
  });

  it("a copy with an invalid entry restores the rest and stays; an unreadable one is not offered", () => {
    const { st, store, state } = setup();
    const key = `${SAFETY_PREFIX}reset-900`;
    st.map.set(key, JSON.stringify({ ...current(), videos: { "how-to-prepare": "2026-11-02", "api-design": 5 } }));
    const c = newestSafetyCopy(st)!;
    expect(c).toMatchObject({ key, dropped: 1 });
    store.restore(c);
    expect(state().videos).toEqual({ "how-to-prepare": "2026-11-02" });
    expect(st.map.has(key)).toBe(true);

    for (const bad of ["{junk", "{}", '{"version":9,"solved":{}}']) {
      expect(newestSafetyCopy(new FakeStorage({ [key]: bad }))).toBeNull();
    }
    expect(newestSafetyCopy(new FakeStorage())).toBeNull();
    expect(newestSafetyCopy(null)).toBeNull();
  });

  it("leaves the drawings saved now alone", () => {
    const { st, store, copy } = setup();
    store.reset();
    store.saveBoard("free", [box]);
    store.restore(copy());
    expect(loadBoards(st)).toEqual({ free: [box] });
  });

  it("an old copy with no ticked Step: its first open's date does not become set by hand", () => {
    const old = JSON.stringify({ ...seed(), start: "2026-11-01", shaky: { "is-anagram": true } });
    const st = new FakeStorage({ [`${SAFETY_PREFIX}import-900`]: old });
    const store = createStore(st, () => 1000);
    store.restore(newestSafetyCopy(st)!);
    expect(store.getSnapshot().state).toMatchObject({ start: null, shaky: { "is-anagram": true } });
    store.update((s) => tick(s, "how-to-prepare", "2026-11-20"));
    expect(store.getSnapshot().state.start).toBe("2026-11-20");
    expect(store.getSnapshot().state.changed.start).toBeUndefined();
  });

  it("a copy with ticked Steps brings its automatic date back over another one, still automatic", () => {
    const { st, store, state } = setup(); // an automatic 2026-11-02
    st.map.set(`${SAFETY_PREFIX}import-900`, JSON.stringify({ ...current(), start: "2026-11-05" }));
    store.restore(newestSafetyCopy(st)!);
    expect(state().start).toBe("2026-11-05");
    expect(state().changed.start).toBeUndefined();
  });

  it("sticks through Sync: another device that still has the Reset takes the restored progress", () => {
    const { store, state, copy } = setup();
    store.reset();
    const otherDevice = JSON.parse(JSON.stringify({ ...store.syncData().state, boards: {} }));
    store.restore(copy());
    const merged = mergeSync(store.syncData(), otherDevice, 10_000)!.state;
    expect(merged).toEqual(state());
  });
});

describe("applyImport v1 merges at apply time", () => {
  it("keeps lessons and recall changed between parse and apply", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(current()) });
    const store = createStore(st, () => 1);
    const r = parseImport(JSON.stringify(v1State()), store.getSnapshot().state);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    store.update((s) => ({
      ...s,
      lessons: { ...s.lessons, tls: { done: "2026-11-13" } },
      recall: { ...s.recall, "tls#a": { box: 1, due: "2026-11-14" } },
    }));
    store.applyImport(r);
    const s = store.getSnapshot().state;
    expect(s.lessons.tls).toEqual({ done: "2026-11-13" });
    expect(s.recall["tls#a"]).toEqual({ box: 1, due: "2026-11-14" });
    expect(s.solved).toEqual(V1_SOLVED);
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toEqual(s);
  });
});

describe("failed initial read", () => {
  it("never overwrites the stored value", () => {
    const stored = JSON.stringify(current());
    const st = new FakeStorage({ [STORAGE_KEY]: stored });
    st.failGet = true;
    const store = createStore(st);
    st.failGet = false;
    store.update((s) => ({ ...s, lastExport: "2026-12-01" }));
    expect(st.map.get(STORAGE_KEY)).toBe(stored);
    expect(store.getSnapshot().storageOk).toBe(false);
    expect(store.getSnapshot().state.lastExport).toBe("2026-12-01");
  });
});
