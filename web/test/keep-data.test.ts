// @vitest-environment jsdom
// Signed-out progress can be cleared by the browser: what Today and Backup say, and asking the browser to keep it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { KEEP_ASKED_KEY, askToKeepData } from "../src/logic/keepData";
import { createStore } from "../src/logic/store";
import { Backup } from "../src/screens/Backup";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import type { SyncView } from "../src/syncSession";
import { FakeStorage } from "./fakeStorage";
import { state } from "./session";

const sync = vi.hoisted(() => ({ view: null as SyncView | null }));
vi.mock("../src/syncSession", () => ({
  syncShown: () => sync.view !== null,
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

  const read = (screen: ComponentType, view: SyncView | null) => {
    sync.view = view;
    const store = createStore(new FakeStorage());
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
});

describe("asking the browser to keep the data", () => {
  const DAY = "2026-11-16";
  const NEXT = "2026-11-17";
  const progress = state({ solved: { "is-anagram": DAY } });

  it("never asks on a first visit, with or without progress", async () => {
    const storage = new FakeStorage();
    const persist = vi.fn(async () => true);
    await askToKeepData(state(), DAY, storage, { persist });
    await askToKeepData(progress, DAY, storage, { persist }); // a reload after the first solve
    await askToKeepData(state({ solved: { "is-anagram": "before" } }), NEXT, storage, { persist }); // nothing done here yet
    expect(persist).not.toHaveBeenCalled();
    expect(storage.getItem(KEEP_ASKED_KEY)).toBeNull();
  });

  it("asks once on a later visit, whatever the answer", async () => {
    const storage = new FakeStorage();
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
      await expect(askToKeepData(progress, NEXT, new FakeStorage(), manager)).resolves.toBeUndefined();
    }
  });

  it("does not ask when it could not remember asking", async () => {
    const storage = new FakeStorage();
    storage.failSet = true;
    const persist = vi.fn(async () => true);
    await askToKeepData(progress, NEXT, storage, { persist });
    await askToKeepData(progress, NEXT, null, { persist });
    expect(persist).not.toHaveBeenCalled();
  });
});
