// @vitest-environment jsdom
// What screen readers are told about outside links and the Warm-up's answer button.
import { afterEach, beforeEach, expect, it } from "vitest";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { PROBLEMS } from "../src/data/neetcode";
import { TopBar } from "../src/components/TopBar";
import { lessons } from "../src/content/lessons";
import { questionKey } from "../src/logic/lesson";
import { createStore } from "../src/logic/store";
import { Lesson } from "../src/screens/Lesson";
import { NeetCode } from "../src/screens/NeetCode";
import { Warmup } from "../src/screens/Warmup";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

const mount = (node: ReactNode) => act(() => root.render(node));

/** The accessible names of the outside links on the page. */
const outsideLinks = () =>
  [...host.querySelectorAll('a[target="_blank"]')].map((a) => a.getAttribute("aria-label") ?? a.textContent);

it("the Feedback link says it opens in a new tab", () => {
  mount(createElement(TopBar, { route: { name: "today" } }));
  expect(outsideLinks()).toEqual(["Feedback (opens in a new tab)"]);
});

it("the outside links on NeetCode, review rows included, and on a Lesson say they open in a new tab", () => {
  const store = createStore(new FakeStorage());
  const { slug, name } = PROBLEMS[0];
  store.update((s) => ({ ...s, solved: { [slug]: "before" }, shaky: { [slug]: true } }));
  const saysNewTab = expect.stringMatching(/ \(opens in a new tab\)$/);

  mount(createElement(StateProvider, { store, children: createElement(NeetCode) }));
  expect(outsideLinks()).toContain(`Open ${name} on neetcode.io (opens in a new tab)`);
  for (const link of outsideLinks()) expect(link).toEqual(saysNewTab);

  // The mock interview has no diagram on open, so Mermaid stays out of this test.
  const { id, primer } = lessons.find((l) => l.kind === "mock")!;
  mount(createElement(StateProvider, { store, children: createElement(Lesson, { id }) }));
  expect(outsideLinks().length).toBeGreaterThanOrEqual(primer.length);
  for (const link of outsideLinks()) expect(link).toEqual(saysNewTab);
});

it("the Warm-up answer button matches its state and never points at a missing element", () => {
  const lesson = lessons.find((l) => l.recall.length > 0)!;
  const store = createStore(new FakeStorage());
  store.update((s) => ({ ...s, recall: { [questionKey(lesson.id, lesson.recall[0].id)]: { box: 0, due: "2026-01-01" } } }));
  mount(createElement(StateProvider, { store, children: createElement(Warmup) }));

  const button = host.querySelector<HTMLButtonElement>("button[aria-expanded]")!;
  const check = (label: string, expanded: string) => {
    expect(button.textContent).toBe(label);
    expect(button.getAttribute("aria-expanded")).toBe(expanded);
    const target = button.getAttribute("aria-controls");
    if (target !== null) expect(document.getElementById(target)).not.toBeNull();
  };
  check("Show answer", "false");
  act(() => button.click());
  check("Hide answer", "true");
  act(() => button.click());
  check("Show answer", "false");
});
