// @vitest-environment jsdom
// The line under Today's h1: what comes next after Day cleared, or what keeps a running Streak today.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { PROBLEMS } from "../src/data/neetcode";
import { todayPicks } from "../src/logic/neetcode";
import { markSolvedBefore, setSolved } from "../src/logic/neetcode-list";
import type { StateV2 } from "../src/logic/state";
import { createStore, type Store } from "../src/logic/store";
import { MAIN_STEPS, nextStep, tick } from "../src/logic/videoPlan";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

vi.mock("../src/office/OfficeScene", () => ({ OfficeScene: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FRI = "2026-11-13";
const SAT = "2026-11-14";
const MON = "2026-11-16";

let host: HTMLDivElement;
let root: Root;
let store: Store;

beforeEach(() => {
  vi.useFakeTimers();
  store = createStore(new FakeStorage());
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const update = (fn: (s: StateV2) => StateV2) => act(() => store.update(fn));
/** Do a whole day: the next Step and every problem of the day. */
const study = (day: string) => (s: StateV2) =>
  todayPicks(s, day).reduce((t, p) => setSolved(t, p.slug, true, day), tick(s, nextStep(s)!.id, day));
const finishSteps = (day: string) => (s: StateV2) => MAIN_STEPS.reduce((t, step) => tick(t, step.id, day), s);
const finishList = (s: StateV2) => markSolvedBefore(s, PROBLEMS.map((p) => p.slug));

function open(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  vi.setSystemTime(new Date(y, m - 1, d, 12));
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Today) })));
}
/** Every line of either kind on the screen. */
const lines = () =>
  [...host.querySelectorAll("p")].map((p) => p.textContent!).filter((t) => /^(Tomorrow|Monday) · |keeps your/.test(t));
const h1 = () => host.querySelector("h1")!.textContent;

describe("after Day cleared", () => {
  it("names tomorrow's Step and the number of problems", () => {
    open(MON);
    expect(lines()).toEqual([]);
    update(study(MON));
    expect(h1()).toBe("Day cleared.");
    expect(lines()).toEqual(["Tomorrow · Step 2: The Delivery Framework · 3 NeetCode problems"]);
  });

  it("looks past the rest day on a Saturday", () => {
    store.update(study(SAT));
    open(SAT);
    expect(lines()).toEqual(["Monday · Step 2: The Delivery Framework · 3 NeetCode problems"]); // Sunday would have 2
  });

  it.each([
    ["every main Step is done", finishSteps(MON)],
    ["the list is complete", finishList],
  ])("says nothing once %s", (_when, finish) => {
    store.update(study(MON));
    open(MON);
    expect(lines()).toHaveLength(1);
    update(finish);
    expect(h1()).toBe("Day cleared.");
    expect(lines()).toEqual([]);
  });
});

describe("while a Streak is running", () => {
  it("says what keeps it, until something is done today", () => {
    store.update(study(FRI));
    store.update(study(SAT));
    open(MON);
    expect(lines()).toEqual(["A Step or a NeetCode problem today keeps your 2-day streak."]);
    update((s) => setSolved(s, todayPicks(s, MON)[0].slug, true, MON));
    expect(h1()).toBe("Today’s quests");
    expect(lines()).toEqual([]);
  });

  it("says nothing on a Sunday, which cannot break it", () => {
    store.update(study(SAT));
    open("2026-11-15");
    expect(lines()).toEqual([]);
    act(() => void vi.advanceTimersByTime(86_400_000)); // left open until Monday noon
    expect(lines()).toEqual(["A Step or a NeetCode problem today keeps your 1-day streak."]);
  });

  it("names only what is left, and nothing when nothing is", () => {
    store.update(study(SAT));
    store.update(finishSteps(SAT));
    open(MON);
    expect(lines()).toEqual(["A NeetCode problem today keeps your 1-day streak."]);
    update(finishList);
    expect(lines()).toEqual([]);
  });

  it("names only the Step once the list is complete", () => {
    store.update(study(SAT));
    store.update(finishList);
    open(MON);
    expect(lines()).toEqual(["A Step today keeps your 1-day streak."]);
  });
});
