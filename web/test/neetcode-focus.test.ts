// @vitest-environment jsdom
// Keyboard focus after an untick in the NeetCode page's Today block.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { PROBLEMS } from "../src/data/neetcode";
import { createStore } from "../src/logic/store";
import { NeetCode } from "../src/screens/NeetCode";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-11-16"; // a Monday: 4 points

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

/** Open the page with these problems solved today. */
function open(slugs: string[] = []) {
  const store = createStore(new FakeStorage());
  store.update((s) => ({ ...s, solved: Object.fromEntries(slugs.map((slug) => [slug, DAY])) }));
  act(() => root.render(createElement(StateProvider, { store, children: createElement(NeetCode) })));
}
const box = (id: string) => document.getElementById(id) as HTMLInputElement;
const todayIds = () => [...host.querySelectorAll('input[id^="today-"]')].map((b) => b.id);
/** What Space does on a focused checkbox. */
const press = (id: string) => {
  box(id).focus();
  act(() => box(id).click());
};
/** Medium problems far down the list: they show in Today only while solved today. */
const LATE = PROBLEMS.filter((p) => p.difficulty === "M").slice(-3).map((p) => p.slug);

describe("focus after an untick in Today", () => {
  it("moves to the next row when the row disappears", () => {
    open(LATE);
    press(`today-${LATE[0]}`);
    expect(todayIds()).not.toContain(`today-${LATE[0]}`);
    expect(document.activeElement?.id).toBe(`today-${LATE[1]}`);
  });

  it("moves to the first unsolved row after the last solved one", () => {
    open(LATE.slice(0, 1));
    const before = todayIds();
    expect(before.length).toBeGreaterThan(1);
    press(`today-${LATE[0]}`);
    expect(todayIds()[0]).toBe(before[1]);
    expect(document.activeElement?.id).toBe(before[1]);
  });

  it("moves to the Today heading when no row is left below", () => {
    open(LATE);
    press(`today-${LATE[2]}`);
    expect(todayIds()).toEqual([`today-${LATE[0]}`, `today-${LATE[1]}`]);
    expect(document.activeElement?.tagName).toBe("H2");
    expect(document.activeElement?.textContent).toBe("Today");
  });

  it("stays on a row that stays, also when the rows change order", () => {
    open();
    const [first, second] = todayIds();
    press(first);
    press(second);
    press(first);
    expect(todayIds().slice(0, 2)).toEqual([second, first]);
    expect(document.activeElement?.id).toBe(first);
  });

  it("does not pull a later tick in the category list back up", () => {
    open();
    for (const id of todayIds()) press(id);
    press(todayIds().at(-1)!); // the last row, unticked, stays
    const rows = todayIds().length;
    press(`list-${LATE[0]}`); // takes the unticked row's place: as many rows as before
    press(`list-${LATE[1]}`);
    expect(todayIds()).toHaveLength(rows + 1); // the change that used to move the focus
    expect(document.activeElement?.id).toBe(`list-${LATE[1]}`);
  });
});
