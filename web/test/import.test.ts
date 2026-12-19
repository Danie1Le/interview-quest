import { describe, expect, it } from "vitest";
import {
  CONFIRM_V1,
  CONFIRM_V2,
  IMPORT_FAILED,
  exportFile,
  parseImport,
  safetyCopyKeys,
  writeSafetyCopy,
} from "../src/logic/backup";
import { createStore } from "../src/logic/store";
import { SAFETY_PREFIX, STORAGE_KEY, seed, type StateV2 } from "../src/logic/state";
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
    const next = { ...seed(), lastExport: "2026-11-12", start: "2026-11-12" };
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
    // Reset restarts the plan today; its removals are recorded in `changed` (test/sync-store.test.ts).
    const reset = { ...seed(), start: expect.any(String), changed: expect.any(Object) };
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
    expect(safetyCopyKeys(st)).toEqual([`${SAFETY_PREFIX}import-10000`, `${SAFETY_PREFIX}reset-9000`, `${SAFETY_PREFIX}import-300`]);
  });

  it("best effort: a failed write returns null and the import still applies", () => {
    const st = new FakeStorage();
    const store = createStore(st, () => 1);
    st.failSet = true;
    const next = { ...seed(), lastExport: "2026-11-12", start: "2026-11-12" };
    expect(store.applyImport(v2(next))).toEqual({ safetyCopy: null });
    expect(store.getSnapshot().state).toEqual({ ...next, changed: expect.any(Object) });
    expect(writeSafetyCopy(null, seed(), "reset")).toBeNull();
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
