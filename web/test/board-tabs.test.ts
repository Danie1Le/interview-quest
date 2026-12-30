// @vitest-environment jsdom
// The same Board open in two tabs: two stores on one storage, each told of the other's writes, as browser tabs are.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { exportFile, parseImport } from "../src/logic/backup";
import { STORAGE_KEY, seed } from "../src/logic/state";
import type { StorageLike } from "../src/logic/storage";
import { createStore, type Store } from "../src/logic/store";
import { BOARDS_KEY, FREE_BOARD, loadBoard, type Shape } from "../src/logic/whiteboard";
import { Whiteboard } from "../src/screens/Whiteboard";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.setPointerCapture = () => {}; // missing in jsdom

const STEP_BOARD = "bitly-your-turn";
const box: Shape = { id: "a", kind: "rect", x: 10, y: 20, w: 100, h: 50 };

interface Tab {
  store: Store;
  host: HTMLElement;
  root: Root;
  /** Where this tab gets its `storage` events. */
  events: EventTarget;
}

let shared: FakeStorage;
let tabs: Tab[];
/** `storage` events on their way to the other tabs: a tab handles them after its own running code, never during it. */
let mail: (() => void)[];

/** Open a tab with Board `id`, or with another screen when there is none. */
function openTab(id?: string): Tab {
  const events = new EventTarget();
  /** As in a browser: only a changed value is told, and never to the tab that wrote it. */
  const tell = (key: string, was: string | null, newValue: string | null) => {
    if (was === newValue) return;
    for (const tab of tabs.filter((t) => t.events !== events)) {
      mail.push(() => void tab.events.dispatchEvent(Object.assign(new Event("storage"), { key, newValue })));
    }
  };
  const storage: StorageLike = {
    get length() {
      return shared.length;
    },
    key: (i) => shared.key(i),
    getItem: (k) => shared.getItem(k),
    setItem(k, v) {
      const was = shared.getItem(k);
      shared.setItem(k, v);
      tell(k, was, v);
    },
    removeItem(k) {
      const was = shared.getItem(k);
      shared.removeItem(k);
      tell(k, was, null);
    },
  };
  const real = createStore(storage);
  const store: Store = { ...real, listen: () => real.listen(events) }; // both tabs share jsdom's one window
  const host = document.createElement("div");
  document.body.append(host);
  const tab = { store, host, root: createRoot(host), events };
  const children = id === undefined ? null : createElement(Whiteboard, { key: id, id });
  act(() => tab.root.render(createElement(StateProvider, { store, children })));
  tabs.push(tab);
  return tab;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 16, 12));
  shared = new FakeStorage({ [BOARDS_KEY]: JSON.stringify({ [FREE_BOARD]: [box], [STEP_BOARD]: [box] }) });
  tabs = [];
  mail = [];
});
afterEach(() => {
  for (const t of tabs) {
    act(() => t.root.unmount());
    t.host.remove();
  }
  vi.useRealTimers();
});

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const deliver = () => act(() => mail.splice(0).forEach((send) => send()));
/** Let both tabs save and hear of it, until neither has anything left to save. */
const settle = () => {
  for (let round = 0; round < 5; round++) {
    wait(400);
    if (mail.length === 0) return;
    deliver();
  }
  throw new Error("the tabs never stop saving");
};

const button = (tab: Tab, label: string) => tab.host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
const click = (tab: Tab, label: string) => act(() => button(tab, label).click());
const pointer = (tab: Tab, type: "down" | "move" | "up", x: number, y: number) => {
  const e = new PointerEvent(`pointer${type}`, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1 });
  act(() => void tab.host.querySelector("svg[role='img']")!.dispatchEvent(e));
};
const drag = (tab: Tab, from: [number, number], to: [number, number]) => {
  pointer(tab, "down", ...from);
  pointer(tab, "move", ...to);
  pointer(tab, "up", ...to);
};
/** Draw a rectangle whose left edge is at `x`; the tests name each shape by that. */
const draw = (tab: Tab, x: number) => {
  click(tab, "Rectangle");
  drag(tab, [x, 300], [x + 40, 340]);
};
const moveBox = (tab: Tab, dx: number) => drag(tab, [50, 40], [50 + dx, 40]);
const deleteBox = (tab: Tab) => {
  drag(tab, [50, 40], [50, 40]); // a click selects it
  click(tab, "Delete selected");
};

