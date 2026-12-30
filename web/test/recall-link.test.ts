// @vitest-environment jsdom
// After a Step is marked watched, Today links to its Lesson's Recall check, and the link opens the Lesson there.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "../src/App";
import { lessonById } from "../src/content/lessons";
import { STEPS } from "../src/content/videos";
import { todayPicks } from "../src/logic/neetcode";
import { setSolved } from "../src/logic/neetcode-list";
import { createStore, type Store } from "../src/logic/store";
import { parseRoute } from "../src/router";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

vi.mock("../src/office/OfficeScene", () => ({ OfficeScene: () => null }));
vi.mock("../src/components/MermaidDiagram", () => ({ MermaidDiagram: () => null }));
Element.prototype.scrollIntoView = () => {}; // missing in jsdom

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-11-16";

let host: HTMLDivElement;
let root: Root;
let store: Store;

beforeEach(() => {
  store = createStore(new FakeStorage());
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  history.replaceState(null, "", "/");
  vi.useRealTimers();
});

const mount = (screen: ComponentType) =>
  act(() => root.render(createElement(StateProvider, { store, children: createElement(screen) })));
const link = () => [...host.querySelectorAll("a")].find((a) => a.textContent!.startsWith("Recall check: "));

describe("Today after a Step", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 16, 12));
  });

  /** Tick these Steps today, finish these Lessons, and open Today. */
  const open = (steps: string[], finished: string[] = []) => {
    for (const id of steps) expect(STEPS.some((s) => s.id === id)).toBe(true);
    store.update((s) => ({
      ...s,
      videos: Object.fromEntries(steps.map((id) => [id, DAY])),
      lessons: Object.fromEntries(finished.map((id) => [id, { done: "2026-11-02" }])),
    }));
    mount(Today);
  };

  it("links to the related Lesson's Recall check once the Step is marked watched", () => {
    mount(Today);
    expect(link()).toBeUndefined();
    act(() => [...host.querySelectorAll("button")].find((b) => b.textContent === "Mark watched")!.click());
    expect(link()?.textContent).toBe(`Recall check: ${lessonById("interview-approach")!.title}`);
    expect(link()?.getAttribute("href")).toBe("#/lesson/interview-approach/recall");
  });

  it("clears the day with the Recall check still open", () => {
    open(["how-to-prepare"]);
    act(() => store.update((s) => todayPicks(s, DAY).reduce((t, p) => setSolved(t, p.slug, true, DAY), s)));
    expect(link()).toBeDefined();
    expect(host.querySelector("h1")?.textContent).toBe("Day cleared.");
  });

  it("moves on to the second related Lesson once the first is finished", () => {
    open(["caching"], ["where-to-cache"]);
    expect(link()?.getAttribute("href")).toBe("#/lesson/cache-update-strategies/recall");
  });

  it.each<[string, string[], string[]]>([
    ["its Recall check is finished", ["how-to-prepare"], ["interview-approach"]],
    ["the Step has no related Lesson", ["yelp-mock-1"], []],
    ["the related Lesson has no Recall check", ["delivery-framework-review"], []],
    ["the Step was designed, not watched", ["bitly-your-turn"], []],
  ])("shows no link when %s", (_when, steps, finished) => {
    open(steps, finished);
    expect(host.textContent).toContain("Step done today.");
    expect(link()).toBeUndefined();
  });
});

it("the link opens the Lesson at its Recall check, with the focus there", async () => {
  expect(parseRoute("#/lesson/interview-approach/recall")).toEqual({ name: "lesson", id: "interview-approach", recall: true });
  history.replaceState(null, "", "#/lesson/interview-approach/recall");
  mount(App);
  expect(host.querySelector("h1")?.textContent).toBe(lessonById("interview-approach")!.title);
  await vi.waitFor(() => expect(document.activeElement?.textContent).toBe("Recall check"));
});
