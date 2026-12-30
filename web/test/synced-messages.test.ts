// @vitest-environment jsdom
// Today's browser-only note and backup reminder match how the learner's progress is kept.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createStore } from "../src/logic/store";
import type { StateV2 } from "../src/logic/state";
import type { SyncStatus } from "../src/logic/syncEngine";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

/** `available: false` is a copy without Sync; a null status is signed out. */
const sync = vi.hoisted(() => ({ available: true, status: null as SyncStatus | null }));
vi.mock("../src/syncSession", () => ({ useSync: () => (sync.available ? { view: { status: sync.status } } : null) }));
vi.mock("../src/office/OfficeScene", () => ({ OfficeScene: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOTE = "Progress is saved in this browser only.";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 16, 12));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

function open(status: SyncStatus | null, patch: Partial<StateV2> = {}, available = true) {
  Object.assign(sync, { status, available });
  const store = createStore(new FakeStorage());
  store.update((s) => ({ ...s, ...patch }));
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Today) })));
}
const reminder = () => host.querySelector('[aria-label="Backup reminder"]');
/** Never exported, first solve 7 days ago: the reminder is due. */
const DUE = { solved: { "is-anagram": "2026-11-09" } };

describe("the first-run note", () => {
  it("shows when signed out or without Sync", () => {
    open(null);
    expect(host.textContent).toContain(NOTE);
    open(null, {}, false);
    expect(host.textContent).toContain(NOTE);
  });

  it.each<SyncStatus>(["synced", "syncing", "offline", "error", "tooBig"])("is hidden when signed in (%s)", (status) => {
    open(status);
    expect(host.textContent).not.toContain(NOTE);
  });
});

describe("the backup reminder", () => {
  it("shows when signed out or without Sync", () => {
    open(null, DUE);
    expect(reminder()).not.toBeNull();
    open(null, DUE, false);
    expect(reminder()).not.toBeNull();
  });

  it.each<SyncStatus>(["synced", "syncing", "offline"])("is hidden while Sync works (%s)", (status) => {
    open(status, DUE);
    expect(reminder()).toBeNull();
  });

  it.each<SyncStatus>(["error", "tooBig"])("shows when Sync does not (%s)", (status) => {
    open(status, DUE);
    expect(reminder()).not.toBeNull();
  });
});
