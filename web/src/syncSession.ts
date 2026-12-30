// Sync in the browser (spec 4.8): Google sign-in through supabase-js, and the sync engine for the
// signed-in learner. Nothing here loads or sends anything unless `startSyncSession` finds Sync available.
import { useSyncExternalStore } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import type { Store } from "./logic/store";
import { startSync, type SyncClient, type SyncEngine, type SyncStatus } from "./logic/syncEngine";
import { syncAvailable, withoutSignInParams } from "./logic/hosted";
import { readKey, removeKey, writeKey } from "./logic/storage";
import { supabaseAnonKey, supabaseUrl } from "./syncConfig";

export interface SyncView {
  /** The signed-in email; null while signed out. */
  email: string | null;
  /** Null while signed out. */
  status: SyncStatus | null;
  /** True from a failed or too big sync until one succeeds, retries included. */
  failing: boolean;
  /** True on page load while the sign-in this browser had last time is being restored, for `RESTORE_MS` at most. */
  restoring: boolean;
  /** The last sign-in or delete failure, for the Backup screen; null when none. */
  error: string | null;
}

export interface SyncSession {
  getView(): SyncView;
  subscribe(fn: () => void): () => void;
  /** Leave for Google; the page comes back to its own address with a code supabase-js exchanges. */
  signIn(): Promise<void>;
  /** Stop syncing and sign out of this browser. The local copy stays. */
  signOut(): Promise<void>;
  retry(): void;
  /** Delete the stored copy and the account, then sign out. False when it failed (still signed in). */
  deleteData(): Promise<boolean>;
}

const SIGN_IN_FAILED = "Sign-in failed. Try again.";

/** Set while a learner is signed in on this browser, so the next page load knows before the sign-in is restored. */
export const SIGNED_IN_KEY = "interview-quest-v2-signed-in";
export const RESTORE_MS = 5000;

/** The `progress` row of one learner; row-level security keeps every other row out of reach. */
function progressClient(sb: SupabaseClient, userId: string): SyncClient {
  return {
    async pull() {
      const { data, error } = await sb.from("progress").select("data").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data ? data.data : null;
    },
    async push(data) {
      const { error } = await sb.from("progress").upsert({ user_id: userId, data, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    async deleteAccount() {
      const { error } = await sb.rpc("delete_my_account");
      if (error) throw error;
    },
  };
}

/** The Sync session over `store`. Exported for tests; the app calls `startSyncSession`. */
export function createSession(store: Store): SyncSession {
  const restoring = readKey(store.storage, SIGNED_IN_KEY) !== null;
  let view: SyncView = { email: null, status: null, failing: false, restoring, error: null };
  let engine: SyncEngine | null = null;
  let userId: string | null = null;
  const subs = new Set<() => void>();
  const show = (patch: Partial<SyncView>) => {
    view = { ...view, ...patch };
    subs.forEach((fn) => fn());
  };
  if (restoring) setTimeout(() => show({ restoring: false }), RESTORE_MS);

  // A return from Google lands on the bare address (no hash route): open Backup, where the result shows.
  const returned = new URLSearchParams(location.search);
  if ((returned.has("code") || returned.has("error")) && !location.hash) history.replaceState(history.state, "", "#/backup");

  const stopEngine = () => {
    engine?.stop();
    engine = null;
  };

  /** Follow the signed-in learner: one engine per learner, none while signed out. */
  const follow = (sb: SupabaseClient, session: Session | null) => {
    const id = session?.user.id ?? null;
    if (id) writeKey(store.storage, SIGNED_IN_KEY, "1");
    else removeKey(store.storage, SIGNED_IN_KEY);
    if (id && id === userId) return show({ restoring: false }); // a token refresh
    stopEngine();
    userId = id;
    if (!session || !id) return show({ email: null, status: null, restoring: false });
    const e = startSync(store, progressClient(sb, id), { online: () => navigator.onLine, events: window });
    e.subscribe(() => show({ status: e.status(), failing: e.failing() }));
    engine = e;
    show({ email: session.user.email ?? "", status: e.status(), failing: e.failing(), restoring: false, error: null });
  };

  const ready = import("@supabase/supabase-js").then(async ({ createClient }) => {
    const sb = createClient(supabaseUrl, supabaseAnonKey, { auth: { flowType: "pkce", detectSessionInUrl: true } });
    const { error } = await sb.auth.initialize();
    // The provider's own message comes from the address, so it is not shown.
    if (error) show({ error: SIGN_IN_FAILED });
    // Deferred: supabase-js must not be called from inside its own auth callback.
    sb.auth.onAuthStateChange((_event, session) => void setTimeout(() => follow(sb, session), 0));
    return sb;
  });
  ready
    .catch(() => show({ error: "Sync could not start.", restoring: false }))
    // Whatever happened, the code or error leaves the address once read: not kept in history, not retried on reload.
    .finally(() => history.replaceState(history.state, "", withoutSignInParams(location.href)));

  /** Sign this browser out; false when it failed. */
  const leave = async (sb: SupabaseClient) => {
    try {
      return !(await sb.auth.signOut({ scope: "local" })).error;
    } catch {
      return false;
    }
  };

  /** After a failed sign-out or delete: still signed in, so sync again and say what failed. */
  const resume = async (sb: SupabaseClient, message: string) => {
    userId = null;
    follow(sb, await sb.auth.getSession().then((r) => r.data.session, () => null));
    show({ error: message });
  };

  return {
    getView: () => view,
    subscribe(fn) {
      subs.add(fn);
      return () => void subs.delete(fn);
    },
    async signIn() {
      show({ error: null });
      try {
        const sb = await ready;
        const redirectTo = location.origin + location.pathname;
        const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
        if (error) throw error;
      } catch {
        show({ error: SIGN_IN_FAILED });
      }
    },
    async signOut() {
      show({ error: null });
      stopEngine();
      const sb = await ready;
      if (await leave(sb)) return;
      await resume(sb, "Could not sign out. Try again.");
      if (!userId) show({ error: null }); // the sign-in was removed all the same
    },
    retry: () => engine?.sync(),
    async deleteData() {
      show({ error: null });
      const sb = await ready;
      const id = userId;
      if (!id) return false;
      stopEngine(); // no push may bring the row back
      try {
        await progressClient(sb, id).deleteAccount();
      } catch {
        await resume(sb, "Could not delete your synced data. Try again.");
        return false;
      }
      await leave(sb);
      // The sign-in is gone with the data, so this browser is signed out even if clearing its session failed.
      userId = null;
      show({ email: null, status: null });
      return true;
    },
  };
}

let current: SyncSession | null = null;

/** Start Sync for this page when it is available (spec 4.8). Call once, before the first render. */
export function startSyncSession(store: Store): void {
  if (syncAvailable(location, supabaseUrl, supabaseAnonKey)) current = createSession(store);
}

/** True when Sync shows on this page. Fixed once `startSyncSession` has run, so it needs no subscription. */
export const syncShown = (): boolean => current !== null;

const noSubscribe = () => () => {};
const noView = () => null;

/** The Sync session and what it shows; null where Sync is not available. */
export function useSync(): { session: SyncSession; view: SyncView } | null {
  const view = useSyncExternalStore(current?.subscribe ?? noSubscribe, current?.getView ?? noView);
  return current && view ? { session: current, view } : null;
}
