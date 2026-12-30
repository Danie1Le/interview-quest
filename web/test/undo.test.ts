// @vitest-environment jsdom
// Undo after an untick, and after a Step is marked done on Today: the exact old value comes back, also through Sync.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { STEPS } from "../src/content/videos";
import { PROBLEMS } from "../src/data/neetcode";
import { setSolved } from "../src/logic/neetcode-list";
import { STORAGE_KEY, type StateV2 } from "../src/logic/state";
import { createStore, type Store } from "../src/logic/store";
import { mergeSync } from "../src/logic/sync";
import { setStart, tick } from "../src/logic/videoPlan";
import { NeetCode } from "../src/screens/NeetCode";
import { Roadmap } from "../src/screens/Roadmap";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

vi.mock("../src/office/OfficeScene", () => ({ OfficeScene: () => null }));
Element.prototype.scrollIntoView = () => {}; // missing in jsdom

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-11-16";
const OLD = "2026-11-02"; // a Monday, two weeks before
const [P, OTHER] = PROBLEMS;
const STEP = STEPS[0].id;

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
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const mount = (screen: ComponentType) =>
  act(() => root.render(createElement(StateProvider, { store, children: createElement(screen) })));
const now = () => store.getSnapshot().state;
const click = (el: HTMLElement) => act(() => el.click());
const button = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === label);
const box = (id: string) => document.getElementById(id) as HTMLInputElement;
/** The announced line that holds the Undo button; undefined while Undo is not offered. */
const line = () => button("Undo")?.closest('[role="status"]')?.textContent;
/** Let a second pass, so the next change has a later time. */
const later = () => vi.advanceTimersByTime(1000);
const press = (el: Element, init: KeyboardEventInit) =>
  act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init })));

describe("Undo after unticking a problem", () => {
  it.each<[string, StateV2["solved"][string]]>([
    ["the day it was solved", OLD],
    ["solved before", "before"],
  ])("brings back %s and keeps the Shaky mark", (_name, value) => {
    store.update((s) => ({ ...s, solved: { [P.slug]: value }, shaky: { [P.slug]: true } }));
    mount(NeetCode);
    expect(line()).toBeUndefined();
    click(box(`list-${P.slug}`));
    expect(now().solved).toEqual({});
    expect(line()).toContain(`${P.name} unticked.`);

    click(button("Undo")!);
    expect(now().solved).toEqual({ [P.slug]: value });
    expect(now().shaky).toEqual({ [P.slug]: true });
    expect(line()).toBeUndefined();
    expect(document.activeElement?.id).toBe(`list-${P.slug}`);
  });

  it("works on Today too", () => {
    store.update((s) => setSolved(s, P.slug, true, DAY));
    mount(Today);
    click(box(`solved-${P.slug}`));
    expect(now().solved).toEqual({});
    expect(line()).toContain(`${P.name} unticked.`);
    click(button("Undo")!);
    expect(now().solved).toEqual({ [P.slug]: DAY });
    expect(document.activeElement?.id).toBe(`solved-${P.slug}`);
  });

  it("works with Ctrl+Z from the checkbox, but not while typing in a field", () => {
    store.update((s) => setSolved(s, P.slug, true, OLD));
    mount(NeetCode);
    click(box(`list-${P.slug}`));
    expect(line()).toContain("or Ctrl+Z");
    press(host.querySelector("textarea")!, { key: "z", ctrlKey: true });
    expect(now().solved).toEqual({});
    press(box(`list-${P.slug}`), { key: "z", ctrlKey: true });
    expect(now().solved).toEqual({ [P.slug]: OLD });
  });
});

