// Sync engine (spec 4.8): pull, merge, save locally, push. The service sits behind `SyncClient`,
// so tests use a fake. The local copy is the working copy; a failed sync leaves it as it is.
import { mergeSync } from "./sync";
import { isPlainObject } from "./state";
import type { Store } from "./store";

/** Where Sync stands, shown in the top bar and on the Backup screen. `tooBig`: over `MAX_SYNC_BYTES`, so not pushed. */
export type SyncStatus = "syncing" | "synced" | "offline" | "error" | "tooBig";

/** What each status says to the learner. */
export const STATUS_TEXT: Record<SyncStatus, string> = {
  syncing: "Syncing…",
  synced: "Synced",
  offline: "Offline, will sync",
  error: "Sync error",
  tooBig: "Too much data to sync (over 1 MB). Clear some boards.",
};

/** The most a stored copy may hold: the `check` on `progress.data` in docs/supabase.sql. */
export const MAX_SYNC_BYTES = 1_000_000;

/** Size of `data` as that check measures it: `jsonb::text` adds a space after every `,` and `:` outside strings. */
export function syncSize(data: unknown): number {
  const json = JSON.stringify(data);
  const bare = json.replace(/"(?:[^"\\]|\\.)*"/g, ""); // strings removed: what is left of `,` and `:` are separators
  return new TextEncoder().encode(json).length + bare.length - bare.replace(/[,:]/g, "").length;
}

/** JSON with every object's keys sorted: a stored jsonb row comes back with its keys reordered. */
const sortedJson = (v: unknown) =>
  JSON.stringify(v, (_k, x: unknown) => (isPlainObject(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

/** Wait after the last local change before syncing it. */
export const PUSH_DELAY_MS = 2000;

/** The sync service for one signed-in learner. Each call throws on failure. */
export interface SyncClient {
  /** The stored copy as it came over the wire (untrusted); null when there is none yet. */
  pull(): Promise<unknown>;
  /** Replace the stored copy. */
  push(data: unknown): Promise<void>;
  /** Delete the stored copy and the account. */
  deleteAccount(): Promise<void>;
}

/** The browser around the engine; a fake in tests. */
export interface SyncEnv {
  /** False when the browser knows it is offline (`navigator.onLine`). */
  online(): boolean;
  /** `window` in the app: `focus` and `online` sync now, `offline` shows Offline. */
  events: Pick<EventTarget, "addEventListener" | "removeEventListener">;
}

export interface SyncEngine {
  status(): SyncStatus;
  /** True from a failed or too big sync until one succeeds, so also while it retries or is offline. False before the first result. */
  failing(): boolean;
  subscribe(fn: () => void): () => void;
  /** Pull, merge, save and push now (Retry, focus, back online). */
  sync(): void;
  /** Stop for good (sign out): no new request starts and no pulled copy is saved after this. A push already sent still lands. */
  stop(): void;
}

/**
 * Start syncing `store` for a signed-in learner: one sync now, then one about 2 s after the last
 * local change, and one on focus and when the browser comes back online. Every sync pulls and
 * merges before it pushes, so a push keeps what other devices stored. A pulled copy that fails
 * validation is never merged or pushed over.
 */
export function startSync(store: Store, client: SyncClient, env: SyncEnv): SyncEngine {
  let status: SyncStatus = "syncing";
  let failing = false;
  let stopped = false;
  let running = false;
  let again = false;
  let applying = false;
  let external = store.getSnapshot().external;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const subs = new Set<() => void>();

  const show = (next: SyncStatus) => {
    if (stopped || next === status) return;
    status = next;
    if (next === "error" || next === "tooBig") failing = true;
    if (next === "synced") failing = false;
    subs.forEach((fn) => fn());
  };

  const once = async () => {
    if (!env.online()) return show("offline");
    show("syncing");
    try {
      const remote = await client.pull();
      if (stopped) return;
      let data = store.syncData();
      if (remote !== null) {
        const merged = mergeSync(data, remote, Date.now());
        if (!merged) return show("error");
        applying = true;
        let saved: boolean;
        try {
          saved = store.applySync(merged);
        } finally {
          applying = false;
        }
        if (!saved) return show("error");
        data = merged;
      }
      const payload = { ...data.state, boards: data.boards };
      // Already stored as is (nothing changed here or elsewhere): nothing to push.
      if (remote !== null && sortedJson(payload) === sortedJson(remote)) return show("synced");
      if (syncSize(payload) >= MAX_SYNC_BYTES) return show("tooBig");
      await client.push(payload);
      show("synced");
    } catch {
      show(env.online() ? "error" : "offline");
    }
  };

  const sync = async () => {
    clearTimeout(timer);
    if (stopped) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    do {
      again = false;
      await once();
    } while (again && !stopped);
    running = false;
  };

  const unsubscribe = store.subscribe(() => {
    const ext = store.getSnapshot().external;
    if (ext !== external) {
      external = ext; // another tab saved it, and that tab syncs it
      return;
    }
    if (applying) return;
    clearTimeout(timer);
    timer = setTimeout(sync, PUSH_DELAY_MS);
  });
  const now = () => void sync();
  const offline = () => !running && show("offline");
  env.events.addEventListener("focus", now);
  env.events.addEventListener("online", now);
  env.events.addEventListener("offline", offline);
  void sync();

  return {
    status: () => status,
    failing: () => failing,
    subscribe(fn) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
    sync: now,
    stop() {
      stopped = true;
      clearTimeout(timer);
      unsubscribe();
      env.events.removeEventListener("focus", now);
      env.events.removeEventListener("online", now);
      env.events.removeEventListener("offline", offline);
    },
  };
}
