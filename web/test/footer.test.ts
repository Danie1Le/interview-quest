// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://example.org/#/warmup" }
// The hosted copy's footer mentions visit counting only while a GoatCounter site code is set.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "../src/App";
import { createStore } from "../src/logic/store";
import { StateProvider } from "../src/StateProvider";
import { FakeStorage } from "./fakeStorage";

const page = vi.hoisted(() => ({ code: "", sync: false }));
vi.mock("../src/logic/counter", () => ({
  get GOATCOUNTER_CODE() {
    return page.code;
  },
}));
vi.mock("../src/syncSession", () => ({ syncShown: () => page.sync, useSync: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const COUNTS = "Counts anonymous visits with GoatCounter. ";
const LOCAL = "Your progress never leaves this browser.";
const SYNC =
  "Progress stays in this browser unless you sign in to sync; then your email and progress are stored with Supabase.";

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

it.each([
  { code: "", sync: false, text: LOCAL },
  { code: "", sync: true, text: SYNC },
  { code: "iq", sync: false, text: COUNTS + LOCAL },
  { code: "iq", sync: true, text: COUNTS + SYNC },
])("site code '$code', Sync shown $sync", ({ code, sync, text }) => {
  Object.assign(page, { code, sync });
  const store = createStore(new FakeStorage());
  act(() => root.render(createElement(StateProvider, { store, children: createElement(App) })));
  expect(host.querySelector("footer")?.textContent).toBe(text);
});
