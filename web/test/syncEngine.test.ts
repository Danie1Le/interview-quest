// The sync engine against a fake client: the order of pull, merge, save and push, the debounce,
// offline and errors. The store is the real one over fake storage.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "../src/logic/store";
import { newestSafetyCopy } from "../src/logic/backup";
import { SAFETY_PREFIX, STORAGE_KEY, seed, type StateV2 } from "../src/logic/state";
import { BOARDS_KEY } from "../src/logic/whiteboard";
import { tick } from "../src/logic/videoPlan";
import { MAX_SYNC_BYTES, PUSH_DELAY_MS, STATUS_TEXT, startSync, syncSize, type SyncClient, type SyncEngine } from "../src/logic/syncEngine";
import { FakeStorage } from "./fakeStorage";

const STEP = "how-to-prepare";
const SLUG = "two-integer-sum";
const NOW = new Date(2026, 10, 30, 12).getTime();

/** A local change: mark a problem shaky. */
const shake = (slug: string) => (s: StateV2) => ({ ...s, shaky: { ...s.shaky, [slug]: true as const } });

/** The sync service in memory. `log` records each call; `fail` makes every call throw. */
class FakeClient implements SyncClient {
  row: unknown = null;
  log: string[] = [];
  fail = false;
  /** When set, `pull` waits for this before answering. */
  gate: Promise<void> | null = null;
  async pull() {
    this.log.push("pull");
    await this.gate;
    if (this.fail) throw new Error("network");
    return this.row === null ? null : JSON.parse(JSON.stringify(this.row));
  }
  async push(data: unknown) {
    this.log.push("push");
    if (this.fail) throw new Error("network");
    this.row = JSON.parse(JSON.stringify(data));
  }
  async deleteAccount() {
    this.log.push("delete");
    this.row = null;
  }
}

/** A row as another device would have pushed it. */
const row = (patch: Partial<StateV2> = {}, boards = {}) => ({ ...seed(), ...patch, boards });

function setup(state: Partial<StateV2> | null = {}) {
  const st = new FakeStorage(
    state === null ? {} : { [STORAGE_KEY]: JSON.stringify({ ...seed(), ...state }), [BOARDS_KEY]: "{}" },
  );
  const store = createStore(st, () => Date.now());
  const client = new FakeClient();
  const events = new EventTarget();
  const net = { online: true };
  store.subscribe(() => client.log.push("save"));
  const start = () => startSync(store, client, { online: () => net.online, events });
  return { st, store, client, events, net, start };
}

