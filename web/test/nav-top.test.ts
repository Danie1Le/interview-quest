// @vitest-environment jsdom
// A top-bar link of the section already open scrolls to the top (#65). Any other click is left to the browser.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "../src/App";
import { createStore } from "../src/logic/store";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

const sync = vi.hoisted(() => ({ session: {}, view: { email: null, status: null as string | null } }));
vi.mock("../src/syncSession", () => ({ syncShown: () => true, useSync: () => sync }));
vi.mock("../src/office/OfficeScene", () => ({ OfficeScene: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

Element.prototype.scrollIntoView = () => {}; // missing in jsdom

const SMOOTH = [[{ top: 0, behavior: "smooth" }]];

let host: HTMLDivElement;
let root: Root;
const scrollTo = vi.fn();

beforeEach(() => {
  scrollTo.mockClear();
  vi.stubGlobal("scrollTo", scrollTo); // missing in jsdom
  sync.view.status = null;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
});

const open = (hash: string) => {
  history.replaceState(null, "", hash || "/");
  act(() => root.render(createElement(StateProvider, { store: createStore(new FakeStorage()), children: createElement(App) })));
};
/** Click the top-bar link with this text or label; false when the app prevented the browser's own action. */
const click = (name: string, keys: MouseEventInit = {}) => {
  const a = [...host.querySelectorAll<HTMLElement>("header a")].find((l) => (l.getAttribute("aria-label") ?? l.textContent) === name)!;
  act(() => a.focus());
  let left = true;
  act(() => void (left = a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ...keys }))));
  expect(document.activeElement).toBe(a);
  return left;
};

it.each([
  ["#/", "Today"],
  ["", "Today"], // opened without a hash
  ["#/", "Interview Quest"],
  ["#/neetcode", "NeetCode"],
  ["#/roadmap", "System Design"],
  ["#/whiteboard", "Whiteboard"],
  ["#/backup", "Backup"],
  ["#/backup", "Sync"],
  ["#/backup", "Sync: Synced"],
])("on %s, %s scrolls smoothly to the top", (hash, name) => {
  if (name === "Sync: Synced") sync.view.status = "synced";
  open(hash);
  expect(click(name)).toBe(false);
  expect(scrollTo.mock.calls).toEqual(SMOOTH);
  expect(location.hash).toBe(hash);
});

it("is instant under reduced motion", () => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduced-motion"), addEventListener() {}, removeEventListener() {} }));
  open("#/neetcode");
  click("NeetCode");
  expect(scrollTo.mock.calls).toEqual([[{ top: 0, behavior: "auto" }]]);
});

it.each(["ctrlKey", "metaKey", "shiftKey", "altKey"])("a click with %s is left to the browser", (key) => {
  open("#/neetcode");
  expect(click("NeetCode", { [key]: true })).toBe(true);
  expect(scrollTo).not.toHaveBeenCalled();
});

it("a link to another section opens it at the top as before", async () => {
  open("#/neetcode");
  const changed = new Promise((r) => window.addEventListener("hashchange", r, { once: true }));
  expect(click("Backup")).toBe(true);
  await act(() => changed);
  expect(location.hash).toBe("#/backup");
  expect(host.querySelector("h1")?.textContent).toBe("Backup");
  expect(scrollTo.mock.calls).toEqual([[0, 0]]);
});
