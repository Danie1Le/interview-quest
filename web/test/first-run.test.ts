// @vitest-environment jsdom
// A first visit: starter goals under Next unlocks, and the way to Import solved problems or another list.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "../src/App";
import { PROBLEMS } from "../src/data/neetcode";
import { markSolvedBefore } from "../src/logic/neetcode-list";
import { createStore, type Store } from "../src/logic/store";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

vi.mock("../src/office/OfficeScene", () => ({ OfficeScene: () => null }));
vi.mock("../src/components/MermaidDiagram", () => ({ MermaidDiagram: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let store: Store;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 16, 12));
  vi.spyOn(window, "scrollTo").mockImplementation(() => {}); // missing in jsdom
  store = createStore(new FakeStorage());
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(createElement(StateProvider, { store, children: createElement(App) })));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  history.replaceState(null, "", "/");
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** The Next unlocks list, as text. */
const unlocks = () => {
  const heading = [...host.querySelectorAll("h3")].find((h) => h.textContent === "Next unlocks");
  return [...(heading?.nextElementSibling?.children ?? [])].map((li) => li.textContent);
};
const link = (name: string) => [...host.querySelectorAll("a")].find((a) => a.textContent === name);
const button = (name: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === name)!;
/** Follow a link the way the browser does: the address changes, then `hashchange` fires. */
const follow = (a: HTMLAnchorElement) =>
  act(() => {
    history.replaceState(null, "", a.getAttribute("href"));
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });

const STARTERS = ["First step · ", "3-day streak · ", "First Hard · "].map((t) => expect.stringContaining(t));

it("shows the starter goals and both links until the first Step", () => {
  expect(unlocks()).toEqual(STARTERS);
  expect(link("Import solved problems")).toBeDefined();
  expect(link("change list")?.getAttribute("href")).toBe("#/neetcode");

  act(() => button("Mark watched").click());
  expect(unlocks()).toEqual(["3-day streak · ", "7-day streak · ", "14-day streak · "].map((t) => expect.stringContaining(t)));
  expect(link("Import solved problems")).toBeUndefined();
  expect(link("change list")).toBeUndefined();
});

it("problems solved before the app are progress too", () => {
  expect(unlocks()).toEqual(STARTERS);
  act(() => store.update((s) => markSolvedBefore(s, [PROBLEMS[0].slug])));
  expect(unlocks()).not.toContainEqual(STARTERS[0]);
  expect(link("Import solved problems")).toBeUndefined();
  expect(host.textContent).toContain("1 of 250 solved");
});

it("Import opens with the focus in the box; the plain NeetCode page keeps it closed", () => {
  expect(link("Import solved problems")).toBeDefined();
  follow(link("Import solved problems")!);
  expect(host.querySelector("h1")?.textContent).toBe("NeetCode");
  expect(host.querySelector("details")?.open).toBe(true);
  expect(document.activeElement).toBe(host.querySelector("details textarea"));

  follow(link("NeetCode")!); // the top bar
  expect(host.querySelector("details")?.open).toBe(false);
});