/** Let every pending request and timer finish. */
const settle = () => vi.runAllTimersAsync();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe("sync engine: pull, merge, save, push", () => {
  it("on start it pulls, merges, saves the merge locally, then pushes it", async () => {
    const { store, client, start } = setup({ shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: 100 } });
    client.row = row({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 200 } });
    const engine = start();
    await settle();
    expect(client.log).toEqual(["pull", "save", "push"]);
    expect(store.getSnapshot().state.shaky).toEqual({ [SLUG]: true });
    expect(store.getSnapshot().state.videos).toEqual({ [STEP]: "2026-11-03" });
    expect(client.row).toMatchObject({ shaky: { [SLUG]: true }, videos: { [STEP]: "2026-11-03" }, boards: {} });
    expect(engine.status()).toBe("synced");
  });

  it("a Restore that could not be saved is never pushed", async () => {
    const { st, store, client, events, start } = setup({ shaky: { [SLUG]: true } });
    start();
    await settle();
    const pushed = client.row;
    client.log = [];
    st.map.set(`${SAFETY_PREFIX}import-900`, JSON.stringify({ ...seed(), shaky: { "is-anagram": true } }));
    const setItem = st.setItem.bind(st);
    let fail = true;
    st.setItem = (k, v) => {
      if (k === STORAGE_KEY && fail) {
        fail = false; // the next save works again
        throw new Error("QuotaExceededError");
      }
      setItem(k, v);
    };
    store.restore(newestSafetyCopy(st)!);
    expect(fail).toBe(false);
    await settle();
    expect(client.log).toEqual([]);
    events.dispatchEvent(new Event("focus"));
    await settle();
    expect(client.row).toEqual(pushed);
  });

  it("with nothing stored yet it pushes the local copy", async () => {
    const { client, start } = setup({ shaky: { [SLUG]: true } });
    start();
    await settle();
    expect(client.log).toEqual(["pull", "push"]);
    expect(client.row).toMatchObject({ version: 3, shaky: { [SLUG]: true }, boards: {} });
  });

  it("a newly opened browser takes the real Start date, whether it was set by hand or by the first ticked Step", async () => {
    for (const patch of [{ videos: { [STEP]: "2026-11-02" } }, { changed: { start: 100 } }] as Partial<StateV2>[]) {
      const { store, client, start } = setup(null);
      expect(store.getSnapshot().state.start).toBeNull();
      client.row = row({ start: "2026-11-02", ...patch });
      start();
      await settle();
      expect(store.getSnapshot().state.start).toBe("2026-11-02");
      expect(client.row).toMatchObject({ start: "2026-11-02" });
    }
  });

  it("an old stored copy with the first open's Start date and no ticked Step: the first tick here is Day 1", async () => {
    const { store, client, start } = setup(null);
    client.row = row({ start: "2026-11-02" });
    start();
    await settle();
    expect(store.getSnapshot().state.start).toBeNull();
    expect(client.row).toMatchObject({ start: null });
    store.update((s) => tick(s, STEP, "2026-11-30"));
    await settle();
    expect(store.getSnapshot().state.start).toBe("2026-11-30");
    expect(client.row).toMatchObject({ start: "2026-11-30" });
  });

  it("the status is Syncing… while a sync runs, then Synced", async () => {
    const { client, start } = setup();
    let open!: () => void;
    client.gate = new Promise((r) => (open = r));
    const engine = start();
    const seen: string[] = [];
    engine.subscribe(() => seen.push(engine.status()));
    expect(engine.status()).toBe("syncing");
    open();
    await settle();
    expect(seen).toEqual(["synced"]);
  });
});

describe("sync engine: after local changes", () => {
  it("syncs once, about 2 s after the last change", async () => {
    const { store, client, start } = setup();
    start();
    await settle();
    client.log = [];
    store.update(shake(SLUG));
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS - 500);
    store.update(shake("duplicate-integer"));
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS - 1);
    expect(client.log).toEqual(["save", "save"]);
    await vi.advanceTimersByTimeAsync(1);
    await settle();
    expect(client.log).toEqual(["save", "save", "pull", "save", "push"]);
    expect(client.row).toMatchObject({ shaky: { [SLUG]: true, "duplicate-integer": true } });
  });

  it("a change made while a sync runs is synced after it", async () => {
    const { store, client, start } = setup();
    let open!: () => void;
    client.gate = new Promise((r) => (open = r));
    start();
    store.update(shake(SLUG));
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS); // the debounce fires mid-sync
    client.gate = null;
    open();
    await settle();
    expect(client.log.filter((c) => c === "pull")).toHaveLength(2);
    expect(client.row).toMatchObject({ shaky: { [SLUG]: true } });
  });

  it("a change another tab saved is left to that tab", async () => {
    const { client, events: _e, start, store } = setup();
    start();
    await settle();
    client.log = [];
    const tab = new EventTarget();
    store.listen(tab);
    const other = { ...seed(), start: "2026-11-02", shaky: { [SLUG]: true } };
    tab.dispatchEvent(Object.assign(new Event("storage"), { key: STORAGE_KEY, newValue: JSON.stringify(other) }));
    await settle();
    expect(client.log).toEqual(["save"]);
  });
});

