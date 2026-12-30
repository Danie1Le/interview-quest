// @vitest-environment jsdom
// Signed-out progress can be cleared by the browser: what Today and Backup say, and asking the browser to keep it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { KEEP_DATA_KEY, askToKeepData } from "../src/logic/keepData";
import { createStore } from "../src/logic/store";
import { Backup } from "../src/screens/Backup";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import type { SyncView } from "../src/syncSession";
import { FakeStorage } from "./fakeStorage";
import { state } from "./session";

const sync = vi.hoisted(() => ({ view: null as SyncView | null }));
vi.mock("../src/syncSession", () => ({
  useSync: () => sync.view && { session: {}, view: sync.view },
}));
vi.mock("../src/office/OfficeScene", () => ({ OfficeScene: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SIGNED_OUT: SyncView = { email: null, status: null, failing: false, restoring: false, error: null };
const SIGNED_IN: SyncView = { ...SIGNED_OUT, email: "learner@example.com", status: "synced" };
const CLEARED = "A browser can clear it. Safari may do so after a week without a visit. To keep a copy, ";

describe("what a signed-out learner reads", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const read = (screen: ComponentType, view: SyncView | null, storage: FakeStorage | null = new FakeStorage()) => {
    sync.view = view;
    const store = createStore(storage);
    act(() => root.render(createElement(StateProvider, { store, children: createElement(screen) })));
    return host.textContent!;
  };

  it("names Safari and a week, and offers sign-in where Sync is available, Export otherwise", () => {
    const today = "Progress is saved in this browser only. ";
    expect(read(Today, null)).toContain(`${today}${CLEARED}export it from Backup.`);
    expect(read(Today, SIGNED_OUT)).toContain(`${today}${CLEARED}sign in to Sync on Backup.`);
    const backup = "Your progress lives only in this browser. ";
    expect(read(Backup, null)).toContain(`${backup}${CLEARED}export it below.`);
    expect(read(Backup, SIGNED_OUT)).toContain(`${backup}${CLEARED}sign in to Sync below.`);
  });

  it("says nothing of it to a signed-in learner", () => {
    expect(read(Today, SIGNED_IN)).not.toContain("Safari");
    expect(read(Backup, SIGNED_IN)).not.toContain("Safari");
  });

  it("holds the warning back on Backup while a sign-in is being restored", () => {
    const text = read(Backup, { ...SIGNED_OUT, restoring: true });
    expect(text).toContain("Your progress lives in this browser.");
    expect(text).not.toContain("Safari");
    expect(text).not.toContain("sign in to Sync");
  });

  it("offers Export and never sign-in while storage is unavailable", () => {
    const full = new FakeStorage();
    full.failSet = true;
    for (const storage of [null, full]) {
      const today = read(Today, SIGNED_OUT, storage);
      expect(today).toContain("Storage is unavailable, so progress will not be saved. Export from Backup before closing.");
      expect(today).not.toMatch(/\bsign in/i);
      const backup = read(Backup, SIGNED_OUT, storage);
      expect(backup).toContain("Storage is unavailable, so progress will not be saved. Export it below before closing.");
      expect(backup).not.toContain("sign in to Sync");
      expect([...host.querySelectorAll("button")].map((b) => b.textContent)).not.toContain("Sign in with Google");
    }
  });

  it("warns first on Backup while storage is unavailable, signed in too", () => {
    const full = new FakeStorage();
    full.failSet = true;
    read(Backup, SIGNED_IN, full);
    expect(host.querySelector("h1 + p")!.textContent).toBe(
      "Storage is unavailable, so progress will not be saved. Export it below before closing.",
    );
  });
});

describe("asking the browser to keep the data", () => {
  /** What a browser that first opened the app on DAY has stored. */
  const opened = () => new FakeStorage({ [KEEP_DATA_KEY]: DAY });
  const DAY = "2026-11-16";
  const NEXT = "2026-11-17";
  const progress = state({ solved: { "is-anagram": DAY } });

  it("never asks on the first day this browser opened the app, even with older progress from Sync or an import", async () => {
    const storage = new FakeStorage();
    const persist = vi.fn(async () => true);
    await askToKeepData(state(), DAY, storage, { persist });
    await askToKeepData(progress, DAY, storage, { persist }); // a reload after the first solve
    await askToKeepData(state({ solved: { "is-anagram": "2026-10-01" } }), DAY, storage, { persist }); // a reload after an import
    expect(persist).not.toHaveBeenCalled();
    expect(storage.keys()).toEqual([KEEP_DATA_KEY]);
    expect(storage.getItem(KEEP_DATA_KEY)).toBe(DAY);
  });

  it("waits for progress to keep", async () => {
    const storage = opened();
    const persist = vi.fn(async () => true);
    await askToKeepData(state(), NEXT, storage, { persist });
    expect(persist).not.toHaveBeenCalled();
    await askToKeepData(progress, NEXT, storage, { persist });
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it("asks once on a later day, whatever the answer", async () => {
    const storage = opened();
    const persist = vi.fn(async () => false);
    await askToKeepData(progress, NEXT, storage, { persist });
    await askToKeepData(progress, NEXT, storage, { persist });
    await askToKeepData(progress, "2026-12-01", storage, { persist });
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it("is not broken by a browser that refuses, throws or cannot do it", async () => {
    const refuse = () => Promise.reject(new Error("no"));
    const fail = () => {
      throw new TypeError("no");
    };
    for (const manager of [{ persist: refuse }, { persist: fail }, {}, undefined]) {
      await expect(askToKeepData(progress, NEXT, opened(), manager)).resolves.toBeUndefined();
    }
  });

  it("does not ask when it could not remember asking", async () => {
    const storage = opened();
    storage.failSet = true;
    const persist = vi.fn(async () => true);
    await askToKeepData(progress, NEXT, storage, { persist });
    await askToKeepData(progress, NEXT, null, { persist });
    expect(persist).not.toHaveBeenCalled();
  });
});
