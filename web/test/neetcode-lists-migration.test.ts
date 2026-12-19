// ADR 0005: the old two-Phase shape converts to one solve per problem, and no device or stale tab loses solves.
import { describe, expect, it } from "vitest";
import { CORRUPT_PREFIX, STORAGE_KEY, isPlainObject, seed, validateV2, type StateV2 } from "../src/logic/state";
import { carryV1 } from "../src/logic/migrate";
import { IMPORT_FAILED, corruptKeys, exportFile, parseImport } from "../src/logic/backup";
import { mergeSync, type SyncData } from "../src/logic/sync";
import { createStore } from "../src/logic/store";
import { setSolved } from "../src/logic/neetcode-list";
import { BOARDS_KEY } from "../src/logic/whiteboard";
import { FakeStorage, V1_SOLVED, v1State } from "./fakeStorage";

const A = "two-integer-sum"; // in every list
const B = "is-anagram";
const C = "duplicate-integer";
const NEW = "concatenation-of-array"; // NeetCode 250 only
const NOW = Date.UTC(2026, 11, 1);

/** A save of the old shape (version 2, `solved.p1` / `solved.p2`), as the old app writes it. */
function oldSave(p1: Record<string, string>, p2: Record<string, string>, changed: Record<string, number> = {}) {
  return { ...seed(), version: 2, solved: { p1, p2 }, list: undefined, changed, start: "2026-11-02" };
}

/**
 * The top-level checks of `validateV2` in the old app (before ADR 0005), verbatim. Anything that fails
 * them is refused whole: not loaded, not imported, and a pull that fails them is never merged or pushed.
 */
function oldAppAccepts(raw: unknown): boolean {
  if (!isPlainObject(raw) || raw.version !== 2 || !isPlainObject(raw.solved)) return false;
  const solved = raw.solved as Record<string, unknown>;
  return isPlainObject(solved.p1) && isPlainObject(solved.p2);
}

describe("an old save converts to one solve per problem", () => {
  it("a problem solved in either Phase stays solved: the earliest dated solve, 'before' only with no date", () => {
    const v = validateV2(
      oldSave(
        { [A]: "2026-11-05", [B]: "before", [C]: "before" },
        { [A]: "2026-11-03", [B]: "2026-11-09", "trapping-rain-water": "2026-11-04" },
      ),
    )!;
    expect(v.dropped).toBe(0);
    expect(v.state.version).toBe(3);
    expect(v.state.list).toBe("nc250");
    expect(v.state.solved).toEqual({ [A]: "2026-11-03", [B]: "2026-11-09", [C]: "before", "trapping-rain-water": "2026-11-04" });
  });

  it("change times: the later time of the Phases that hold it; with neither, the later removal marker", () => {
    const v = validateV2(
      oldSave({ [A]: "2026-11-05" }, {}, {
        [`solved.p1/${A}`]: 100,
        [`solved.p2/${A}`]: 900, // an untick in Phase 2 does not unsolve a problem still ticked in Phase 1
        [`solved.p1/${B}`]: 300, // unticked in both: the later marker carries over
        [`solved.p2/${B}`]: 400,
        "videos/how-to-prepare": 50,
      }),
    )!;
    expect(v.state.solved).toEqual({ [A]: "2026-11-05" });
    expect(v.state.changed).toEqual({ [`solved/${A}`]: 100, [`solved/${B}`]: 400, "videos/how-to-prepare": 50 });
  });

  it("a v1 state converts the same way, with no times", () => {
    expect(carryV1(v1State())!.solved).toEqual(V1_SOLVED);
  });

  it("a new save keeps its list; an unknown list falls back to NeetCode 250 and counts as dropped", () => {
    expect(validateV2({ ...seed(), list: "nc75" })!.state.list).toBe("nc75");
    const v = validateV2({ ...seed(), list: "phase-1" })!;
    expect([v.state.list, v.dropped]).toEqual(["nc250", 1]);
  });


  it("a version 3 save with the two-Phase `solved` shape is refused whole: load, Import and a sync pull", () => {
    const bad = { ...seed(), start: "2026-11-02", solved: { p1: { [A]: "before" }, p2: {} } };
    expect(validateV2(bad)).toBeNull();
    expect(validateV2({ ...bad, solved: { p2: { [A]: "before" } } })).toBeNull();
    expect(parseImport(JSON.stringify(bad), seed())).toEqual({ ok: false, error: IMPORT_FAILED });
    expect(mergeSync({ state: seed(), boards: {} }, { ...bad, boards: {} }, NOW)).toBeNull();
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify(bad) });
    const store = createStore(st, () => NOW);
    expect(store.getSnapshot().warning).toMatch(/^Saved progress was unreadable/);
    expect(st.map.get(`${CORRUPT_PREFIX}${NOW}`)).toBe(JSON.stringify(bad));
  });

  it("a new save must have a `solved` object, and Phase keys in `changed` are not entry keys", () => {
    expect(validateV2({ ...seed(), solved: [] })).toBeNull();
    const v = validateV2({ ...seed(), changed: { [`solved.p1/${A}`]: 5 } })!;
    expect([v.state.changed, v.dropped]).toEqual([{}, 1]);
  });
});