describe("sync engine: focus, offline and online", () => {
  it("pulls and merges on focus", async () => {
    const { store, client, events, start } = setup();
    start();
    await settle();
    client.row = row({ start: "2026-11-03", videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 200 } });
    client.log = [];
    events.dispatchEvent(new Event("focus"));
    await settle();
    expect(client.log).toEqual(["pull", "save"]); // the merge is the stored copy: no push
    expect(store.getSnapshot().state.videos).toEqual({ [STEP]: "2026-11-03" });
  });

  it("offline: sends nothing and shows Offline; back online: syncs", async () => {
    const { store, client, events, net, start } = setup();
    const engine = start();
    await settle();
    client.log = [];
    net.online = false;
    events.dispatchEvent(new Event("offline"));
    expect(engine.status()).toBe("offline");
    store.update(shake(SLUG));
    await settle();
    expect(client.log).toEqual(["save"]);
    expect(engine.status()).toBe("offline");

    net.online = true;
    events.dispatchEvent(new Event("online"));
    await settle();
    expect(client.log).toEqual(["save", "pull", "save", "push"]);
    expect(client.row).toMatchObject({ shaky: { [SLUG]: true } });
    expect(engine.status()).toBe("synced");
  });

  it("a request that fails because the connection dropped shows Offline, not an error", async () => {
    const { client, net, start } = setup();
    client.fail = true;
    client.pull = async () => {
      net.online = false;
      throw new Error("network");
    };
    const engine = start();
    await settle();
    expect(engine.status()).toBe("offline");
  });
});

describe("sync engine: errors", () => {
  it("an error leaves local data untouched and shows Sync error; Retry syncs", async () => {
    const { st, client, start } = setup({ shaky: { [SLUG]: true } });
    client.row = row({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 200 } });
    client.fail = true;
    const before = new Map(st.map);
    const engine = start();
    await settle();
    expect(engine.status()).toBe("error");
    expect(st.map).toEqual(before);

    client.fail = false;
    engine.sync();
    await settle();
    expect(engine.status()).toBe("synced");
    expect(client.row).toMatchObject({ shaky: { [SLUG]: true }, videos: { [STEP]: "2026-11-03" } });
  });

  it("a stored copy that fails validation is never merged or pushed over", async () => {
    for (const bad of [{ version: 3 }, "x", [], { version: 2, solved: [] }]) {
      const { st, client, start } = setup({ shaky: { [SLUG]: true } });
      client.row = bad;
      const before = new Map(st.map);
      const engine = start();
      await settle();
      expect(client.log).toEqual(["pull"]);
      expect(client.row).toEqual(bad);
      expect(st.map).toEqual(before);
      expect(engine.status()).toBe("error");
    }
  });

  it("a merge that cannot be saved locally is not pushed", async () => {
    const { st, client, start } = setup();
    client.row = row({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 200 } });
    st.failSet = true;
    const engine = start();
    await settle();
    expect(client.log).not.toContain("push");
    expect(engine.status()).toBe("error");
  });
});

describe("sync engine: a save that throws", () => {
  it("shows Sync error, and later changes still sync", async () => {
    const { store, client, start } = setup();
    client.row = row();
    const applySync = store.applySync;
    store.applySync = () => {
      throw new Error("boom");
    };
    const engine = start();
    await settle();
    expect(engine.status()).toBe("error");
    store.applySync = applySync;
    client.log = [];
    store.update(shake(SLUG));
    await settle();
    expect(client.log).toEqual(["save", "pull", "save", "push"]);
  });
});

/** `v` with every object's keys in reverse order, as a stored jsonb row may come back. */
const reordered = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(reordered)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reordered(x)]))
  : v;

describe("sync engine: a push only when it changes the stored copy", () => {
  it("a sync whose merge equals the stored copy, keys in any order, pushes nothing", async () => {
    const { client, events, start } = setup({ shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: 100 } });
    const engine = start();
    await settle();
    client.row = reordered(client.row);
    client.log = [];
    events.dispatchEvent(new Event("focus"));
    await settle();
    expect(client.log).not.toContain("push");
    expect(engine.status()).toBe("synced");
  });

  it("pushes when the stored copy lacks a local change, even one already pushed", async () => {
    const { client, events, start } = setup({ shaky: { [SLUG]: true }, changed: { [`shaky/${SLUG}`]: 100 } });
    start();
    await settle();
    client.row = row(); // another device pushed over it from an older pull
    client.log = [];
    events.dispatchEvent(new Event("focus"));
    await settle();
    expect(client.log).toContain("push");
    expect(client.row).toMatchObject({ shaky: { [SLUG]: true } });
  });
});

