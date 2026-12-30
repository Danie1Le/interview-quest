// @vitest-environment jsdom
// The NeetCode page's line that estimates when each list would be finished.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LISTS, listById, type ListId } from "../src/data/neetcode";
import { finishDay } from "../src/logic/neetcode";
import type { SolvedMap } from "../src/logic/state";
import { createStore, type Store } from "../src/logic/store";
import { formatDate } from "../src/logic/today";
import { NeetCode } from "../src/screens/NeetCode";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-11-16";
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
  act(() => root.render(createElement(StateProvider, { store, children: createElement(NeetCode) })));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const line = () => [...host.querySelectorAll("p")].map((p) => p.textContent!).find((t) => t.startsWith("Estimate"));
const solve = (solved: SolvedMap) => act(() => store.update((s) => ({ ...s, solved: { ...s.solved, ...solved } })));
const allOf = (id: ListId): SolvedMap => Object.fromEntries(listById(id).problems.map((p) => [p.slug, "before"]));
/** "NeetCode 75 around 1 January 2027" for the progress as it is now. */
const around = (id: ListId) =>
  `${listById(id).name} around ${formatDate(finishDay(listById(id).problems, store.getSnapshot().state.solved, DAY)!)}`;

it("writes a day with its year", () => {
  expect(formatDate("2027-01-09")).toBe("9 January 2027");
});

it("gives each unfinished list an estimated date that moves as problems are solved", () => {
  const first = line();
  expect(first).toBe(`Estimate if you solve each day's problems: ${LISTS.map((l) => around(l.id)).join(", ")}.`);
  solve(Object.fromEntries(listById("nc75").problems.slice(0, 20).map((p) => [p.slug, "before"])));
  expect(line()).not.toBe(first);
  expect(line()).toContain(around("nc75"));
});

it("leaves out a complete list, goes when every list is complete, and never changes the picked list", () => {
  solve(allOf("nc75"));
  expect(line()).toBe(`Estimate if you solve each day's problems: ${around("nc150")}, ${around("nc250")}.`);
  solve(allOf("nc250"));
  expect(line()).toBeUndefined();
  expect(store.getSnapshot().state.list).toBe("nc250"); // the default, never touched
  expect(host.querySelector('[aria-label="NeetCode list"] [aria-pressed="true"]')?.textContent).toBe("NeetCode 250");
});