/** The left edges of the shapes on the tab's canvas, and of those in storage. */
const shown = (tab: Tab) =>
  [...tab.host.querySelectorAll("g[data-shapes] > g")].map((g) => Number(g.querySelector("rect, tspan")!.getAttribute("x")));
const saved = (id = FREE_BOARD) => loadBoard(shared, id).map((s) => ("points" in s ? s.points[0][0] : s.x));

describe("strokes from both tabs are kept", () => {
  it("the site's data cleared while a Board is open: the next stroke saves the whole drawing", () => {
    const a = openTab(FREE_BOARD);
    draw(a, 200);
    settle();
    shared.removeItem(BOARDS_KEY);
    shared.removeItem(STORAGE_KEY);
    draw(a, 300);
    settle();
    expect(shown(a)).toEqual([10, 200, 300]);
    expect(saved()).toEqual([10, 200, 300]);
  });

  it.each([
    ["the free Board", FREE_BOARD],
    ["a Step's Board", STEP_BOARD],
  ])("%s: each tab shows what the other drew, and neither saves over it", (_name, id) => {
    const [a, b] = [openTab(id), openTab(id)];
    draw(a, 200);
    settle();
    expect(shown(b)).toEqual([10, 200]);
    draw(b, 300);
    settle();
    expect(saved(id)).toEqual([10, 200, 300]);
    expect(shown(a)).toEqual([10, 200, 300]);
  });

  it("a stroke being drawn when the other tab saves", () => {
    const [a, b] = [openTab(FREE_BOARD), openTab(FREE_BOARD)];
    click(b, "Rectangle");
    pointer(b, "down", 300, 300);
    pointer(b, "move", 340, 340);
    draw(a, 200);
    settle();
    expect(shown(b)).toEqual([10, 300]); // nothing moves under the pointer
    pointer(b, "up", 340, 340);
    settle();
    expect(saved()).toEqual([10, 200, 300]);
    expect(shown(b)).toEqual([10, 200, 300]);
  });

  it("text being typed when the other tab saves", () => {
    const [a, b] = [openTab(FREE_BOARD), openTab(FREE_BOARD)];
    click(b, "Text");
    pointer(b, "down", 300, 300);
    const field = b.host.querySelector("textarea")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field, "Cache");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    draw(a, 200);
    settle();
    expect(b.host.querySelector("textarea")?.value).toBe("Cache");
    pointer(b, "down", 600, 600); // a click elsewhere ends the text
    settle();
    expect(saved()).toEqual([10, 200, 300]);
    expect(loadBoard(shared, FREE_BOARD)[2]).toMatchObject({ kind: "text", text: "Cache" });
  });

  it("a stroke not saved yet when the other tab's save arrives", () => {
    const [a, b] = [openTab(FREE_BOARD), openTab(FREE_BOARD)];
    draw(a, 200);
    wait(200);
    draw(b, 300);
    wait(200); // a has saved, b has not
    deliver();
    settle();
    expect(saved()).toEqual([10, 200, 300]);
    expect(shown(a)).toEqual([10, 200, 300]);
    expect(shown(b)).toEqual([10, 200, 300]);
  });

  it("both tabs save before either hears of the other", () => {
    const [a, b] = [openTab(FREE_BOARD), openTab(FREE_BOARD)];
    draw(a, 200);
    wait(1);
    draw(b, 300);
    wait(400);
    expect(saved()).toEqual([10, 200, 300]);
    settle();
    expect(shown(a)).toEqual([10, 200, 300]);
    expect(shown(b)).toEqual([10, 200, 300]);
  });

  it("a stroke that could not be saved stays when the other tab saves, and is saved with it", () => {
    const [a, b] = [openTab(FREE_BOARD), openTab(FREE_BOARD)];
    const status = () => b.host.querySelector('[role="status"]')!.textContent;
    shared.failSet = true;
    draw(b, 300);
    settle();
    expect(status()).toContain("Not saved");
    shared.failSet = false;
    draw(a, 200);
    settle();
    expect(shown(b)).toEqual([10, 200, 300]);
    expect(saved()).toEqual([10, 200, 300]);
    expect(status()).toBe("Saved in this browser");
  });
});

