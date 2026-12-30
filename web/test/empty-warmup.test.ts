// @vitest-environment jsdom
// Today before the first Warm-up question exists: one line instead of a card, and a count out of 2.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { lessons } from "../src/content/lessons";
import { STEPS } from "../src/content/videos";
import { questionKey } from "../src/logic/lesson";
import { todayPicks } from "../src/logic/neetcode";
import { setSolved } from "../src/logic/neetcode-list";
import { createStore, type Store } from "../src/logic/store";
import { tick } from "../src/logic/videoPlan";
import type { OfficeSceneProps } from "../src/office/OfficeScene";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

const office = vi.hoisted(() => ({ props: null as OfficeSceneProps | null }));
vi.mock("../src/office/OfficeScene", () => ({
  OfficeScene: (props: OfficeSceneProps) => {
    office.props = props;
    return null;
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-11-16";
const LINE = "Nothing to warm up yet. Questions you miss in a Recall check come back here.";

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
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Today) })));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

/** Card headings, and the "k of n" count next to the h1. */
const cards = () => [...host.querySelectorAll(`ol[aria-label="Today's quests"] > li h2`)].map((h) => h.id);
const count = () => /(\d of \d) done/.exec(host.textContent!)?.[1];

it("a new learner starts at 0 of 2, with one line for the Warm-up", () => {
  expect(count()).toBe("0 of 2");
  expect(cards()).toEqual(["quest-neetcode", "quest-step"]);
  expect(host.textContent!.split(LINE)).toHaveLength(2); // once
});

it("both quests done clear the day, as before", () => {
  act(() => store.update((s) => tick(s, STEPS[0].id, DAY)));
  expect(count()).toBe("1 of 2");
  expect(host.querySelector("h1")!.textContent).toBe("Today’s quests");
  act(() => store.update((s) => todayPicks(s, DAY).reduce((t, p) => setSolved(t, p.slug, true, DAY), s)));
  expect(count()).toBe("2 of 2");
  expect(host.querySelector("h1")!.textContent).toBe("Day cleared.");
});

it("the card and the count of 3 come back with the first question", () => {
  const lesson = lessons.find((l) => l.recall.length > 0)!;
  act(() => store.update((s) => ({ ...s, recall: { [questionKey(lesson.id, lesson.recall[0].id)]: { box: 0, due: DAY } } })));
  expect(count()).toBe("0 of 3");
  expect(cards()).toEqual(["quest-warmup", "quest-neetcode", "quest-step"]);
  expect(host.textContent).not.toContain(LINE);
});

it("the office's flashcard corner still leads to the line", () => {
  act(() => office.props!.onArrive("warmup"));
  expect(document.activeElement?.textContent).toBe(LINE);
});
