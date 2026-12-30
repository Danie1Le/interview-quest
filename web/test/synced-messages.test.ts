// @vitest-environment jsdom
// Today's browser-only note and backup reminder match how the learner's progress is kept.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createStore } from "../src/logic/store";
import type { StateV2 } from "../src/logic/state";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import type { SyncView } from "../src/syncSession";
import { FakeStorage } from "./fakeStorage";

const sync = vi.hoisted(() => ({ view: null as SyncView | null }));
vi.mock("../src/syncSession", () => ({ useSync: () => sync.view && { view: sync.view } }));
vi.mock("../src/office/OfficeScene", () => ({ OfficeScene: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SIGNED_OUT: SyncView = { email: null, status: null, failing: false, restoring: false, error: null };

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

/** Open Today with this Sync view (null: Sync is not available) and progress. */
function open(view: Partial<SyncView> | null, patch: Partial<StateV2> = {}) {
  sync.view = view && { ...SIGNED_OUT, ...view };
  const store = createStore(new FakeStorage());
  store.update((s) => ({ ...s, ...patch }));
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Today) })));
}
const note = () => host.textContent!.includes("Progress is saved in this browser only.");
const reminder = () => host.querySelector('[aria-label="Backup reminder"]') !== null;
/** Never exported, first solve 7 days ago: the reminder is due. */
const DUE = { solved: { "is-anagram": "2026-11-09" } };

describe("the first-run note and the backup reminder", () => {
  it.each<[string, Partial<SyncView> | null, boolean, boolean]>([
    ["Sync not available", null, true, true],
    ["signed out", {}, true, true],
    ["restoring a sign-in", { restoring: true }, false, false],
    ["first sync", { status: "syncing" }, false, false],
    ["synced", { status: "synced" }, false, false],
    ["offline", { status: "offline" }, false, false],
    ["sync error", { status: "error", failing: true }, false, true],
    ["too much data", { status: "tooBig", failing: true }, false, true],
    ["retrying after a failure", { status: "syncing", failing: true }, false, true],
  ])("%s", (_name, view, showsNote, showsReminder) => {
    open(view);
    expect(note()).toBe(showsNote);
    open(view, DUE);
    expect(reminder()).toBe(showsReminder);
  });
});