/** Boards of about 0.9 MB as JSON, over 1 MB as Postgres measures them. */
function bigBoards() {
  const pen = { id: "p", kind: "pen", points: Array.from({ length: 400 }, (_, i) => [100 + i, 100 + i]) };
  const shapes = Array.from({ length: 115 }, (_, i) => ({ ...pen, id: `p${i}` }));
  return Object.fromEntries(Array.from({ length: 2 }, (_, i) => [`b-${i}`, shapes]));
}

describe("sync engine: failing", () => {
  /** Each status shown from now on, with whether Sync counted as failing at that moment. */
  const follow = (engine: SyncEngine) => {
    const seen: [string, boolean][] = [];
    engine.subscribe(() => seen.push([engine.status(), engine.failing()]));
    return seen;
  };

  it("a first sync that has not finished is not failing", async () => {
    const { client, start } = setup();
    client.gate = new Promise(() => {});
    const engine = start();
    await settle();
    expect([engine.status(), engine.failing()]).toEqual(["syncing", false]);
  });

  it("stays through retries and offline after an error, until a sync succeeds", async () => {
    const { client, net, start } = setup();
    client.fail = true;
    const engine = start();
    await settle();
    const seen = follow(engine);
    engine.sync();
    await settle();
    net.online = false;
    engine.sync();
    await settle();
    net.online = true;
    client.fail = false;
    engine.sync();
    await settle();
    expect(seen).toEqual([
      ["syncing", true],
      ["error", true],
      ["offline", true],
      ["syncing", true],
      ["synced", false],
    ]);
  });

  it("stays through a retry while there is too much data", async () => {
    const { st, start } = setup();
    st.map.set(BOARDS_KEY, JSON.stringify(bigBoards()));
    const engine = start();
    await settle();
    const seen = follow(engine);
    engine.sync();
    await settle();
    expect(seen).toEqual([
      ["syncing", true],
      ["tooBig", true],
    ]);
  });
});

describe("sync engine: a copy too big to store", () => {
  it("syncSize measures like Postgres jsonb::text: UTF-8 bytes plus a space after each , and : outside strings", () => {
    const v = { a: [1, 2], "b:,": "x,y é" };
    expect(syncSize(v)).toBe(new TextEncoder().encode(JSON.stringify(v)).length + 4);
  });

  it("is not pushed, and says why", async () => {
    const { st, client, start } = setup();
    const boards = bigBoards();
    st.map.set(BOARDS_KEY, JSON.stringify(boards));
    expect(JSON.stringify(boards).length).toBeLessThan(MAX_SYNC_BYTES);
    const engine = start();
    await settle();
    expect(client.log).toEqual(["pull"]);
    expect(engine.status()).toBe("tooBig");
    expect(STATUS_TEXT.tooBig).toBe("Too much data to sync (over 1 MB). Clear some boards.");
  });
});

describe("sync engine: sign out", () => {
  it("after stop, changes, focus and online send nothing", async () => {
    const { store, client, events, start } = setup();
    const engine = start();
    await settle();
    engine.stop();
    client.log = [];
    store.update(shake(SLUG));
    events.dispatchEvent(new Event("focus"));
    events.dispatchEvent(new Event("online"));
    engine.sync();
    await settle();
    expect(client.log).toEqual(["save"]);
  });

  it("a pull still under way when it stops is neither saved nor pushed", async () => {
    const { store, client, start } = setup();
    client.row = row({ videos: { [STEP]: "2026-11-03" }, changed: { [`videos/${STEP}`]: 200 } });
    let open!: () => void;
    client.gate = new Promise((r) => (open = r));
    const engine = start();
    engine.stop();
    open();
    await settle();
    expect(client.log).toEqual(["pull"]);
    expect(store.getSnapshot().state.videos).toEqual({});
  });

  it("a pending change is not pushed after stop", async () => {
    const { store, client, start } = setup();
    const engine = start();
    await settle();
    client.log = [];
    store.update(shake(SLUG));
    engine.stop();
    await settle();
    expect(client.log).toEqual(["save"]);
  });
});