describe("the old app refuses everything the new app writes (so a stale tab cannot overwrite it)", () => {
  it("the stored state, the sync payload and the export file all fail the old top-level checks", () => {
    const state = setSolved(seed(), A, true, "2026-11-05");
    const file = JSON.parse(exportFile(state, "2026-11-06", { free: [] }).text);
    for (const raw of [state, { ...state, boards: {} }, file]) expect(oldAppAccepts(raw)).toBe(false);
    expect(oldAppAccepts(oldSave({}, {}))).toBe(true); // the check itself is the old one
  });
});

describe("Sync across the change (ADR 0005)", () => {
  const snap = (state: Partial<StateV2>): SyncData => ({ state: { ...seed(), start: "2026-11-02", ...state }, boards: {} });

  it("old-shape remote + new local: newer changes win per problem, and the new-only entries stay", () => {
    const local = snap({
      solved: { [A]: "2026-11-05", [B]: "2026-11-06", [NEW]: "2026-11-07" },
      list: "nc75",
      changed: { [`solved/${A}`]: 100, [`solved/${B}`]: 500, [`solved/${NEW}`]: 600, [`solved/${C}`]: 700, list: 650 },
    });
    // A stale old tab pushed this: it unticked A later, still has C from before the local untick, and
    // never knew NEW or the list.
    const remote = oldSave({ [C]: "2026-11-01" }, { [B]: "2026-11-02" }, {
      [`solved.p1/${A}`]: 400,
      [`solved.p2/${A}`]: 300,
      [`solved.p1/${C}`]: 200,
      [`solved.p2/${B}`]: 50,
    });
    const m = mergeSync(local, remote, NOW)!;
    expect(m.state.version).toBe(3);
    expect(m.state.solved).toEqual({ [B]: "2026-11-06", [NEW]: "2026-11-07" });
    expect(m.state.list).toBe("nc75");
    expect(m.state.changed).toMatchObject({ [`solved/${A}`]: 400, [`solved/${C}`]: 700, [`solved/${NEW}`]: 600 });
  });

  it("new remote + old-shape local: a device loading the old shape converts it and merges without loss", () => {
    const st = new FakeStorage({
      [STORAGE_KEY]: JSON.stringify(oldSave({ [A]: "2026-11-05" }, { [B]: "2026-11-06" }, { [`solved.p1/${A}`]: 100, [`solved.p2/${B}`]: 200 })),
      [BOARDS_KEY]: "{}",
    });
    const store = createStore(st, () => NOW);
    expect(store.getSnapshot().state.solved).toEqual({ [A]: "2026-11-05", [B]: "2026-11-06" });
    expect(store.getSnapshot().warning).toBeNull();
    const remote = { ...seed(), start: "2026-11-02", solved: { [NEW]: "2026-11-08", [B]: "2026-11-06" }, list: "nc150", changed: { [`solved/${NEW}`]: 300, [`solved/${B}`]: 200, list: 300 } };
    const m = mergeSync(store.syncData(), remote, NOW)!;
    expect(m.state.solved).toEqual({ [A]: "2026-11-05", [B]: "2026-11-06", [NEW]: "2026-11-08" });
    expect(m.state.list).toBe("nc150");
  });

  it("a stale tab in the same browser saving the old shape is merged in, not taken whole", () => {
    const st = new FakeStorage({ [STORAGE_KEY]: JSON.stringify({ ...seed(), start: "2026-11-02" }), [BOARDS_KEY]: "{}" });
    const clock = { now: 1000 };
    const store = createStore(st, () => clock.now);
    const target = new EventTarget();
    store.listen(target);
    clock.now = 2000;
    store.update((s) => setSolved(s, NEW, true, "2026-11-07")); // only the new app knows this problem
    // The old tab never followed that save. It now ticks A and saves its whole (old-shape) state.
    const stale = oldSave({ [A]: "2026-11-08" }, {}, { [`solved.p1/${A}`]: 3000 });
    const e = Object.assign(new Event("storage"), { key: STORAGE_KEY, newValue: JSON.stringify(stale) });
    target.dispatchEvent(e);
    expect(store.getSnapshot().state.solved).toEqual({ [NEW]: "2026-11-07", [A]: "2026-11-08" });
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toMatchObject({ version: 3, solved: { [NEW]: "2026-11-07", [A]: "2026-11-08" } });
  });
});

