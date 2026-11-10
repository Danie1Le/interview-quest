// @vitest-environment jsdom
// jsdom has no WebGL, so this exercises the fallback: no canvas, but the
// status line and station buttons still work and onArrive fires at once.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, createElement, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { OfficeScene, type OfficeControl, type OfficeSceneProps } from "../src/office/OfficeScene";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
const error = vi.spyOn(console, "error");

beforeAll(() => {
  // jsdom's getContext is "not implemented"; make it the plain no-WebGL answer.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});
afterAll(() => vi.restoreAllMocks());

async function mount(p: Partial<OfficeSceneProps> = {}) {
  const props: OfficeSceneProps = { level: 1, badges: 0, active: "neetcode", doneToday: {}, onArrive: () => {}, ...p };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(createElement(OfficeScene, props)));
  // Let the lazy scene import settle and the fallback render.
  await vi.waitFor(() => expect(host.textContent).not.toContain("A small 3D office"), { timeout: 5000 });
  return props;
}

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const buttons = () => [...host.querySelectorAll("button")];
const button = (label: string) => buttons().find((b) => b.textContent?.includes(label))!;
const status = () => host.querySelector("[aria-live=polite]")?.textContent;

describe("OfficeScene without WebGL", () => {
  it("drops the canvas but keeps the status line and every station", async () => {
    await mount();
    expect(host.querySelector("canvas")).toBeNull();
    expect(status()).toBe("Working on NeetCode");
    expect(buttons().map((b) => b.textContent)).toEqual([
      "Flashcard corner: warm-up",
      "NeetCode desk, Next",
      "Whiteboard: system design",
      "Trophy shelf",
    ]);
  });

  it("arrives at once when a station is picked", async () => {
    const onArrive = vi.fn();
    await mount({ onArrive });
    await act(async () => button("Whiteboard").click());
    expect(onArrive).toHaveBeenCalledWith("lesson");
    expect(status()).toBe("At the whiteboard — system design");
  });

  it("marks stations done today", async () => {
    await mount({ doneToday: { warmup: true }, active: null });
    const warm = button("Flashcard");
    expect(warm.textContent).toContain("✓");
    expect(warm.textContent).toContain("(done today)");
    expect(button("NeetCode").textContent).not.toContain("Next");
    expect(status()).toBe("Taking a break");
  });

  it("survives repeated mounts and warns at most once, with no console errors", async () => {
    for (let i = 0; i < 3; i++) {
      await mount();
      await act(async () => root.unmount());
      host.remove();
    }
    await mount();
    expect(warn.mock.calls.length).toBeLessThanOrEqual(1);
    expect(error).not.toHaveBeenCalled();
  });

  it("refuses walks requested through the ref, so links work as plain links", async () => {
    const onArrive = vi.fn();
    const ref = createRef<OfficeControl>();
    await mount({ onArrive, ref });
    expect(ref.current!.walkTo("lesson")).toBe(false);
    expect(onArrive).not.toHaveBeenCalled();
  });
});
