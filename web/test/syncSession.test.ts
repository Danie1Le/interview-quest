// @vitest-environment jsdom
// Restoring a sign-in on page load: known at once from this browser's own marker, and never left hanging.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "../src/logic/store";
import { RESTORE_MS, SIGNED_IN_KEY, type SyncSession } from "../src/syncSession";
import { FakeStorage } from "./fakeStorage";

type Session = { user: { id: string; email: string } } | null;
/** The auth client: `initialize` waits for `ready()`; `emit` reports a session as supabase-js would. */
const auth = vi.hoisted(() => ({
  ready: async () => {},
  emit: (_session: unknown) => {},
  /** The sign-in left in storage after a sign-out that reports an error. */
  left: null as unknown,
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      initialize: async () => {
        await auth.ready();
        return { error: null };
      },
      onAuthStateChange: (fn: (event: string, session: unknown) => void) => {
        auth.emit = (session) => fn("", session);
      },
      signOut: async () => ({ error: new Error("offline") }),
      getSession: async () => ({ data: { session: auth.left } }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      upsert: async () => ({ error: null }),
    }),
  }),
}));

const LEARNER: Session = { user: { id: "u1", email: "learner@example.com" } };

let st: FakeStorage;
let sync: SyncSession;

/** Load the page: a fresh copy of the module over the same storage. Returns a reader of what Sync shows. */
async function load() {
  vi.resetModules();
  const mod = await import("../src/syncSession");
  const session = mod.createSession(createStore(st));
  sync = session;
  return () => session.getView();
}
/** Let the client load and its reports arrive. */
const settle = async () => {
  await vi.dynamicImportSettled();
  await vi.advanceTimersByTimeAsync(10);
};
const emit = async (session: Session) => {
  auth.emit(session);
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers();
  st = new FakeStorage();
  auth.ready = async () => {};
});
afterEach(() => vi.useRealTimers());

describe("restoring a sign-in", () => {
  it("never for someone who has not signed in", async () => {
    const view = await load();
    expect(view().restoring).toBe(false);
  });

  it("from page load until the sign-in is back, and again on the next load", async () => {
    await load();
    await settle();
    await emit(LEARNER);

    const view = await load();
    expect(view()).toMatchObject({ restoring: true, status: null });
    await settle();
    await emit(LEARNER);
    expect(view()).toMatchObject({ restoring: false, status: "synced", failing: false });
  });

  it("ends when the sign-in is gone, and the next load does not wait", async () => {
    st.setItem(SIGNED_IN_KEY, "1");
    const view = await load();
    await settle();
    await emit(null);
    expect(view().restoring).toBe(false);
    expect((await load())().restoring).toBe(false);
  });

  it("ends when the sign-in library fails", async () => {
    st.setItem(SIGNED_IN_KEY, "1");
    auth.ready = async () => {
      throw new Error("down");
    };
    const view = await load();
    expect(view().restoring).toBe(true);
    await settle();
    expect(view()).toMatchObject({ restoring: false, error: "Sync could not start." });
  });

  it("ends after a few seconds when nothing is ever reported", async () => {
    st.setItem(SIGNED_IN_KEY, "1");
    auth.ready = () => new Promise(() => {});
    const view = await load();
    await vi.advanceTimersByTimeAsync(RESTORE_MS - 1);
    expect(view().restoring).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(view().restoring).toBe(false);
  });
});

describe("a sign-out that reports an error", () => {
  const signOut = async (left: Session) => {
    auth.left = left;
    const view = await load();
    await settle();
    await emit(LEARNER);
    void sync.signOut();
    await settle();
    return view();
  };

  it("shows signed out when the sign-in was removed all the same", async () => {
    expect(await signOut(null)).toMatchObject({ email: null, status: null, error: null });
    expect(st.getItem(SIGNED_IN_KEY)).toBeNull();
  });

  it("keeps syncing and says so when the sign-in is still there", async () => {
    expect(await signOut(LEARNER)).toMatchObject({ email: "learner@example.com", status: "synced", error: "Could not sign out. Try again." });
  });
});
