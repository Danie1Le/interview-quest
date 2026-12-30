// @vitest-environment jsdom
// Progress a sync brings in moves the baseline; only work done in this tab is celebrated.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Rewards } from "../src/components/Rewards";
import { STEPS } from "../src/content/videos";
import { XP_RULES } from "../src/logic/game";
import { todayPicks } from "../src/logic/neetcode";
import { setSolved } from "../src/logic/neetcode-list";
import type { StateV2 } from "../src/logic/state";
import { createStore, type Store } from "../src/logic/store";
import { tick } from "../src/logic/videoPlan";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MON = "2026-11-16";
const STEP_POP = `+${XP_RULES.lesson} XP`;

let host: HTMLDivElement;
let root: Root;
let store: Store;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 16, 12));
  store = createStore(new FakeStorage());
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Rewards, { quiet: false }) })));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const work = (fn: (s: StateV2) => StateV2) => act(() => store.update(fn));
const sync = (fn: (s: StateV2) => StateV2) =>
  act(() => {
    store.applySync({ ...store.syncData(), state: fn(store.getSnapshot().state) });
  });
const tickStep = (i: number) => (s: StateV2) => tick(s, STEPS[i].id, MON);
const solvePicks = (s: StateV2) => todayPicks(s, MON).reduce((t, p) => setSolved(t, p.slug, true, MON), s);

describe("Rewards and Sync", () => {
  it("shows nothing for synced progress, even when it levels up and clears the day", () => {
    sync((s) => solvePicks(tickStep(0)(s)));
    expect(host.textContent).toBe("");
    work(tickStep(1));
    expect(host.textContent).toContain(STEP_POP); // this tab's Step only, not the synced XP
  });

  it("celebrates work done right after a sync that brought nothing new", () => {
    sync((s) => s);
    work(tickStep(0));
    expect(host.textContent).toContain(STEP_POP);
    expect(host.textContent).toContain("Level 2");
  });

  it("celebrates Day cleared when this tab finishes a day that was partly synced", () => {
    sync(tickStep(0));
    work(solvePicks);
    expect(host.textContent).toContain("Day cleared");
    expect(host.textContent).toContain("Both quests done"); // no Warm-up question exists yet
  });
});
