// @vitest-environment jsdom
// The button on Today that hides the 3D office, against a fake scene that counts how often it is loaded and started.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { STEPS } from "../src/content/videos";
import { OFFICE_HIDDEN_KEY } from "../src/logic/state";
import { createStore } from "../src/logic/store";
import { Today } from "../src/screens/Today";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

const scene = vi.hoisted(() => ({ loads: 0, started: 0, disposed: 0, walks: [] as string[] }));
vi.mock("../src/office/scene", () => {
  scene.loads++;
  return {
    createOffice() {
      scene.started++;
      return {
        update() {},
        walkTo: (to: string) => void scene.walks.push(to),
        canWalk: () => true,
        dispose: () => void scene.disposed++,
      };
    },
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let storage: FakeStorage;

beforeEach(() => {
  storage = new FakeStorage();
  Object.assign(scene, { started: 0, disposed: 0, walks: [] });
});
afterEach(async () => {
  await close();
  history.replaceState(null, "", "/"); // a followed link leaves its hash
});

/** Open Today as a page load would, on what this browser has stored. The next Step has a Board. */
async function open() {
  const store = createStore(storage);
  const before = STEPS.slice(0, STEPS.findIndex((s) => s.kind === "your-turn"));
  store.update((s) => ({ ...s, videos: Object.fromEntries(before.map((x) => [x.id, "2026-01-05"])) }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(createElement(StateProvider, { store, children: createElement(Today) })));
  await act(async () => vi.dynamicImportSettled());
}
async function close() {
  await act(async () => root.unmount());
  host.remove();
}

const office = () => host.querySelector('[aria-label="Your office"]');
const button = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === label);
/** Click the Step card's Open whiteboard. True when the browser follows the link itself. */
async function clickWhiteboard() {
  const a = [...host.querySelectorAll("a")].find((x) => x.textContent === "Open whiteboard")!;
  let followed = false;
  await act(async () => void (followed = a.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))));
  return followed;
}

// First in this file: the scene module loads once per file, so only here can `loads` still be 0.
it("while hidden, the office never loads and a card's link goes straight to its page", async () => {
  storage.setItem(OFFICE_HIDDEN_KEY, "1");
  await open();
  expect(office()).toBeNull();
  expect(scene.loads).toBe(0);
  expect(await clickWhiteboard()).toBe(true);
});

it("shows by default, and a card's link walks there first", async () => {
  await open();
  expect(office()).not.toBeNull();
  expect(scene.started).toBe(1);
  expect(await clickWhiteboard()).toBe(false);
  expect(scene.walks).toEqual(["step"]);
});

it("hiding the office during a walk follows the clicked link", async () => {
  await open();
  await clickWhiteboard();
  expect(location.hash).toBe(""); // held back for the walk
  await act(async () => button("Hide the 3D office")!.click());
  expect(location.hash).toBe("#/whiteboard/bitly-your-turn");
});

it("hiding the office does not follow a link given up for another station", async () => {
  await open();
  await clickWhiteboard();
  await act(async () => button("Trophy shelf")!.click());
  await act(async () => button("Hide the 3D office")!.click());
  expect(location.hash).toBe("");
});

it("one button hides the office and brings it back, keeps the focus, and is remembered in this browser", async () => {
  await open();
  const toggle = button("Hide the 3D office")!;
  toggle.focus();
  await act(async () => toggle.click());
  expect(office()).toBeNull();
  expect(scene.disposed).toBe(1);
  expect(document.activeElement).toBe(button("Show the 3D office"));

  await close();
  await open(); // the next visit
  expect(office()).toBeNull();
  expect(scene.started).toBe(1);

  await act(async () => button("Show the 3D office")!.click());
  await act(async () => vi.dynamicImportSettled());
  expect(office()).not.toBeNull();
  expect(scene.started).toBe(2);
  expect(storage.getItem(OFFICE_HIDDEN_KEY)).toBeNull();
});