it.each<[string, (tab: Tab) => void, (tab: Tab) => void, number[]]>([
  ["deleted, then moved", deleteBox, (t) => moveBox(t, 50), [60]],
  ["moved, then deleted", (t) => moveBox(t, 50), deleteBox, []],
])("one shape %s in the other tab at the same time: the last save wins, in both tabs", (_name, first, last, result) => {
  const [a, b] = [openTab(FREE_BOARD), openTab(FREE_BOARD)];
  first(a);
  wait(1);
  last(b);
  settle();
  expect(saved()).toEqual(result);
  expect(shown(a)).toEqual(result);
  expect(shown(b)).toEqual(result);
});

describe("a Board replaced from another tab stays so, plus the strokes made after that", () => {
  it.each([
    ["with nothing going on", false],
    ["with a shape half-moved", true],
  ])("Reset, %s", (_name, moving) => {
    const [board, other] = [openTab(FREE_BOARD), openTab()];
    if (moving) {
      pointer(board, "down", 50, 40);
      pointer(board, "move", 100, 40);
    }
    act(() => void other.store.reset());
    deliver();
    if (moving) pointer(board, "up", 100, 40);
    expect(shown(board)).toEqual([]);
    settle();
    expect(saved()).toEqual([]);
    draw(board, 300);
    settle();
    expect(saved()).toEqual([300]);
  });

  it("Import", () => {
    const [board, other] = [openTab(FREE_BOARD), openTab()];
    const file = exportFile(seed(), "2026-11-16", { [FREE_BOARD]: [{ ...box, x: 400 }] });
    const r = parseImport(file.text, other.store.getSnapshot().state);
    if (!r.ok) throw new Error("import failed");
    act(() => void other.store.applyImport(r));
    deliver();
    expect(shown(board)).toEqual([400]);
    draw(board, 300);
    settle();
    expect(saved()).toEqual([400, 300]);
  });
});

describe("Undo", () => {
  it("starts over with the other tab's drawing, then undoes and redoes only this tab's strokes", () => {
    const [a, b] = [openTab(FREE_BOARD), openTab(FREE_BOARD)];
    draw(b, 300);
    settle();
    draw(a, 200);
    settle();
    expect(button(b, "Undo").disabled).toBe(true);
    draw(b, 500);
    settle();
    click(b, "Undo");
    settle();
    expect(saved()).toEqual([10, 300, 200]);
    expect(shown(a)).toEqual([10, 300, 200]);
    click(b, "Redo");
    settle();
    expect(saved()).toEqual([10, 300, 200, 500]);
    expect(shown(a)).toEqual([10, 300, 200, 500]);
  });

  it("is kept when a sync or another tab's save leaves this Board as it was", () => {
    const [board, other] = [openTab(FREE_BOARD), openTab()];
    draw(board, 300);
    click(board, "Light fill"); // filled first, then coloured: storage gives the two back in the other order
    click(board, "Colour: Red");
    settle();
    act(() => void board.store.applySync(board.store.syncData()));
    expect(button(board, "Undo").disabled).toBe(false);
    act(() => other.store.update((s) => ({ ...s, list: "nc75" })));
    deliver();
    expect(button(board, "Undo").disabled).toBe(false);
  });
});
