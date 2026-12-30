// @vitest-environment jsdom
// A Step's Board shows what to design, and Mark done ticks the Step there.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { lessonById } from "../src/content/lessons";
import { createStore, type Store } from "../src/logic/store";
import { tick } from "../src/logic/videoPlan";
import { FREE_BOARD } from "../src/logic/whiteboard";
import { Whiteboard } from "../src/screens/Whiteboard";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let store: Store;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 16, 23, 59, 30));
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

const open = (id: string) =>
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Whiteboard, { key: id, id }) })));
const brief = () => host.querySelector('section[aria-label="What to design"]');
const button = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === label);
const items = () => [...(brief()?.querySelectorAll("li") ?? [])].map((li) => li.textContent);
/** A real click on a focused button: from the keyboard `pointerType` is "" and `detail` 0. jsdom's click moves no focus. */
const press = (b: HTMLElement, pointerType: string, detail = 1) => {
  b.focus();
  act(() => void b.dispatchEvent(new PointerEvent("click", { bubbles: true, detail, pointerType })));
};
/** Press Space where the focus is: true when the Board takes it for panning, so it presses no button. */
const spacePans = () => {
  const space = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
  act(() => void document.activeElement!.dispatchEvent(space));
  return space.defaultPrevented;
};
/** The text of a Lesson's inline HTML. */
const text = (html: string) => Object.assign(document.createElement("div"), { innerHTML: html }).textContent;

describe("what to design", () => {
  it.each([
    ["bitly-your-turn", "pastebin-url-shortener"],
    ["bitly-redo", "pastebin-url-shortener"],
    ["top-k-your-turn", "sales-rank"],
  ])("%s shows its design Lesson's prompt, with the points behind Show checklist", (id, lessonId) => {
    const { title, interview } = lessonById(lessonId)!;
    open(id);
    expect(brief()?.textContent).toContain(`Interview prompt · ${title}`);
    expect(brief()?.textContent).toContain(text(interview.prompt));
    expect(items()).toEqual([]);
    act(() => button("Show checklist")!.click());
    expect(items()).toEqual(interview.points.map(text));
  });

  it.each([
    ["a mouse click, Space pans the Board and leaves the checklist open", "mouse", 1, true],
    ["a tap, the button keeps the focus and Space", "touch", 1, false],
    ["a click with no pointer type (a screen reader, an older browser), the button keeps them too", "", 1, false],
    ["the keyboard, the button keeps them too", "", 0, false],
  ])("after Show checklist with %s", (_how, pointerType, detail, pans) => {
    open("bitly-your-turn");
    const toggle = button("Show checklist")!;
    press(toggle, pointerType, detail);
    expect(items().length).toBeGreaterThan(0);
    expect(document.activeElement === toggle).toBe(!pans);
    expect(spacePans()).toBe(pans);
  });

  it.each([
    ["no Lesson", "yelp-your-turn"],
    ["only a concept Lesson", "youtube-your-turn"],
  ])("a Step with %s shows the Delivery Framework headings", (_what, id) => {
    open(id);
    expect(items()).toEqual(["Requirements", "Core entities", "API", "High-level design", "Deep dives"]);
    expect(button("Show checklist")).toBeUndefined();
  });

  it("the free Board stays as it was", () => {
    open("yelp-your-turn");
    expect(brief()).not.toBeNull();
    open(FREE_BOARD);
    expect(brief()).toBeNull();
    expect(button("Mark done")).toBeUndefined();
  });
});

describe("Space after a toolbar button, on the free Board", () => {
  const tool = (label: string) => host.querySelector<HTMLElement>(`[role="toolbar"] button[aria-label="${label}"]`)!;

  it.each(["Rectangle", "Light fill"])("%s: pans after a mouse click, presses the button again after a tap or a key", (label) => {
    open(FREE_BOARD);
    press(tool(label), "mouse");
    expect(tool(label).getAttribute("aria-pressed")).toBe("true");
    expect(spacePans()).toBe(true);
    for (const [pointerType, detail] of [["touch", 1], ["", 0]] as const) {
      press(tool(label), pointerType, detail);
      expect(document.activeElement).toBe(tool(label));
      expect(spacePans()).toBe(false);
      act(() => tool(label).blur());
    }
  });

  it("Clear board still opens its dialog with the focus on Cancel", () => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true; // missing in jsdom
    };
    store.saveBoard(FREE_BOARD, [{ id: "a", kind: "rect", x: 10, y: 20, w: 100, h: 50 }]);
    open(FREE_BOARD);
    press(tool("Clear board"), "mouse");
    expect(document.activeElement).toBe(button("Cancel"));
  });
});

describe("Mark done", () => {
  it("ticks the Step with the day of the click, says so, and keeps the focus there", () => {
    open("yelp-your-turn");
    expect(button("Mark done")).toBeDefined();
    vi.setSystemTime(new Date(2026, 10, 17, 0, 0, 10)); // clock only: the screen is from before midnight
    press(button("Mark done")!, "mouse");
    expect(store.getSnapshot().state.videos).toEqual({ "yelp-your-turn": "2026-11-17" });
    expect(button("Mark done")).toBeUndefined();
    expect(document.activeElement?.textContent).toBe("Step done today.");
    expect(document.activeElement?.getAttribute("role")).toBe("status");
  });

  it("a Step done earlier shows its date, and can be done again after an untick elsewhere", () => {
    store.update((s) => tick(s, "yelp-your-turn", "2026-11-09"));
    open("yelp-your-turn");
    expect(brief()?.textContent).toContain("Step done on 9 November 2026.");
    expect(button("Mark done")).toBeUndefined();
    act(() => store.update((s) => ({ ...s, videos: {} })));
    expect(button("Mark done")).toBeDefined();
  });
});
