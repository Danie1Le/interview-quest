// @vitest-environment jsdom
// A tab left open past midnight: what is written after midnight carries the new day.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { lessons } from "../src/content/lessons";
import { questionKey } from "../src/logic/lesson";
import { todayPicks } from "../src/logic/neetcode";
import { createStore, type Store } from "../src/logic/store";
import { NeetCode } from "../src/screens/NeetCode";
import { Warmup } from "../src/screens/Warmup";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-11-16";
const NEXT = "2026-11-17";
const BEFORE_MIDNIGHT = new Date(2026, 10, 16, 23, 59, 30);
const AFTER_MIDNIGHT = new Date(2026, 10, 17, 0, 0, 10);

let host: HTMLDivElement;
let root: Root;
let store: Store;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(BEFORE_MIDNIGHT);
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

const mount = (screen: ComponentType) =>
  act(() => root.render(createElement(StateProvider, { store, children: createElement(screen) })));
const click = (el: Element) => act(() => (el as HTMLElement).click());
const button = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === label)!;
const todayBoxes = () => [...host.querySelectorAll<HTMLInputElement>('input[id^="today-"]')];

describe("NeetCode past midnight", () => {
  it("dates a tick with the new day, before the screen has re-rendered", () => {
    const [first] = todayPicks(store.getSnapshot().state, DAY);
    mount(NeetCode);
    vi.setSystemTime(AFTER_MIDNIGHT); // clock only: no timer has fired
    click(todayBoxes()[0]);
    expect(store.getSnapshot().state.solved[first.slug]).toBe(NEXT);
    expect(todayBoxes().find((b) => b.id === `today-${first.slug}`)?.checked).toBe(true);
  });

  it("dates a Shaky review with the new day", () => {
    const [first] = todayPicks(store.getSnapshot().state, DAY);
    store.update((s) => ({ ...s, solved: { [first.slug]: "before" }, shaky: { [first.slug]: true } }));
    mount(NeetCode);
    vi.setSystemTime(AFTER_MIDNIGHT);
    click(button("Reviewed"));
    expect(store.getSnapshot().state.reviews).toEqual([{ slug: first.slug, date: NEXT }]);
  });

  it("moves on to the new day's picks while left open", () => {
    const [first] = todayPicks(store.getSnapshot().state, DAY);
    mount(NeetCode);
    click(todayBoxes()[0]);
    expect(todayBoxes().map((b) => b.id)).toContain(`today-${first.slug}`); // solved today stays listed
    act(() => vi.advanceTimersByTime(60_000));
    expect(todayBoxes().map((b) => b.id)).not.toContain(`today-${first.slug}`);
  });
});

describe("Warm-up past midnight", () => {
  it("dates each answer with the day it was given and keeps the list", () => {
    const lesson = lessons.find((l) => l.recall.length >= 2)!;
    const [a, b] = lesson.recall.map((q) => questionKey(lesson.id, q.id));
    const card = { box: 0, due: DAY } as const;
    store.update((s) => ({ ...s, recall: { [a]: card, [b]: card } }));
    mount(Warmup);
    const answer = () => {
      click(button("Show answer"));
      click(button("Got it"));
    };
    answer();
    vi.setSystemTime(AFTER_MIDNIGHT);
    expect(host.textContent).toContain("2 of 2");
    answer();
    expect(store.getSnapshot().state.recall[a]).toEqual({ box: 1, due: "2026-11-19", seen: DAY });
    expect(store.getSnapshot().state.recall[b]).toEqual({ box: 1, due: "2026-11-20", seen: NEXT });
    expect(host.textContent).toContain("Warm-up done.");
  });
});
