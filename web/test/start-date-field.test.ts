// @vitest-environment jsdom
// The Start date field on Backup: today while the date is automatic, and kept once set by hand.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createStore, type Store } from "../src/logic/store";
import { tick, untick } from "../src/logic/videoPlan";
import { Backup } from "../src/screens/Backup";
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
  act(() => root.render(createElement(StateProvider, { store, children: createElement(Backup) })));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const field = () => host.querySelector<HTMLInputElement>('input[type="date"]')!;
const set = () => act(() => [...host.querySelectorAll("button")].find((b) => b.textContent === "Set start date")!.click());

it("shows today until a Step is ticked, and moves on at midnight", () => {
  expect(field().value).toBe("2026-11-16");
  act(() => vi.advanceTimersByTime(60_000));
  expect(field().value).toBe("2026-11-17");
  act(() => store.update((s) => tick(s, "how-to-prepare", "2026-11-17")));
  act(() => vi.advanceTimersByTime(86_400_000));
  expect(field().value).toBe("2026-11-17");
});

it("pressing Set start date on the date shown keeps it, ticked Steps or not", () => {
  set();
  act(() => store.update((s) => tick(s, "how-to-prepare", "2026-11-16")));
  act(() => store.update((s) => untick(s, "how-to-prepare")));
  act(() => vi.advanceTimersByTime(86_400_000));
  expect(store.getSnapshot().state.start).toBe("2026-11-16");
  expect(field().value).toBe("2026-11-16");
});
