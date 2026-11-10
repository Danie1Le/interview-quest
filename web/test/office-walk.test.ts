// @vitest-environment jsdom
// The walk state machine in OfficeScene, against a fake scene handle that
// records walkTo callbacks, so the test decides when a walk ends.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, createElement, createRef, type RefObject } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { StationId } from "../src/office/path";

const fake = vi.hoisted(() => ({
  walks: [] as { to: string; done: () => void }[],
  events: null as null | { onPick(s: string): void; onLost(): void },
  disposed: 0,
  canWalk: true,
}));

vi.mock("../src/office/scene", () => ({
  createOffice: (_canvas: HTMLCanvasElement, events: { onPick(s: string): void; onLost(): void }) => {
    fake.events = events;
    return {
      update() {},
      walkTo(to: string, done: () => void) {
        fake.walks.push({ to, done });
      },
      canWalk: () => fake.canWalk,
      dispose() {
        fake.disposed++;
      },
    };
  },
}));

const { OfficeScene } = await import("../src/office/OfficeScene");
type OfficeControl = import("../src/office/OfficeScene").OfficeControl;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root | null;

async function mount(onArrive: (s: StationId) => void, ref?: RefObject<OfficeControl | null>) {
  fake.walks = [];
  fake.events = null;
  fake.disposed = 0;
  fake.canWalk = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root!.render(createElement(OfficeScene, { level: 1, badges: 0, active: "neetcode", doneToday: {}, onArrive, ref })),
  );
  await vi.waitFor(() => expect(fake.events).not.toBeNull());
  await act(async () => {}); // flush setGl("ready")
}

afterEach(async () => {
  if (root) await act(async () => root!.unmount());
  root = null;
  host.remove();
});

const status = () => host.querySelector("[aria-live=polite]")?.textContent;
const click = (label: string) =>
  act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent!.includes(label))!.click());
const finish = (i: number) => act(async () => fake.walks[i].done());

describe("OfficeScene walking", () => {
  it("shows the walk in the status line and arrives once it ends", async () => {
    const onArrive = vi.fn();
    await mount(onArrive);
    expect(host.querySelector("canvas")).not.toBeNull();
    await click("Whiteboard");
    expect(fake.walks.map((w) => w.to)).toEqual(["lesson"]);
    expect(status()).toBe("Walking to the whiteboard…");
    expect(onArrive).not.toHaveBeenCalled();
    await finish(0);
    expect(status()).toBe("At the whiteboard — system design");
    expect(onArrive).toHaveBeenCalledTimes(1);
    expect(onArrive).toHaveBeenCalledWith("lesson");
  });

  it("walks to a station picked in 3D", async () => {
    const onArrive = vi.fn();
    await mount(onArrive);
    await act(async () => fake.events!.onPick("trophies"));
    expect(status()).toBe("Walking to the trophy shelf…");
    await finish(0);
    expect(onArrive).toHaveBeenCalledWith("trophies");
  });

  it("retargets: only the last station arrives", async () => {
    const onArrive = vi.fn();
    await mount(onArrive);
    await click("Whiteboard");
    await click("Trophy shelf");
    expect(status()).toBe("Walking to the trophy shelf…");
    // The scene contract: a later walk cancels the earlier done, so only the last one fires.
    await finish(1);
    expect(onArrive).toHaveBeenCalledTimes(1);
    expect(onArrive).toHaveBeenCalledWith("trophies");
    expect(status()).toBe("Admiring the trophy shelf");
  });

  it("never arrives when unmounted mid-walk", async () => {
    const onArrive = vi.fn();
    await mount(onArrive);
    await click("Flashcard corner");
    await act(async () => root!.unmount());
    root = null;
    expect(fake.disposed).toBe(1);
    expect(onArrive).not.toHaveBeenCalled();
  });

  it("still arrives when the scene fails mid-walk", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onArrive = vi.fn();
    await mount(onArrive);
    await click("Whiteboard");
    await act(async () => fake.events!.onLost());
    expect(fake.disposed).toBe(1);
    expect(host.querySelector("canvas")).toBeNull();
    expect(onArrive).toHaveBeenCalledTimes(1);
    expect(onArrive).toHaveBeenCalledWith("lesson");
    expect(status()).toBe("At the whiteboard — system design");
    // With the scene gone, a click arrives at once.
    await click("Trophy shelf");
    expect(onArrive).toHaveBeenLastCalledWith("trophies");
    expect(fake.walks).toHaveLength(1);
    warn.mockRestore();
  });

  it("walks on request from the host through the ref", async () => {
    const onArrive = vi.fn();
    const ref = createRef<OfficeControl>();
    await mount(onArrive, ref);
    let started = false;
    await act(async () => {
      started = ref.current!.walkTo("lesson");
    });
    expect(started).toBe(true);
    expect(status()).toBe("Walking to the whiteboard…");
    expect(onArrive).not.toHaveBeenCalled();
    await finish(0);
    expect(onArrive).toHaveBeenCalledWith("lesson");
  });

  it("refuses a walk the scene cannot show, so the host acts at once", async () => {
    const onArrive = vi.fn();
    const ref = createRef<OfficeControl>();
    await mount(onArrive, ref);
    fake.canWalk = false; // off-screen, reduced motion or already there
    expect(ref.current!.walkTo("lesson")).toBe(false);
    expect(fake.walks).toHaveLength(0);
    expect(onArrive).not.toHaveBeenCalled();
  });
});