describe("an old page that set the new save aside heals on the next new-app load (ADR 0005)", () => {
  /** A new-app save with entries only the new app has (a NeetCode 250-only solve, the picked list). */
  function newAppSave(): string {
    const st = new FakeStorage({ [BOARDS_KEY]: "{}" });
    const clock = { now: 1000 };
    const store = createStore(st, () => clock.now);
    clock.now = 2000;
    store.update((s) => setSolved(s, A, true, "2026-11-05"));
    store.update((s) => setSolved(s, NEW, true, "2026-11-06"));
    store.update((s) => ({ ...s, list: "nc75", shaky: { [A]: true }, videos: { "how-to-prepare": "2026-11-04" } }));
    return st.map.get(STORAGE_KEY)!;
  }

  /** What the old app leaves after loading `v3`: the raw save under a corrupt key, a fresh old-shape seed over it. */
  function oldPageWiped(v3: string, extra: Record<string, string> = {}): FakeStorage {
    return new FakeStorage({
      [`${CORRUPT_PREFIX}5000`]: v3,
      [STORAGE_KEY]: JSON.stringify({ ...oldSave({}, {}), start: "2026-12-01" }),
      [BOARDS_KEY]: "{}",
      ...extra,
    });
  }

  it("every entry of the set-aside save comes back, the list included, and the copy is removed", () => {
    const v3 = newAppSave();
    const st = oldPageWiped(v3);
    const state = createStore(st, () => NOW).getSnapshot().state;
    const before = JSON.parse(v3) as StateV2;
    expect(state.solved).toEqual({ [A]: "2026-11-05", [NEW]: "2026-11-06" });
    expect(state.list).toBe("nc75");
    expect(state.shaky).toEqual(before.shaky);
    expect(state.videos).toEqual(before.videos);
    expect(state.start).toBe(before.start); // the earlier first open wins
    expect(st.map.has(`${CORRUPT_PREFIX}5000`)).toBe(false);
    expect(JSON.parse(st.map.get(STORAGE_KEY)!)).toMatchObject({ version: 3, list: "nc75", solved: state.solved });
  });

  it("a copy that does not read whole is ignored and kept: garbage, or one with dropped entries", () => {
    const partial = JSON.stringify({ ...JSON.parse(newAppSave()), list: "phase-1" });
    const st = oldPageWiped("{not json", { [`${CORRUPT_PREFIX}6000`]: partial });
    const state = createStore(st, () => NOW).getSnapshot().state;
    expect(state.solved).toEqual({});
    expect(state.list).toBe("nc250");
    expect(st.map.get(`${CORRUPT_PREFIX}5000`)).toBe("{not json");
    expect(st.map.get(`${CORRUPT_PREFIX}6000`)).toBe(partial);
  });

  it("only a version 3 copy merges: an untimed old-shape copy stays and brings nothing back", () => {
    const v2 = JSON.stringify(oldSave({ [B]: "2026-11-01" }, {}));
    const st = oldPageWiped(newAppSave(), { [`${CORRUPT_PREFIX}4000`]: v2 });
    const state = createStore(st, () => NOW).getSnapshot().state;
    expect(state.solved).toEqual({ [A]: "2026-11-05", [NEW]: "2026-11-06" });
    expect(st.map.get(`${CORRUPT_PREFIX}4000`)).toBe(v2);
    expect(st.map.has(`${CORRUPT_PREFIX}5000`)).toBe(false);
  });

  it("it runs once: a later load finds no copy and changes nothing", () => {
    const st = oldPageWiped(newAppSave());
    createStore(st, () => NOW);
    const saved = st.map.get(STORAGE_KEY);
    expect(corruptKeys(st)).toEqual([]);
    createStore(st, () => NOW + 1000);
    expect(st.map.get(STORAGE_KEY)).toBe(saved);
  });
});

describe("Backup files across the change", () => {
  it("a v2 file imports, converted", () => {
    const r = parseImport(JSON.stringify(oldSave({ [A]: "2026-11-05" }, { [A]: "2026-11-04", [B]: "before" })), seed());
    expect(r.ok && r.kind === "v2" && r.state.solved).toEqual({ [A]: "2026-11-04", [B]: "before" });
  });

  it("a v1 file imports its NeetCode fields, converted", () => {
    const r = parseImport(JSON.stringify(v1State()), seed());
    expect(r.ok && r.kind === "v1" && r.state.solved["binary-search"]).toBe("2030-01-03");
  });

  it("an exported file imports back unchanged", () => {
    const state = { ...setSolved(seed(), NEW, true, "2026-11-05"), list: "nc150" as const, start: "2026-11-02" };
    const file = exportFile(state, "2026-11-06");
    const r = parseImport(file.text, seed());
    expect(r.ok && r.state).toEqual(file.state);
  });
});