describe("Undo and the Start date", () => {
  it("unticking the only Step: its day and the automatic Start date come back, still automatic", () => {
    store.update((s) => tick(s, STEP, OLD));
    mount(Roadmap);
    click(box(`step-${STEP}`));
    expect(now()).toMatchObject({ videos: {}, start: null });
    expect(line()).toContain("Step 1 unticked.");
    click(button("Undo")!);
    expect(now()).toMatchObject({ videos: { [STEP]: OLD }, start: OLD });
    expect(now().changed.start).toBeUndefined();
    expect(document.activeElement?.id).toBe(`step-${STEP}`);
  });

  it("marking the first Step watched on Today: nothing is ticked and the Start date is open again", () => {
    mount(Today);
    click(button("Mark watched")!);
    expect(now()).toMatchObject({ videos: { [STEP]: DAY }, start: DAY });
    expect(line()).toContain("Step 1 done.");
    click(button("Undo")!);
    expect(now()).toMatchObject({ videos: {}, start: null });
    expect(now().changed.start).toBeUndefined();
    expect(document.activeElement?.textContent).toBe(`Step 1: ${STEPS[0].title}`);
    expect(button("Mark watched")).toBeDefined();
  });

  it("the first Step after a Reset: the Start date is open again too", () => {
    store.update((s) => tick(s, STEP, OLD));
    store.reset();
    mount(Today);
    click(button("Mark watched")!);
    expect(now().start).toBe(DAY);
    click(button("Undo")!);
    expect(now()).toMatchObject({ videos: {}, start: null });
  });

  it("a Start date set by hand before the Undo stays", () => {
    store.update((s) => tick(s, STEP, OLD));
    mount(Roadmap);
    click(box(`step-${STEP}`));
    later();
    act(() => store.update((s) => setStart(s, "2026-11-23", Date.now())!));
    click(button("Undo")!);
    expect(now()).toMatchObject({ videos: { [STEP]: OLD }, start: "2026-11-23" });
  });
});

describe("Undo when progress changes elsewhere first", () => {
  const copy = () => JSON.parse(JSON.stringify({ ...now(), boards: {} })) as StateV2;
  /** What the sync engine does with a pulled copy. */
  const pull = (remote: StateV2) => act(() => void store.applySync(mergeSync(store.syncData(), remote, Date.now())!));

  beforeEach(() => {
    store.update((s) => setSolved(s, P.slug, true, OLD));
    mount(NeetCode);
  });

  it("holds through Sync, with what the other device added", () => {
    const old = copy();
    later();
    click(box(`list-${P.slug}`));
    const unticked = copy(); // pushed before Undo
    later();
    pull({ ...old, solved: { ...old.solved, [OTHER.slug]: DAY }, changed: { ...old.changed, [`solved/${OTHER.slug}`]: Date.now() } });
    expect(now().solved).toEqual({ [OTHER.slug]: DAY });
    expect(line()).toContain(`${P.name} unticked.`);
    later();
    click(button("Undo")!);
    pull(unticked);
    expect(now().solved).toEqual({ [P.slug]: OLD, [OTHER.slug]: DAY });
  });

  it("is not offered any more once the other device solved the problem again", () => {
    const other = copy();
    later();
    click(box(`list-${P.slug}`));
    expect(line()).toContain(`${P.name} unticked.`);
    later();
    pull({ ...other, solved: { [P.slug]: DAY }, changed: { ...other.changed, [`solved/${P.slug}`]: Date.now() } });
    expect(line()).toBeUndefined();
    expect(now().solved).toEqual({ [P.slug]: DAY });
  });

  it("keeps what another tab saved", () => {
    later();
    click(box(`list-${P.slug}`));
    expect(line()).toContain(`${P.name} unticked.`);
    const tab = copy();
    later();
    const newValue = JSON.stringify({ ...tab, solved: { [OTHER.slug]: DAY }, changed: { ...tab.changed, [`solved/${OTHER.slug}`]: Date.now() } });
    act(() => void window.dispatchEvent(Object.assign(new Event("storage"), { key: STORAGE_KEY, newValue })));
    click(button("Undo")!);
    expect(now().solved).toEqual({ [P.slug]: OLD, [OTHER.slug]: DAY });
  });
});
